import { useMemo, useState } from "react";
import { Check, Copy, Download, MessageCircle } from "lucide-react";
import {
  DRAFT_LINE,
  dateTimeText,
  downloadCounterPdf,
  landlordLetter,
  PROTECTION_TEXT,
  summaryLine,
  whatsappText,
  type CounterClause,
  type Row,
} from "@/lib/furniture";
import { copyText, type Language } from "@/lib/lease";
import { cardText } from "@/lib/cardText";

type Props = {
  language: Language;
  rows: Row[];
  changes: CounterClause[];
  photos: string[];
  reportId: string;
  createdAt: number;
  photoTimes: number[];
  onBack: () => void;
};

export default function CounterAgreement({
  language,
  rows,
  changes,
  photos,
  reportId,
  createdAt,
  photoTimes,
  onBack,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<boolean[]>(() => changes.map(() => true));
  const [copied, setCopied] = useState(false);
  const selected = useMemo(
    () => changes.filter((_, index) => picked[index] !== false),
    [changes, picked]
  );
  const letter = useMemo(() => landlordLetter(selected), [selected]);
  function toggle(index: number) {
    setPicked(current => {
      const next = changes.map((_, i) => (i === index ? !(current[i] !== false) : current[i] !== false));
      return next;
    });
    setCopied(false);
  }
  const damaged = rows.filter(row => row.status === "Damaged" && row.photo > 0);

  function share() {
    const text = whatsappText(rows, changes, reportId);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  return (
    <section className="px-5 pt-6 pb-4">
      <button type="button" onClick={onBack} className="min-h-11 text-sm font-medium text-teal">
        ← Back to the furniture check
      </button>

      <div className="mt-2 rounded-md border border-line bg-sheet px-4 py-5">
        <h1 className="font-display text-[1.35rem] leading-tight font-semibold text-ink">
          Counter agreement and move-in report
        </h1>
        {language !== "en" && (
          <p className="mt-2 text-[13px] font-medium text-teal-deep">
            {cardText(language).counterEnglish}
          </p>
        )}
        <p className="mt-2 text-[13px] text-ink-soft">Date and time: {dateTimeText(createdAt)}</p>
        <p className="text-[13px] font-semibold text-ink">Report ID: {reportId}</p>
        <p className="text-[13px] text-ink-soft">Landlord: ____________________</p>

        <h2 className="font-display mt-5 text-base font-semibold text-ink">Part 1: Proposed changes</h2>
        <ol className="mt-2 space-y-3">
          {changes.map((change, index) => (
            <li key={index} className="text-[14px] leading-relaxed">
              <label className="mb-1 flex items-center gap-2 text-[12px] font-medium text-ink-soft">
                <input
                  type="checkbox"
                  checked={picked[index] !== false}
                  onChange={() => toggle(index)}
                  className="h-4 w-4 accent-teal"
                />
                {picked[index] !== false ? "Include in my message" : "Leave out of my message"}
              </label>
              <span
                className="mb-1 inline-block rounded border px-1.5 py-0.5 text-[11px] font-semibold"
                style={{
                  color: change.risk === "High" ? "var(--color-risk-high)" : "var(--color-risk-mid)",
                  borderColor: "currentColor",
                }}
              >
                {change.risk === "High" ? "High risk" : "Medium risk"}
              </span>
              <p className="clause-quote">“{change.clause}”</p>
              <p className="mt-1.5 text-ink">
                <span className="font-semibold text-teal-deep">Proposed: </span>
                {change.fairer}
              </p>
            </li>
          ))}
        </ol>

        <h2 className="font-display mt-6 text-base font-semibold text-ink">Message to landlord</h2>
        <textarea
          readOnly
          value={letter}
          rows={10}
          className="mt-2 w-full rounded border border-line bg-paper px-3 py-2 text-[13px] leading-relaxed text-ink"
        />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={async () => {
              await copyText(letter);
              setCopied(true);
            }}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-teal bg-teal-soft px-3 text-sm font-semibold text-teal-deep"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy message"}
          </button>
          <button
            type="button"
            onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(letter)}`, "_blank", "noopener")}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-teal px-3 text-sm font-semibold text-white"
          >
            <MessageCircle className="h-4 w-4" /> Send on WhatsApp
          </button>
        </div>

        <h2 className="font-display mt-6 text-base font-semibold text-ink">
          Part 2: Move-in condition report
        </h2>
        <p className="mt-1 text-[13px] text-ink-soft">{summaryLine(rows)}</p>
        <ul className="mt-2 divide-y divide-line">
          {rows.map(row => (
            <li key={row.name} className="py-2 text-[14px] leading-snug">
              <span className="font-medium">{row.name}</span>: {row.found} of {row.agreed}. Condition:{" "}
              {row.condition}.
              {row.issues.length > 0 && (
                <span className="text-ink-soft"> {row.issues.join("; ")}.</span>
              )}
            </li>
          ))}
        </ul>

        {damaged.length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {damaged.map(row => (
              <figure key={row.name} className="overflow-hidden rounded border border-line">
                <img
                  src={photos[row.photo - 1]}
                  alt={`Photo ${row.photo}: ${row.name}`}
                  className="h-24 w-full object-cover"
                />
                <figcaption className="px-1.5 py-1 text-[11px] text-ink-soft">
                  {row.name} (photo {row.photo})
                </figcaption>
              </figure>
            ))}
          </div>
        )}

        <h2 className="font-display mt-6 text-base font-semibold text-ink">Part 3: Tenant protection clause</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-ink">{PROTECTION_TEXT}</p>

        <h2 className="font-display mt-6 text-base font-semibold text-ink">Signatures</h2>
        <p className="mt-2 text-[13px] text-ink">Landlord: ______________________  Date: __________</p>
        <p className="mt-2 text-[13px] text-ink">Tenant: ________________________  Date: __________</p>

        <p className="mt-5 border-t border-line pt-3 text-[11px] text-ink-soft">{DRAFT_LINE}</p>
      </div>

      <button
        type="button"
        onClick={async () => {
          setBusy(true);
          try {
            await downloadCounterPdf({ rows, changes: selected, photos, reportId, createdAt, photoTimes });
          } finally {
            setBusy(false);
          }
        }}
        disabled={busy}
        className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-teal px-4 text-base font-semibold text-white transition-colors duration-200 hover:bg-teal-deep"
      >
        <Download className="h-4 w-4" />
        {busy ? "Making the PDF..." : "Download PDF"}
      </button>
      <button
        type="button"
        onClick={share}
        className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-teal bg-teal-soft px-4 text-sm font-semibold text-teal-deep"
      >
        <MessageCircle className="h-4 w-4" /> Share on WhatsApp
      </button>
    </section>
  );
}
