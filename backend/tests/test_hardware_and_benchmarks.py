"""Tests for hardware model eviction, investigation mode validation, and benchmark lookup."""

from __future__ import annotations

import os
import sys
import uuid
from pathlib import Path

from fastapi.testclient import TestClient

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = REPO_ROOT / "backend"
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

os.environ.setdefault("DATABASE_URL", "sqlite:///./data/test_echointel.db")
os.environ.setdefault("ENABLE_LOCAL_ML_MODELS", "false")
os.environ.setdefault("OFFLINE_MODE", "true")

from app.core.config import settings
from app.core.hardware import HardwareManager
from app.database.session import Base, engine
from app.main import app


def test_hardware_manager_unload_and_vram_profile(monkeypatch):
    monkeypatch.setattr(settings, "enable_local_ml_models", True)
    mgr = HardwareManager()
    profile = mgr.get_compute_profile()
    assert "vram_headroom_mb" in profile

    loaded = mgr.get_or_load_model("text_embedder", lambda _dev: object())
    assert loaded is not None
    assert any(m["key"] == "text_embedder" and m["loaded"] for m in mgr.list_model_statuses())

    assert mgr.unload_model("text_embedder") is True
    assert mgr.unload_model("text_embedder") is False
    assert any(m["key"] == "text_embedder" and not m["loaded"] for m in mgr.list_model_statuses())


def test_investigation_mode_validation_and_benchmark_report_lookup():
    Base.metadata.create_all(bind=engine)
    client = TestClient(app)

    bad_mode = client.post(f"/api/events/{uuid.uuid4()}/investigate?mode=invalid_mode")
    assert bad_mode.status_code == 422

    list_completed = client.get("/api/investigations?status=completed")
    assert list_completed.status_code == 200

    reports_resp = client.get("/api/benchmarks/reports")
    assert reports_resp.status_code == 200
    reports = reports_resp.json()["reports"]
    if reports:
        first_id = reports[0]["report_id"]
        single = client.get(f"/api/benchmarks/reports/{first_id}")
        assert single.status_code == 200
        assert single.json()["report_id"] == first_id

    assert client.get("/api/benchmarks/reports/bench-nonexistent-000").status_code == 404
    assert client.get("/api/benchmarks/reports/..%2Fsecrets").status_code == 404
