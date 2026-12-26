"""Tests for websocket client tracking, sequential claim summaries, and API timing header."""

from __future__ import annotations

import os
import sys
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
from app.main import app
from app.mosaic.narrative_mutation.extractor import extract_structured_claim, summarize_claim_mutations
from app.services.ws_manager import LiveConnectionManager


def test_live_connection_manager_starts_at_zero():
    mgr = LiveConnectionManager()
    assert mgr.active_connection_count == 0


def test_summarize_claim_mutations_counts_steps():
    c1 = extract_structured_claim("Maintenance test at Northbridge Substation Bay-4 affecting 420 customers on 2026-11-14.")
    c2 = extract_structured_claim("Major explosion in Sector-9 District affecting 140000 residents on 2026-11-14.")
    summary = summarize_claim_mutations([c1, c2])
    assert summary["total_claims"] == 2
    assert summary["comparisons_made"] == 1
    assert summary["severity_counts"]["high"] + summary["severity_counts"]["moderate"] == 1


def test_api_response_includes_process_time_header_and_ws_count():
    Base.metadata.create_all(bind=engine)
    client = TestClient(app)
    root_resp = client.get("/")
    assert root_resp.status_code == 200
    assert "X-Process-Time-Ms" in root_resp.headers

    health_resp = client.get("/api/health")
    assert health_resp.status_code == 200
    assert "live_ws_connections" in health_resp.json()
