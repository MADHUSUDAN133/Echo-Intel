"""Benchmark execution and saved measured experiment report endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.api.schemas.api_schemas import BenchmarkRunRequest
from benchmark.runner import get_report_by_id, list_saved_reports, run_benchmark_suite

router = APIRouter(tags=["benchmarks"])


@router.get("/benchmarks/reports")
def get_benchmark_reports():
    return {"reports": list_saved_reports()}


@router.get("/benchmarks/reports/{report_id}")
def get_benchmark_report(report_id: str):
    report = get_report_by_id(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Benchmark report not found")
    return report


@router.post("/benchmarks/run")
def execute_benchmark(req: BenchmarkRunRequest):
    return run_benchmark_suite(
        seed=req.seed,
        include_ablation=req.include_ablation,
        save_report=req.save_report,
    )
