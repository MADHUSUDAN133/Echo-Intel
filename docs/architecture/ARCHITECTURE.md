# ECHOINTEL Architecture & Replaceable Sandbox Integration

## System Data Flow

1. **Ingestion (`backend/app/ingestion/adapters/base.py`)**:
   - `BaseFeedAdapter` defines `poll_events()` and `health_check()`.
   - Included adapters: `SimulatedSocialAdapter`, `SimulatedMessagingAdapter`, `SimulatedVideoAdapter`, and `OrganizerSandboxAdapter`.
2. **Persistence (`backend/app/models/entities.py`)**:
   - Uses UUID primary keys and SQLAlchemy 2.0 `Uuid` + `JSON` types compatible with both PostgreSQL (`postgresql+psycopg`) and local SQLite (`sqlite:///./data/echointel.db`).
   - Alembic migrations live under `backend/migrations/`.
3. **MOSAIC & LangGraph Execution**:
   - `execute_investigation_for_event` runs the compiled 7-node LangGraph workflow and records `MediaAsset`, `Claim`, `ClaimMutation`, `Evidence`, `GraphRelationship`, `InvestigationAction`, and `Verdict` rows atomically.
4. **Hardware Safeguards (RTX 4050 6GB VRAM)**:
   - `HardwareManager` (`backend/app/core/hardware.py`) bounds GPU concurrency (`MAX_GPU_CONCURRENCY=1`), lazy-loads optional local models only when requested, and falls back deterministically to CPU/local algorithms when offline.
5. **Auditable Export & Sandbox Batch Validation**:
   - `OrganizerSandboxAdapter.validate_batch()` validates external JSON events item-by-item while reporting malformed records without failing intact items.
   - `GET /api/incidents/{incident_id}/export` emits a provenance-preserving `echointel.dossier.v1` JSON archive combining timeline observations, claim mutations, graph links, dual verdicts, and human review decisions.
6. **Live Telemetry & Keyboard Controls**:
   - Backend HTTP responses include an `X-Process-Time-Ms` timing header alongside active WebSocket client counts (`live_ws_connections`) in `/api/health` and `/api/metrics`.
   - The landing feature menu supports closing directly with the `Escape` key.
