"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ErrorState } from "@/components/ErrorState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { RiskBadge } from "@/components/RiskBadge";
import { api } from "@/lib/api";
import { formatDays, formatPValue, formatPct, RISK_COLORS } from "@/lib/format";
import type { SurvivalResponse } from "@/lib/types";

type HorizonKey = "365" | "730" | "1460" | "full";

export default function SurvivalPage() {
  const [data, setData] = useState<SurvivalResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [horizon, setHorizon] = useState<HorizonKey>("full");
  const [visibleGroups, setVisibleGroups] = useState<Record<string, boolean>>({
    "Low Risk": true,
    "Intermediate Risk": true,
    "High Risk": true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.survival();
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

  const maxDataDay = useMemo(() => {
    if (!data || !data.series.length) return 2515;
    return Math.ceil(data.series[data.series.length - 1].timeline);
  }, [data]);

  const horizonOptions: Array<{ key: HorizonKey; label: string; days: number }> =
    useMemo(
      () => [
        { key: "365", label: "365d", days: 365 },
        { key: "730", label: "730d", days: 730 },
        { key: "1460", label: "1460d", days: 1460 },
        { key: "full", label: `Full ${maxDataDay}d`, days: maxDataDay },
      ],
      [maxDataDay]
    );

  const selectedMaxDay = useMemo(() => {
    const match = horizonOptions.find((h) => h.key === horizon);
    return match ? match.days : maxDataDay;
  }, [horizon, horizonOptions, maxDataDay]);

  const filteredSeries = useMemo(() => {
    if (!data) return [];
    return data.series.filter((pt) => pt.timeline <= selectedMaxDay);
  }, [data, selectedMaxDay]);

  const toggleGroup = (group: string) => {
    setVisibleGroups((prev) => {
      const next = { ...prev, [group]: !prev[group] };
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            Interactive PFS Studio · Out-of-Fold Tertiles
          </p>
          <h1 className="mt-1.5 text-[28px] font-bold tracking-[-0.03em] text-[#09090B] sm:text-[32px]">
            Kaplan-Meier Survival Curves
          </h1>
        </div>

        {/* Time Horizon Pills */}
        <div
          role="group"
          aria-label="Time horizon"
          className="inline-flex items-center rounded-lg border border-[#E4E4E7] bg-white p-1"
        >
          {horizonOptions.map((opt) => {
            const active = horizon === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setHorizon(opt.key)}
                className={`relative rounded-md px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
                  active
                    ? "text-white"
                    : "text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="horizon-pill"
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-md bg-[#09090B]"
                  />
                ) : null}
                <span className="relative z-10 tabular-nums">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : error || !data ? (
        <ErrorState message={error ?? "Missing survival data"} onRetry={loadData} />
      ) : (
        <>
          {/* Full-width Chart Surface */}
          <section className="rounded-xl border border-[#E4E4E7] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E4E7] pb-5">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#09090B]">
                  Progression-Free Survival Probability
                </h2>
                <p className="mt-0.5 text-[12px] text-[#71717A]">
                  Showing{" "}
                  <span className="font-mono text-[#09090B] tabular-nums">
                    0–{selectedMaxDay.toLocaleString()}
                  </span>{" "}
                  <span className="font-mono">PROGRESSDAY</span> · Cohort{" "}
                  <span className="font-mono text-[#09090B] tabular-nums">
                    n = {data.n_train?.toLocaleString() ?? "—"}
                  </span>
                </p>
              </div>

              {/* Clickable Legend Toggles */}
              <div className="flex flex-wrap items-center gap-2">
                {data.group_order.map((group) => {
                  const active = visibleGroups[group] ?? true;
                  const color = RISK_COLORS[group] ?? "#09090B";
                  return (
                    <button
                      key={group}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleGroup(group)}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[12px] font-medium transition-all ${
                        active
                          ? "border-[#09090B]/20 bg-white text-[#09090B]"
                          : "border-[#E4E4E7] bg-[#F7F8FA] text-[#A1A1AA]"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          backgroundColor: color,
                          opacity: active ? 1 : 0.25,
                        }}
                      />
                      {group}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 h-[440px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={filteredSeries}
                  margin={{ top: 10, right: 20, left: 6, bottom: 24 }}
                >
                  <CartesianGrid stroke="#F4F4F5" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="timeline"
                    type="number"
                    domain={[0, selectedMaxDay]}
                    tickCount={8}
                    tick={{
                      fontSize: 11,
                      fill: "#71717A",
                      fontFamily: "var(--font-jetbrains-mono)",
                    }}
                    axisLine={{ stroke: "#E4E4E7" }}
                    tickLine={{ stroke: "#E4E4E7" }}
                    label={{
                      value: "PROGRESSDAY",
                      position: "insideBottom",
                      offset: -14,
                      fontSize: 10,
                      fill: "#71717A",
                      fontFamily: "var(--font-jetbrains-mono)",
                    }}
                  />
                  <YAxis
                    domain={[0, 1]}
                    ticks={[0, 0.25, 0.5, 0.75, 1]}
                    tickFormatter={(v: number) => `${Math.round(v * 100)}%`}
                    tick={{
                      fontSize: 11,
                      fill: "#71717A",
                      fontFamily: "var(--font-jetbrains-mono)",
                    }}
                    axisLine={{ stroke: "#E4E4E7" }}
                    tickLine={{ stroke: "#E4E4E7" }}
                  />
                  <ReferenceLine
                    y={0.5}
                    stroke="#D4D4D8"
                    strokeDasharray="4 4"
                    label={{
                      value: "50% Median",
                      position: "insideTopRight",
                      fontSize: 10,
                      fill: "#71717A",
                      fontFamily: "var(--font-jetbrains-mono)",
                    }}
                  />
                  <Tooltip
                    cursor={{
                      stroke: "#09090B",
                      strokeWidth: 1,
                      strokeDasharray: "3 3",
                      strokeOpacity: 0.35,
                    }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="min-w-[224px] rounded-lg border border-[#E4E4E7] bg-white px-3.5 py-2.5 shadow-lg shadow-zinc-950/5">
                          <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-1.5">
                            <span className="font-mono text-[10px] tracking-[0.04em] text-[#71717A] uppercase">
                              PROGRESSDAY
                            </span>
                            <span className="font-mono text-[12px] font-semibold text-[#09090B] tabular-nums">
                              {Math.round(Number(label)).toLocaleString()}
                            </span>
                          </div>
                          <div className="mt-2 space-y-1.5">
                            {payload.map((entry) => {
                              const name = String(entry.name);
                              const val = entry.value as number | null | undefined;
                              return (
                                <div
                                  key={name}
                                  className="flex items-center justify-between gap-4 text-[12px]"
                                >
                                  <span className="inline-flex items-center gap-1.5 text-[#09090B]">
                                    <span
                                      className="h-2 w-2 rounded-full"
                                      style={{ backgroundColor: entry.color }}
                                    />
                                    {name}
                                  </span>
                                  <span className="font-mono font-semibold text-[#09090B] tabular-nums">
                                    {val !== null && val !== undefined
                                      ? formatPct(val, 2)
                                      : "—"}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }}
                  />
                  {data.group_order.map((group) =>
                    visibleGroups[group] ? (
                      <Line
                        key={group}
                        type="stepAfter"
                        dataKey={group}
                        name={group}
                        stroke={RISK_COLORS[group] ?? "#09090B"}
                        strokeWidth={2.2}
                        dot={false}
                        activeDot={{ r: 4, strokeWidth: 2, stroke: "#FFFFFF" }}
                        isAnimationActive={false}
                        connectNulls={false}
                      />
                    ) : null
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] pt-4 text-[12px] text-[#71717A]">
              <div className="flex flex-wrap items-center gap-3">
                <span>Multivariate Log-Rank</span>
                <span className="font-mono font-semibold text-[#09090B] tabular-nums">
                  χ² = {data.clinical_stats.log_rank_chi2.toFixed(4)}
                </span>
                <span className="text-[#D4D4D8]">·</span>
                <span className="font-mono font-semibold text-[#059669] tabular-nums">
                  p = {formatPValue(data.clinical_stats.log_rank_p_value)}
                </span>
              </div>
              <span className="text-[11px]">
                Click legend pills above to isolate individual strata
              </span>
            </div>
          </section>

          {/* 3-Column Hairline Risk Group Summary Strip */}
          <section className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#E4E4E7] md:grid-cols-3">
            {data.summaries.map((summary) => (
              <div key={summary.group} className="bg-white p-6">
                <div className="flex items-center justify-between gap-2">
                  <RiskBadge tier={summary.group} size="md" />
                  <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                    {summary.n_points} events/steps
                  </span>
                </div>

                <div className="mt-5">
                  <p className="font-mono text-[10px] tracking-[0.05em] text-[#71717A] uppercase">
                    Median PFS
                  </p>
                  <p className="mt-1 font-mono text-[26px] font-semibold tracking-tight text-[#09090B] tabular-nums">
                    {formatDays(summary.median_survival_days)}
                  </p>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#E4E4E7] pt-4">
                  <div>
                    <p className="font-mono text-[10px] text-[#71717A]">365d</p>
                    <p className="mt-0.5 font-mono text-[13px] font-semibold text-[#09090B] tabular-nums">
                      {formatPct(summary.pfs_365_days, 1)}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] text-[#71717A]">730d</p>
                    <p className="mt-0.5 font-mono text-[13px] font-semibold text-[#09090B] tabular-nums">
                      {formatPct(summary.pfs_730_days, 1)}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] text-[#71717A]">1095d</p>
                    <p className="mt-0.5 font-mono text-[13px] font-semibold text-[#09090B] tabular-nums">
                      {formatPct(summary.pfs_1095_days, 1)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E4E4E7] pt-3 text-[11px] text-[#71717A]">
                  <span>
                    End of curve (
                    <span className="font-mono tabular-nums">
                      {Math.round(summary.max_timeline)}d
                    </span>
                    )
                  </span>
                  <span className="font-mono font-semibold text-[#09090B] tabular-nums">
                    {formatPct(summary.final_survival_prob, 1)}
                  </span>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
