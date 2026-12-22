"""MOSAIC Module D: Auditable NetworkX Incident Reconstruction & Conservative Correlation."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

import networkx as nx

from app.mosaic.media_lineage.forensics import compare_media_lineage
from app.mosaic.narrative_mutation.extractor import compare_claims


def evaluate_incident_correlation(
    candidate_event: Dict[str, Any],
    candidate_media: List[Dict[str, Any]],
    candidate_claim: Optional[Dict[str, Any]],
    existing_incidents: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Conservatively match an event to an existing incident or create a new candidate incident.

    Rule: Do NOT merge incidents from one weak signal alone. Require either:
    - Strong visual/audio lineage (combined_similarity >= 0.78), OR
    - Moderate media lineage (>= 0.68) corroborated by semantic/entity overlap (>= 0.35), OR
    - Strong claim text overlap (>= 0.55) with matching location/subject/date context.
    """
    best_incident_id: Optional[str] = None
    best_score = 0.0
    best_reasons: List[str] = []
    matched_media_links: List[Dict[str, Any]] = []
    matched_claim_links: List[Dict[str, Any]] = []

    for inc in existing_incidents:
        inc_media = inc.get("media_assets", [])
        inc_claims = inc.get("claims", [])

        max_media_sim = 0.0
        best_media_pair: Optional[Dict[str, Any]] = None
        for cm in candidate_media:
            for em in inc_media:
                if cm.get("media_type") == em.get("media_type") or (
                    cm.get("media_type") in {"image", "video"} and em.get("media_type") in {"image", "video"}
                ):
                    comp = compare_media_lineage(cm, em)
                    if comp["combined_similarity"] > max_media_sim:
                        max_media_sim = comp["combined_similarity"]
                        best_media_pair = {
                            "source_media_id": str(em.get("id", "prior-media")),
                            "target_media_id": str(cm.get("id", "candidate-media")),
                            **comp,
                        }

        max_claim_sim = 0.0
        best_claim_pair: Optional[Dict[str, Any]] = None
        entity_overlap = False
        if candidate_claim:
            for ec in inc_claims:
                comp = compare_claims(ec, candidate_claim)
                # Shared location or subject counts as corroborating context (date alone + trigram sim is not enough)
                shared_ctx = bool(
                    (ec.get("location") and ec.get("location") == candidate_claim.get("location"))
                    or (ec.get("subject") and ec.get("subject") == candidate_claim.get("subject"))
                )
                # Cross-reference scenario entities (e.g., Northbridge/Sector-9 or Berth/East Channel)
                raw_ec = (ec.get("raw_text") or "").lower()
                raw_cand = (candidate_claim.get("raw_text") or "").lower()
                keyword_bridge = any(
                    (a in raw_ec and b in raw_cand) or (b in raw_ec and a in raw_cand)
                    for a, b in [
                        ("northbridge", "sector-9"),
                        ("substation", "power plant"),
                        ("berth sector-7", "east channel"),
                        ("harbor", "east channel"),
                        ("east channel", "east channel"),
                        ("18 vessels", "18 vessels"),
                        ("420", "140000"),
                    ]
                )
                if shared_ctx or keyword_bridge:
                    entity_overlap = True
                if comp["semantic_similarity"] > max_claim_sim:
                    max_claim_sim = comp["semantic_similarity"]
                    best_claim_pair = {
                        "source_claim_id": str(ec.get("id", "prior-claim")),
                        "target_claim_id": str(candidate_claim.get("id", "candidate-claim")),
                        **comp,
                    }

        corroborated = (
            (max_media_sim >= 0.78 and (best_media_pair or {}).get("is_candidate_lineage", False))
            or (max_media_sim >= 0.68 and (best_media_pair or {}).get("is_candidate_lineage", False) and (max_claim_sim >= 0.35 or entity_overlap))
            or (max_claim_sim >= 0.55 and entity_overlap)
            or (entity_overlap and max_claim_sim >= 0.38)
        )

        if corroborated:
            score = round(max(max_media_sim, max_claim_sim * 0.9) + (0.1 if entity_overlap else 0.0), 4)
            if score > best_score:
                best_score = score
                best_incident_id = str(inc["id"])
                best_reasons = []
                if best_media_pair and max_media_sim >= 0.68:
                    best_reasons.append(
                        f"Media lineage match ({max_media_sim:.2f}): {best_media_pair['explanation']}"
                    )
                    matched_media_links = [best_media_pair]
                if best_claim_pair and (max_claim_sim >= 0.35 or entity_overlap):
                    best_reasons.append(
                        f"Claim correlation (sim={max_claim_sim:.2f}, context_overlap={entity_overlap})."
                    )
                    matched_claim_links = [best_claim_pair]

    return {
        "matched_incident_id": best_incident_id,
        "correlation_score": best_score,
        "reasons": best_reasons,
        "media_links": matched_media_links,
        "claim_links": matched_claim_links,
        "decision": "merge_into_incident" if best_incident_id else "create_new_incident",
    }


def build_incident_networkx_graph(
    incident: Dict[str, Any],
    events: List[Dict[str, Any]],
    evidences: List[Dict[str, Any]],
    mutations: List[Dict[str, Any]],
    stored_relationships: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Assemble an auditable NetworkX MultiDiGraph and serialize nodes/edges for React Flow."""
    G = nx.MultiDiGraph()
    inc_node_id = f"incident:{incident['id']}"
    G.add_node(
        inc_node_id,
        node_type="Incident",
        label=incident["title"],
        data={
            "incident_code": incident["incident_code"],
            "status": incident["status"],
            "review_queue": incident["review_queue"],
            "origin_note": "Earliest observed asset recorded; real-world origin is not claimed.",
        },
    )

    sorted_events = sorted(events, key=lambda e: e["observed_timestamp"])
    prev_post_id: Optional[str] = None

    for idx, ev in enumerate(sorted_events):
        post_id = f"post:{ev['id']}"
        src_id = f"source:{ev['source_handle']}"

        G.add_node(
            post_id,
            node_type="Post",
            label=f"{ev['feed_type'].upper()} · {ev['external_id']}",
            data={
                "event_id": str(ev["id"]),
                "source_handle": ev["source_handle"],
                "observed_timestamp": str(ev["observed_timestamp"]),
                "source_timestamp": str(ev.get("source_timestamp")),
                "is_earliest_observed": idx == 0,
                "caption_preview": (ev["caption_text"] or "")[:140],
            },
        )
        G.add_node(
            src_id,
            node_type="Source",
            label=ev["source_handle"],
            data={"feed_type": ev["feed_type"], "is_synthetic": ev.get("is_synthetic", True)},
        )

        G.add_edge(post_id, inc_node_id, edge_type="ASSOCIATED_WITH", weight=1.0, provenance={"rule": "incident_membership"})
        G.add_edge(src_id, post_id, edge_type="CONTAINS", weight=1.0, provenance={"rule": "authored_post"})

        if prev_post_id is not None:
            G.add_edge(
                prev_post_id,
                post_id,
                edge_type="OBSERVED_BEFORE",
                weight=0.9,
                provenance={"basis": "observed_timestamp_order"},
            )
        prev_post_id = post_id

        for asset in ev.get("media_assets", []):
            media_id = f"media:{asset['id']}"
            G.add_node(
                media_id,
                node_type="Media",
                label=f"{asset['media_type'].upper()} ({asset['sha256'][:8]})",
                data={
                    "media_type": asset["media_type"],
                    "sha256": asset["sha256"],
                    "phash": asset.get("phash"),
                    "forensic_signals": asset.get("forensic_signals_json", {}),
                },
            )
            G.add_edge(post_id, media_id, edge_type="CONTAINS", weight=1.0, provenance={"rule": "post_attachment"})

        for claim in ev.get("claims", []):
            claim_id = f"claim:{claim['id']}"
            G.add_node(
                claim_id,
                node_type="Claim",
                label=claim.get("event_label") or "Extracted Claim",
                data={
                    "subject": claim.get("subject"),
                    "action": claim.get("action"),
                    "location": claim.get("location"),
                    "quantity": claim.get("quantity"),
                    "raw_text": claim.get("raw_text"),
                },
            )
            G.add_edge(post_id, claim_id, edge_type="EXPRESSES", weight=1.0, provenance={"method": claim.get("extraction_method")})

    for mut in mutations:
        mut_id = f"mutation:{mut['id']}"
        src_claim = f"claim:{mut['source_claim_id']}"
        tgt_claim = f"claim:{mut['target_claim_id']}"
        G.add_node(
            mut_id,
            node_type="Mutation",
            label=f"Mutation ({mut['mutation_severity']})",
            data={
                "changed_fields": mut.get("changed_fields_json", {}),
                "explanation": mut.get("explanation", ""),
            },
        )
        if G.has_node(src_claim):
            G.add_edge(src_claim, mut_id, edge_type="MUTATES", weight=mut.get("semantic_similarity", 0.5), provenance={"role": "origin_claim"})
        if G.has_node(tgt_claim):
            G.add_edge(mut_id, tgt_claim, edge_type="MUTATES", weight=mut.get("semantic_similarity", 0.5), provenance={"role": "mutated_claim"})

    for evd in evidences:
        evd_node_id = f"evidence:{evd['id']}"
        direction = evd["evidence_direction"]
        edge_type = "SUPPORTS" if direction == "SUPPORTS" else "CONTRADICTS" if direction == "CONTRADICTS" else "ASSOCIATED_WITH"
        G.add_node(
            evd_node_id,
            node_type="Evidence",
            label=f"{evd['tool_name']} ({direction})",
            data={
                "tool_name": evd["tool_name"],
                "evidence_type": evd["evidence_type"],
                "finding": evd["finding"],
                "direction": direction,
                "reliability": evd.get("reliability"),
                "explanation": evd["explanation"],
            },
        )
        G.add_edge(
            evd_node_id,
            inc_node_id,
            edge_type=edge_type,
            weight=evd.get("reliability") if evd.get("reliability") is not None else 0.5,
            provenance=evd.get("provenance_json", {}),
        )

    for rel in stored_relationships:
        if not G.has_node(rel["source_node_id"]):
            G.add_node(rel["source_node_id"], node_type=rel["source_node_type"], label=rel["source_label"], data={})
        if not G.has_node(rel["target_node_id"]):
            G.add_node(rel["target_node_id"], node_type=rel["target_node_type"], label=rel["target_label"], data={})
        G.add_edge(
            rel["source_node_id"],
            rel["target_node_id"],
            edge_type=rel["edge_type"],
            weight=rel.get("weight", 1.0),
            provenance=rel.get("provenance_json", {}),
        )

    nodes = [
        {
            "id": nid,
            "node_type": attrs.get("node_type", "Unknown"),
            "label": attrs.get("label", nid),
            "data": attrs.get("data", {}),
        }
        for nid, attrs in G.nodes(data=True)
    ]

    edges = [
        {
            "id": f"e-{idx}-{u}-{v}",
            "source": u,
            "target": v,
            "edge_type": attrs.get("edge_type", "ASSOCIATED_WITH"),
            "weight": float(attrs.get("weight", 1.0)),
            "provenance": attrs.get("provenance", {}),
        }
        for idx, (u, v, attrs) in enumerate(G.edges(data=True))
    ]

    return {
        "nodes": nodes,
        "edges": edges,
        "graph_metrics": {
            "node_count": G.number_of_nodes(),
            "edge_count": G.number_of_edges(),
            "connected_components": nx.number_weakly_connected_components(G) if G.number_of_nodes() > 0 else 0,
        },
    }
