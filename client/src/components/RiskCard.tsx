import { useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  caseCategoryLabel,
  copyText,
  outcomeLabel,
  riskColor,
  riskTag,
  type RiskItem,
} from "@/lib/lease";

type Props = {
  item: RiskItem;
  rank: number;
};

const MODEL_LAW_NOTE = "This is a model law. It is not in force in Karnataka yet.";
const NO_LAW_LINE = "No rent law covers this clause. You can still ask for a change.";

/** One risky clause, shown as an annotated page from the agreement. */
export default function RiskCard({ item, rank }: Props) {
  const [copied, setCopied] = useState(false);
  const [copiedWording, setCopiedWording] = useState(false);
  const [showCases, setShowCases] = useState(false);
  const color = riskColor(item.risk);
  const law = item.law_reference?.trim() ?? "";
  const safer = item.safer_text?.trim() ?? "";
  const isModelLaw = /model tenancy act/i.test(law);
  const casesTotal = item.cases_total ?? 0;
  const casesRefund = item.cases_refund ?? 0;
  const cases = item.cases ?? [];
  const showCaseSection = casesTotal >= 2 && cases.length > 0;

  async function onCopy() {
    const ok = await copyText(item.ask_landlord);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  async function onCopyWording() {
    const ok = await copyText(safer);
    if (!ok) return;
    setCopiedWording(true);
    window.setTimeout(() => setCopiedWording(false), 1600);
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
        {law && (
          <div>
            <p className="field-label">What the law says</p>
            <p className="mt-0.5">{law === "None found" ? NO_LAW_LINE : law}</p>
            {isModelLaw && (
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">{MODEL_LAW_NOTE}</p>
            )}
          </div>
        )}
        {showCaseSection && (
          <div>
            <p className="field-label">What courts decided</p>
            <p className="mt-0.5">
              In {casesRefund} of {casesTotal} home rental cases about{" "}
              {caseCategoryLabel(item.category)}, the court ordered a refund.
            </p>
            <button
              type="button"
              onClick={() => setShowCases(value => !value)}
              aria-expanded={showCases}
              className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-teal underline underline-offset-4"
            >
              {showCases ? "Hide the cases" : "See the cases"}
            </button>
            {showCases && (
              <ul className="mt-1 space-y-2 border-l-2 border-line pl-3">
                {cases.map(entry => (
                  <li key={entry.source_url} className="text-sm leading-snug">
                    <span className="font-medium text-ink">{entry.name}</span>
                    <span className="text-ink-soft">
                      {" "}
                      · {entry.court}, {entry.year} · {outcomeLabel(entry.outcome)}
                    </span>
                    <a
                      href={entry.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-1 whitespace-nowrap text-teal underline underline-offset-2"
                    >
                      Source
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              Past cases do not decide your case.
            </p>
          </div>
        )}
        {safer && (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="field-label">Fairer wording</p>
              <p className="mt-1 text-[0.9375rem] leading-relaxed text-teal-deep">{safer}</p>
            </div>
            <button
              type="button"
              onClick={onCopyWording}
              aria-label="Copy the fairer wording"
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-line bg-paper px-3 text-sm font-medium text-ink transition-colors duration-200 hover:border-teal hover:text-teal"
            >
              {copiedWording ? (
                <Check className="h-4 w-4 text-risk-low" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copiedWording ? "Copied" : "Copy"}
            </button>
          </div>
        )}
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
