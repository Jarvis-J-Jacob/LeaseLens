import { useRef, useState } from "react";
import { Camera, MessageCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import RatingCard from "@/components/RatingCard";
import {
  photoToDataUrl,
  type MoveInReport,
  type Photo,
} from "@/lib/furniture";

export const SAMPLE_MOVE_OUT = [
  "/sample-photos/moveout-1-sofa.jpg",
  "/sample-photos/moveout-2-dining-table.jpg",
  "/sample-photos/moveout-3-wardrobe.jpg",
  "/sample-photos/moveout-4-mattress.jpg",
];

type Item = { item: string; status: "Already there" | "New damage" | "No change"; detail: string; photo: number };

/** The saved sample answer. It is the fallback when the check is slow or fails. */
const SAMPLE_ANSWER: Item[] = [
  {
    item: "sofa (3-seater)",
    status: "Already there",
    detail: "The same tear on the front left cushion is in both photos.",
    photo: 1,
  },
  {
    item: "dining table",
    status: "Already there",
    detail: "The same deep scratches are on the table top in both photos.",
    photo: 2,
  },
  {
    item: "wardrobes",
    status: "New damage",
    detail: "The left wardrobe door is broken and hangs off one hinge.",
    photo: 3,
  },
  {
    item: "double bed with mattress",
    status: "Already there",
    detail: "The same brown stain is in the middle of the mattress.",
    photo: 4,
  },
];

const TAG_COLOR: Record<Item["status"], string> = {
  "No change": "var(--color-risk-low)",
  "Already there": "var(--color-risk-mid)",
  "New damage": "var(--color-risk-high)",
};

function moveInPhotoFor(report: MoveInReport, name: string): string | null {
  const row = report.rows.find(entry => entry.name.toLowerCase() === name.toLowerCase());
  if (!row || row.photo < 1) return null;
  return report.photos[row.photo - 1] ?? null;
}

type Props = {
  report: MoveInReport | null;
  onBack: () => void;
  onStartSample: () => void;
};

export default function MoveOut({ report, onBack, onStartSample }: Props) {
  const check = trpc.lease.moveOutCheck.useMutation();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [sample, setSample] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState<Item[] | null>(null);
  const [ratingReportId] = useState(
    () =>
      report?.reportId ??
      `LL-MO-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
  );
  const [ratingToken, setRatingToken] = useState<string | null>(null);
  const [before, setBefore] = useState<string[]>(report ? report.photos.slice(0, 4) : []);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const beforeInput = useRef<HTMLInputElement | null>(null);

  async function onBeforeFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    const picked = files ? Array.from(files) : [];
    event.target.value = "";
    if (picked.length === 0) return;
    const added: string[] = [];
    for (const file of picked.slice(0, 4)) {
      try {
        added.push(await photoToDataUrl(file));
      } catch {
        setError("We could not read this photo. Try a clearer photo.");
      }
    }
    if (added.length > 0) setBefore(current => (current.length === 0 ? added : [...added, ...current.slice(added.length)]).slice(0, 4));
  }

  async function onFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    const picked = files ? Array.from(files) : [];
    event.target.value = "";
    if (picked.length === 0) return;
    setError("");
    const room = 10 - photos.length;
    const next: Photo[] = [];
    for (const file of picked.slice(0, room)) {
      try {
        const dataUrl = await photoToDataUrl(file);
        next.push({ preview: dataUrl, dataUrl, takenAt: Date.now() });
      } catch {
        setError("We could not read this photo. Try a clearer photo.");
      }
    }
    if (next.length > 0) {
      setPhotos(current => [...current, ...next].slice(0, 10));
      setSample(false);
    }
  }

  function useSample() {
    setSample(true);
    setPhotos(SAMPLE_MOVE_OUT.map(url => ({ preview: url, takenAt: Date.now() })));
    setError("");
  }

  async function run() {
    if (!report && before.length === 0) {
      setError("Add at least one before photo first.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const names = report
        ? report.rows.filter(row => row.photo > 0).map(row => row.name)
        : before.map((_, index) => `Item ${index + 1}`);
      const moveIn = before
        .map((photo, index) => ({ item: names[index] ?? `Item ${index + 1}`, photo }))
        .filter(entry => entry.photo.startsWith("data:"));
      const payload = {
        photos: photos.map(photo => photo.dataUrl ?? "").filter(Boolean),
        moveIn,
        sample,
        reportId: ratingReportId,
      };
      if (sample) {
        const data = await Promise.race([
          check.mutateAsync(payload),
          new Promise<{ items: Item[]; ratingToken: null }>(resolve =>
            window.setTimeout(() => resolve({ items: SAMPLE_ANSWER, ratingToken: null }), 15000)
          ),
        ]);
        setItems((data.items as Item[]).length > 0 ? (data.items as Item[]) : SAMPLE_ANSWER);
        setRatingToken(null);
      } else {
        const data = await check.mutateAsync(payload);
        setItems(data.items as Item[]);
        setRatingToken(data.ratingToken ?? null);
      }
    } catch (err) {
      if (sample) {
        setItems(SAMPLE_ANSWER);
        setRatingToken(null);
      } else {
        const code = (err as { data?: { code?: string } } | null)?.data?.code;
        setError(
          code === "TOO_MANY_REQUESTS"
            ? "Too many checks. Wait one minute."
            : "We could not read this photo. Try a clearer photo."
        );
      }
    } finally {
      setBusy(false);
    }
  }

  function share() {
    if (!items) return;
    const already = items.filter(item => item.status === "Already there").length;
    const lines = [
      "Move-out check for my rented flat.",
      `${already} of ${items.length} issues were already there on move-in day. Do not pay for them.`,
      `Move-in report ID: ${report?.reportId ?? "not saved"}`,
      "",
      ...items.map(item => `${item.item}: ${item.status}. ${item.detail}`),
      "",
      "LeaseLens, deposit report.",
    ];
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
  }

  const noReport = !report;

  const already = items ? items.filter(item => item.status === "Already there").length : 0;

  return (
    <section className="px-5 pt-6 pb-4">
      <button type="button" onClick={onBack} className="min-h-11 text-sm font-medium text-teal">
        ← Back to the result
      </button>
      <h1 className="font-display mt-2 text-[1.35rem] leading-tight font-semibold text-ink">Move-out check</h1>
      {noReport ? (
        <div className="mt-3 rounded-md border border-line bg-sheet px-4 py-3">
          <p className="text-[14px] text-ink">Scan your flat on move-in day first. Or try the sample.</p>
          <button
            type="button"
            onClick={onStartSample}
            className="mt-2 min-h-10 w-full rounded-md border border-teal bg-teal-soft text-sm font-semibold text-teal-deep"
          >
            Try the sample
          </button>
        </div>
      ) : (
        <p className="mt-1 text-[13px] text-ink-soft">
          Take new photos of the same items. We compare them with move-in day. Report ID: {report.reportId}
        </p>
      )}

      <div className="mt-4 rounded-md border border-line bg-sheet px-4 py-4">
        <h2 className="text-sm font-semibold text-ink">Before (move-in day)</h2>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {before.map((photo, index) => (
            <img key={index} src={photo} alt={`Before photo ${index + 1}`} className="h-16 w-full rounded border border-line object-cover" />
          ))}
          <button
            type="button"
            onClick={() => beforeInput.current?.click()}
            className="flex h-16 items-center justify-center rounded border border-dashed border-line text-[10px] text-ink-soft"
          >
            {before.length === 0 ? "Add before" : "Replace"}
          </button>
        </div>
        <input ref={beforeInput} type="file" accept="image/*" multiple onChange={onBeforeFiles} className="hidden" />
      </div>

      <div className="mt-4 rounded-md border border-line bg-sheet px-4 py-4">
        <h2 className="text-sm font-semibold text-ink">After (move-out day)</h2>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {photos.map((photo, index) => (
            <div key={index} className="relative overflow-hidden rounded border border-line">
              <img src={photo.preview} alt={`Move-out photo ${index + 1}`} className="h-20 w-full object-cover" />
              <span className="absolute bottom-0 left-0 bg-ink/80 px-1 text-[10px] text-white">{index + 1}</span>
            </div>
          ))}
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="flex h-20 flex-col items-center justify-center rounded border border-dashed border-line text-[11px] text-ink-soft"
          >
            <Camera className="h-4 w-4" /> Add photo
          </button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          onChange={onFiles}
          className="hidden"
        />
        <button
          type="button"
          onClick={useSample}
          className="mt-3 min-h-10 w-full rounded-md border border-line bg-white text-sm font-medium text-ink"
        >
          Try sample move-out photos
        </button>
        <button
          type="button"
          onClick={run}
          disabled={busy || photos.length === 0}
          className="mt-2 flex min-h-12 w-full items-center justify-center rounded-md bg-teal px-4 text-base font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Comparing the photos..." : "Compare with move-in day"}
        </button>
        {error && <p className="mt-2 text-[13px] text-risk-high">{error}</p>}
      </div>

      {items && (
        <div className="mt-5">
          <p className="rounded-md border border-line bg-sheet px-4 py-3 text-[14px] font-semibold text-ink">
            {already} of {items.length} issues were already there on move-in day. Do not pay for them.
          </p>
          <ul className="mt-3 space-y-3">
            {items.map((item, index) => (
              <li key={index} className="rounded-md border border-line bg-sheet p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-medium text-ink">{item.item}</span>
                  <span
                    className="rounded border px-1.5 py-0.5 text-[11px] font-semibold"
                    style={{ color: TAG_COLOR[item.status], borderColor: "currentColor" }}
                  >
                    {item.status}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-ink-soft">{item.detail}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {[(report ? moveInPhotoFor(report, item.item) : null) ?? before[item.photo - 1] ?? null, photos[item.photo - 1]?.preview ?? null].map((src, side) => (
                    <figure key={side} className="overflow-hidden rounded border border-line">
                      {src ? (
                        <img
                          src={src}
                          alt={side === 0 ? `Move-in photo of ${item.item}` : `Move-out photo of ${item.item}`}
                          className="h-24 w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-24 items-center justify-center text-[11px] text-ink-soft">
                          No photo
                        </div>
                      )}
                      <figcaption className="px-1 py-0.5 text-[10px] text-ink-soft">
                        {side === 0 ? "Move-in" : "Move-out"}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={share}
            className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-teal bg-teal-soft px-4 text-sm font-semibold text-teal-deep"
          >
            <MessageCircle className="h-4 w-4" /> Share deposit report
          </button>
          <RatingCard
            token={ratingToken}
            newDamageCount={items.filter(item => item.status === "New damage").length}
            alreadyThereCount={items.filter(item => item.status === "Already there").length}
          />
        </div>
      )}
    </section>
  );
}
