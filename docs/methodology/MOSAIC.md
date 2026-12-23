# MOSAIC Methodology

**MOSAIC** stands for **Multimodal Origin, Semantic Adaptation and Incident Correlation**.

1. **Cross-Modal Media Lineage**: Combines SHA-256, perceptual hashing (`pHash`), difference hashing (`dHash`), multi-grid luminance/RGB spatial embeddings, Error Level Analysis (ELA), OpenCV selective video keyframe sampling, and `librosa` acoustic spectral fingerprints. Similarity is treated strictly as an investigative signal.
2. **Narrative Mutation Detection**: Extracts structured JSON claims (`subject`, `action`, `location`, `claim_date`, `claim_time`, `quantity`, `event_label`, `source_attribution`) and quantifies field-level shifts across versions.
3. **Adaptive Evidence Investigation**: A utility-per-cost planner selects the next informative forensic tool within explicit step and cost budgets instead of blindly running every detector.
4. **Incident Reconstruction**: Builds a typed NetworkX MultiDiGraph (`Post`, `Media`, `Claim`, `Source`, `Evidence`, `Incident`, `Mutation`) using conservative multi-signal thresholds so unrelated hard-negative items do not falsely merge.
