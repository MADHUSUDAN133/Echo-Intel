# ECHOINTEL

**ECHOINTEL — An Autonomous Multimodal Intelligence System for Reconstructing Evolving Deepfake and Disinformation Campaigns**

Built for the **Shaastra 2027 / IIT Madras ISR Innovation Hackathon** using the **MOSAIC** (*Multimodal Origin, Semantic Adaptation and Incident Correlation*) methodology.

---

## Core Research Question

Can an adaptive multimodal investigation system identify relationships between transformed media, detect changes in narratives, and reconstruct evolving disinformation incidents more effectively than conventional item-by-item detection pipelines?

---

## Architecture Overview

1. **MOSAIC Core (`backend/app/mosaic/`)**
   - **Cross-Modal Media Lineage**: Image preprocessing, SHA-256, perceptual hashing (`pHash`), difference hashing (`dHash`), ELA compression variance analysis, selective OpenCV video keyframe sampling, `librosa` acoustic spectral fingerprinting, and FAISS similarity retrieval.
   - **Narrative Mutation Detection**: Structured JSON claim extraction (`subject`, `action`, `location`, `claim_date`, `claim_time`, `quantity`, `event_label`, `source_attribution`) and field-level diff scoring.
   - **Incident Correlation & Reconstruction**: NetworkX auditable incident graph with conservative multi-signal correlation (never merges incidents on a single weak signal) and explicit distinction between earliest observed timestamp and real-world origin.

2. **7-Agent LangGraph Investigation Pipeline (`backend/app/agents/langgraph_pipeline.py`)**
   - `SENTINEL` -> `INVESTIGATION PLANNER` (utility-per-cost selection + budget stopping criteria) -> `MEDIA INVESTIGATOR` / `NARRATIVE INVESTIGATOR` / `CORRELATION INVESTIGATOR` / `COUNTER-EVIDENCE INVESTIGATOR` -> `VERDICT AND PRIORITY AGENT`.

3. **Evidence & Dual-Queue Prioritization (`backend/app/verdict/engine.py`)**
   - Separates **Media Authenticity** from **Claim / Context** assessments.
   - Leaves uncalibrated reliability fields as `null` rather than inventing confidence scores.
   - Routes incidents into **High Evidence Concern** and **High Uncertainty Concern** human review queues.

4. **Frontend Platform (`frontend/`)**
   - **Landing Page (`/`)**: Editorial digital-forensics interface with interactive Hero Investigation Visualization, Problem transformation sequence, 4 custom MOSAIC visualizations, Disinformation Time Machine showcase, Live Platform Preview, Responsible Intelligence, and Evaluation Protocol.
   - **Investigator Workspace (`/console`)**: 9 connected views (Overview, Live Intelligence, Incidents, MOSAIC Evidence Graph via React Flow, Disinformation Time Machine, Investigation Trace, Review Queue, Benchmark, System Health).
   - **Technical Documentation (`/docs`)**.

---

## Quick Start (Local Development)

### 1. Backend (FastAPI + LangGraph + SQLAlchemy)
```powershell
cd backend
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend (React + Vite + TypeScript)
```powershell
cd frontend
npm run dev
```
Open `http://localhost:5173`.

### 3. Docker Compose (PostgreSQL + Backend + Frontend)
```powershell
docker compose up --build
```

---

## Running Tests & Benchmarks

- **Unified Verification Script (Windows)**:
  ```powershell
  .\scripts\run_checks.ps1
  ```
- **Backend Pytest** (`10` unit & integration tests across MOSAIC, verdict safeguards, sandbox ingestion, and dossier export):
  ```powershell
  cd backend
  .\.venv\Scripts\pytest.exe -v
  ```
- **Frontend Vitest & TypeScript Build** (`5` UI tests + `tsc -b && vite build`):
  ```powershell
  cd frontend
  npm test
  npm run build
  ```
- **Dossier Export & Scenario Catalog APIs**:
  - `GET /api/feeds/scenarios`: Lists deterministic synthetic incident families and seeds.
  - `GET /api/incidents/{incident_id}/export`: Exports an auditable JSON bundle (`echointel.dossier.v1`) containing incident detail, timeline provenance, React Flow graph, dual verdicts, and human reviews.
- **Continuous Integration**: `.github/workflows/ci.yml` executes both backend `pytest` and frontend `vitest` + `vite build` on pushes and pull requests to `main`.
- **Live Synthetic Benchmark & Ablation**:
  Trigger via `/console` -> **Benchmark** tab or `POST /api/benchmarks/run`. Reports are saved to `benchmark/reports/`.

---

## Responsible Intelligence & Hackathon Compliance

- Operates strictly on deterministic synthetic feeds (`simulator/generator.py`) and replaceable organizer-sandbox adapters (`OrganizerSandboxAdapter`).
- Does not scrape live social networks or collect real personal data.
- Preserves human investigator sign-off (`accept`, `reject`, `inconclusive`); performs zero automated censorship.
- Never treats missing EXIF/container metadata as proof of manipulation.
