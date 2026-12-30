export function formatCIndex(value: number | null | undefined, digits = 5): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toFixed(digits);
}

export function formatPct(
  value: number | null | undefined,
  digits = 1,
  alreadyPercent = false
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const pct = alreadyPercent ? value : value * 100;
  return `${pct.toFixed(digits)}%`;
}

export function formatPValue(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  if (value === 0) return "< 1e-16";
  if (value < 0.0001) {
    const exp = value.toExponential(2);
    return exp.replace("e-", " × 10⁻").replace("e+", " × 10⁺");
  }
  return value.toFixed(4);
}

export function formatPValuePlain(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  if (value < 0.0001) return value.toExponential(2);
  return value.toFixed(4);
}

export function formatDays(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "Not reached";
  return `${Math.round(value).toLocaleString()} d`;
}

export function formatModelLabel(raw: string): string {
  const labels: Record<string, string> = {
    Ensemble_5Model_Rank: "5-Model Rank Ensemble",
    XGBoost_Cox: "XGBoost Cox",
    XGBoost_Cox_NoShift: "XGBoost Cox (No Shift)",
    RSF: "Random Survival Forest",
    CatBoost_Cox: "CatBoost Cox",
    DeepSurv_PyTorch: "DeepSurv (PyTorch)",
    CoxPH_L2: "CoxPH (L2)",
  };
  return labels[raw] ?? raw.replaceAll("_", " ");
}

export const RISK_COLORS: Record<string, string> = {
  "Low Risk": "#059669",
  "Intermediate Risk": "#D97706",
  "High Risk": "#E11D48",
};
