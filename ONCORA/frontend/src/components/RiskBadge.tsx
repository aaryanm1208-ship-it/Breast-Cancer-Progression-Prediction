import type { RiskTier } from "@/lib/types";

interface RiskBadgeProps {
  tier: RiskTier | string;
  size?: "sm" | "md";
}

const STYLES: Record<
  string,
  { bg: string; text: string; border: string; dot: string }
> = {
  "Low Risk": {
    bg: "bg-[#059669]/[0.07]",
    text: "text-[#047857]",
    border: "border-[#059669]/25",
    dot: "bg-[#059669]",
  },
  "Intermediate Risk": {
    bg: "bg-[#D97706]/[0.08]",
    text: "text-[#B45309]",
    border: "border-[#D97706]/25",
    dot: "bg-[#D97706]",
  },
  "High Risk": {
    bg: "bg-[#E11D48]/[0.07]",
    text: "text-[#BE123C]",
    border: "border-[#E11D48]/25",
    dot: "bg-[#E11D48]",
  },
};

export function RiskBadge({ tier, size = "sm" }: RiskBadgeProps) {
  const s = STYLES[tier] ?? {
    bg: "bg-zinc-100",
    text: "text-zinc-700",
    border: "border-zinc-200",
    dot: "bg-zinc-400",
  };
  const padding =
    size === "md" ? "px-3 py-1 text-[11px]" : "px-2.5 py-0.5 text-[11px]";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${padding} ${s.bg} ${s.text} ${s.border}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {tier}
    </span>
  );
}
