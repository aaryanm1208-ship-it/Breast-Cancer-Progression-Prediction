"use client";

import { AlertCircle, RefreshCw } from "lucide-react";

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="rounded-xl border border-[#E4E4E7] bg-white p-6">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#E11D48]" />
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold tracking-tight text-[#09090B]">
            Unable to reach prediction API
          </h3>
          <p className="mt-1 font-mono text-xs text-[#71717A] break-all">
            {message}
          </p>
          <p className="mt-2.5 text-xs text-[#71717A]">
            Confirm the FastAPI service is running at{" "}
            <code className="rounded border border-[#E4E4E7] bg-[#F7F8FA] px-1.5 py-0.5 font-mono text-[#09090B]">
              http://127.0.0.1:8000
            </code>{" "}
            via{" "}
            <code className="rounded border border-[#E4E4E7] bg-[#F7F8FA] px-1.5 py-0.5 font-mono text-[#09090B]">
              python -m uvicorn main:app --reload --port 8000
            </code>
            .
          </p>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#09090B] bg-[#09090B] px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-85"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
