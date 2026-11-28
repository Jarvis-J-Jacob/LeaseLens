import { useEffect, useState } from "react";
import { scoreBand } from "@/lib/lease";

type Props = { score: number };

/** The Lease Score as a notary-style seal with a progress ring. */
export default function ScoreSeal({ score }: Props) {
  const band = scoreBand(score);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(score);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 700);
      setShown(Math.round(score * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [score]);

  const radius = 84;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      className="relative grid h-52 w-52 place-items-center"
      role="img"
      aria-label={`Lease score ${score} out of 100, ${band.word} agreement`}
    >
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90">
        <circle
          cx="100"
          cy="100"
          r="96"
          fill="none"
          stroke="var(--color-line)"
          strokeWidth="1"
          strokeDasharray="2 5"
        />
        <circle cx="100" cy="100" r={radius} fill="none" stroke="#eeebe2" strokeWidth="7" />
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="none"
          stroke={band.color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - shown / 100)}
        />
      </svg>
      <div className="flex flex-col items-center">
        <span
          className="font-display text-[3.4rem] leading-none font-semibold tracking-tight"
          style={{ color: band.color }}
        >
          {shown}
        </span>
        <span className="mt-1 text-xs font-medium text-ink-soft">Lease score of 100</span>
      </div>
    </div>
  );
}
