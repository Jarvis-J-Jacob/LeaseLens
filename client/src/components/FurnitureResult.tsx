import { FileText, Loader2 } from "lucide-react";
import { statusColor, summaryLine, type Row } from "@/lib/furniture";

type Props = {
  rows: Row[];
  photos: string[];
  onMakeCounter: () => void;
  onBack: () => void;
  busy: boolean;
  error: string;
};

export default function FurnitureResult({ rows, photos, onMakeCounter, onBack, busy, error }: Props) {
  const damaged = rows.filter(row => row.condition === "Damaged" && row.photo > 0);

  return (
    <section className="px-5 pt-6 pb-4">
      <button type="button" onClick={onBack} className="min-h-11 text-sm font-medium text-teal">
        ← Back to the photos
      </button>

      <h1 className="font-display mt-2 text-[1.5rem] leading-tight font-semibold text-ink">
        Furniture check
      </h1>
      <p className="mt-2 rounded-md border border-line bg-sheet px-3 py-3 text-[15px] leading-relaxed font-medium text-ink">
        {summaryLine(rows)}
      </p>

      <div className="mt-4 overflow-hidden rounded-md border border-line bg-sheet">
        <div className="grid grid-cols-[1.4fr_0.6fr_0.6fr_0.8fr] gap-1 border-b border-line bg-paper px-3 py-2 text-[11px] font-semibold text-ink-soft">
          <span>Item</span>
          <span className="text-center">In agreement</span>
          <span className="text-center">Found</span>
          <span className="text-right">Condition</span>
        </div>
        {rows.map(row => (
          <div key={row.name} className="border-b border-line px-3 py-2.5 last:border-0">
            <div className="grid grid-cols-[1.4fr_0.6fr_0.6fr_0.8fr] items-center gap-1">
              <span className="text-[14px] font-medium text-ink">{row.name}</span>
              <span className="text-center text-[14px] text-ink-soft">{row.agreed}</span>
              <span
                className="text-center text-[14px] font-semibold"
                style={{ color: row.found < row.agreed ? "var(--color-risk-high)" : "var(--color-ink)" }}
              >
                {row.found}
              </span>
              <span className="flex flex-col items-end gap-0.5">
                {row.status === "Missing" && (
                  <span className="rounded border px-1 text-[11px] font-semibold" style={{ color: "var(--color-risk-high)", borderColor: "currentColor" }}>
                    {row.notSeen ? "Missing" : `${row.missing} missing`}
                  </span>
                )}
                {!row.notSeen && (row.condition === "Damaged" || row.issues.length > 0) && (
                  <span
                    className="rounded border px-1 text-[11px] font-semibold"
                    style={{ color: statusColor(row.condition === "Damaged" ? "Damaged" : "Minor wear"), borderColor: "currentColor" }}
                  >
                    {row.condition === "Damaged" ? "Damaged" : "Minor wear"}
                  </span>
                )}
                {row.status === "OK" && (
                  <span className="rounded border px-1 text-[11px] font-semibold" style={{ color: statusColor("OK"), borderColor: "currentColor" }}>
                    OK
                  </span>
                )}
              </span>
            </div>
            {row.notSeen ? (
              <p className="mt-1 text-[12px] leading-snug text-ink-soft">Not seen in any photo.</p>
            ) : (
              row.issues.length > 0 && (
                <p className="mt-1 text-[12px] leading-snug text-ink-soft">{row.issues.join("; ")}</p>
              )
            )}
          </div>
        ))}
      </div>

      {damaged.length > 0 && (
        <>
          <h2 className="field-label mt-6">Damaged items</h2>
          <div className="mt-2 space-y-3">
            {damaged.map(row => (
              <figure key={row.name} className="overflow-hidden rounded-md border border-line bg-sheet">
                <img
                  src={photos[row.photo - 1]}
                  alt={`Photo ${row.photo}: ${row.name}`}
                  className="h-40 w-full object-cover"
                />
                <figcaption className="px-3 py-2 text-[13px] leading-snug text-ink">
                  <span className="font-semibold">{row.name}</span>: {row.issues.join("; ") || "Damage"}
                  <span className="text-ink-soft"> (photo {row.photo})</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-md border border-risk-high/30 bg-risk-high/5 px-3 py-2 text-sm text-risk-high">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={onMakeCounter}
        disabled={busy}
        className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-teal px-4 text-base font-semibold text-white transition-colors duration-200 hover:bg-teal-deep"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
        {busy ? "Writing the document..." : "Make my counter agreement"}
      </button>
    </section>
  );
}
