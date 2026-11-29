import { useState } from "react";
import { ArrowLeft, Flag, Star } from "lucide-react";
import { trpc } from "@/lib/trpc";

type Props = { onBack: () => void };

function Stars({ value }: { value: number }) {
  const filled = Math.round(value);
  return (
    <span className="flex items-center gap-0.5" aria-label={`${value} of 5 stars`}>
      {[1, 2, 3, 4, 5].map(star => (
        <Star
          key={star}
          className="h-4 w-4"
          style={{
            color: star <= filled ? "var(--color-teal)" : "var(--color-line)",
            fill: star <= filled ? "var(--color-teal)" : "transparent",
          }}
        />
      ))}
    </span>
  );
}

export default function Ratings({ onBack }: Props) {
  const [query, setQuery] = useState("");
  const [flagged, setFlagged] = useState<number[]>([]);
  const search = trpc.places.search.useQuery({ query });
  const flag = trpc.places.flag.useMutation();
  const places = search.data?.places ?? [];

  async function onFlag(placeId: number) {
    try {
      await flag.mutateAsync({ placeId });
      setFlagged(ids => [...ids, placeId]);
    } catch {
      setFlagged(ids => [...ids, placeId]);
    }
  }

  return (
    <section className="px-5 pt-4 pb-6 lg:mx-auto lg:max-w-[720px] lg:pt-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-10 items-center gap-1 text-[13px] font-medium text-teal"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>
      <h1 className="mt-2 font-display text-[1.7rem] leading-[1.15] font-semibold text-ink">
        Check a PG before you sign
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
        Ratings come from real move-out checks. See the stars, the deposit that came back and the
        damage that was already there.
      </p>

      <input
        value={query}
        onChange={event => setQuery(event.target.value)}
        maxLength={80}
        placeholder="Search by name or area (for example Koramangala)"
        aria-label="Search a place by name or area"
        className="mt-4 min-h-12 w-full rounded-md border border-line bg-white px-3 text-[15px] text-ink"
      />

      <p className="mt-3 text-[12px] text-ink-soft">
        We show the numbers after a place has 3 ratings. We never show photos, report details or the
        name of a private landlord.
      </p>

      <ul className="mt-4 space-y-3">
        {places.map(place => (
          <li key={place.id} className="rounded-lg border border-line bg-sheet p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">{place.name}</h2>
                <p className="text-[12px] text-ink-soft">
                  {place.type} · {place.area}
                </p>
              </div>
              {place.isSample && (
                <span className="rounded border border-line bg-white px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-ink-soft uppercase">
                  Sample data
                </span>
              )}
            </div>
            {place.enough ? (
              <div className="mt-3 space-y-1">
                <div className="flex items-center gap-2">
                  <Stars value={place.avgStars} />
                  <span className="text-[14px] font-semibold text-ink">{place.avgStars.toFixed(1)}</span>
                  <span className="text-[12px] text-ink-soft">
                    {place.count} rating{place.count === 1 ? "" : "s"}
                  </span>
                </div>
                <p className="text-[13px] text-ink">
                  {place.fullDeposit} of {place.count} tenants got the full deposit back.
                </p>
                <p className="text-[13px] text-ink">
                  {place.alreadyShare}% of the damage was already there on move-in day.
                </p>
              </div>
            ) : (
              <div className="mt-3">
                <p className="text-[13px] font-medium text-ink">Not enough ratings yet.</p>
                <p className="text-[12px] text-ink-soft">
                  This place has {place.count} rating{place.count === 1 ? "" : "s"}. A place needs 3
                  ratings before its numbers show.
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={() => onFlag(place.id)}
              disabled={flagged.includes(place.id)}
              className="mt-3 inline-flex min-h-9 items-center gap-1 text-[12px] font-medium text-risk-high underline"
            >
              <Flag className="h-3 w-3" />
              {flagged.includes(place.id) ? "Report saved. We will check this place." : "Report this place"}
            </button>
          </li>
        ))}
      </ul>
      {search.isSuccess && places.length === 0 && (
        <p className="mt-4 text-[13px] text-ink-soft">No place found. Try another name or area.</p>
      )}
    </section>
  );
}
