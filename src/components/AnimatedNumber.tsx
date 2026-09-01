import { useEffect, useRef, useState } from "react";

/**
 * Mjuk uppräkning mellan två värden (ease-out), med respekt för
 * "reducerad rörelse" i systeminställningarna.
 */
export function useAnimatedNumber(value: number, duration = 650) {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const from = fromRef.current;
    const to = value;

    if (reduced || from === to) {
      fromRef.current = to;
      setDisplay(to);
      return;
    }

    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      const next = from + (to - from) * eased;
      setDisplay(next);
      fromRef.current = next;
      if (t < 1) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = to;
      }
    };

    frameRef.current = requestAnimationFrame(tick);
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [value, duration]);

  return display;
}

export function AnimatedAmount({
  value,
  format,
  className,
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
}) {
  const animated = useAnimatedNumber(value);
  return (
    <span className={className} style={{ fontVariantNumeric: "tabular-nums" }}>
      {format(Math.round(animated))}
    </span>
  );
}
