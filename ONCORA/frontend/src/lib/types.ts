export type RiskTier = "Low Risk" | "Intermediate Risk" | "High Risk";

export interface HealthResponse {
  status: string;
  artifacts_dir: string;
  artifacts_loaded: number;
  artifacts_expected: number;
  files: Record<
    string,
    {
      exists: boolean;
      path: string;
      size_bytes: number;
    }
  >;
}

export interface ModelEntry {
  name: string;
  c_index: number;
  is_ensemble: boolean;
}

export interface ClinicalStats {
  log_rank_chi2: number;
  log_rank_p_value: number;
  adversarial_auc: number;
}

export interface MetricsResponse {
  models: Record<string, number>;
  clinical_stats: ClinicalStats;
  n_train: number;
  n_test: number;
  n_features: number;
  leaderboard: ModelEntry[];
  best_ensemble: ModelEntry | null;
  best_single: ModelEntry | null;
  ensemble_gain: number | null;
}

export interface SurvivalPoint {
  timeline: number;
  survival_prob: number;
}

export interface SurvivalGroupSummary {
  group: string;
  n_points: number;
  max_timeline: number;
  median_survival_days: number | null;
  pfs_365_days: number | null;
  pfs_730_days: number | null;
  pfs_1095_days: number | null;
  final_survival_prob: number | null;
}

export interface SurvivalSeriesRow {
  timeline: number;
  [group: string]: number | null;
}

export interface SurvivalResponse {
  groups: Record<string, SurvivalPoint[]>;
  group_order: string[];
  summaries: SurvivalGroupSummary[];
  series: SurvivalSeriesRow[];
  clinical_stats: ClinicalStats;
  n_train: number | null;
}

export interface ShapFeature {
  rank: number;
  feature: string;
  mean_abs_shap: number;
  relative_pct: number;
  share_pct: number;
}

export interface ShapResponse {
  count: number;
  max_shap: number;
  total_top25_shap: number;
  features: ShapFeature[];
}

export interface ShiftFeature {
  rank: number;
  feature: string;
  importance: number;
  relative_pct: number;
  share_pct: number;
}

export interface ShiftResponse {
  count: number;
  adversarial_auc: number | null;
  max_importance: number;
  features: ShiftFeature[];
}

export interface MissingFeatureEntry {
  feature: string;
  missing_frac: number;
  missing_pct: number;
}

export interface SchemaResponse {
  train_shape: [number, number];
  test_shape: [number, number];
  sample_sub_columns: string[];
  id_col: string;
  time_col: string;
  event_col: string;
  event_rate: number;
  common_numeric_count: number;
  common_categorical_count: number;
  all_zero_in_train_count: number;
  high_missing_gt50_count: number;
  missing_pct_top20: Record<string, number>;
  missing_features: MissingFeatureEntry[];
}

export interface PatientRecord {
  usubjid: string;
  prediction: number;
  rank_position: number;
  cohort_size: number;
  percentile_rank: number;
  risk_tier: RiskTier;
}

export interface PatientsResponse {
  count: number;
  filtered_count: number;
  tier_counts: Record<RiskTier, number>;
  min_prediction: number | null;
  max_prediction: number | null;
  mean_prediction: number | null;
  patients: PatientRecord[];
}
