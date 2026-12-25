"""Hardware detection, lazy model registry, and RTX 4050 VRAM safeguards."""

from __future__ import annotations

import logging
import threading
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, Optional

from app.core.config import settings

logger = logging.getLogger(__name__)


@dataclass
class ModelStatusEntry:
    """Tracks availability and runtime state of an optional local ML model."""

    name: str
    role: str
    loaded: bool = False
    available: bool = True
    device: str = "cpu"
    backend: str = "heuristic-fallback"
    error: Optional[str] = None
    vram_guard_mb: int = 0


class HardwareManager:
    """Manages GPU concurrency, lazy model loading, and graceful CPU fallbacks."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._gpu_semaphore = threading.Semaphore(settings.max_gpu_concurrency)
        self._models: Dict[str, Any] = {}
        self._statuses: Dict[str, ModelStatusEntry] = {
            "text_embedder": ModelStatusEntry(
                name=settings.embedding_model_name,
                role="Narrative & claim semantic embedding",
                vram_guard_mb=450,
            ),
            "vision_encoder": ModelStatusEntry(
                name=settings.vision_model_name,
                role="Cross-modal image/frame representation",
                vram_guard_mb=950,
            ),
            "audio_analyzer": ModelStatusEntry(
                name="librosa-spectral-fingerprint",
                role="Audio acoustic fingerprinting & transcription fallback",
                vram_guard_mb=0,
            ),
            "media_forensics": ModelStatusEntry(
                name="opencv-ela-phash-dhash",
                role="Perceptual hashing, ELA residuals & compression artifacts",
                vram_guard_mb=0,
            ),
        }

    def get_compute_profile(self) -> Dict[str, Any]:
        """Inspect CPU/GPU environment safely without crashing if torch is absent."""
        gpu_available = False
        gpu_name: Optional[str] = None
        vram_total_mb: Optional[int] = None
        vram_allocated_mb: Optional[int] = None
        torch_version: Optional[str] = None

        try:
            import torch  # type: ignore

            torch_version = torch.__version__
            gpu_available = bool(torch.cuda.is_available())
            if gpu_available:
                gpu_name = torch.cuda.get_device_name(0)
                props = torch.cuda.get_device_properties(0)
                vram_total_mb = int(props.total_memory / (1024 * 1024))
                vram_allocated_mb = int(torch.cuda.memory_allocated(0) / (1024 * 1024))
        except Exception as exc:  # pragma: no cover - defensive fallback
            logger.debug("Torch inspection fallback: %s", exc)

        resolved_device = "cpu"
        if settings.ml_device == "cuda" and gpu_available:
            resolved_device = "cuda"
        elif settings.ml_device == "auto" and gpu_available:
            resolved_device = "cuda"

        vram_headroom_mb: Optional[int] = (
            max(0, vram_total_mb - (vram_allocated_mb or 0))
            if vram_total_mb is not None
            else None
        )

        return {
            "torch_version": torch_version,
            "gpu_available": gpu_available,
            "gpu_name": gpu_name,
            "vram_total_mb": vram_total_mb,
            "vram_allocated_mb": vram_allocated_mb,
            "vram_headroom_mb": vram_headroom_mb,
            "active_device": resolved_device,
            "max_gpu_concurrency": settings.max_gpu_concurrency,
            "offline_mode": settings.offline_mode,
            "local_ml_enabled": settings.enable_local_ml_models,
        }

    def get_or_load_model(
        self,
        key: str,
        loader: Callable[[str], Any],
    ) -> Optional[Any]:
        """Lazy-load a model once with CPU fallback if unavailable or offline."""
        if not settings.enable_local_ml_models:
            return None

        with self._lock:
            if key in self._models:
                return self._models[key]

            entry = self._statuses.get(key)
            profile = self.get_compute_profile()
            device = profile["active_device"]

            try:
                model = loader(device)
                self._models[key] = model
                if entry:
                    entry.loaded = True
                    entry.available = True
                    entry.device = device
                    entry.backend = "local-pretrained"
                    entry.error = None
                return model
            except Exception as exc:
                logger.warning("Model %s unavailable (%s); using deterministic fallback.", key, exc)
                if entry:
                    entry.loaded = False
                    entry.available = False
                    entry.device = "cpu"
                    entry.backend = "deterministic-fallback"
                    entry.error = str(exc)
                return None

    def unload_model(self, key: str) -> bool:
        """Evict a lazy-loaded model from memory and reclaim GPU cache safely."""
        with self._lock:
            existed = key in self._models
            self._models.pop(key, None)
            entry = self._statuses.get(key)
            if entry:
                entry.loaded = False
                entry.device = "cpu"
                entry.backend = "heuristic-fallback"

        if existed:
            try:
                import torch  # type: ignore

                if torch.cuda.is_available():
                    torch.cuda.empty_cache()
            except Exception:
                pass
        return existed

    def acquire_gpu(self):
        """Return context semaphore bounding concurrent GPU inference."""
        return self._gpu_semaphore

    def list_model_statuses(self) -> list[dict[str, Any]]:
        """Return current statuses of all registered forensic & ML components."""
        return [
            {
                "key": k,
                "name": v.name,
                "role": v.role,
                "loaded": v.loaded,
                "available": v.available,
                "device": v.device,
                "backend": v.backend,
                "error": v.error,
                "vram_guard_mb": v.vram_guard_mb,
            }
            for k, v in self._statuses.items()
        ]


hardware_manager = HardwareManager()
