# Evaluation Protocol & Benchmark Design

- **Family-Grouped Splits**: Synthetic scenarios are grouped by `scenario_family` (`grid_outage`, `port_logistics`, `transit_disruption`, `hard_negative`) to prevent cross-split leakage.
- **Evaluated Systems**:
  1. `single_detector`
  2. `fixed_multimodal`
  3. `fixed_multiagent`
  4. `adaptive_mosaic`
- **Honest Calibration Reporting**: When outputs are discrete rule/evidence verdicts rather than calibrated probabilities, `brier_score` and `expected_calibration_error` are explicitly recorded as `null`.
- **Execution**: Run `POST /api/benchmarks/run` or click **Execute Experiment** in `/console?tab=benchmark`.
