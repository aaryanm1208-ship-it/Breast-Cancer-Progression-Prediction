"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownUp, FileDown, Search, ShieldAlert, X } from "lucide-react";
import { ErrorState } from "@/components/ErrorState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { RiskBadge } from "@/components/RiskBadge";
import { api } from "@/lib/api";
import { RISK_COLORS } from "@/lib/format";
import type { PatientRecord, PatientsResponse, RiskTier } from "@/lib/types";

type SortKey = "prediction" | "usubjid" | "percentile_rank";
type SortDir = "asc" | "desc";

const TIER_FILTERS: Array<"All" | RiskTier> = [
  "All",
  "High Risk",
  "Intermediate Risk",
  "Low Risk",
];

function describeTier(tier: RiskTier): string {
  if (tier === "High Risk") {
    return "Upper tertile of the test cohort. Relative rank-calibrated hazard score exceeds two-thirds of evaluated subjects.";
  }
  if (tier === "Intermediate Risk") {
    return "Middle tertile of the test cohort. Relative rank-calibrated hazard score falls within the central third of evaluated subjects.";
  }
  return "Lower tertile of the test cohort. Relative rank-calibrated hazard score sits in the lowest third of evaluated subjects.";
}

function PatientsContent() {
  const searchParams = useSearchParams();
  const deepLinkedId = searchParams.get("id");

  const [data, setData] = useState<PatientsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<"All" | RiskTier>("All");
  const [sortKey, setSortKey] = useState<SortKey>("prediction");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [drawerPatient, setDrawerPatient] = useState<PatientRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.patients();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Open slide-over drawer automatically when arriving via Ctrl+K deep link
  useEffect(() => {
    if (!data || !deepLinkedId) return;
    const found = data.patients.find((p) => p.usubjid === deepLinkedId);
    if (found) setDrawerPatient(found);
  }, [data, deepLinkedId]);

  useEffect(() => {
    if (!drawerPatient) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerPatient(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerPatient]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "usubjid" ? "asc" : "desc");
    }
  };

  const displayedPatients = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    const filtered = data.patients.filter((p) => {
      const matchesTier = tierFilter === "All" || p.risk_tier === tierFilter;
      const matchesQuery = !q || p.usubjid.toLowerCase().includes(q);
      return matchesTier && matchesQuery;
    });
    filtered.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "usubjid") {
        cmp = a.usubjid.localeCompare(b.usubjid);
      } else {
        cmp = a[sortKey] - b[sortKey];
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return filtered;
  }, [data, searchQuery, tierFilter, sortKey, sortDir]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            Evaluation Cohort · submission.csv
          </p>
          <h1 className="mt-1.5 text-[28px] font-bold tracking-[-0.03em] text-[#09090B] sm:text-[32px]">
            Patient Risk Registry
          </h1>
        </div>
        {data ? (
          <div className="flex items-center gap-3 rounded-lg border border-[#E4E4E7] bg-white px-4 py-2 text-[12px] text-[#71717A]">
            <span>Cohort Mean</span>
            <span className="font-mono font-semibold text-[#09090B] tabular-nums">
              {data.mean_prediction?.toFixed(4) ?? "—"}
            </span>
            <span className="text-[#D4D4D8]">·</span>
            <span>Subjects</span>
            <span className="font-mono font-semibold text-[#09090B] tabular-nums">
              {data.count}
            </span>
          </div>
        ) : null}
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : error || !data ? (
        <ErrorState message={error ?? "Missing patient data"} onRetry={loadData} />
      ) : (
        <>
          {/* Controls Strip */}
          <section className="flex flex-col gap-4 rounded-xl border border-[#E4E4E7] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by USUBJID..."
                className="w-full rounded-lg border border-[#E4E4E7] bg-[#F7F8FA] py-2 pr-4 pl-10 font-mono text-[12px] text-[#09090B] placeholder:font-sans placeholder:text-[#71717A] focus:border-[#09090B] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {TIER_FILTERS.map((tier) => {
                const active = tierFilter === tier;
                const count =
                  tier === "All" ? data.count : data.tier_counts[tier] ?? 0;
                return (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTierFilter(tier)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "border-[#09090B] bg-[#09090B] text-white"
                        : "border-[#E4E4E7] bg-white text-[#71717A] hover:border-[#09090B]/30 hover:text-[#09090B]"
                    }`}
                  >
                    <span>{tier}</span>
                    <span className="font-mono text-[10px] opacity-80 tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Searchable, Sortable Table */}
          <section className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E4E4E7] bg-[#F7F8FA] font-mono text-[10px] font-semibold tracking-[0.06em] text-[#71717A] uppercase">
                    <th className="px-6 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("usubjid")}
                        className="inline-flex items-center gap-1.5 hover:text-[#09090B]"
                      >
                        USUBJID
                        <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-6 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort("prediction")}
                        className="inline-flex items-center gap-1.5 hover:text-[#09090B]"
                      >
                        Predicted Risk
                        <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-6 py-3 w-64">
                      <button
                        type="button"
                        onClick={() => toggleSort("percentile_rank")}
                        className="inline-flex items-center gap-1.5 hover:text-[#09090B]"
                      >
                        Percentile Bar
                        <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-6 py-3 text-right">Risk Tier</th>
                    <th className="px-6 py-3 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]">
                  {displayedPatients.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-6 py-12 text-center text-[12px] text-[#71717A]"
                      >
                        No patients match your filter criteria.
                      </td>
                    </tr>
                  ) : (
                    displayedPatients.map((patient) => {
                      const barColor =
                        RISK_COLORS[patient.risk_tier] ?? "#09090B";
                      const isSelected =
                        drawerPatient?.usubjid === patient.usubjid;
                      return (
                        <tr
                          key={patient.usubjid}
                          onClick={() => setDrawerPatient(patient)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? "bg-[#F4F4F5]" : "hover:bg-[#F7F8FA]"
                          }`}
                        >
                          <td className="px-6 py-4 font-mono text-[13px] font-medium text-[#09090B]">
                            {patient.usubjid}
                          </td>
                          <td className="px-6 py-4 text-right font-mono text-[13px] font-semibold text-[#09090B] tabular-nums">
                            {patient.prediction.toFixed(4)}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F4F4F5]">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${patient.percentile_rank}%`,
                                    backgroundColor: barColor,
                                  }}
                                />
                              </div>
                              <span className="w-12 text-right font-mono text-[11px] text-[#71717A] tabular-nums">
                                {patient.percentile_rank.toFixed(1)}%
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <RiskBadge tier={patient.risk_tier} />
                          </td>
                          <td className="px-6 py-4 text-right font-mono text-[11px] text-[#71717A]">
                            View →
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Compact Research-Only Note */}
          <div className="flex items-start gap-3 rounded-xl border border-[#E4E4E7] bg-white px-5 py-4">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
            <p className="text-[12px] leading-relaxed text-[#71717A]">
              <span className="font-semibold text-[#09090B]">
                Research-only output.
              </span>{" "}
              Predicted scores are relative rank-calibrated outputs from{" "}
              <span className="font-mono text-[#09090B]">submission.csv</span> for
              academic benchmarking and are not clinically validated for treatment
              decisions. Click any row to open the detailed patient inspection drawer.
            </p>
          </div>

          {/* Slide-Over Patient Inspection Drawer */}
          <AnimatePresence>
            {drawerPatient ? (
              <>
                <motion.div
                  key="drawer-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  onClick={() => setDrawerPatient(null)}
                  className="fixed inset-0 z-50 bg-[#09090B]/30 backdrop-blur-[1px]"
                />
                <motion.aside
                  key="drawer-panel"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Patient inspection drawer"
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ type: "spring", stiffness: 360, damping: 36 }}
                  className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[#E4E4E7] bg-white shadow-2xl shadow-zinc-950/15"
                >
                  {/* Drawer header */}
                  <div className="flex items-start justify-between border-b border-[#E4E4E7] px-6 py-5">
                    <div>
                      <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#71717A] uppercase">
                        Patient Inspection · USUBJID
                      </p>
                      <h2 className="mt-1 font-mono text-[18px] font-semibold text-[#09090B]">
                        {drawerPatient.usubjid}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrawerPatient(null)}
                      aria-label="Close drawer"
                      className="rounded-lg border border-[#E4E4E7] p-1.5 text-[#71717A] transition-colors hover:border-[#09090B] hover:text-[#09090B]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Drawer body */}
                  <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-medium text-[#71717A]">
                        Assigned Risk Tier
                      </span>
                      <RiskBadge tier={drawerPatient.risk_tier} size="md" />
                    </div>

                    {/* Metric pair */}
                    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#E4E4E7]">
                      <div className="bg-[#F7F8FA] p-4">
                        <p className="font-mono text-[10px] tracking-[0.05em] text-[#71717A] uppercase">
                          Predicted Risk
                        </p>
                        <p className="mt-2 font-mono text-[26px] leading-none font-semibold text-[#09090B] tabular-nums">
                          {drawerPatient.prediction.toFixed(4)}
                        </p>
                      </div>
                      <div className="bg-[#F7F8FA] p-4">
                        <p className="font-mono text-[10px] tracking-[0.05em] text-[#71717A] uppercase">
                          Percentile Rank
                        </p>
                        <p
                          className="mt-2 font-mono text-[26px] leading-none font-semibold tabular-nums"
                          style={{
                            color:
                              RISK_COLORS[drawerPatient.risk_tier] ?? "#09090B",
                          }}
                        >
                          {drawerPatient.percentile_rank.toFixed(1)}%
                        </p>
                      </div>
                    </div>

                    {/* Visual Percentile Gauge */}
                    <div className="rounded-xl border border-[#E4E4E7] p-5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#09090B]">
                          Visual Percentile Gauge
                        </span>
                        <span className="font-mono text-[#71717A] tabular-nums">
                          Rank{" "}
                          {Number.isInteger(drawerPatient.rank_position)
                            ? drawerPatient.rank_position
                            : drawerPatient.rank_position.toFixed(1)}{" "}
                          / {drawerPatient.cohort_size}
                        </span>
                      </div>

                      <div className="relative mt-6 mb-3">
                        <div className="flex h-3.5 w-full overflow-hidden rounded-full border border-[#E4E4E7]">
                          <div className="h-full w-1/3 border-r border-[#E4E4E7] bg-[#059669]/15" />
                          <div className="h-full w-1/3 border-r border-[#E4E4E7] bg-[#D97706]/15" />
                          <div className="h-full w-1/3 bg-[#E11D48]/15" />
                        </div>
                        <motion.div
                          key={drawerPatient.usubjid}
                          initial={{ left: "0%" }}
                          animate={{
                            left: `${Math.min(
                              100,
                              Math.max(0, drawerPatient.percentile_rank)
                            )}%`,
                          }}
                          transition={{
                            duration: 0.4,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                        >
                          <div
                            className="h-6 w-2 rounded-full border-2 border-white shadow-sm"
                            style={{
                              backgroundColor:
                                RISK_COLORS[drawerPatient.risk_tier] ?? "#09090B",
                            }}
                          />
                        </motion.div>
                      </div>

                      <div className="flex items-center justify-between font-mono text-[10px] text-[#71717A]">
                        <span>0th · Low</span>
                        <span>50th · Mid</span>
                        <span>100th · High</span>
                      </div>
                    </div>

                    {/* Cohort Context */}
                    <div className="space-y-2.5 border-t border-[#E4E4E7] pt-5 text-[12px]">
                      <div className="flex justify-between">
                        <span className="text-[#71717A]">Cohort Min Score</span>
                        <span className="font-mono font-medium text-[#09090B] tabular-nums">
                          {data.min_prediction?.toFixed(4) ?? "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#71717A]">Cohort Mean Score</span>
                        <span className="font-mono font-medium text-[#09090B] tabular-nums">
                          {data.mean_prediction?.toFixed(4) ?? "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#71717A]">Cohort Max Score</span>
                        <span className="font-mono font-medium text-[#09090B] tabular-nums">
                          {data.max_prediction?.toFixed(4) ?? "—"}
                        </span>
                      </div>
                    </div>

                    <p className="text-[12px] leading-relaxed text-[#71717A]">
                      {describeTier(drawerPatient.risk_tier)}
                    </p>

                    <div className="pt-2">
                      <a
                        href={api.patientReportUrl(drawerPatient.usubjid)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#09090B] px-4 text-[12px] font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-zinc-800"
                      >
                        <FileDown className="h-4 w-4" />
                        Export Brief (PDF)
                      </a>
                    </div>
                  </div>

                  {/* Drawer disclaimer footer */}
                  <div className="border-t border-[#E4E4E7] bg-[#F7F8FA] px-6 py-4">
                    <div className="flex items-start gap-2.5">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                      <p className="text-[11px] leading-relaxed text-[#71717A]">
                        <span className="font-semibold text-[#09090B]">
                          Research-Only Disclaimer:
                        </span>{" "}
                        For academic benchmark inspection only. Do not use for
                        individual clinical diagnosis, prognosis, or treatment
                        planning.
                      </p>
                    </div>
                  </div>
                </motion.aside>
              </>
            ) : null}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}

export default function PatientsPage() {
  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <PatientsContent />
    </Suspense>
  );
}
