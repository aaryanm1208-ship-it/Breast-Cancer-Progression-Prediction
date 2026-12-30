"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BarChart3,
  FileText,
  Layers,
  Scale,
  ShieldCheck,
  UserSearch,
} from "lucide-react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { ErrorState } from "@/components/ErrorState";
import { api } from "@/lib/api";
import { formatPValue } from "@/lib/format";
import type { MetricsResponse, SchemaResponse } from "@/lib/types";

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Raw Clinical Cohort",
    summary:
      "Ingests de-identified trial baseline records with progression outcomes and follow-up days.",
    icon: FileText,
  },
  {
    step: "02",
    title: "Domain-Shift Audit",
    summary:
      "Checks column missingness and quantifies drift between training and evaluation cohorts before modeling.",
    icon: ShieldCheck,
  },
  {
    step: "03",
    title: "5-Model Survival Ensemble",
    summary:
      "Combines CoxPH, XGBoost, CatBoost, Random Survival Forest, and PyTorch DeepSurv under 5-fold stratified CV.",
    icon: Layers,
  },
  {
    step: "04",
    title: "Explainable Risk Stratification",
    summary:
      "Rank-calibrates hazard scores into Low, Intermediate, and High risk groups with SHAP feature attribution.",
    icon: BarChart3,
  },
];

const revealContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.04 },
  },
};

const revealItem = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export default function HomePage() {
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [schema, setSchema] = useState<SchemaResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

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

  const roleCards = [
    {
      title: "Clinical Researchers",
      description:
        "Inspect Kaplan-Meier progression-free survival separation across Low, Intermediate, and High risk groups.",
      cta: "Open Survival Studio",
      href: "/survival",
      icon: Activity,
      meta: "PFS Step Curves",
    },
    {
      title: "ML & Biostatistics Reviewers",
      description: metrics
        ? `Audit the 5-model C-index leaderboard and the ${metrics.clinical_stats.adversarial_auc.toFixed(
            5
          )} train-vs-test domain shift between STUDYTYPE=2 and STUDYTYPE=1 & 2.`
        : "Audit the 5-model C-index leaderboard and train-vs-test domain shift between STUDYTYPE=2 and STUDYTYPE=1 & 2.",
      cta: "Audit Shift & SHAP",
      href: "/explainability",
      icon: Scale,
      meta: "Drift & Attribution",
    },
    {
      title: "Cohort Analysts",
      description:
        "Look up any real test patient USUBJID, inspect percentile risk ranking, and export a clinical summary brief.",
      cta: "Launch Patient Lookup",
      href: "/patients",
      icon: UserSearch,
      meta: "1-Page PDF Brief",
    },
  ];

  return (
    <div className="space-y-14 pb-6">
      {/* Section A — Editorial Hero (Proof-First) */}
      <section className="grid grid-cols-1 items-center gap-8 pt-4 lg:grid-cols-12 lg:gap-10">
        {/* Left: Oversized Display Headline & CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6 lg:col-span-7"
        >
          <p className="inline-flex items-center gap-2 rounded-full border border-[#E4E4E7] bg-white px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.08em] text-[#71717A] uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-[#09090B]" />
            Novartis Benchmark · 5-Fold Stratified CV
          </p>

          <h1 className="text-[40px] leading-[1.04] font-bold tracking-[-0.04em] text-[#09090B] sm:text-[54px] lg:text-[60px]">
            Breast Cancer Progression Prediction
          </h1>

          <p className="max-w-2xl text-[16px] leading-relaxed text-[#71717A] sm:text-[17px]">
            Predicting progression-free survival across clinical cohorts using a
            5-model survival ensemble, with full domain-shift transparency and
            explainable risk drivers.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/overview"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#09090B] px-5 text-[13px] font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-zinc-800"
            >
              Explore Benchmark
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/patients"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-5 text-[13px] font-semibold text-[#09090B] transition-all hover:-translate-y-0.5 hover:border-[#09090B]"
            >
              Inspect Patient Cohort
            </Link>
          </div>
        </motion.div>

        {/* Right: Live Proof Card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-5"
        >
          {error ? (
            <ErrorState message={error} onRetry={loadData} />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white">
              <div className="flex items-center justify-between border-b border-[#E4E4E7] bg-[#F7F8FA] px-6 py-3.5">
                <span className="font-mono text-[10px] font-semibold tracking-[0.07em] text-[#71717A] uppercase">
                  Live Out-of-Fold Proof
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium text-[#059669]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                  Verified Artifacts
                </span>
              </div>

              <div className="p-6">
                <p className="font-mono text-[10px] tracking-[0.06em] text-[#71717A] uppercase">
                  Best Ensemble C-index
                </p>
                <div className="mt-2 flex items-baseline justify-between gap-4">
                  <span className="text-[44px] leading-none font-semibold tracking-[-0.04em] text-[#09090B]">
                    {loading || !metrics ? (
                      <span className="font-mono text-zinc-200">0.00000</span>
                    ) : (
                      <AnimatedNumber
                        value={metrics.best_ensemble?.c_index ?? 0}
                        decimals={5}
                      />
                    )}
                  </span>
                  {metrics?.ensemble_gain !== null && metrics?.ensemble_gain !== undefined ? (
                    <span className="rounded-full border border-[#E4E4E7] bg-[#F7F8FA] px-2.5 py-1 font-mono text-[11px] font-medium text-[#09090B] tabular-nums">
                      +{metrics.ensemble_gain.toFixed(5)}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-[12px] text-[#71717A]">
                  5-Model Equal Rank Ensemble (
                  <span className="font-mono text-[#09090B]">
                    {metrics?.best_ensemble?.name ?? "Ensemble_5Model_Rank"}
                  </span>
                  )
                </p>

                <div className="mt-6 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#E4E4E7]">
                  <div className="bg-[#F7F8FA] p-4">
                    <p className="font-mono text-[9px] tracking-[0.05em] text-[#71717A] uppercase">
                      Log-Rank p
                    </p>
                    <p className="mt-1.5 font-mono text-[13px] font-semibold text-[#059669] tabular-nums">
                      {loading || !metrics
                        ? "—"
                        : formatPValue(metrics.clinical_stats.log_rank_p_value)}
                    </p>
                  </div>

                  <div className="bg-[#F7F8FA] p-4">
                    <p className="font-mono text-[9px] tracking-[0.05em] text-[#71717A] uppercase">
                      Adv. AUC
                    </p>
                    <p className="mt-1.5 font-mono text-[13px] font-semibold text-[#D97706] tabular-nums">
                      {loading || !metrics ? (
                        "—"
                      ) : (
                        <AnimatedNumber
                          value={metrics.clinical_stats.adversarial_auc}
                          decimals={5}
                        />
                      )}
                    </p>
                  </div>

                  <div className="bg-[#F7F8FA] p-4">
                    <p className="font-mono text-[9px] tracking-[0.05em] text-[#71717A] uppercase">
                      Patients
                    </p>
                    <p className="mt-1.5 font-mono text-[13px] font-semibold text-[#09090B] tabular-nums">
                      {loading || !metrics ? (
                        "—"
                      ) : (
                        <AnimatedNumber value={metrics.n_train} useGrouping />
                      )}
                    </p>
                  </div>
                </div>

                {schema && metrics ? (
                  <p className="mt-4 flex items-center justify-between text-[11px] text-[#71717A]">
                    <span>
                      Events:{" "}
                      <span className="font-mono font-medium text-[#09090B] tabular-nums">
                        {(schema.event_rate * 100).toFixed(1)}%
                      </span>
                    </span>
                    <span className="font-mono tabular-nums">
                      {metrics.n_features} features · n_test={metrics.n_test}
                    </span>
                  </p>
                ) : null}
              </div>
            </div>
          )}
        </motion.div>
      </section>

      {/* Section B — Who Uses This & How (3 Interactive Role Cards) */}
      <motion.section
        variants={revealContainer}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.2 }}
        className="space-y-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#E4E4E7] pt-10">
          <div>
            <p className="font-mono text-[10px] font-semibold tracking-[0.07em] text-[#71717A] uppercase">
              Who Uses This &amp; How
            </p>
            <h2 className="mt-1 text-[24px] font-bold tracking-[-0.03em] text-[#09090B]">
              Designed for clinical clarity and rigorous audit
            </h2>
          </div>
          <p className="max-w-md text-[13px] text-[#71717A]">
            Jump directly to the workflow matching your review perspective.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {roleCards.map((card) => {
            const Icon = card.icon;
            return (
              <motion.div key={card.title} variants={revealItem}>
                <Link
                  href={card.href}
                  className="group flex h-full flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-6 transition-all duration-200 hover:-translate-y-1 hover:border-[#09090B]"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#F7F8FA] text-[#09090B] transition-colors group-hover:border-[#09090B] group-hover:bg-[#09090B] group-hover:text-white">
                        <Icon className="h-4 w-4" strokeWidth={1.8} />
                      </span>
                      <span className="font-mono text-[10px] font-medium text-[#71717A] uppercase">
                        {card.meta}
                      </span>
                    </div>

                    <h3 className="mt-5 text-[16px] font-semibold tracking-[-0.02em] text-[#09090B]">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-[#71717A]">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-[#E4E4E7] pt-4 text-[12px] font-semibold text-[#09090B]">
                    <span>{card.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </motion.section>

      {/* Section C — Plain-English "How It Works" (4 Connected Blocks) */}
      <motion.section
        variants={revealContainer}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.2 }}
        className="space-y-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#E4E4E7] pt-10">
          <div>
            <p className="font-mono text-[10px] font-semibold tracking-[0.07em] text-[#71717A] uppercase">
              How It Works
            </p>
            <h2 className="mt-1 text-[24px] font-bold tracking-[-0.03em] text-[#09090B]">
              Four transparent stages, zero black boxes
            </h2>
          </div>
          <Link
            href="/methodology"
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#09090B] hover:underline"
          >
            Inspect Full Architecture
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  variants={revealItem}
                  className="relative flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-[#F7F8FA] p-5"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold text-[#09090B] tabular-nums">
                        {item.step}
                      </span>
                      <Icon
                        className="h-4 w-4 text-[#71717A]"
                        strokeWidth={1.75}
                      />
                    </div>
                    <h3 className="mt-4 text-[14px] font-semibold tracking-[-0.01em] text-[#09090B]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-[12px] leading-relaxed text-[#71717A]">
                      {item.summary}
                    </p>
                  </div>

                  {idx < HOW_IT_WORKS.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="hidden lg:flex absolute top-1/2 -right-3 z-10 h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#09090B]"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  ) : null}
                </motion.div>
              );
            })}
          </div>
        </div>
      </motion.section>
    </div>
  );
}
