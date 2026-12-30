"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CommandPalette } from "./CommandPalette";
import { TopNav } from "./TopNav";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#09090B]">
      <TopNav onOpenCommand={() => setCmdOpen(true)} />

      <main className="mx-auto w-full max-w-[1400px] flex-1 px-6 py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="border-t border-[#E4E4E7] bg-white/70">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-2 px-6 py-5 text-[12px] text-[#71717A] sm:flex-row sm:items-center sm:justify-between">
          <p className="font-medium text-[#09090B]">
            Breast Cancer Prediction
            <span className="mx-2 font-normal text-[#D4D4D8]">/</span>
            <span className="font-normal text-[#71717A]">
              5-Fold Stratified Survival Benchmark
            </span>
          </p>
          <p>
            Aaryan Anand Mudvikar · B.Tech CSE, MIT-ADT University, Pune
          </p>
        </div>
      </footer>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
