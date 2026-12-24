"""MOSAIC Module A: Cross-Modal Media Lineage & Forensic Signal Extraction."""

from __future__ import annotations

import hashlib
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import imagehash
import numpy as np
from PIL import Image, ImageChops, ImageEnhance

from app.core.hardware import hardware_manager

logger = logging.getLogger(__name__)


def compute_sha256(file_path: Path) -> str:
    """Compute SHA-256 digest of a media file."""
    h = hashlib.sha256()
    with open(file_path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _extract_spatial_descriptor(img: Image.Image) -> List[float]:
    """Compute a normalized 64-dim multi-grid RGB + luminance descriptor robust to resize/re-encode."""
    rgb = img.convert("RGB").resize((64, 64), Image.Resampling.BILINEAR)
    arr = np.asarray(rgb, dtype=np.float32) / 255.0
    # 4x4 grid mean RGB (48 dims) + 16-bin luminance histogram (16 dims) = 64 dims
    grid_feats: List[float] = []
    for r in range(4):
        for c in range(4):
            patch = arr[r * 16 : (r + 1) * 16, c * 16 : (c + 1) * 16]
            means = patch.mean(axis=(0, 1))
            grid_feats.extend([float(means[0]), float(means[1]), float(means[2])])

    gray = np.asarray(rgb.convert("L"), dtype=np.float32)
    hist, _ = np.histogram(gray, bins=16, range=(0, 256))
    hist = hist.astype(np.float32) / (hist.sum() + 1e-8)
    vec = np.array(grid_feats + hist.tolist(), dtype=np.float32)
    norm = float(np.linalg.norm(vec))
    if norm > 1e-8:
        vec = vec / norm
    return vec.tolist()


def _compute_ela_signal(img: Image.Image) -> Dict[str, Any]:
    """Compute Error Level Analysis (ELA) statistics for localized recompression anomalies."""
    import io

    rgb = img.convert("RGB")
    buf = io.BytesIO()
    rgb.save(buf, format="JPEG", quality=90)
    buf.seek(0)
    recompressed = Image.open(buf).convert("RGB")
    diff = ImageChops.difference(rgb, recompressed)
    diff_arr = np.asarray(diff, dtype=np.float32)
    mean_err = float(diff_arr.mean())
    max_err = float(diff_arr.max())
    # Check spatial variance across 4x4 blocks (splices produce localized high ELA variance)
    h, w = diff_arr.shape[:2]
    bh, bw = max(1, h // 4), max(1, w // 4)
    block_means = []
    for r in range(4):
        for c in range(4):
            block = diff_arr[r * bh : (r + 1) * bh, c * bw : (c + 1) * bw]
            if block.size > 0:
                block_means.append(float(block.mean()))
    block_std = float(np.std(block_means)) if block_means else 0.0
    peak_ratio = (max(block_means) / (mean_err + 1e-4)) if block_means else 1.0

    return {
        "ela_mean": round(mean_err, 3),
        "ela_max": round(max_err, 3),
        "ela_block_std": round(block_std, 3),
        "ela_peak_ratio": round(peak_ratio, 3),
    }


def analyze_image(file_path: Path, metadata: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Extract perceptual hashes, descriptor embedding, metadata flags, and ELA signals from an image."""
    metadata = metadata or {}
    sha256 = compute_sha256(file_path)
    with Image.open(file_path) as im:
        width, height = im.size
        exif_present = bool(im.getexif()) or bool(metadata.get("exif_present", False))
        phash = str(imagehash.phash(im))
        dhash = str(imagehash.dhash(im))
        embedding = _extract_spatial_descriptor(im)
        ela = _compute_ela_signal(im)

    # Note: Missing EXIF/metadata is recorded transparently and NEVER treated as proof of manipulation.
    tamper_indicator = "inconclusive"
    if ela["ela_block_std"] > 3.2 and ela["ela_peak_ratio"] > 2.3:
        tamper_indicator = "localized_recompression_anomaly"
    elif ela["ela_mean"] < 4.5 and ela["ela_block_std"] < 1.8:
        tamper_indicator = "consistent_compression_profile"

    return {
        "media_type": "image",
        "sha256": sha256,
        "phash": phash,
        "dhash": dhash,
        "width": width,
        "height": height,
        "duration_sec": None,
        "frame_hashes": [],
        "embedding": embedding,
        "forensic_signals": {
            **ela,
            "exif_present": exif_present,
            "metadata_note": "Missing metadata is common on messaging/social re-uploads and is not proof of tampering.",
            "tamper_indicator": tamper_indicator,
            "aspect_ratio": round(width / max(1, height), 3),
        },
    }


def analyze_video(file_path: Path, metadata: Optional[Dict[str, Any]] = None, max_frames: int = 6) -> Dict[str, Any]:
    """Sample selective video frames (RTX 4050 memory-friendly) and compute frame hashes & embeddings."""
    metadata = metadata or {}
    sha256 = compute_sha256(file_path)
    cap = cv2.VideoCapture(str(file_path))
    if not cap.isOpened():
        return {
            "media_type": "video",
            "sha256": sha256,
            "phash": None,
            "dhash": None,
            "width": None,
            "height": None,
            "duration_sec": None,
            "frame_hashes": [],
            "embedding": [],
            "forensic_signals": {"error": "Unable to decode video stream", "tamper_indicator": "inconclusive"},
        }

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
    fps = float(cap.get(cv2.CAP_PROP_FPS)) or 8.0
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)) or 0
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)) or 0
    duration_sec = round(total_frames / max(fps, 1.0), 2)

    indices = np.linspace(0, max(0, total_frames - 1), num=min(max_frames, total_frames), dtype=int).tolist()
    frame_hashes: List[Dict[str, Any]] = []
    embeddings: List[np.ndarray] = []

    for idx in indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
        ok, frame = cap.read()
        if not ok or frame is None:
            continue
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        pil_img = Image.fromarray(rgb)
        frame_hashes.append(
            {
                "frame_index": int(idx),
                "timestamp_sec": round(idx / max(fps, 1.0), 2),
                "phash": str(imagehash.phash(pil_img)),
                "dhash": str(imagehash.dhash(pil_img)),
            }
        )
        embeddings.append(np.array(_extract_spatial_descriptor(pil_img), dtype=np.float32))

    cap.release()

    avg_embedding: List[float] = []
    if embeddings:
        mean_vec = np.mean(embeddings, axis=0)
        norm = float(np.linalg.norm(mean_vec))
        if norm > 1e-8:
            mean_vec = mean_vec / norm
        avg_embedding = mean_vec.tolist()

    rep_phash = frame_hashes[0]["phash"] if frame_hashes else None
    rep_dhash = frame_hashes[0]["dhash"] if frame_hashes else None

    return {
        "media_type": "video",
        "sha256": sha256,
        "phash": rep_phash,
        "dhash": rep_dhash,
        "width": width,
        "height": height,
        "duration_sec": duration_sec,
        "frame_hashes": frame_hashes,
        "embedding": avg_embedding,
        "forensic_signals": {
            "sampled_frames": len(frame_hashes),
            "fps": round(fps, 2),
            "tamper_indicator": "sampled_frames_extracted",
            "metadata_note": "Selective frame sampling preserves compute budget.",
        },
    }


def analyze_audio(file_path: Path, metadata: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Compute acoustic spectral fingerprint and duration using librosa/numpy fallback."""
    metadata = metadata or {}
    sha256 = compute_sha256(file_path)
    duration_sec = 0.0
    centroid_mean = 0.0
    zcr_mean = 0.0
    fingerprint = ""
    embedding: List[float] = []

    try:
        import librosa  # type: ignore

        y, sr = librosa.load(str(file_path), sr=16000, mono=True)
        duration_sec = round(float(len(y) / sr), 2)
        centroid = librosa.feature.spectral_centroid(y=y, sr=sr)
        zcr = librosa.feature.zero_crossing_rate(y=y)
        mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=16)
        centroid_mean = round(float(np.mean(centroid)), 2)
        zcr_mean = round(float(np.mean(zcr)), 4)
        vec = np.mean(mfcc, axis=1).astype(np.float32)
        norm = float(np.linalg.norm(vec))
        if norm > 1e-8:
            vec = vec / norm
        embedding = vec.tolist()
        quant = ",".join(str(int(round(v * 100))) for v in vec[:8])
        fingerprint = hashlib.sha1(quant.encode("utf-8")).hexdigest()[:24]
    except Exception as exc:
        logger.debug("Librosa fallback for %s: %s", file_path, exc)
        fingerprint = sha256[:24]

    return {
        "media_type": "audio",
        "sha256": sha256,
        "phash": None,
        "dhash": None,
        "width": None,
        "height": None,
        "duration_sec": duration_sec,
        "frame_hashes": [],
        "embedding": embedding,
        "audio_fingerprint": fingerprint,
        "forensic_signals": {
            "spectral_centroid_hz": centroid_mean,
            "zero_crossing_rate": zcr_mean,
            "transcript_preview": metadata.get("transcript_preview", ""),
            "tamper_indicator": "acoustic_profile_extracted",
        },
    }


def analyze_media_asset(media_type: str, file_path: Path, metadata: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Dispatch media forensic extraction by asset type."""
    if not file_path.exists():
        return {
            "media_type": media_type,
            "sha256": hashlib.sha256(str(file_path).encode("utf-8")).hexdigest(),
            "phash": None,
            "dhash": None,
            "width": None,
            "height": None,
            "duration_sec": None,
            "frame_hashes": [],
            "embedding": [],
            "forensic_signals": {"error": f"File not found: {file_path}", "tamper_indicator": "inconclusive"},
        }
    if media_type == "image":
        return analyze_image(file_path, metadata)
    if media_type == "video":
        return analyze_video(file_path, metadata)
    return analyze_audio(file_path, metadata)


def hamming_similarity(hex_a: Optional[str], hex_b: Optional[str]) -> Optional[float]:
    """Return normalized [0, 1] similarity between two perceptual hex hashes."""
    if not hex_a or not hex_b or len(hex_a) != len(hex_b):
        return None
    try:
        h1 = imagehash.hex_to_hash(hex_a)
        h2 = imagehash.hex_to_hash(hex_b)
        dist = h1 - h2
        max_bits = len(h1.hash.flatten())
        return round(max(0.0, 1.0 - (dist / max(1, max_bits))), 4)
    except Exception:
        return None


def cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
    """Compute cosine similarity safely between two equal-length vectors."""
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    a = np.asarray(vec_a, dtype=np.float32)
    b = np.asarray(vec_b, dtype=np.float32)
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom < 1e-8:
        return 0.0
    return round(float(np.dot(a, b) / denom), 4)


def search_similar_embeddings_faiss(
    query_vec: List[float],
    candidates: List[Tuple[str, List[float]]],
    top_k: int = 5,
) -> List[Tuple[str, float]]:
    """Retrieve top-K visually similar assets using FAISS IndexFlatIP with numpy fallback."""
    valid = [(cid, vec) for cid, vec in candidates if vec and len(vec) == len(query_vec)]
    if not query_vec or not valid:
        return []

    q = np.array([query_vec], dtype=np.float32)
    mat = np.array([v for _, v in valid], dtype=np.float32)
    try:
        import faiss  # type: ignore

        index = faiss.IndexFlatIP(q.shape[1])
        faiss.normalize_L2(mat)
        faiss.normalize_L2(q)
        index.add(mat)
        scores, idxs = index.search(q, min(top_k, len(valid)))
        results: List[Tuple[str, float]] = []
        for score, idx in zip(scores[0], idxs[0]):
            if idx >= 0:
                results.append((valid[int(idx)][0], round(float(score), 4)))
        return results
    except Exception:
        results = [(cid, cosine_similarity(query_vec, vec)) for cid, vec in valid]
        results.sort(key=lambda item: item[1], reverse=True)
        return results[:top_k]


def compare_media_lineage(asset_a: Dict[str, Any], asset_b: Dict[str, Any]) -> Dict[str, Any]:
    """Compare two media assets and return explainable lineage similarity signals."""
    phash_sim = hamming_similarity(asset_a.get("phash"), asset_b.get("phash"))
    dhash_sim = hamming_similarity(asset_a.get("dhash"), asset_b.get("dhash"))
    vec_sim = cosine_similarity(asset_a.get("embedding", []), asset_b.get("embedding", []))

    # Cross-frame check if video frames exist
    best_frame_sim = 0.0
    for fa in asset_a.get("frame_hashes", [])[:4]:
        for fb in asset_b.get("frame_hashes", [])[:4]:
            s = hamming_similarity(fa.get("phash"), fb.get("phash"))
            if s is not None and s > best_frame_sim:
                best_frame_sim = s

    # Acoustic lineage check when both assets are audio clips
    both_audio = asset_a.get("media_type") == "audio" and asset_b.get("media_type") == "audio"
    fp_a = asset_a.get("audio_fingerprint")
    fp_b = asset_b.get("audio_fingerprint")
    audio_fp_match = bool(both_audio and fp_a and fp_b and fp_a == fp_b)

    signals = [
        s
        for s in [
            phash_sim,
            dhash_sim,
            best_frame_sim if best_frame_sim > 0 else None,
        ]
        if s is not None
    ]
    if signals:
        hash_score = float(max(signals) * 0.65 + (sum(signals) / len(signals)) * 0.35)
        # Blend structural hash similarity with spatial descriptor (weight structural hashes higher)
        combined = round(hash_score * 0.75 + vec_sim * 0.25, 4) if vec_sim > 0 else round(hash_score, 4)
    elif both_audio and audio_fp_match:
        combined = round(max(vec_sim, 0.9), 4)
    else:
        combined = round(vec_sim, 4)

    # Guard against matching completely different scenes purely on global sky/background brightness
    structural_ok = (
        (phash_sim is not None and phash_sim >= 0.68)
        or (best_frame_sim >= 0.68)
        or audio_fp_match
        or (both_audio and vec_sim >= 0.86)
        or (asset_a.get("sha256") == asset_b.get("sha256"))
    )

    reasons: List[str] = []
    if asset_a.get("sha256") == asset_b.get("sha256"):
        reasons.append("Exact cryptographic SHA-256 match.")
    if audio_fp_match:
        reasons.append("Matching quantized acoustic MFCC fingerprint across audio variants.")
    elif both_audio and vec_sim >= 0.86:
        reasons.append(f"High acoustic MFCC cosine similarity {vec_sim:.2f} across audio assets.")
    if phash_sim is not None and phash_sim >= 0.72:
        reasons.append(f"Perceptual hash similarity {phash_sim:.2f} survives resizing/compression.")
    if best_frame_sim >= 0.72:
        reasons.append(f"Video keyframe overlap score {best_frame_sim:.2f}.")
    if not both_audio and vec_sim >= 0.85:
        reasons.append(f"Spatial visual descriptor cosine similarity {vec_sim:.2f}.")
    if not reasons:
        reasons.append("Low visual similarity; no strong media lineage detected.")

    return {
        "combined_similarity": combined,
        "phash_similarity": phash_sim,
        "dhash_similarity": dhash_sim,
        "embedding_similarity": vec_sim,
        "frame_similarity": best_frame_sim or None,
        "is_candidate_lineage": combined >= 0.74 and structural_ok,
        "explanation": " ".join(reasons) + " (Investigative signal only; not proof of origin.)",
    }
