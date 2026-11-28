import { Camera, Loader2, Plus, Trash2 } from "lucide-react";
import type { FurnitureItem, Photo } from "@/lib/furniture";

type Props = {
  list: FurnitureItem[];
  onListChange: (list: FurnitureItem[]) => void;
  photos: Photo[];
  onAddFiles: (files: FileList) => void;
  onRemovePhoto: (index: number) => void;
  onLoadSample: () => void;
  onCheck: () => void;
  busy: boolean;
  error: string;
  sample: boolean;
  onBack: () => void;
};

export default function FurnitureScan({
  list,
  onListChange,
  photos,
  onAddFiles,
  onRemovePhoto,
  onLoadSample,
  onCheck,
  busy,
  error,
  sample,
  onBack,
}: Props) {
  function update(index: number, patch: Partial<FurnitureItem>) {
    onListChange(list.map((item, position) => (position === index ? { ...item, ...patch } : item)));
  }

  return (
    <section className="px-5 pt-6 pb-4">
      <button type="button" onClick={onBack} className="min-h-11 text-sm font-medium text-teal">
        ← Back to the agreement check
      </button>

      <h1 className="font-display mt-2 text-[1.6rem] leading-tight font-semibold text-ink">
        Scan your flat
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
        Take photos of each room on move-in day. We check the furniture against the agreement.
      </p>

      <h2 className="field-label mt-6">Items in the agreement</h2>
      {list.length === 0 ? (
        <p className="mt-2 rounded-md border border-line bg-sheet px-3 py-3 text-sm text-ink">
          No furniture list found. Add the items yourself.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line rounded-md border border-line bg-sheet">
          {list.map((item, index) => (
            <li key={`${index}-${item.name}`} className="flex items-center gap-2 px-3 py-2">
              <input
                aria-label="Item name"
                value={item.name}
                onChange={event => update(index, { name: event.target.value })}
                className="min-h-9 min-w-0 flex-1 bg-transparent text-[15px] text-ink"
              />
              <div className="flex items-center rounded border border-line">
                <button
                  type="button"
                  aria-label="One less"
                  onClick={() => update(index, { quantity: Math.max(1, item.quantity - 1) })}
                  className="min-h-9 w-8 text-ink-soft"
                >
                  −
                </button>
                <span className="w-6 text-center text-sm font-semibold">{item.quantity}</span>
                <button
                  type="button"
                  aria-label="One more"
                  onClick={() => update(index, { quantity: item.quantity + 1 })}
                  className="min-h-9 w-8 text-ink-soft"
                >
                  +
                </button>
              </div>
              <button
                type="button"
                aria-label={`Remove ${item.name}`}
                onClick={() => onListChange(list.filter((_, position) => position !== index))}
                className="grid h-9 w-8 place-items-center text-ink-soft"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => onListChange([...list, { name: "New item", quantity: 1 }])}
        className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-teal"
      >
        <Plus className="h-4 w-4" /> Add an item
      </button>

      <h2 className="field-label mt-6">Photos of the flat (maximum 10)</h2>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {photos.map((photo, index) => (
          <div key={photo.preview} className="relative aspect-square overflow-hidden rounded-md border border-line">
            <img src={photo.preview} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              aria-label={`Remove photo ${index + 1}`}
              onClick={() => onRemovePhoto(index)}
              className="absolute top-1 right-1 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 text-[11px] text-white">
              {index + 1}
            </span>
          </div>
        ))}
        {photos.length < 10 && (
          <label className="grid aspect-square place-items-center rounded-md border border-dashed border-input bg-sheet text-ink-soft">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
            <span className="mt-1 text-xs">Add photo</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              multiple
              className="sr-only"
              disabled={busy}
              onChange={event => {
                if (event.target.files?.length) onAddFiles(event.target.files);
                event.target.value = "";
              }}
            />
          </label>
        )}
      </div>
      {sample && <p className="mt-2 text-xs text-ink-soft">Sample photos: 4 photos of a furnished flat.</p>}

      {error && (
        <p role="alert" className="mt-4 rounded-md border border-risk-high/30 bg-risk-high/5 px-3 py-2 text-sm text-risk-high">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={onCheck}
        disabled={busy || photos.length === 0}
        className="mt-5 min-h-12 w-full rounded-md bg-teal px-4 text-base font-semibold text-white transition-colors duration-200 hover:bg-teal-deep disabled:opacity-50"
      >
        {busy ? "Checking the photos..." : "Check my furniture"}
      </button>
      {photos.length === 0 && (
        <p className="mt-1.5 text-center text-[12px] text-ink-soft">Add at least 1 photo of the flat.</p>
      )}
      <button
        type="button"
        onClick={onLoadSample}
        className="mt-2 min-h-11 w-full text-sm font-medium text-teal underline decoration-teal/40 underline-offset-4"
      >
        Try sample photos
      </button>
    </section>
  );
}
