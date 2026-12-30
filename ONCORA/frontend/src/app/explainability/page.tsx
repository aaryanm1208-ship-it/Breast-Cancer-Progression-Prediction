"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Search } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ErrorState } from "@/components/ErrorState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { api } from "@/lib/api";
import { formatCIndex } from "@/lib/format";
import type { ShapResponse, ShiftResponse } from "@/lib/types";

export default function ShiftAndShapPage() {
  const [shap, setShap] = useState<ShapResponse | null>(null);
  const [shift, setShift] = useState<ShiftResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [shapQuery, setShapQuery] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sh, ad] = await Promise.all([api.shap(), api.shift()]);
      setShap(sh);
      setShift(ad);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const shiftSet = useMemo(
    () => new Set(shift?.features.map((f) => f.feature) ?? []),
    [shift]
  );

  const overlapCount = useMemo(() => {
    if (!shap) return 0;
    return shap.features.filter((f) => shiftSet.has(f.feature)).length;
  }, [shap, shiftSet]);

  const filteredShap = useMemo(() => {
    if (!shap) return [];
    const q = shapQuery.trim().toLowerCase();
    if (!q) return shap.features;
    return shap.features.filter((f) => f.feature.toLowerCase().includes(q));
  }, [shap, shapQuery]);

  const chartHeight = Math.max(260, filteredShap.length * 25 + 48);

  return (
    <div className="space-y-8">
      <div>
        <p className="font-mono text-[11px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
          Transparency Panel · Feature Attribution &amp; Shift Diagnostics
        </p>
        <h1 className="mt-1.5 text-[28px] font-bold tracking-[-0.03em] text-[#09090B] sm:text-[32px]">
          Domain Shift &amp; SHAP Drivers
        </h1>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : error || !shap || !shift ? (
        <ErrorState
          message={error ?? "Missing SHAP or shift data"}
          onRetry={loadData}
        />
      ) : (
        <>
          {/* Clean Amber Diagnostic Strip */}
          <section className="flex flex-col gap-4 rounded-xl border border-[#D97706]/30 bg-[#FFFBEB] px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]" />
              <div className="space-y-1">
                <p className="text-[13px] font-semibold text-[#92400E]">
                  Covariate Domain Shift: STUDYTYPE=2 (Train) vs STUDYTYPE=1 &amp; 2 (Test)
                </p>
                <p className="max-w-3xl text-[12px] leading-relaxed text-[#78350F]">
                  An adversarial classifier separates training and evaluation cohorts
                  with high accuracy, identifying{" "}
                  <span className="font-mono font-semibold tabular-nums">
                    {overlapCount}
                  </span>{" "}
                  overlapping features that rank among both the Top {shap.count} SHAP
                  drivers and Top {shift.count} shift predictors.
                </p>
              </div>
            </div>

            <div className="shrink-0 rounded-lg border border-[#D97706]/25 bg-white px-4 py-2.5 text-right">
              <p className="font-mono text-[10px] tracking-[0.06em] text-[#92400E] uppercase">
                Adversarial AUC
              </p>
              <p className="mt-0.5 font-mono text-[22px] leading-none font-semibold text-[#B45309] tabular-nums">
                {formatCIndex(shift.adversarial_auc)}
              </p>
            </div>
          </section>

          {/* Split View: Searchable Top 25 SHAP + Adversarial Shift Table */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Left: Searchable SHAP Drivers */}
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-6 xl:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E4E7] pb-5">
                <div>
                  <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#09090B]">
                    Top {shap.count} SHAP Risk Drivers
                  </h2>
                  <p className="mt-0.5 text-[12px] text-[#71717A]">
                    Mean absolute SHAP impact from{" "}
                    <span className="font-mono text-[#09090B]">
                      shap_top25_features.csv
                    </span>
                  </p>
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
                  <input
                    type="text"
                    value={shapQuery}
                    onChange={(e) => setShapQuery(e.target.value)}
                    placeholder="Search feature..."
                    className="w-full rounded-lg border border-[#E4E4E7] bg-[#F7F8FA] py-1.5 pr-3 pl-8 font-mono text-[11px] text-[#09090B] placeholder:font-sans placeholder:text-[#71717A] focus:border-[#09090B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {filteredShap.length === 0 ? (
                <div className="py-16 text-center text-[12px] text-[#71717A]">
                  No SHAP features match &ldquo;{shapQuery}&rdquo;.
                </div>
              ) : (
                <div className="mt-5" style={{ height: `${chartHeight}px` }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={filteredShap}
                      layout="vertical"
                      margin={{ top: 4, right: 24, left: 6, bottom: 8 }}
                    >
                      <CartesianGrid
                        stroke="#F4F4F5"
                        strokeDasharray="3 3"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        tick={{
                          fontSize: 10,
                          fill: "#71717A",
                          fontFamily: "var(--font-jetbrains-mono)",
                        }}
                        tickFormatter={(v: number) => v.toFixed(3)}
                        axisLine={{ stroke: "#E4E4E7" }}
                        tickLine={{ stroke: "#E4E4E7" }}
                      />
                      <YAxis
                        type="category"
                        dataKey="feature"
                        width={130}
                        interval={0}
                        tick={{
                          fontSize: 11,
                          fill: "#09090B",
                          fontFamily: "var(--font-jetbrains-mono)",
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "#F7F8FA" }}
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const row = payload[0]
                            .payload as ShapResponse["features"][number];
                          const shifted = shiftSet.has(row.feature);
                          return (
                            <div className="rounded-lg border border-[#E4E4E7] bg-white px-3.5 py-2.5 shadow-lg shadow-zinc-950/5">
                              <div className="flex items-center justify-between gap-5">
                                <span className="font-mono text-[12px] font-semibold text-[#09090B]">
                                  {row.feature}
                                </span>
                                <span className="font-mono text-[10px] text-[#71717A]">
                                  #{row.rank}
                                </span>
                              </div>
                              <div className="mt-2 space-y-1 border-t border-[#E4E4E7] pt-2 text-[11px]">
                                <div className="flex justify-between gap-6">
                                  <span className="text-[#71717A]">
                                    Mean |SHAP|
                                  </span>
                                  <span className="font-mono font-semibold text-[#09090B] tabular-nums">
                                    {row.mean_abs_shap.toFixed(6)}
                                  </span>
                                </div>
                                <div className="flex justify-between gap-6">
                                  <span className="text-[#71717A]">
                                    Top-25 Share
                                  </span>
                                  <span className="font-mono text-[#09090B] tabular-nums">
                                    {row.share_pct.toFixed(1)}%
                                  </span>
                                </div>
                              </div>
                              {shifted ? (
                                <p className="mt-2 rounded border border-[#D97706]/25 bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-medium text-[#B45309]">
                                  Overlaps with Adversarial Shift Audit
                                </p>
                              ) : null}
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="mean_abs_shap"
                        radius={[0, 4, 4, 0]}
                        barSize={14}
                      >
                        {filteredShap.map((entry) => (
                          <Cell
                            key={entry.feature}
                            fill={
                              shiftSet.has(entry.feature)
                                ? "#D97706"
                                : "#09090B"
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#E4E4E7] pt-4 text-[11px] text-[#71717A]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#09090B]" />
                  SHAP driver only
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#D97706]" />
                  Overlaps shift audit ({overlapCount})
                </span>
              </div>
            </div>

            {/* Right: Adversarial Shift Audit Table with Spark-bars */}
            <div className="flex flex-col rounded-xl border border-[#E4E4E7] bg-white p-6 xl:col-span-5">
              <div className="border-b border-[#E4E4E7] pb-5">
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#09090B]">
                  Adversarial Shift Audit
                </h2>
                <p className="mt-0.5 text-[12px] text-[#71717A]">
                  Top {shift.count} split-separating predictors from{" "}
                  <span className="font-mono text-[#09090B]">
                    adversarial_top_shift.csv
                  </span>
                </p>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#E4E4E7] font-mono text-[10px] font-semibold tracking-[0.06em] text-[#71717A] uppercase">
                      <th className="py-2.5 pr-2">#</th>
                      <th className="py-2.5 pr-3">Feature</th>
                      <th className="py-2.5 pr-3 w-32">Spark-bar</th>
                      <th className="py-2.5 text-right">Gain</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7]">
                    {shift.features.map((item) => {
                      const inShap = shap.features.some(
                        (s) => s.feature === item.feature
                      );
                      return (
                        <tr key={item.feature} className="hover:bg-[#F7F8FA]">
                          <td className="py-2.5 pr-2 font-mono text-[11px] text-[#71717A] tabular-nums">
                            {String(item.rank).padStart(2, "0")}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[12px] font-medium text-[#09090B]">
                                {item.feature}
                              </span>
                              {inShap ? (
                                <span className="rounded border border-[#E4E4E7] bg-[#F7F8FA] px-1.5 py-0.5 font-mono text-[9px] font-medium text-[#09090B] uppercase">
                                  SHAP
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                              <div
                                className="h-full rounded-full bg-[#D97706]"
                                style={{ width: `${item.relative_pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-2.5 text-right font-mono text-[12px] font-semibold text-[#09090B] tabular-nums">
                            {item.importance.toFixed(1)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className="mt-auto border-t border-[#E4E4E7] pt-4 text-[11px] leading-relaxed text-[#71717A]">
                Features flagged{" "}
                <span className="font-mono text-[#09090B]">SHAP</span> exhibit both
                predictive importance and train-test drift, explaining why{" "}
                <span className="font-mono text-[#09090B]">
                  XGBoost_Cox_NoShift
                </span>{" "}
                is tracked on the Overview leaderboard.
              </p>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
