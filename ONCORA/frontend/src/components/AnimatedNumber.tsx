"use client";

import { useEffect, useRef, useState } from "react";
import { animate } from "framer-motion";

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  useGrouping?: boolean;
  className?: string;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  duration = 0.65,
  prefix = "",
  suffix = "",
  useGrouping = false,
  className = "",
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState<string>(() =>
    formatValue(value, decimals, useGrouping)
  );
  const prevRef = useRef<number>(0);

  useEffect(() => {
    const startVal = prevRef.current;
    prevRef.current = value;
    const controls = animate(startVal, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplay(formatValue(latest, decimals, useGrouping));
      },
    });
    return () => controls.stop();
  }, [value, decimals, duration, useGrouping]);

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

function formatValue(val: number, decimals: number, useGrouping: boolean): string {
  if (useGrouping) {
    return val.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }
  return val.toFixed(decimals);
}
