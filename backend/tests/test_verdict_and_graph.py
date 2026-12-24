"""Unit tests for dual verdict safeguards, conservative correlation, and audio lineage."""

from __future__ import annotations

import os
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = REPO_ROOT / "backend"
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

os.environ.setdefault("DATABASE_URL", "sqlite:///./data/test_echointel.db")
os.environ.setdefault("ENABLE_LOCAL_ML_MODELS", "false")
os.environ.setdefault("OFFLINE_MODE", "true")

from app.mosaic.incident_correlation.graph_engine import evaluate_incident_correlation
from app.mosaic.media_lineage.forensics import compare_media_lineage
from app.verdict.engine import summarize_evidence_ledger, synthesize_incident_verdict


def test_missing_metadata_never_treated_as_proof_of_manipulation():
    events = [
        {
            "feed_type": "social",
            "caption_text": "Routine municipal pump maintenance in North District at 06:00 UTC.",
            "media_assets": [
                {
                    "media_type": "image",
                    "forensic_signals_json": {
                        "exif_present": False,
                        "tamper_indicator": "consistent_compression_profile",
                    },
                }
            ],
            "metadata_json": {},
        }
    ]
    verdict = synthesize_incident_verdict(incident_events=events, evidences=[], mutations=[])
    assert verdict["media_authenticity_label"] == "Indicators consistent with authentic media"
    assert verdict["priority_queue"] == "high_uncertainty_concern"
    assert any("Metadata absent" in r for r in verdict["uncertainty_reasons"])


def test_weak_signal_does_not_merge_unrelated_incident():
    candidate_event = {
        "external_id": "test-neg-01",
        "caption_text": "Annual marathon finish banner installed at Riverside Park.",
    }
    candidate_media = [
        {
            "media_type": "image",
            "sha256": "aaaa1111",
            "phash": "0000000000000000",
            "dhash": "0000000000000000",
            "embedding": [0.1] * 64,
            "frame_hashes": [],
        }
    ]
    existing_incidents = [
        {
            "id": "inc-existing-01",
            "media_assets": [
                {
                    "id": "m-existing-01",
                    "media_type": "image",
                    "sha256": "ffff9999",
                    "phash": "ffffffffffffffff",
                    "dhash": "ffffffffffffffff",
                    "embedding": [0.1] * 64,
                    "frame_hashes": [],
                }
            ],
            "claims": [
                {
                    "id": "c-existing-01",
                    "raw_text": "Port crane inspection completed at Harbor Berth Sector-7.",
                    "location": "Harbor Berth Sector-7",
                    "subject": "Harbor Berth Sector-7",
                }
            ],
        }
    ]

    corr = evaluate_incident_correlation(
        candidate_event=candidate_event,
        candidate_media=candidate_media,
        candidate_claim={
            "raw_text": "Annual marathon finish banner installed at Riverside Park.",
            "location": "Riverside Park",
            "subject": "Riverside Park",
        },
        existing_incidents=existing_incidents,
    )
    assert corr["matched_incident_id"] is None


def test_audio_mfcc_fingerprint_lineage_matching():
    audio_a = {
        "media_type": "audio",
        "sha256": "hash-audio-1",
        "audio_fingerprint": "fp-9988aabbcc",
        "embedding": [0.5, 0.5, 0.5, 0.5],
        "frame_hashes": [],
    }
    audio_b = {
        "media_type": "audio",
        "sha256": "hash-audio-2",
        "audio_fingerprint": "fp-9988aabbcc",
        "embedding": [0.49, 0.51, 0.5, 0.5],
        "frame_hashes": [],
    }
    comp = compare_media_lineage(audio_a, audio_b)
    assert comp["is_candidate_lineage"] is True
    assert comp["combined_similarity"] >= 0.9


def test_evidence_ledger_summary_counts_uncalibrated_items():
    ledger = summarize_evidence_ledger(
        [
            {"evidence_direction": "SUPPORTS", "reliability": None, "tool_name": "claim_extraction"},
            {"evidence_direction": "CONTRADICTS", "reliability": None, "tool_name": "counter_evidence_search"},
            {"evidence_direction": "NEUTRAL", "reliability": None, "tool_name": "metadata_inspection"},
        ]
    )
    assert ledger["total_items"] == 3
    assert ledger["uncalibrated_reliability_count"] == 3
    assert ledger["directions"]["CONTRADICTS"] == 1
    assert "counter_evidence_search" in ledger["distinct_tools"]
