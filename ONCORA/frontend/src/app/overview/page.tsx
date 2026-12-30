"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { ErrorState } from "@/components/ErrorState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { api } from "@/lib/api";
import { formatModelLabel, formatPValue } from "@/lib/format";
import type { MetricsResponse, SchemaResponse } from "@/lib/types";

type SortMode = "score" | "name";

export default function OverviewPage() {
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [schema, setSchema] = useState<SchemaResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sortMode, setSortMode] = useState<SortMode>("score");
  const [hoveredModel, setHoveredModel] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, s] = await Promise.all([api.metrics(), api.schema()]);
      setMetrics(m);
      setSchema(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const sortedModels = useMemo(() => {
    if (!metrics) return [];
    const list = [...metrics.leaderboard];
    if (sortMode === "name") {
      list.sort((a, b) =>
        formatModelLabel(a.name).localeCompare(formatModelLabel(b.name))
      );
    } else {
      list.sort((a, b) => b.c_index - a.c_index);
    }
    return list;
  }, [metrics, sortMode]);

  const scaleMin = 0.5;
  const scaleMax = useMemo(() => {
    if (!sortedModels.length) return 0.65;
    const max = Math.max(...sortedModels.map((m) => m.c_index));
    return Math.ceil((max + 0.015) * 100) / 100;
  }, [sortedModels]);

  return (
    <div className="space-y-8">
      {/* Editorial Section Label */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            Out-of-Fold Benchmark · Novartis Breast Cancer Dataset
          </p>
          <h1 className="mt-1.5 text-[28px] font-bold tracking-[-0.03em] text-[#09090B] sm:text-[32px]">
            Survival Discrimination &amp; Risk Proof
          </h1>
        </div>
        <Link
          href="/survival"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3.5 py-2 text-[12px] font-medium text-[#09090B] transition-all hover:-translate-y-0.5 hover:border-[#09090B]"
        >
          Inspect Kaplan-Meier Curves
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {loading ? (
        <LoadingSkeleton variant="overview" />
      ) : error || !metrics || !schema ? (
        <ErrorState message={error ?? "Missing metrics data"} onRetry={loadData} />
      ) : (
        <>
          {/* Asymmetric Proof-First Hero */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-7 lg:col-span-5">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[11px] font-medium tracking-[0.05em] text-[#71717A] uppercase">
                  Best Ensemble C-index
                </span>
                {metrics.ensemble_gain !== null ? (
                  <span className="rounded-full border border-[#E4E4E7] bg-[#F7F8FA] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#09090B] tabular-nums">
                    +{metrics.ensemble_gain.toFixed(5)} vs single
                  </span>
                ) : null}
              </div>

              <div className="my-5">
                <div className="text-[48px] leading-none font-semibold tracking-[-0.04em] text-[#09090B]">
                  <AnimatedNumber
                    value={metrics.best_ensemble?.c_index ?? 0}
                    decimals={5}
                  />
                </div>
                <p className="mt-3 max-w-md text-[13px] leading-relaxed text-[#71717A]">
                  Rank-calibrated{" "}
                  <span className="font-mono text-[#09090B]">
                    {metrics.best_ensemble?.name ?? "Ensemble"}
                  </span>{" "}
                  evaluated with 5-fold stratified cross-validation across{" "}
                  <span className="font-mono text-[#09090B] tabular-nums">
                    {metrics.n_features}
                  </span>{" "}
                  clinical features.
                </p>
              </div>

              <div className="flex items-center gap-4 border-t border-[#E4E4E7] pt-3.5 text-[11px] text-[#71717A]">
                <span>Random baseline</span>
                <span className="font-mono text-[#09090B] tabular-nums">
                  0.50000
                </span>
                <span className="ml-auto font-mono text-[#09090B] tabular-nums">
                  {metrics.leaderboard.length} estimators evaluated
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#E4E4E7] sm:grid-cols-3 lg:col-span-7">
              <div className="flex flex-col justify-between bg-white p-6">
                <span className="font-mono text-[10px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
                  Best Single Model
                </span>
                <div className="my-4">
                  <p className="text-[28px] leading-none font-semibold tracking-[-0.03em] text-[#09090B]">
                    <AnimatedNumber
                      value={metrics.best_single?.c_index ?? 0}
                      decimals={5}
                    />
                  </p>
                  <p className="mt-2 text-[12px] font-medium text-[#09090B]">
                    {metrics.best_single
                      ? formatModelLabel(metrics.best_single.name)
                      : "—"}
                  </p>
                </div>
                <p className="font-mono text-[10px] text-[#71717A]">
                  {metrics.best_single?.name ?? ""}
                </p>
              </div>

              <div className="flex flex-col justify-between bg-white p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
                    Adversarial AUC
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" />
                </div>
                <div className="my-4">
                  <p className="text-[28px] leading-none font-semibold tracking-[-0.03em] text-[#09090B]">
                    <AnimatedNumber
                      value={metrics.clinical_stats.adversarial_auc}
                      decimals={5}
                    />
                  </p>
                  <p className="mt-2 text-[12px] font-medium text-[#B45309]">
                    Domain shift detected
                  </p>
                </div>
                <Link
                  href="/explainability"
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-[#71717A] hover:text-[#09090B]"
                >
                  Inspect Shift Audit
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>

              <div className="flex flex-col justify-between bg-white p-6">
                <span className="font-mono text-[10px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
                  Cohort &amp; Events
                </span>
                <div className="my-4">
                  <p className="text-[28px] leading-none font-semibold tracking-[-0.03em] text-[#09090B]">
                    <AnimatedNumber value={metrics.n_train} useGrouping />
                  </p>
                  <p className="mt-2 text-[12px] font-medium text-[#09090B]">
                    <span className="font-mono tabular-nums">
                      {(schema.event_rate * 100).toFixed(1)}%
                    </span>{" "}
                    progressed
                  </p>
                </div>
                <p className="font-mono text-[10px] text-[#71717A] tabular-nums">
                  n_test={metrics.n_test} · {schema.event_col}
                </p>
              </div>
            </div>
          </section>

          {/* Full-width Interactive Model Leaderboard */}
          <section className="rounded-xl border border-[#E4E4E7] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E4E7] px-6 py-5">
              <div>
                <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#09090B]">
                  Model Leaderboard
                </h2>
                <p className="mt-0.5 text-[12px] text-[#71717A]">
                  Harrell&apos;s concordance index across all verified models in{" "}
                  <span className="font-mono text-[#09090B]">
                    metrics_summary.json
                  </span>
                  . Axis starts at{" "}
                  <span className="font-mono tabular-nums">
                    {scaleMin.toFixed(2)}
                  </span>{" "}
                  (random chance).
                </p>
              </div>

              <div className="inline-flex items-center rounded-lg border border-[#E4E4E7] bg-[#F7F8FA] p-1">
                {(["score", "name"] as SortMode[]).map((mode) => {
                  const active = sortMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setSortMode(mode)}
                      className={`relative rounded-md px-3 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? "text-[#09090B]"
                          : "text-[#71717A] hover:text-[#09090B]"
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="leaderboard-sort-pill"
                          transition={{
                            type: "spring",
                            stiffness: 460,
                            damping: 36,
                          }}
                          className="absolute inset-0 rounded-md border border-[#E4E4E7] bg-white"
                        />
                      ) : null}
                      <span className="relative z-10">
                        {mode === "score" ? "Sort by Score" : "Sort by Name"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="divide-y divide-[#E4E4E7]">
              {sortedModels.map((model, idx) => {
                const widthPct = Math.max(
                  2,
                  Math.min(
                    100,
                    ((model.c_index - scaleMin) / (scaleMax - scaleMin)) * 100
                  )
                );
                const delta = metrics.best_ensemble
                  ? model.c_index - metrics.best_ensemble.c_index
                  : 0;
                const isHovered = hoveredModel === model.name;

                return (
                  <motion.div
                    layout
                    key={model.name}
                    whileHover={{ x: 2 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    onMouseEnter={() => setHoveredModel(model.name)}
                    onMouseLeave={() => setHoveredModel(null)}
                    className={`grid grid-cols-1 items-center gap-3 px-6 py-4 transition-colors sm:grid-cols-12 sm:gap-6 ${
                      isHovered ? "bg-[#F7F8FA]" : "bg-white"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 sm:col-span-4 min-w-0">
                      <span className="w-5 font-mono text-[11px] text-[#71717A] tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-[13px] font-semibold text-[#09090B]">
                            {formatModelLabel(model.name)}
                          </p>
                          {model.is_ensemble ? (
                            <span className="rounded border border-[#09090B] bg-[#09090B] px-1.5 py-0.5 font-mono text-[9px] font-medium text-white uppercase">
                              Top
                            </span>
                          ) : null}
                        </div>
                        <p className="font-mono text-[10px] text-[#71717A] truncate">
                          {model.name}
                        </p>
                      </div>
                    </div>

                    <div className="sm:col-span-6">
                      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${widthPct}%` }}
                          transition={{
                            duration: 0.55,
                            delay: idx * 0.04,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className={`h-full rounded-full ${
                            model.is_ensemble
                              ? "bg-[#09090B]"
                              : isHovered
                              ? "bg-[#3F3F46]"
                              : "bg-[#A1A1AA]"
                          }`}
                        />
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between gap-4 sm:col-span-2 sm:justify-end">
                      <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                        {model.is_ensemble ? "Ref" : delta.toFixed(5)}
                      </span>
                      <span className="font-mono text-[14px] font-semibold text-[#09090B] tabular-nums">
                        {model.c_index.toFixed(5)}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* Compact Log-Rank Clinical Separation Strip */}
          <section className="flex flex-col gap-5 rounded-xl border border-[#E4E4E7] bg-white px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#71717A] uppercase">
                Log-Rank Clinical Separation
              </p>
              <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#09090B]">
                Risk tertiles separate progression-free survival with high statistical confidence
              </p>
              <p className="text-[12px] text-[#71717A]">
                Multivariate log-rank test comparing out-of-fold Low, Intermediate, and
                High risk cohorts across follow-up.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-6 border-t border-[#E4E4E7] pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <div>
                <p className="font-mono text-[10px] tracking-[0.05em] text-[#71717A] uppercase">
                  Chi-Square (χ²)
                </p>
                <p className="mt-1 font-mono text-[22px] font-semibold tracking-tight text-[#09090B] tabular-nums">
                  {metrics.clinical_stats.log_rank_chi2.toFixed(4)}
                </p>
              </div>
              <div className="h-9 w-px bg-[#E4E4E7]" />
              <div>
                <p className="font-mono text-[10px] tracking-[0.05em] text-[#71717A] uppercase">
                  p-value
                </p>
                <p className="mt-1 font-mono text-[22px] font-semibold tracking-tight text-[#059669] tabular-nums">
                  {formatPValue(metrics.clinical_stats.log_rank_p_value)}
                </p>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
