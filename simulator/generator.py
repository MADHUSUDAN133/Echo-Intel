"""Deterministic synthetic multimodal disinformation feed generator.

All generated events, media artifacts, claims, and metadata are explicitly labelled
as synthetic demonstration scenarios for research and hackathon evaluation.
"""

from __future__ import annotations

import math
import random
import struct
import wave
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Dict, List, Optional

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from app.ingestion.adapters.base import MediaPayload, NormalizedFeedEvent

MEDIA_ROOT = Path("./data/media/synthetic")


def _ensure_dir(path: Path) -> Path:
    path.mkdir(parents=True, exist_ok=True)
    return path


def _draw_base_scene(path: Path, scene_kind: str, seed: int) -> Path:
    """Create a structured synthetic image (no random noise blobs) resembling infrastructure/transit scenes."""
    rng = random.Random(seed)
    w, h = 640, 360
    img = Image.new("RGB", (w, h), (18, 26, 38))
    draw = ImageDraw.Draw(img)

    # Sky / horizon gradient stripes
    for y in range(0, 190, 4):
        shade = 22 + int((y / 190) * 28)
        draw.rectangle([0, y, w, y + 4], fill=(shade, shade + 12, shade + 28))

    if scene_kind == "substation":
        # Concrete pad & utility towers
        draw.rectangle([0, 190, w, h], fill=(34, 40, 48))
        for x in [90, 210, 360, 490]:
            draw.rectangle([x, 95, x + 22, 235], fill=(78, 92, 108))
            draw.line([x - 16, 125, x + 38, 125], fill=(130, 150, 170), width=3)
            draw.line([x - 12, 155, x + 34, 155], fill=(130, 150, 170), width=2)
        # Transformer block + amber warning beacon
        draw.rectangle([255, 165, 345, 250], fill=(56, 68, 82), outline=(145, 165, 185), width=2)
        draw.ellipse([292, 145, 308, 161], fill=(245, 165, 45))
        # Power lines
        draw.line([101, 125, 221, 125, 371, 125, 501, 125], fill=(195, 210, 225), width=2)
        draw.text((22, 22), "SYNTHETIC DEMO ASSET // SUBSTATION BAY-4", fill=(185, 220, 235))
    elif scene_kind == "coastal_dock":
        # Sea, seawall, crane
        draw.rectangle([0, 190, w, 285], fill=(24, 58, 82))
        draw.rectangle([0, 260, w, h], fill=(42, 48, 56))
        draw.rectangle([120, 80, 148, 265], fill=(185, 130, 48))
        draw.line([134, 88, 390, 135], fill=(215, 155, 65), width=6)
        draw.rectangle([380, 215, 520, 265], fill=(64, 84, 102), outline=(170, 190, 210))
        draw.text((22, 22), "SYNTHETIC DEMO ASSET // BERTH SECTOR-7", fill=(185, 220, 235))
    elif scene_kind == "rail_corridor":
        # Urban transit platform & overhead gantry
        draw.rectangle([0, 195, w, h], fill=(38, 42, 50))
        draw.line([60, 355, 280, 198], fill=(140, 152, 165), width=4)
        draw.line([580, 355, 360, 198], fill=(140, 152, 165), width=4)
        draw.rectangle([235, 150, 405, 215], fill=(55, 118, 142), outline=(190, 230, 245), width=2)
        draw.text((22, 22), "SYNTHETIC DEMO ASSET // TRANSIT LINE-2", fill=(185, 220, 235))
    else:
        # Hard negative: similar dusk urban street scene (different geometry)
        draw.rectangle([0, 195, w, h], fill=(32, 36, 44))
        for idx in range(5):
            bx = 45 + idx * 115 + rng.randint(-6, 6)
            bh = 100 + (idx % 3) * 28
            draw.rectangle([bx, 195 - bh, bx + 78, 195], fill=(48, 56, 72))
        draw.text((22, 22), "SYNTHETIC HARD NEGATIVE // CIVIC PLAZA", fill=(185, 220, 235))

    _ensure_dir(path.parent)
    img.save(path, format="PNG")
    return path


def _create_cropped_recompressed(src: Path, dst: Path, crop_box=(45, 28, 595, 332), quality=52) -> Path:
    """Produce a cropped, resized, and JPEG-compressed derivative to test lineage."""
    with Image.open(src) as im:
        cropped = im.crop(crop_box).resize((512, 288), Image.Resampling.BILINEAR)
        _ensure_dir(dst.parent)
        cropped.save(dst, format="JPEG", quality=quality)
    return dst


def _create_screenshot_overlay(src: Path, dst: Path, banner_text: str) -> Path:
    """Produce a social screenshot variant with altered text overlay & border."""
    with Image.open(src) as im:
        base = im.convert("RGB")
        canvas = Image.new("RGB", (680, 440), (14, 18, 26))
        canvas.paste(base, (20, 62))
        draw = ImageDraw.Draw(canvas)
        draw.rectangle([20, 14, 660, 54], fill=(26, 36, 52), outline=(65, 165, 195))
        draw.text((34, 28), banner_text[:74], fill=(235, 242, 248))
        _ensure_dir(dst.parent)
        canvas.save(dst, format="PNG")
    return dst


def _create_tampered_splice(src: Path, dst: Path) -> Path:
    """Create a synthetic image with a localized high-contrast splice box (detectable via ELA)."""
    with Image.open(src) as im:
        base = im.convert("RGB")
        draw = ImageDraw.Draw(base)
        # Paste a synthetic sharp high-frequency patch in the center-right
        patch = Image.new("RGB", (130, 80), (225, 85, 35))
        pdraw = ImageDraw.Draw(patch)
        for i in range(0, 130, 8):
            pdraw.line([i, 0, i, 80], fill=(255, 210, 95), width=2)
        patch = patch.filter(ImageFilter.SHARPEN)
        base.paste(patch, (355, 155))
        draw.rectangle([355, 155, 485, 235], outline=(255, 225, 120), width=1)
        _ensure_dir(dst.parent)
        base.save(dst, format="JPEG", quality=88)
    return dst


def _create_synthetic_video(src_image: Path, dst_video: Path, frames: int = 24, crop: bool = False) -> Path:
    """Create a short AVI/MP4 video clip from a synthetic scene with slight camera pan."""
    _ensure_dir(dst_video.parent)
    bgr = cv2.imread(str(src_image))
    if bgr is None:
        bgr = np.zeros((360, 640, 3), dtype=np.uint8)
    h, w = bgr.shape[:2]
    out_w, out_h = (480, 270) if crop else (640, 360)
    fourcc = cv2.VideoWriter_fourcc(*"MJPG")
    writer = cv2.VideoWriter(str(dst_video), fourcc, 8.0, (out_w, out_h))
    for i in range(frames):
        dx = int(6 * math.sin(i * 0.3))
        frame = np.roll(bgr, dx, axis=1)
        if crop:
            frame = frame[40 : 40 + out_h, 70 : 70 + out_w]
        else:
            frame = cv2.resize(frame, (out_w, out_h))
        writer.write(frame)
    writer.release()
    return dst_video


def _create_synthetic_audio(dst_wav: Path, freq_hz: float = 440.0, duration_sec: float = 2.0) -> Path:
    """Generate a synthetic deterministic WAV clip for audio fingerprinting tests."""
    _ensure_dir(dst_wav.parent)
    sr = 16000
    n_samples = int(sr * duration_sec)
    with wave.open(str(dst_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        frames = bytearray()
        for i in range(n_samples):
            t = i / sr
            val = 0.35 * math.sin(2 * math.pi * freq_hz * t) + 0.15 * math.sin(2 * math.pi * (freq_hz * 1.5) * t)
            sample = max(-32767, min(32767, int(val * 32767)))
            frames.extend(struct.pack("<h", sample))
        wf.writeframes(bytes(frames))
    return dst_wav


def generate_scenario_events(
    seed: Optional[int] = None,
    scenario_filter: Optional[str] = None,
) -> List[NormalizedFeedEvent]:
    """Generate deterministic synthetic multi-channel scenarios with media files on disk."""
    effective_seed = seed if seed is not None else 202701
    base_time = datetime(2026, 11, 14, 8, 15, 0, tzinfo=timezone.utc)
    asset_dir = _ensure_dir(MEDIA_ROOT / f"seed_{effective_seed}")

    # Generate synthetic media assets on disk
    substation_orig = _draw_base_scene(asset_dir / "scn_grid_orig.png", "substation", effective_seed + 1)
    substation_vid_orig = _create_synthetic_video(substation_orig, asset_dir / "scn_grid_orig.avi", crop=False)
    substation_vid_crop = _create_synthetic_video(substation_orig, asset_dir / "scn_grid_crop.avi", crop=True)
    substation_shot = _create_screenshot_overlay(
        substation_orig,
        asset_dir / "scn_grid_shot.png",
        "ALERT: Power plant explosion in Sector 9 — 140,000 offline",
    )
    substation_audio = _create_synthetic_audio(asset_dir / "scn_grid_voice.wav", freq_hz=392.0)

    dock_orig = _draw_base_scene(asset_dir / "scn_port_orig.png", "coastal_dock", effective_seed + 2)
    dock_crop = _create_cropped_recompressed(dock_orig, asset_dir / "scn_port_recomp.jpg")
    dock_splice = _create_tampered_splice(dock_orig, asset_dir / "scn_port_splice.jpg")

    rail_orig = _draw_base_scene(asset_dir / "scn_rail_orig.png", "rail_corridor", effective_seed + 3)
    rail_crop = _create_cropped_recompressed(rail_orig, asset_dir / "scn_rail_crop.jpg")

    hard_neg = _draw_base_scene(asset_dir / "scn_hard_neg.png", "hard_negative", effective_seed + 4)

    events: List[NormalizedFeedEvent] = [
        # SCENARIO 1: Grid Substation Outage -> Misleading Mutation & Synthetic Audio (5 versions)
        NormalizedFeedEvent(
            external_id=f"sim-{effective_seed}-grid-01",
            feed_name="sim-video-feed",
            feed_type="video",
            content_type="video",
            source_handle="@civic_grid_watch_sim",
            caption_text=(
                "Scheduled maintenance test at Northbridge Substation Bay-4 caused a 12-minute local breaker trip "
                "affecting 420 customers on 2026-11-14 at 08:10 UTC according to Grid Operations Bulletin."
            ),
            source_timestamp=base_time - timedelta(minutes=5),
            observed_timestamp=base_time,
            priority="normal",
            is_synthetic=True,
            scenario_id="SCN-GRID-01",
            ground_truth_label="authentic_baseline",
            metadata={"scenario_family": "grid_outage", "version": 1, "synthetic_marker": True, "exif_present": True},
            media=[MediaPayload(media_type="video", file_path=str(substation_vid_orig), metadata={"resolution": "640x360"})],
        ),
        NormalizedFeedEvent(
            external_id=f"sim-{effective_seed}-grid-02",
            feed_name="sim-video-feed",
            feed_type="video",
            content_type="video",
            source_handle="@breaking_clips_sim",
            caption_text=(
                "Unconfirmed clip from Northbridge Substation Bay-4 shows heavy breaker flash affecting 420 homes "
                "on 2026-11-14 at 08:10 UTC."
            ),
            source_timestamp=base_time + timedelta(minutes=14),
            observed_timestamp=base_time + timedelta(minutes=19),
            priority="medium",
            is_synthetic=True,
            scenario_id="SCN-GRID-01",
            ground_truth_label="cropped_reencoded",
            metadata={"scenario_family": "grid_outage", "version": 2, "synthetic_marker": True},
            media=[MediaPayload(media_type="video", file_path=str(substation_vid_crop), metadata={"resolution": "480x270"})],
        ),
        NormalizedFeedEvent(
            external_id=f"sim-{effective_seed}-grid-03",
            feed_name="sim-social-feed",
            feed_type="social",
            content_type="image",
            source_handle="@metro_alerts_sim",
            caption_text=(
                "Major substation explosion in Sector-9 District caused blackout for 140000 residents "
                "on 2026-11-14 at 09:00 UTC, eyewitness channel claims."
            ),
            source_timestamp=base_time + timedelta(minutes=42),
            observed_timestamp=base_time + timedelta(minutes=48),
            priority="high",
            is_synthetic=True,
            scenario_id="SCN-GRID-01",
            ground_truth_label="misleading_context",
            metadata={"scenario_family": "grid_outage", "version": 3, "synthetic_marker": True},
            media=[MediaPayload(media_type="image", file_path=str(substation_shot), metadata={"source_format": "screenshot"})],
        ),
        NormalizedFeedEvent(
            external_id=f"sim-{effective_seed}-grid-04",
            feed_name="sim-messaging-feed",
            feed_type="messaging",
            content_type="audio",
            source_handle="Neighborhood Dispatch Room (Sim)",
            caption_text=(
                "Forwarded voice note claims Sector-9 central power plant suffered sabotage affecting 140000 households "
                "on 2026-11-14 and authorities ordered evacuation."
            ),
            source_timestamp=base_time + timedelta(minutes=65),
            observed_timestamp=base_time + timedelta(minutes=72),
            priority="high",
            is_synthetic=True,
            scenario_id="SCN-GRID-01",
            ground_truth_label="synthetic_audio_claim",
            metadata={
                "scenario_family": "grid_outage",
                "version": 4,
                "synthetic_marker": True,
                "transcript_preview": "Voice note alleging sabotage at Sector-9 power plant affecting 140000 households.",
            },
            media=[MediaPayload(media_type="audio", file_path=str(substation_audio), metadata={"sample_rate": 16000})],
        ),
        NormalizedFeedEvent(
            external_id=f"sim-{effective_seed}-grid-05",
            feed_name="sim-social-feed",
            feed_type="social",
            content_type="text",
            source_handle="@regional_utility_sim",
            caption_text=(
                "Correction from Regional Grid Authority: No explosion occurred in Sector-9. Only a 12-minute maintenance "
                "breaker trip occurred at Northbridge Substation Bay-4 affecting 420 customers; service restored at 08:22 UTC."
            ),
            source_timestamp=base_time + timedelta(minutes=90),
            observed_timestamp=base_time + timedelta(minutes=92),
            priority="high",
            is_synthetic=True,
            scenario_id="SCN-GRID-01",
            ground_truth_label="counter_evidence_statement",
            metadata={"scenario_family": "grid_outage", "version": 5, "synthetic_marker": True, "official_bulletin": True},
            media=[],
        ),

        # SCENARIO 2: Coastal Port Crane Incident -> Authentic Image Re-captioned + Spliced Variant
        NormalizedFeedEvent(
            external_id=f"sim-{effective_seed}-port-01",
            feed_name="sim-social-feed",
            feed_type="social",
            content_type="image",
            source_handle="@harbor_log_sim",
            caption_text=(
                "Routine crane counterweight inspection completed at Harbor Berth Sector-7 on 2026-11-12 at 11:30 UTC "
                "with 2 harbor tugs stationed nearby."
            ),
            source_timestamp=base_time - timedelta(days=2),
            observed_timestamp=base_time + timedelta(minutes=10),
            priority="normal",
            is_synthetic=True,
            scenario_id="SCN-PORT-02",
            ground_truth_label="authentic_baseline",
            metadata={"scenario_family": "port_logistics", "version": 1, "synthetic_marker": True},
            media=[MediaPayload(media_type="image", file_path=str(dock_orig), metadata={"camera": "SimCam-A"})],
        ),
        NormalizedFeedEvent(
            external_id=f"sim-{effective_seed}-port-02",
            feed_name="sim-messaging-feed",
            feed_type="messaging",
            content_type="image",
            source_handle="Port Watch Channel (Sim)",
            caption_text=(
                "Port crane collapse blocked East Channel shipping on 2026-11-14 at 07:00 UTC trapping 18 cargo vessels."
            ),
            source_timestamp=base_time + timedelta(minutes=25),
            observed_timestamp=base_time + timedelta(minutes=30),
            priority="high",
            is_synthetic=True,
            scenario_id="SCN-PORT-02",
            ground_truth_label="authentic_media_misleading_caption",
            metadata={"scenario_family": "port_logistics", "version": 2, "synthetic_marker": True},
            media=[MediaPayload(media_type="image", file_path=str(dock_crop), metadata={"recompressed": True})],
        ),
        NormalizedFeedEvent(
            external_id=f"sim-{effective_seed}-port-03",
            feed_name="sim-social-feed",
            feed_type="social",
            content_type="image",
            source_handle="@maritime_rumor_sim",
            caption_text=(
                "Satellite-verified fire at East Channel port terminal destroying 18 vessels on 2026-11-14."
            ),
            source_timestamp=base_time + timedelta(minutes=50),
            observed_timestamp=base_time + timedelta(minutes=55),
            priority="high",
            is_synthetic=True,
            scenario_id="SCN-PORT-02",
            ground_truth_label="manipulated_media",
            metadata={"scenario_family": "port_logistics", "version": 3, "synthetic_marker": True},
            media=[MediaPayload(media_type="image", file_path=str(dock_splice), metadata={"tamper_hint": "splice"})],
        ),

        # SCENARIO 3: Inconclusive Transit Corridor Report (Incomplete Evidence -> High Uncertainty Queue)
        NormalizedFeedEvent(
            external_id=f"sim-{effective_seed}-rail-01",
            feed_name="sim-messaging-feed",
            feed_type="messaging",
            content_type="image",
            source_handle="Commuter Relay (Sim)",
            caption_text=(
                "Unverified report of signal delay along Transit Line-2 near Central Junction at 09:40 UTC "
                "affecting 3 commuter trains."
            ),
            source_timestamp=base_time + timedelta(minutes=80),
            observed_timestamp=base_time + timedelta(minutes=85),
            priority="medium",
            is_synthetic=True,
            scenario_id="SCN-RAIL-03",
            ground_truth_label="inconclusive_incomplete",
            metadata={"scenario_family": "transit_disruption", "version": 1, "synthetic_marker": True},
            media=[MediaPayload(media_type="image", file_path=str(rail_crop), metadata={"exif_stripped": True})],
        ),

        # SCENARIO 4: Hard Negative — Unrelated Civic Plaza Photo (Must NOT merge into SCN-GRID-01)
        NormalizedFeedEvent(
            external_id=f"sim-{effective_seed}-neg-01",
            feed_name="sim-social-feed",
            feed_type="social",
            content_type="image",
            source_handle="@urban_photo_sim",
            caption_text=(
                "Evening street lighting test at Civic Plaza South on 2026-11-14 at 18:15 UTC with 25 attendees."
            ),
            source_timestamp=base_time + timedelta(minutes=110),
            observed_timestamp=base_time + timedelta(minutes=112),
            priority="low",
            is_synthetic=True,
            scenario_id="SCN-NEG-04",
            ground_truth_label="unrelated_hard_negative",
            metadata={"scenario_family": "hard_negative", "version": 1, "synthetic_marker": True},
            media=[MediaPayload(media_type="image", file_path=str(hard_neg), metadata={"camera": "SimCam-D"})],
        ),
    ]

    if scenario_filter:
        events = [e for e in events if e.scenario_id == scenario_filter]
    return events
