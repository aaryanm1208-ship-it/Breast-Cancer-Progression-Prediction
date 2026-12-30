# Breast Cancer Progression-Free Survival Prediction (ONCORA)

Multi-model survival benchmarking, domain-shift auditing, SHAP explainability, and a local FastAPI + Next.js research platform built on the Novartis Breast Cancer Progression dataset.

> **Preprint (Zenodo):** *Multi-Model Survival Benchmarking, Domain-Shift Auditing, and Reproducible Platform Design for Breast Cancer Progression-Free Survival Prediction* (Published Dec 30, 2026) — verify and paste your exact DOI from the Zenodo Citation box (e.g., `https://doi.org/10.5281/zenodo.25762853`).

---

## Key Highlights

- **Cohort Audit:** 1,146 unique training patients (`STUDYTYPE = 2`), 295 raw columns, 60 all-zero columns removed, 606 progression events (52.88%), 540 right-censored records (47.12%), `PROGRESSDAY` range 100–2,515 days (median 772.5 days).
- **Feature Engineering:** 431 final modeling features (row-level missingness count/fraction, numeric row mean/std, and missingness indicator flags for 5%–95% missing columns).
- **Best OOF Discrimination:** **0.61006** Harrell's C-index (5-Model Equal-Weight Rank Ensemble across 5-fold stratified CV).
- **Risk Stratification:** Equal tertiles (`n = 382` patients per group) separated cleanly in a multivariate log-rank test ($\chi^2 = 52.2855$, $p = 4.429 \times 10^{-12}$).
- **Reproducible Artifacts:** All dashboard metrics, curves, SHAP scores, and patient briefs are served from immutable JSON/CSV files.

---

## 5-Fold Stratified Cross-Validation Results

All seven estimators were evaluated on identical 5-fold splits stratified by `PROGRESS` using Harrell's C-index:

| Rank | Model / Estimator | OOF C-index | Delta vs. Ensemble |
| :---: | :--- | :---: | :---: |
| 1 | **5-Model Rank Ensemble (Equal Weight)** | **0.61006** | Ref |
| 2 | XGBoost-Cox (431 features) | 0.60175 | -0.00831 |
| 3 | Random Survival Forest (RSF) | 0.59903 | -0.01103 |
| 4 | XGBoost-Cox (Drop Top-10 Shift, 421 features) | 0.59884 | -0.01122 |
| 5 | CatBoost-Cox | 0.58897 | -0.02109 |
| 6 | DeepSurv (PyTorch MLP) | 0.58210 | -0.02796 |
| 7 | CoxPH (L2 Baseline, top 40 least-missing features) | 0.55709 | -0.05297 |

### Risk Tertile Separation (Kaplan–Meier)
- **Low Risk:** `n = 382` patients (336 unique event times, up to Day 2,416)
- **Intermediate Risk:** `n = 382` patients (339 unique event times, up to Day 2,490)
- **High Risk:** `n = 382` patients (338 unique event times, up to Day 2,515)
- **Multivariate Log-Rank Test:** $\chi^2 = 52.2855$, $p = 4.429 \times 10^{-12}$

---

## Explainability & Domain-Shift Ablation

- **Top SHAP Drivers** (`shap.TreeExplainer` on Fold 5 XGBoost-Cox): `METALOC4` (mean $\vert{}\text{SHAP}\vert{} = 0.12069$), `fe_num_mean` (`0.06667`), `fe_num_std` (`0.05748`), and `STAGEINITDAY` (`0.04325`).
- **Preliminary Adversarial Validation:** A 5-fold LightGBM classifier separating the 1,146 training rows (`STUDYTYPE = 2`) from the 6 local public test rows (`STUDYTYPE = 1: 3`, `STUDYTYPE = 2: 3`) reached **AUC = 0.99942**. Because the public test file has only 6 rows, this is reported strictly as a preliminary diagnostic rather than conclusive evidence of full population shift.
- **Top Shift Predictors:** `RECSTATUS3` (256.8), `MHHLG_1` (249.0), `MHSOC_1` (157.6), and `STAGEINITDAY` (130.4).

### Feature-Removal Ablation (XGBoost-Cox)

| Feature Subset | Feature Count | OOF C-index | Delta vs. All |
| :--- | :---: | :---: | :---: |
| All engineered features | 431 | 0.60175 | — |
| Drop top-10 shifted features | 421 | 0.59884 | -0.00291 |
| Drop top-15 shifted features | 416 | 0.59328 | -0.00847 |

---

## Methodology Notes & Limitations

- **Preprocessing:** Median imputation and standard scaling were fitted strictly inside each training fold for CoxPH, RSF, and DeepSurv. XGBoost-Cox and CatBoost-Cox handled missing values natively.
- **Early Stopping:** XGBoost-Cox, CatBoost-Cox, and DeepSurv used the validation fold for early stopping / best-epoch checkpointing, so their OOF C-index values may be slightly optimistic compared to nested cross-validation.
- **Scope:** Features come from baseline snapshot tables only. Longitudinal and history tables (`VS`, `ECOG`, `ECG`, `QS1`, `QS2`, `PriorMED`, `PriorRAD`, `PriorSUR`) are not yet merged into the modeling matrix.
- **Clinical Disclaimer:** This repository and web interface are for research and educational benchmarking only and have not been validated for clinical decision-making.

---

## Repository Structure

```text
├── Breast_Cancer_Prediction.pdf          # Zenodo preprint manuscript
├── fig_km_pfs.png                        # Kaplan–Meier survival curves
├── fig_shap_shift.png                    # SHAP & adversarial shift figure
├── ONCORA/
│   ├── backend/
│   │   ├── main.py                       # FastAPI artifact server (port 8000)
│   │   └── requirements.txt
│   └── frontend/                         # Next.js App Router + TypeScript + Tailwind CSS (port 3000)
└── oncora_final_artifacts/
    └── content/oncora_artifacts/
        ├── adversarial_top_shift.csv
        ├── km_risk_groups.json
        ├── metrics_summary.json
        ├── schema_inventory.json
        ├── shap_top25_features.csv
        └── submission.csv


Running Locally (Windows / PowerShell)1. Backend (FastAPI — Port 8000)PowerShellcd ONCORA/backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
2. Frontend (Next.js — Port 3000)PowerShellcd ONCORA/frontend
npm install
npm run dev
Open http://localhost:3000 in your browser.API EndpointsEndpointPurposeGET /api/healthConfirms artifact availability on diskGET /api/metricsmetrics_summary.json (C-index, log-rank, AUC)GET /api/survivalkm_risk_groups.json (step-curve PFS data)GET /api/shapshap_top25_features.csv (sorted SHAP drivers)GET /api/shiftadversarial_top_shift.csv (shift scores)GET /api/schemaschema_inventory.json (audit metadata)GET /api/patientssubmission.csv (tertiles & percentile ranks)GET /api/patients/{id}/reportPrintable 1-page research risk briefAuthorAaryan Anand MudvikarDepartment of Computer Science and Engineering, School of ComputingMIT Art, Design and Technology University, Pune, Maharashtra, IndiaEmail: aaryanm1208@gmail.comGitHub: @aaryanm1208-ship-it


---

### How to save and push it in 2 commands
1. Paste that into `README.md` in VS Code (or edit directly on GitHub).
2. If you save it locally, run:
```powershell
git add README.md
git commit -m "Add comprehensive factual README with benchmarks and Zenodo preprint details"
git push




git add README.md
git commit -m "https://doi.org/10.5281/zenodo.25782863"
git push
