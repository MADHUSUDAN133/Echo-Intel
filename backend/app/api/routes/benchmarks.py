"""Benchmark execution and saved measured experiment report endpoints."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.schemas.api_schemas import BenchmarkRunRequest
from benchmark.runner import list_saved_reports, run_benchmark_suite

router = APIRouter(tags=["benchmarks"])


@router.get("/benchmarks/reports")
def get_benchmark_reports():
    return {"reports": list_saved_reports()}


@router.post("/benchmarks/run")
def execute_benchmark(req: BenchmarkRunRequest):
    return run_benchmark_suite(
        seed=req.seed,
        include_ablation=req.include_ablation,
        save_report=req.save_report,
    )
