"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Search } from "lucide-react";
import { api } from "@/lib/api";

export const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/overview", label: "Overview" },
  { href: "/survival", label: "Survival" },
  { href: "/patients", label: "Patients" },
  { href: "/explainability", label: "Shift & SHAP" },
  { href: "/methodology", label: "Architecture" },
] as const;

interface TopNavProps {
  onOpenCommand: () => void;
}

export function TopNav({ onOpenCommand }: TopNavProps) {
  const pathname = usePathname();
  const [apiStatus, setApiStatus] = useState<"checking" | "ok" | "offline">(
    "checking"
  );

  useEffect(() => {
    let active = true;
    const ping = async () => {
      try {
        const res = await api.health();
        if (!active) return;
        setApiStatus(res.status === "ok" ? "ok" : "offline");
      } catch {
        if (!active) return;
        setApiStatus("offline");
      }
    };
    void ping();
    const timer = window.setInterval(ping, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-[#F7F8FA]/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-4 px-6">
        {/* Left: Minimal monochrome wordmark */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 text-[#09090B] transition-opacity hover:opacity-80"
        >
          <span
            aria-hidden="true"
            className="flex h-6 w-6 items-center justify-center rounded-md bg-[#09090B] font-mono text-[10px] font-semibold tracking-tight text-white"
          >
            BC
          </span>
          <span className="text-[13px] font-semibold tracking-[-0.02em] whitespace-nowrap">
            Breast Cancer Prediction
          </span>
        </Link>

        {/* Center: Floating segmented pill nav with layoutId */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center rounded-full border border-[#E4E4E7] bg-white p-1 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative rounded-full px-3.5 py-1 text-[12px] font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? "text-white"
                    : "text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                {isActive ? (
                  <motion.span
                    layoutId="nav-pill-active"
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-full bg-[#09090B]"
                  />
                ) : null}
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right: Ctrl+K trigger + live green API status dot */}
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenCommand}
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-[12px] text-[#71717A] transition-colors hover:border-[#09090B]/30 hover:text-[#09090B]"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Search</span>
            <kbd className="rounded border border-[#E4E4E7] bg-[#F7F8FA] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[#71717A]">
              Ctrl K
            </kbd>
          </button>

          <div
            title={
              apiStatus === "ok"
                ? "FastAPI connected (127.0.0.1:8000)"
                : apiStatus === "checking"
                ? "Checking FastAPI status..."
                : "FastAPI unreachable at 127.0.0.1:8000"
            }
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-[11px] font-medium text-[#09090B]"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                apiStatus === "ok"
                  ? "bg-[#059669]"
                  : apiStatus === "checking"
                  ? "bg-[#D97706] animate-pulse"
                  : "bg-[#E11D48]"
              }`}
            />
            <span className="hidden font-mono text-[10px] text-[#71717A] lg:inline">
              {apiStatus === "ok"
                ? "API Live"
                : apiStatus === "checking"
                ? "Checking"
                : "Offline"}
            </span>
          </div>
        </div>
      </div>

      {/* Compact mobile nav strip */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-[#E4E4E7] bg-white/95 px-4 py-1.5 md:hidden">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap ${
                isActive
                  ? "bg-[#09090B] text-white"
                  : "text-[#71717A] hover:text-[#09090B]"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
