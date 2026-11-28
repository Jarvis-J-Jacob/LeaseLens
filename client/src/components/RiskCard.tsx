import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyText, riskColor, riskTag, type RiskItem } from "@/lib/lease";

type Props = {
  item: RiskItem;
  rank: number;
};

/** One risky clause, shown as an annotated page from the agreement. */
export default function RiskCard({ item, rank }: Props) {
  const [copied, setCopied] = useState(false);
  const color = riskColor(item.risk);

  async function onCopy() {
    const ok = await copyText(item.ask_landlord);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <article
      className="reveal relative bg-sheet px-4 pt-4 pb-5"
      style={{ borderTop: `3px solid ${color}`, boxShadow: "0 1px 0 var(--color-line)" }}
    >
      <header className="mb-3 flex items-center justify-between gap-3">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
          style={{ color, background: `color-mix(in srgb, ${color} 10%, white)` }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
          {riskTag(item.risk)}
        </span>
        <span className="font-mono text-xs text-ink-soft/70">
          {String(rank).padStart(2, "0")}
        </span>
      </header>

      <blockquote className="clause-quote mb-4">“{item.clause}”</blockquote>

      <div className="space-y-3 text-[0.9375rem] leading-relaxed text-ink">
        <div>
          <p className="field-label">What it means</p>
          <p className="mt-0.5">{item.meaning}</p>
        </div>
        <div>
          <p className="field-label">Why it matters</p>
          <p className="mt-0.5">{item.why_it_matters}</p>
        </div>
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="field-label">Ask your landlord</p>
            <p className="mt-1 text-[0.9375rem] leading-relaxed text-teal-deep">
              {item.ask_landlord}
            </p>
          </div>
          <button
            type="button"
            onClick={onCopy}
            aria-label="Copy this question"
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-line bg-paper px-3 text-sm font-medium text-ink transition-colors duration-200 hover:border-teal hover:text-teal"
          >
            {copied ? <Check className="h-4 w-4 text-risk-low" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </article>
  );
}
