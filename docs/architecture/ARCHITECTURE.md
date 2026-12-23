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
