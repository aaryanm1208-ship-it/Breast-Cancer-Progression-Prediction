"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Search, User, X } from "lucide-react";
import { api } from "@/lib/api";
import type { PatientRecord } from "@/lib/types";
import { NAV_ITEMS } from "./TopNav";
import { RiskBadge } from "./RiskBadge";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!open || loaded) return;
    let active = true;
    api
      .patients()
      .then((res) => {
        if (!active) return;
        setPatients(res.patients);
        setLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [open, loaded]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const filteredNav = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV_ITEMS;
    return NAV_ITEMS.filter((n) => n.label.toLowerCase().includes(q));
  }, [query]);

  const filteredPatients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.usubjid.toLowerCase().includes(q) ||
        p.risk_tier.toLowerCase().includes(q)
    );
  }, [patients, query]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="cmd-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#09090B]/35 px-4 pt-[12vh] backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            key="cmd-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Quick navigation and patient search"
            initial={{ opacity: 0, scale: 0.98, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -4 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-lg overflow-hidden rounded-xl border border-[#E4E4E7] bg-white shadow-2xl shadow-zinc-950/10"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Input row */}
            <div className="flex items-center gap-3 border-b border-[#E4E4E7] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[#71717A]" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a view or search patient USUBJID..."
                className="flex-1 bg-transparent text-[13px] text-[#09090B] placeholder:text-[#71717A] focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="rounded-md p-1 text-[#71717A] transition-colors hover:bg-zinc-100 hover:text-[#09090B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2">
              {/* Views */}
              {filteredNav.length > 0 ? (
                <div className="mb-2">
                  <p className="px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.06em] text-[#71717A] uppercase">
                    Views
                  </p>
                  {filteredNav.map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => go(item.href)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-[#09090B] transition-colors hover:bg-[#F7F8FA]"
                    >
                      <span>{item.label}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#71717A]" />
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Patients */}
              {filteredPatients.length > 0 ? (
                <div className="border-t border-[#E4E4E7] pt-2">
                  <p className="px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.06em] text-[#71717A] uppercase">
                    Test Cohort Subjects ({filteredPatients.length})
                  </p>
                  {filteredPatients.map((patient) => (
                    <button
                      key={patient.usubjid}
                      type="button"
                      onClick={() =>
                        go(
                          `/patients?id=${encodeURIComponent(patient.usubjid)}`
                        )
                      }
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[#F7F8FA]"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <User className="h-3.5 w-3.5 shrink-0 text-[#71717A]" />
                        <span className="font-mono text-[12px] font-medium text-[#09090B] truncate">
                          {patient.usubjid}
                        </span>
                      </span>
                      <span className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                          {patient.prediction.toFixed(4)}
                        </span>
                        <RiskBadge tier={patient.risk_tier} />
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}

              {filteredNav.length === 0 && filteredPatients.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-[#71717A]">
                  No matching views or patient USUBJIDs.
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-between border-t border-[#E4E4E7] bg-[#F7F8FA] px-4 py-2 text-[10px] text-[#71717A]">
              <span>Breast Cancer Prediction · Quick Jump</span>
              <span className="font-mono">ESC to close</span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
