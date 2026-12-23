"""Unit and integration tests for MOSAIC core, LangGraph pipeline, FastAPI APIs, and benchmarks."""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = REPO_ROOT / "backend"
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

# Use isolated test SQLite DB and offline mode
os.environ["DATABASE_URL"] = "sqlite:///./data/test_echointel.db"
os.environ["ENABLE_LOCAL_ML_MODELS"] = "false"
os.environ["OFFLINE_MODE"] = "true"

from app.core.config import settings
from app.database.session import Base, engine
from app.main import app
from app.mosaic.media_lineage.forensics import analyze_image, compare_media_lineage
from app.mosaic.narrative_mutation.extractor import compare_claims, extract_structured_claim
from benchmark.runner import run_benchmark_suite
from simulator.generator import generate_scenario_events


@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    settings.ensure_directories()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


def test_media_lineage_survives_crop_and_recompression():
    events = generate_scenario_events(seed=202701)
    port_orig = next(e for e in events if e.external_id.endswith("port-01"))
    port_crop = next(e for e in events if e.external_id.endswith("port-02"))
    hard_neg = next(e for e in events if e.external_id.endswith("neg-01"))

    sig_orig = analyze_image(Path(port_orig.media[0].file_path))
    sig_crop = analyze_image(Path(port_crop.media[0].file_path))
    sig_neg = analyze_image(Path(hard_neg.media[0].file_path))

    match_comp = compare_media_lineage(sig_orig, sig_crop)
    neg_comp = compare_media_lineage(sig_orig, sig_neg)

    assert match_comp["combined_similarity"] >= 0.70
    assert match_comp["combined_similarity"] > neg_comp["combined_similarity"]


def test_narrative_mutation_detects_field_changes():
    c1 = extract_structured_claim(
        "Maintenance test at Northbridge Substation Bay-4 affecting 420 customers on 2026-11-14 at 08:10 UTC."
    )
    c2 = extract_structured_claim(
        "Major substation explosion in Sector-9 District caused blackout for 140000 residents on 2026-11-14 at 09:00 UTC."
    )
    diff = compare_claims(c1, c2)
    assert "location" in diff["changed_fields"]
    assert "quantity" in diff["changed_fields"]
    assert "event_label" in diff["changed_fields"]
    assert diff["mutation_severity"] in {"moderate", "high"}


def test_end_to_end_api_simulate_investigate_graph_timeline_review():
    with TestClient(app) as client:
        # 1. Health check
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["status"] == "healthy"

        # 2. Simulate synthetic scenario feed & run LangGraph investigations
        sim_res = client.post(
            "/api/feeds/simulate",
            json={"seed": 202701, "auto_investigate": True},
        )
        assert sim_res.status_code == 200
        body = sim_res.json()
        assert body["synthetic"] is True
        assert body["investigated_count"] >= 9

        # 3. Verify incidents were clustered conservatively (hard negative stays separate)
        inc_res = client.get("/api/incidents")
        assert inc_res.status_code == 200
        incidents = inc_res.json()
        assert len(incidents) >= 3

        # 4. Inspect graph, timeline, evidence, verdict on top incident
        top_id = incidents[0]["id"]
        graph_res = client.get(f"/api/incidents/{top_id}/graph")
        assert graph_res.status_code == 200
        assert len(graph_res.json()["nodes"]) > 0
        assert len(graph_res.json()["edges"]) > 0

        tl_res = client.get(f"/api/incidents/{top_id}/timeline")
        assert tl_res.status_code == 200
        assert "not claimed to be the real-world origin" in tl_res.json()["origin_disclaimer"]

        verdict_res = client.get(f"/api/incidents/{top_id}/verdict")
        assert verdict_res.status_code == 200
        assert verdict_res.json()["media_authenticity_label"] in {
            "Indicators consistent with authentic media",
            "Likely manipulated",
            "Likely AI-generated",
            "Inconclusive",
        }

        # 5. Check investigation trace
        invs = client.get("/api/investigations").json()
        assert len(invs) > 0
        trace_res = client.get(f"/api/investigations/{invs[0]['id']}/trace")
        assert trace_res.status_code == 200
        assert len(trace_res.json()["actions"]) >= 2

        # 6. Check review queue & persist decision
        rq = client.get("/api/review-queue")
        assert rq.status_code == 200
        rev_res = client.post(
            f"/api/review/{top_id}",
            json={"decision": "accept", "reviewer_name": "pytest-analyst", "notes": "Verified synthetic trace"},
        )
        assert rev_res.status_code == 200
        assert rev_res.json()["decision"] == "accept"


def test_benchmark_runner_produces_measured_report():
    report = run_benchmark_suite(seed=202701, include_ablation=True, save_report=False)
    assert report["is_synthetic"] is True
    assert len(report["comparisons"]) == 4
    assert len(report["ablation"]) == 4
    for entry in report["comparisons"]:
        assert entry["brier_score"] is None
        assert 0.0 <= entry["f1"] <= 1.0
