import type {
  HealthResponse,
  MetricsResponse,
  PatientsResponse,
  SchemaResponse,
  ShapResponse,
  ShiftResponse,
  SurvivalResponse,
} from "./types";

// Empty default routes through Next.js same-origin rewrite (/api/* -> 127.0.0.1:8000/api/*)
// so localhost, 127.0.0.1, and LAN IP origins all work with zero CORS or PNA failures.
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

async function fetchJson<T>(endpoint: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body && typeof body.detail === "string") {
        detail = body.detail;
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(`Failed to fetch ${endpoint}: ${detail}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => fetchJson<HealthResponse>("/api/health"),
  metrics: () => fetchJson<MetricsResponse>("/api/metrics"),
  survival: () => fetchJson<SurvivalResponse>("/api/survival"),
  shap: () => fetchJson<ShapResponse>("/api/shap"),
  shift: () => fetchJson<ShiftResponse>("/api/shift"),
  schema: () => fetchJson<SchemaResponse>("/api/schema"),
  patients: (search?: string) => {
    const query = search?.trim()
      ? `?search=${encodeURIComponent(search.trim())}`
      : "";
    return fetchJson<PatientsResponse>(`/api/patients${query}`);
  },
  patientReportUrl: (usubjid: string) =>
    `${API_BASE_URL}/api/patients/${encodeURIComponent(usubjid)}/report`,
};
