"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  FileSpreadsheet,
  Layers,
  Server,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { ErrorState } from "@/components/ErrorState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { api } from "@/lib/api";
import { formatCIndex, formatModelLabel, formatPValue } from "@/lib/format";
import type { MetricsResponse, SchemaResponse } from "@/lib/types";

type StageId =
  | "raw"
  | "audit"
  | "features"
  | "ensemble"
  | "calibration"
  | "serving";

interface StageMeta {
  id: StageId;
  index: string;
  title: string;
  subtitle: string;
  icon: typeof FileSpreadsheet;
}

const STAGES: StageMeta[] = [
  {
    id: "raw",
    index: "01",
    title: "Raw CSVs",
    subtitle: "Novartis trial exports",
    icon: FileSpreadsheet,
  },
  {
    id: "audit",
    index: "02",
    title: "Schema & Shift Audit",
    subtitle: "Missingness & drift check",
    icon: ShieldCheck,
  },
  {
    id: "features",
    index: "03",
    title: "Feature Engineering",
    subtitle: "Numeric & sparsity signals",
    icon: SlidersHorizontal,
  },
  {
    id: "ensemble",
    index: "04",
    title: "5-Model Survival Ensemble",
    subtitle: "OOF hazard estimators",
    icon: Layers,
  },
  {
    id: "calibration",
    index: "05",
    title: "Rank Calibration",
    subtitle: "Blending & KM tertiles",
    icon: BarChart3,
  },
  {
    id: "serving",
    index: "06",
    title: "FastAPI & Next.js",
    subtitle: "Live artifact interface",
    icon: Server,
  },
];

export default function ArchitecturePage() {
  const [schema, setSchema] = useState<SchemaResponse | null>(null);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeStage, setActiveStage] = useState<StageId>("ensemble");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, m] = await Promise.all([api.schema(), api.metrics()]);
      setSchema(s);
      setMetrics(m);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            Modular Pipeline · Building Blocks, Not Black Boxes
          </p>
          <h1 className="mt-1.5 text-[28px] font-bold tracking-[-0.03em] text-[#09090B] sm:text-[32px]">
            System Architecture
          </h1>
        </div>
        <p className="text-[12px] text-[#71717A]">
          Click any stage block below to inspect its verified artifact metrics.
        </p>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : error || !schema || !metrics ? (
        <ErrorState
          message={error ?? "Missing schema or metrics data"}
          onRetry={loadData}
        />
      ) : (
        <>
          {/* Interactive Modular Block Diagram */}
          <section className="rounded-xl border border-[#E4E4E7] bg-white p-6">
            <div className="overflow-x-auto pb-2">
              <div className="flex min-w-[1000px] items-stretch gap-2">
                {STAGES.map((stage, idx) => {
                  const Icon = stage.icon;
                  const isActive = activeStage === stage.id;
                  return (
                    <div key={stage.id} className="flex flex-1 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveStage(stage.id)}
                        className={`group flex h-full flex-1 flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                          isActive
                            ? "border-[#09090B] bg-[#09090B] text-white"
                            : "border-[#E4E4E7] bg-[#F7F8FA] text-[#09090B] hover:border-[#09090B]/40 hover:bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`font-mono text-[10px] font-semibold tabular-nums ${
                              isActive ? "text-zinc-400" : "text-[#71717A]"
                            }`}
                          >
                            {stage.index}
                          </span>
                          <Icon
                            className={`h-4 w-4 ${
                              isActive ? "text-white" : "text-[#71717A] group-hover:text-[#09090B]"
                            }`}
                            strokeWidth={1.75}
                          />
                        </div>
                        <div className="mt-5">
                          <p className="text-[13px] font-semibold leading-snug tracking-[-0.01em]">
                            {stage.title}
                          </p>
                          <p
                            className={`mt-1 text-[11px] leading-snug ${
                              isActive ? "text-zinc-300" : "text-[#71717A]"
                            }`}
                          >
                            {stage.subtitle}
                          </p>
                        </div>
                      </button>

                      {idx < STAGES.length - 1 ? (
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#A1A1AA]" />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Inspectable Stage Detail Panel */}
            <div className="mt-6 border-t border-[#E4E4E7] pt-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStage}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                >
                  {activeStage === "raw" ? (
                    <StageDetail
                      label="Stage 01 · Raw CSVs"
                      title="Novartis Breast Cancer Clinical Tables"
                      description="Verified input shapes and target definitions parsed directly from schema_inventory.json."
                      stats={[
                        {
                          label: "Training Shape",
                          value: `${schema.train_shape[0].toLocaleString()} × ${schema.train_shape[1]}`,
                        },
                        {
                          label: "Test Shape",
                          value: `${schema.test_shape[0].toLocaleString()} × ${schema.test_shape[1]}`,
                        },
                        { label: "Subject ID", value: schema.id_col },
                        { label: "Time / Event", value: `${schema.time_col} / ${schema.event_col}` },
                        {
                          label: "Event Rate",
                          value: `${(schema.event_rate * 100).toFixed(2)}%`,
                        },
                        {
                          label: "Submission Columns",
                          value: schema.sample_sub_columns.join(", "),
                        },
                      ]}
                    />
                  ) : null}

                  {activeStage === "audit" ? (
                    <div className="space-y-6">
                      <StageDetail
                        label="Stage 02 · Schema & Shift Audit"
                        title="Missingness, Zero-Variance & Adversarial Drift Check"
                        description="Audits column sparsity, constant fields, and covariate shift between STUDYTYPE=2 (Train) and STUDYTYPE=1 & 2 (Test)."
                        stats={[
                          {
                            label: "Adversarial AUC",
                            value: formatCIndex(
                              metrics.clinical_stats.adversarial_auc
                            ),
                          },
                          {
                            label: "Common Numeric",
                            value: String(schema.common_numeric_count),
                          },
                          {
                            label: "Common Categorical",
                            value: String(schema.common_categorical_count),
                          },
                          {
                            label: "All-Zero in Train",
                            value: String(schema.all_zero_in_train_count),
                          },
                          {
                            label: "High Missing (>50%)",
                            value: String(schema.high_missing_gt50_count),
                          },
                        ]}
                      />
                      <div>
                        <p className="mb-3 font-mono text-[10px] font-semibold tracking-[0.06em] text-[#71717A] uppercase">
                          Top 20 Missingness Profile (missing_pct_top20)
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                          {schema.missing_features.map((f) => (
                            <div
                              key={f.feature}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E4E7] bg-[#F7F8FA] px-3 py-2"
                            >
                              <span className="font-mono text-[11px] font-medium text-[#09090B]">
                                {f.feature}
                              </span>
                              <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                                {f.missing_pct.toFixed(1)}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {activeStage === "features" ? (
                    <StageDetail
                      label="Stage 03 · Feature Engineering"
                      title="Clinical Matrix Expansion"
                      description="Transforms common numeric trial columns into the final modeling matrix served to survival estimators (including row-wise summary and missingness indicators seen in SHAP)."
                      stats={[
                        {
                          label: "Input Numeric Columns",
                          value: String(schema.common_numeric_count),
                        },
                        {
                          label: "Final Feature Count",
                          value: String(metrics.n_features),
                        },
                        {
                          label: "Net Added Features",
                          value: `+${metrics.n_features - schema.common_numeric_count}`,
                        },
                        {
                          label: "Training Patients",
                          value: metrics.n_train.toLocaleString(),
                        },
                      ]}
                    />
                  ) : null}

                  {activeStage === "ensemble" ? (
                    <div className="space-y-5">
                      <StageDetail
                        label="Stage 04 · 5-Model Survival Ensemble"
                        title="Diverse Survival Learners & Out-of-Fold Evaluation"
                        description="Combines linear, gradient-boosted, random survival forest, and neural PyTorch survival models evaluated with 5-fold stratified cross-validation."
                        stats={[
                          {
                            label: "Best Ensemble",
                            value: formatCIndex(metrics.best_ensemble?.c_index),
                          },
                          {
                            label: "Best Single Model",
                            value: formatCIndex(metrics.best_single?.c_index),
                          },
                          {
                            label: "Ensemble Gain",
                            value:
                              metrics.ensemble_gain !== null
                                ? `+${metrics.ensemble_gain.toFixed(5)}`
                                : "—",
                          },
                          {
                            label: "Tracked Runs",
                            value: String(metrics.leaderboard.length),
                          },
                        ]}
                      />
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        {metrics.leaderboard.map((m) => (
                          <div
                            key={m.name}
                            className={`rounded-lg border px-3.5 py-2.5 ${
                              m.is_ensemble
                                ? "border-[#09090B] bg-[#09090B] text-white"
                                : "border-[#E4E4E7] bg-[#F7F8FA] text-[#09090B]"
                            }`}
                          >
                            <p className="text-[12px] font-medium truncate">
                              {formatModelLabel(m.name)}
                            </p>
                            <p
                              className={`mt-1 font-mono text-[13px] font-semibold tabular-nums ${
                                m.is_ensemble ? "text-white" : "text-[#09090B]"
                              }`}
                            >
                              {m.c_index.toFixed(5)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {activeStage === "calibration" ? (
                    <StageDetail
                      label="Stage 05 · Rank Calibration"
                      title="Percentile Blending & Risk Tertile Stratification"
                      description="Normalizes heterogeneous survival risk outputs via rank calibration and validates separation across Low, Intermediate, and High risk tertiles using the multivariate log-rank test."
                      stats={[
                        {
                          label: "Ensemble C-index",
                          value: formatCIndex(metrics.best_ensemble?.c_index),
                        },
                        {
                          label: "Log-Rank χ²",
                          value: metrics.clinical_stats.log_rank_chi2.toFixed(4),
                        },
                        {
                          label: "Log-Rank p-value",
                          value: formatPValue(
                            metrics.clinical_stats.log_rank_p_value
                          ),
                        },
                        {
                          label: "Test Predictions",
                          value: `${metrics.n_test} subjects`,
                        },
                      ]}
                    />
                  ) : null}

                  {activeStage === "serving" ? (
                    <StageDetail
                      label="Stage 06 · FastAPI & Next.js"
                      title="Live Artifact API & Interactive Web Interface"
                      description="All charts, KPIs, SHAP attributions, and test patient lookups fetch dynamically from FastAPI endpoints backed directly by exported artifact files — zero hardcoded scores."
                      stats={[
                        { label: "Backend API", value: "http://127.0.0.1:8000" },
                        { label: "Endpoints", value: "7 REST routes (/api/*)" },
                        { label: "Artifacts Loaded", value: "6 verified files" },
                        { label: "Frontend Stack", value: "Next.js · TS · Recharts" },
                      ]}
                    />
                  ) : null}
                </motion.div>
              </AnimatePresence>
            </div>
          </section>

          {/* Compact Attribution Band */}
          <section className="flex flex-col gap-2 rounded-xl border border-[#E4E4E7] bg-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#71717A] uppercase">
                Principal Researcher
              </p>
              <p className="mt-1 text-[14px] font-semibold text-[#09090B]">
                Aaryan Anand Mudvikar · B.Tech CSE, MIT-ADT University, Pune
              </p>
            </div>
            <p className="font-mono text-[11px] text-[#71717A]">
              Novartis Breast Cancer Benchmark · Research Prototype
            </p>
          </section>
        </>
      )}
    </div>
  );
}

function StageDetail({
  label,
  title,
  description,
  stats,
}: {
  label: string;
  title: string;
  description: string;
  stats: Array<{ label: string; value: string }>;
}) {
  return (
    <div className="space-y-5">
      <div>
        <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#71717A] uppercase">
          {label}
        </p>
        <h2 className="mt-1 text-[18px] font-semibold tracking-[-0.02em] text-[#09090B]">
          {title}
        </h2>
        <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-[#71717A]">
          {description}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#E4E4E7] sm:grid-cols-3 lg:grid-cols-6">
        {stats.map((st) => (
          <div key={st.label} className="bg-white p-4">
            <p className="font-mono text-[10px] tracking-[0.04em] text-[#71717A] uppercase">
              {st.label}
            </p>
            <p className="mt-1.5 font-mono text-[13px] font-semibold text-[#09090B] tabular-nums break-words">
              {st.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
