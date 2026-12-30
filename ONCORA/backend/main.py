from __future__ import annotations

import csv
import io
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent.parent
ARTIFACTS_ROOT = PROJECT_ROOT / "oncora_final_artifacts"

REQUIRED_FILES = [
    "metrics_summary.json",
    "km_risk_groups.json",
    "shap_top25_features.csv",
    "adversarial_top_shift.csv",
    "schema_inventory.json",
    "submission.csv",
]


def resolve_artifacts_dir() -> Path:
    """Locate the directory containing the exported Colab artifacts.

    Handles both flat extraction (`oncora_final_artifacts/`) and nested zip
    extraction (`oncora_final_artifacts/oncora_artifacts/` or
    `oncora_final_artifacts/content/oncora_artifacts/`).
    """
    candidates = [
        ARTIFACTS_ROOT,
        ARTIFACTS_ROOT / "oncora_artifacts",
        ARTIFACTS_ROOT / "content" / "oncora_artifacts",
    ]
    for candidate in candidates:
        if candidate.is_dir() and (candidate / "metrics_summary.json").is_file():
            return candidate

    if ARTIFACTS_ROOT.is_dir():
        for match in ARTIFACTS_ROOT.rglob("metrics_summary.json"):
            return match.parent

    return ARTIFACTS_ROOT


ARTIFACTS_DIR = resolve_artifacts_dir()

app = FastAPI(
    title="ONCORA — Clinical Progression Intelligence API",
    description=(
        "Research API serving verified out-of-fold survival analysis, SHAP "
        "explainability, adversarial domain-shift audit, and test-cohort risk "
        "stratification artifacts for the Novartis breast cancer benchmark."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _artifact_path(filename: str) -> Path:
    path = ARTIFACTS_DIR / filename
    if not path.is_file():
        raise HTTPException(
            status_code=404,
            detail=f"Artifact file not found: {filename} (searched {ARTIFACTS_DIR})",
        )
    return path


def _load_json(filename: str) -> Any:
    path = _artifact_path(filename)
    try:
        with path.open("r", encoding="utf-8") as fh:
            return json.load(fh)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to parse JSON artifact {filename}: {exc}",
        ) from exc


def _compute_median_survival(points: list[dict[str, float]]) -> float | None:
    """Return the earliest day where survival_prob drops to <= 0.50."""
    for pt in points:
        if float(pt["survival_prob"]) <= 0.5:
            return float(pt["timeline"])
    return None


def _prob_at_day(points: list[dict[str, float]], target_day: float) -> float | None:
    """Step-function lookup for survival probability at or before target_day."""
    if not points:
        return None
    if target_day < float(points[0]["timeline"]):
        return 1.0
    last_prob = float(points[0]["survival_prob"])
    for pt in points:
        t = float(pt["timeline"])
        if t <= target_day:
            last_prob = float(pt["survival_prob"])
        else:
            break
    return last_prob


def _assign_risk_tier(percentile: float) -> str:
    if percentile <= 100.0 / 3.0 + 1e-9:
        return "Low Risk"
    if percentile <= 200.0 / 3.0 + 1e-9:
        return "Intermediate Risk"
    return "High Risk"


@app.get("/")
def root() -> dict[str, str]:
    return {"status": "ok", "service": "ONCORA API", "docs": "/docs"}


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    file_status = {
        name: {
            "exists": (ARTIFACTS_DIR / name).is_file(),
            "path": str(ARTIFACTS_DIR / name),
            "size_bytes": (
                (ARTIFACTS_DIR / name).stat().st_size
                if (ARTIFACTS_DIR / name).is_file()
                else 0
            ),
        }
        for name in REQUIRED_FILES
    }
    all_present = all(item["exists"] for item in file_status.values())
    return {
        "status": "ok" if all_present else "degraded",
        "artifacts_dir": str(ARTIFACTS_DIR),
        "artifacts_loaded": sum(1 for item in file_status.values() if item["exists"]),
        "artifacts_expected": len(REQUIRED_FILES),
        "files": file_status,
    }


@app.get("/api/metrics")
def get_metrics() -> dict[str, Any]:
    raw = _load_json("metrics_summary.json")
    models_dict: dict[str, float] = raw.get("models", {})
    leaderboard = sorted(
        [
            {
                "name": name,
                "c_index": float(score),
                "is_ensemble": "ensemble" in name.lower(),
            }
            for name, score in models_dict.items()
        ],
        key=lambda item: item["c_index"],
        reverse=True,
    )
    single_models = [item for item in leaderboard if not item["is_ensemble"]]
    best_ensemble = next((item for item in leaderboard if item["is_ensemble"]), None)
    best_single = single_models[0] if single_models else None

    return {
        **raw,
        "leaderboard": leaderboard,
        "best_ensemble": best_ensemble,
        "best_single": best_single,
        "ensemble_gain": (
            round(best_ensemble["c_index"] - best_single["c_index"], 5)
            if best_ensemble and best_single
            else None
        ),
    }


@app.get("/api/survival")
def get_survival() -> dict[str, Any]:
    raw_groups: dict[str, list[dict[str, float]]] = _load_json("km_risk_groups.json")

    group_order = ["Low Risk", "Intermediate Risk", "High Risk"]
    ordered_keys = [k for k in group_order if k in raw_groups] + [
        k for k in raw_groups.keys() if k not in group_order
    ]

    summaries: list[dict[str, Any]] = []
    all_timelines: set[float] = set()
    cleaned_groups: dict[str, list[dict[str, float]]] = {}

    for group_name in ordered_keys:
        pts = sorted(raw_groups[group_name], key=lambda p: float(p["timeline"]))
        cleaned_groups[group_name] = [
            {
                "timeline": float(p["timeline"]),
                "survival_prob": float(p["survival_prob"]),
            }
            for p in pts
        ]
        for p in cleaned_groups[group_name]:
            all_timelines.add(p["timeline"])

        summaries.append(
            {
                "group": group_name,
                "n_points": len(cleaned_groups[group_name]),
                "max_timeline": (
                    cleaned_groups[group_name][-1]["timeline"]
                    if cleaned_groups[group_name]
                    else 0.0
                ),
                "median_survival_days": _compute_median_survival(
                    cleaned_groups[group_name]
                ),
                "pfs_365_days": _prob_at_day(cleaned_groups[group_name], 365.0),
                "pfs_730_days": _prob_at_day(cleaned_groups[group_name], 730.0),
                "pfs_1095_days": _prob_at_day(cleaned_groups[group_name], 1095.0),
                "final_survival_prob": (
                    cleaned_groups[group_name][-1]["survival_prob"]
                    if cleaned_groups[group_name]
                    else None
                ),
            }
        )

    # Merge onto a shared sorted timeline grid for seamless multi-series Recharts step curves.
    sorted_days = sorted(all_timelines)
    series: list[dict[str, float | None]] = []
    pointers = {key: 0 for key in ordered_keys}
    last_val: dict[str, float | None] = {key: 1.0 for key in ordered_keys}
    max_day = {
        key: (cleaned_groups[key][-1]["timeline"] if cleaned_groups[key] else 0.0)
        for key in ordered_keys
    }

    for day in sorted_days:
        row: dict[str, float | None] = {"timeline": day}
        for key in ordered_keys:
            pts = cleaned_groups[key]
            idx = pointers[key]
            while idx < len(pts) and pts[idx]["timeline"] <= day:
                last_val[key] = pts[idx]["survival_prob"]
                idx += 1
            pointers[key] = idx
            row[key] = last_val[key] if day <= max_day[key] else None
        series.append(row)

    metrics = _load_json("metrics_summary.json")
    return {
        "groups": cleaned_groups,
        "group_order": ordered_keys,
        "summaries": summaries,
        "series": series,
        "clinical_stats": metrics.get("clinical_stats", {}),
        "n_train": metrics.get("n_train"),
    }


@app.get("/api/shap")
def get_shap() -> dict[str, Any]:
    path = _artifact_path("shap_top25_features.csv")
    rows: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh)
        for raw_row in reader:
            feature = (raw_row.get("feature") or "").strip()
            val_str = (raw_row.get("mean_abs_shap") or "").strip()
            if not feature or not val_str:
                continue
            rows.append(
                {
                    "feature": feature,
                    "mean_abs_shap": float(val_str),
                }
            )

    rows.sort(key=lambda r: r["mean_abs_shap"], reverse=True)
    max_val = max((r["mean_abs_shap"] for r in rows), default=0.0)
    total_val = sum(r["mean_abs_shap"] for r in rows)

    features = [
        {
            "rank": idx + 1,
            "feature": row["feature"],
            "mean_abs_shap": row["mean_abs_shap"],
            "relative_pct": round((row["mean_abs_shap"] / max_val) * 100.0, 2)
            if max_val > 0
            else 0.0,
            "share_pct": round((row["mean_abs_shap"] / total_val) * 100.0, 2)
            if total_val > 0
            else 0.0,
        }
        for idx, row in enumerate(rows)
    ]

    return {
        "count": len(features),
        "max_shap": max_val,
        "total_top25_shap": total_val,
        "features": features,
    }


@app.get("/api/shift")
def get_shift() -> dict[str, Any]:
    path = _artifact_path("adversarial_top_shift.csv")
    rows: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8", newline="") as fh:
        reader = csv.reader(fh)
        header = next(reader, None)
        if header is None:
            return {"count": 0, "adversarial_auc": None, "features": []}

        for raw_row in reader:
            if len(raw_row) < 2:
                continue
            feature = raw_row[0].strip()
            val_str = raw_row[1].strip()
            if not feature or not val_str:
                continue
            rows.append(
                {
                    "feature": feature,
                    "importance": float(val_str),
                }
            )

    rows.sort(key=lambda r: r["importance"], reverse=True)
    max_val = max((r["importance"] for r in rows), default=0.0)
    total_val = sum(r["importance"] for r in rows)

    metrics = _load_json("metrics_summary.json")
    adversarial_auc = metrics.get("clinical_stats", {}).get("adversarial_auc")

    features = [
        {
            "rank": idx + 1,
            "feature": row["feature"],
            "importance": round(row["importance"], 4),
            "relative_pct": round((row["importance"] / max_val) * 100.0, 2)
            if max_val > 0
            else 0.0,
            "share_pct": round((row["importance"] / total_val) * 100.0, 2)
            if total_val > 0
            else 0.0,
        }
        for idx, row in enumerate(rows)
    ]

    return {
        "count": len(features),
        "adversarial_auc": adversarial_auc,
        "max_importance": max_val,
        "features": features,
    }


@app.get("/api/schema")
def get_schema() -> dict[str, Any]:
    raw = _load_json("schema_inventory.json")
    missing_top20 = raw.get("missing_pct_top20", {})
    missing_features = [
        {
            "feature": feat,
            "missing_frac": float(frac),
            "missing_pct": round(float(frac) * 100.0, 2),
        }
        for feat, frac in sorted(
            missing_top20.items(), key=lambda kv: float(kv[1]), reverse=True
        )
    ]
    return {
        **raw,
        "missing_features": missing_features,
    }


@app.get("/api/patients")
def get_patients(
    search: str | None = Query(default=None, description="Optional USUBJID filter"),
) -> dict[str, Any]:
    path = _artifact_path("submission.csv")
    raw_patients: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            usubjid = (row.get("USUBJID") or "").strip()
            pred_str = (row.get("prediction") or "").strip()
            if not usubjid or not pred_str:
                continue
            raw_patients.append(
                {
                    "usubjid": usubjid,
                    "prediction": float(pred_str),
                }
            )

    n = len(raw_patients)
    if n == 0:
        return {
            "count": 0,
            "tier_counts": {"Low Risk": 0, "Intermediate Risk": 0, "High Risk": 0},
            "min_prediction": None,
            "max_prediction": None,
            "mean_prediction": None,
            "patients": [],
        }

    # Compute average-tie rank ascending (higher prediction = higher risk percentile).
    sorted_preds = sorted(p["prediction"] for p in raw_patients)

    def average_rank(value: float) -> float:
        positions = [idx + 1 for idx, v in enumerate(sorted_preds) if v == value]
        return sum(positions) / len(positions)

    enriched: list[dict[str, Any]] = []
    for p in raw_patients:
        rank_pos = average_rank(p["prediction"])
        raw_percentile = (rank_pos / n) * 100.0
        percentile = round(raw_percentile, 1)
        tier = _assign_risk_tier(raw_percentile)
        enriched.append(
            {
                "usubjid": p["usubjid"],
                "prediction": p["prediction"],
                "rank_position": rank_pos,
                "cohort_size": n,
                "percentile_rank": percentile,
                "risk_tier": tier,
            }
        )

    enriched.sort(key=lambda item: item["prediction"], reverse=True)

    tier_counts = {
        "Low Risk": sum(1 for p in enriched if p["risk_tier"] == "Low Risk"),
        "Intermediate Risk": sum(
            1 for p in enriched if p["risk_tier"] == "Intermediate Risk"
        ),
        "High Risk": sum(1 for p in enriched if p["risk_tier"] == "High Risk"),
    }

    filtered = enriched
    if search:
        needle = search.strip().lower()
        filtered = [p for p in enriched if needle in p["usubjid"].lower()]

    preds = [p["prediction"] for p in enriched]
    return {
        "count": n,
        "filtered_count": len(filtered),
        "tier_counts": tier_counts,
        "min_prediction": min(preds),
        "max_prediction": max(preds),
        "mean_prediction": round(sum(preds) / n, 6),
        "patients": filtered,
    }


def _build_patient_report_pdf(
    patient: dict[str, Any],
    cohort: dict[str, Any],
    metrics: dict[str, Any],
    schema: dict[str, Any],
) -> bytes:
    """Render a crisp 1-page A4 PDF clinical summary brief via ReportLab."""
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import mm
    from reportlab.pdfgen import canvas

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    width, height = A4

    ink = colors.HexColor("#09090B")
    muted = colors.HexColor("#71717A")
    hairline = colors.HexColor("#E4E4E7")
    surface = colors.HexColor("#F7F8FA")
    white = colors.HexColor("#FFFFFF")

    tier_hex = {
        "Low Risk": "#059669",
        "Intermediate Risk": "#D97706",
        "High Risk": "#E11D48",
    }.get(patient["risk_tier"], "#09090B")
    tier_color = colors.HexColor(tier_hex)

    margin = 20 * mm
    content_w = width - 2 * margin
    y = height - 20 * mm

    # Top header bar
    c.setFillColor(ink)
    c.rect(margin, y - 6 * mm, 6 * mm, 6 * mm, stroke=0, fill=1)
    c.setFillColor(white)
    c.setFont("Courier-Bold", 7)
    c.drawCentredString(margin + 3 * mm, y - 4.1 * mm, "BC")

    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 14)
    c.drawString(margin + 9 * mm, y - 4.8 * mm, "Breast Cancer Prediction")

    c.setFillColor(muted)
    c.setFont("Courier", 8)
    ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    c.drawRightString(width - margin, y - 4.2 * mm, f"GENERATED {ts}")

    y -= 10 * mm
    c.setStrokeColor(ink)
    c.setLineWidth(1.2)
    c.line(margin, y, width - margin, y)

    # Document title & eyebrow
    y -= 10 * mm
    c.setFillColor(muted)
    c.setFont("Courier-Bold", 7.5)
    c.drawString(
        margin,
        y,
        "CLINICAL RESEARCH SUMMARY BRIEF  |  NOVARTIS BREAST CANCER BENCHMARK",
    )

    y -= 9 * mm
    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 20)
    c.drawString(margin, y, "Patient Risk Stratification Report")

    # Patient Subject Box
    y -= 10 * mm
    box_h = 34 * mm
    c.setFillColor(surface)
    c.setStrokeColor(hairline)
    c.setLineWidth(0.8)
    c.roundRect(margin, y - box_h, content_w, box_h, 3 * mm, stroke=1, fill=1)

    c.setFillColor(muted)
    c.setFont("Courier-Bold", 7)
    c.drawString(margin + 6 * mm, y - 7 * mm, "SUBJECT IDENTIFIER (USUBJID)")
    c.setFillColor(ink)
    c.setFont("Courier-Bold", 17)
    c.drawString(margin + 6 * mm, y - 15 * mm, str(patient["usubjid"]))

    # Risk Tier Pill
    pill_w = 42 * mm
    pill_h = 8 * mm
    pill_x = width - margin - 6 * mm - pill_w
    pill_y = y - 14.5 * mm
    c.setFillColor(tier_color)
    c.roundRect(pill_x, pill_y, pill_w, pill_h, 4 * mm, stroke=0, fill=1)
    c.setFillColor(white)
    c.setFont("Helvetica-Bold", 9)
    c.drawCentredString(pill_x + pill_w / 2, pill_y + 2.6 * mm, patient["risk_tier"])

    # Divider inside subject box
    c.setStrokeColor(hairline)
    c.setLineWidth(0.6)
    c.line(margin + 6 * mm, y - 19.5 * mm, width - margin - 6 * mm, y - 19.5 * mm)

    rank_val = patient["rank_position"]
    rank_str = (
        f"{int(rank_val)} / {patient['cohort_size']}"
        if float(rank_val).is_integer()
        else f"{rank_val:.1f} / {patient['cohort_size']}"
    )
    cols = [
        ("PREDICTED RISK SCORE", f"{patient['prediction']:.6f}"),
        ("PERCENTILE RANK", f"{patient['percentile_rank']:.1f}th"),
        ("COHORT RANK", rank_str),
        (
            "COHORT RANGE",
            f"{cohort['min_prediction']:.2f} – {cohort['max_prediction']:.2f}",
        ),
    ]
    col_w = (content_w - 12 * mm) / len(cols)
    for idx, (label, val) in enumerate(cols):
        cx = margin + 6 * mm + idx * col_w
        c.setFillColor(muted)
        c.setFont("Courier-Bold", 6.5)
        c.drawString(cx, y - 24.5 * mm, label)
        c.setFillColor(ink)
        c.setFont("Courier-Bold", 11)
        c.drawString(cx, y - 30.2 * mm, val)

    # Visual Percentile Gauge
    y -= box_h + 12 * mm
    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 11)
    c.drawString(margin, y, "Cohort Percentile Position")
    c.setFillColor(muted)
    c.setFont("Courier", 8)
    c.drawRightString(
        width - margin,
        y,
        f"Mean Cohort Score: {cohort['mean_prediction']:.4f}  |  n_test = {cohort['count']}",
    )

    y -= 9 * mm
    track_h = 5 * mm
    third = content_w / 3.0
    c.setFillColor(colors.HexColor("#ECFDF5"))
    c.rect(margin, y, third, track_h, stroke=0, fill=1)
    c.setFillColor(colors.HexColor("#FFFBEB"))
    c.rect(margin + third, y, third, track_h, stroke=0, fill=1)
    c.setFillColor(colors.HexColor("#FFF1F2"))
    c.rect(margin + 2 * third, y, third, track_h, stroke=0, fill=1)

    c.setStrokeColor(hairline)
    c.setLineWidth(0.7)
    c.rect(margin, y, content_w, track_h, stroke=1, fill=0)
    c.line(margin + third, y, margin + third, y + track_h)
    c.line(margin + 2 * third, y, margin + 2 * third, y + track_h)

    pct_ratio = max(0.0, min(1.0, float(patient["percentile_rank"]) / 100.0))
    pin_x = margin + pct_ratio * content_w
    c.setFillColor(tier_color)
    c.setStrokeColor(white)
    c.setLineWidth(1.2)
    c.roundRect(pin_x - 1.5 * mm, y - 1.8 * mm, 3 * mm, track_h + 3.6 * mm, 1.2 * mm, stroke=1, fill=1)

    y -= 5 * mm
    c.setFillColor(muted)
    c.setFont("Courier", 7)
    c.drawString(margin, y, "0th · Low Risk (0-33.3%)")
    c.drawCentredString(margin + content_w / 2, y, "Intermediate Risk (33.3-66.7%)")
    c.drawRightString(width - margin, y, "High Risk (66.7-100%) · 100th")

    # Model Provenance Section
    y -= 13 * mm
    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 11)
    c.drawString(margin, y, "Model Provenance & Out-of-Fold Validation")
    y -= 3 * mm
    c.setStrokeColor(hairline)
    c.setLineWidth(0.8)
    c.line(margin, y, width - margin, y)

    models_dict: dict[str, float] = metrics.get("models", {})
    stats = metrics.get("clinical_stats", {})
    ensemble_score = models_dict.get("Ensemble_5Model_Rank")
    best_single_score = max(
        (v for k, v in models_dict.items() if "ensemble" not in k.lower()),
        default=None,
    )
    chi2 = stats.get("log_rank_chi2")
    pval = stats.get("log_rank_p_value")
    adv_auc = stats.get("adversarial_auc")

    provenance_rows = [
        ("Ensemble Architecture", "5-Model Equal Rank Ensemble (Ensemble_5Model_Rank)"),
        (
            "Out-of-Fold C-index",
            f"{ensemble_score:.5f}  (5-Fold Stratified CV)"
            if ensemble_score is not None
            else "—",
        ),
        (
            "Best Single Estimator C-index",
            f"{best_single_score:.5f}" if best_single_score is not None else "—",
        ),
        (
            "Multivariate Log-Rank Test",
            f"chi2 = {chi2:.4f},  p = {pval:.2e}"
            if chi2 is not None and pval is not None
            else "—",
        ),
        (
            "Adversarial Validation AUC",
            f"{adv_auc:.5f}  (STUDYTYPE=2 train vs 1 & 2 test)"
            if adv_auc is not None
            else "—",
        ),
        (
            "Training Cohort & Features",
            f"n_train = {metrics.get('n_train', '—')},  features = {metrics.get('n_features', '—')},  event rate = {schema.get('event_rate', 0.0) * 100:.2f}%",
        ),
    ]

    row_y = y - 8 * mm
    for label, value in provenance_rows:
        c.setFillColor(muted)
        c.setFont("Helvetica", 8.8)
        c.drawString(margin, row_y, label)
        c.setFillColor(ink)
        c.setFont("Courier-Bold", 8.8)
        c.drawRightString(width - margin, row_y, value)
        row_y -= 2.8 * mm
        c.setStrokeColor(hairline)
        c.setLineWidth(0.4)
        c.line(margin, row_y, width - margin, row_y)
        row_y -= 6.5 * mm

    # Model Leaderboard Snapshot Table
    y = row_y - 4 * mm
    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 11)
    c.drawString(margin, y, "Evaluated Survival Estimators (OOF C-index)")
    y -= 6 * mm

    sorted_models = sorted(models_dict.items(), key=lambda kv: kv[1], reverse=True)
    for m_name, m_score in sorted_models:
        is_ens = "ensemble" in m_name.lower()
        if is_ens:
            c.setFillColor(surface)
            c.rect(margin, y - 2 * mm, content_w, 6.8 * mm, stroke=0, fill=1)
        c.setFillColor(ink)
        c.setFont("Courier-Bold" if is_ens else "Courier", 8.5)
        c.drawString(margin + 3 * mm, y, m_name)
        c.drawRightString(width - margin - 3 * mm, y, f"{float(m_score):.5f}")
        y -= 7.2 * mm

    # Clinical Research Disclaimer Box
    disc_h = 26 * mm
    disc_y = 28 * mm
    c.setFillColor(colors.HexColor("#FFFBEB"))
    c.setStrokeColor(colors.HexColor("#FDE68A"))
    c.setLineWidth(0.9)
    c.roundRect(margin, disc_y, content_w, disc_h, 2.5 * mm, stroke=1, fill=1)

    c.setFillColor(colors.HexColor("#92400E"))
    c.setFont("Helvetica-Bold", 8.5)
    c.drawString(margin + 5 * mm, disc_y + disc_h - 7 * mm, "RESEARCH-ONLY CLINICAL DISCLAIMER")
    c.setFillColor(colors.HexColor("#78350F"))
    c.setFont("Helvetica", 8)
    c.drawString(
        margin + 5 * mm,
        disc_y + disc_h - 13 * mm,
        "This report presents relative, rank-calibrated survival risk estimates generated strictly from verified benchmark artifacts",
    )
    c.drawString(
        margin + 5 * mm,
        disc_y + disc_h - 17.5 * mm,
        "for academic evaluation. Outputs are NOT clinically validated and MUST NOT be used for individual patient diagnosis,",
    )
    c.drawString(
        margin + 5 * mm,
        disc_y + disc_h - 22 * mm,
        "prognosis, or treatment selection. Note the detected train-to-test covariate shift (STUDYTYPE=2 vs STUDYTYPE=1 & 2).",
    )

    # Footer Attribution
    c.setStrokeColor(hairline)
    c.setLineWidth(0.6)
    c.line(margin, 20 * mm, width - margin, 20 * mm)
    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 8)
    c.drawString(margin, 14 * mm, "Breast Cancer Prediction")
    c.setFillColor(muted)
    c.setFont("Helvetica", 7.8)
    c.drawRightString(
        width - margin,
        14 * mm,
        "Aaryan Anand Mudvikar  ·  B.Tech CSE, MIT-ADT University, Pune",
    )

    c.showPage()
    c.save()
    return buf.getvalue()


@app.get("/api/patients/{usubjid}/report")
def get_patient_report(usubjid: str) -> Response:
    """Return a 1-page printable clinical research brief PDF for a real USUBJID."""
    cohort = get_patients(search=None)
    target = next(
        (p for p in cohort["patients"] if p["usubjid"].lower() == usubjid.strip().lower()),
        None,
    )
    if target is None:
        raise HTTPException(
            status_code=404,
            detail=f"Patient USUBJID '{usubjid}' not found in submission.csv",
        )

    metrics = _load_json("metrics_summary.json")
    schema = _load_json("schema_inventory.json")
    pdf_bytes = _build_patient_report_pdf(target, cohort, metrics, schema)

    safe_id = "".join(ch for ch in target["usubjid"] if ch.isalnum() or ch in ("-", "_"))
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'inline; filename="clinical_brief_{safe_id}.pdf"'
        },
    )
