"""Integration tests for organizer sandbox validation, dossier export, scenarios, and error paths."""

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

from app.database.session import Base, engine
from app.ingestion.adapters.base import OrganizerSandboxAdapter
from app.main import app


def test_organizer_sandbox_adapter_validates_mixed_batch():
    adapter = OrganizerSandboxAdapter()
    valid, errors = adapter.validate_batch(
        [
            {
                "external_id": "org-001",
                "feed_name": "organizer-sandbox",
                "feed_type": "social",
                "content_type": "text",
                "source_handle": "@sandbox_user",
                "caption_text": "Synthetic organizer event test payload.",
                "observed_timestamp": "2026-12-24T08:00:00Z",
                "is_synthetic": True,
            },
            {
                "external_id": "org-bad-002",
                # Missing required observed_timestamp and feed_type
                "caption_text": "Invalid payload",
            },
        ]
    )
    assert len(valid) == 1
    assert valid[0].external_id == "org-001"
    assert len(errors) == 1
    assert errors[0]["external_id"] == "org-bad-002"


def test_feeds_scenarios_and_incident_export_routes():
    Base.metadata.create_all(bind=engine)
    client = TestClient(app)

    scen_resp = client.get("/api/feeds/scenarios?seed=202701")
    assert scen_resp.status_code == 200
    scen_data = scen_resp.json()
    assert scen_data["synthetic"] is True
    assert len(scen_data["scenarios"]) >= 3

    # Trigger deterministic simulation if DB is empty
    sim_resp = client.post("/api/feeds/simulate", json={"seed": 202701, "auto_investigate": True})
    assert sim_resp.status_code == 200

    inc_resp = client.get("/api/incidents")
    assert inc_resp.status_code == 200
    incidents = inc_resp.json()
    assert len(incidents) >= 1

    inc_id = incidents[0]["id"]
    export_resp = client.get(f"/api/incidents/{inc_id}/export")
    assert export_resp.status_code == 200
    bundle = export_resp.json()
    assert bundle["schema_version"] == "echointel.dossier.v1"
    assert "detail" in bundle
    assert "timeline" in bundle
    assert "graph" in bundle

    missing_resp = client.get(f"/api/incidents/{uuid.uuid4()}/export")
    assert missing_resp.status_code == 404
