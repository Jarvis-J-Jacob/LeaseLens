import { useState } from "react";
import { Flag, Star } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { getBrowserId } from "@/lib/browser";

const TYPES = ["PG", "co-living", "property manager"] as const;
const DEPOSITS = [
  { value: "full", label: "Full deposit came back" },
  { value: "part", label: "Part of it came back" },
  { value: "none", label: "Nothing came back" },
] as const;

const ERRORS: Record<string, string> = {
  ALREADY_RATED: "This move-out report already gave a rating.",
  DAILY_LIMIT: "You can give 5 ratings in one day. Please try again tomorrow.",
  PLACE_REQUIRED: "Pick a place or add a new one.",
  PLACE_NOT_FOUND: "This place is not in the list. Add it as a new place.",
};

type Props = {
  /** The signed token from a real move-out check. A sample check has no token. */
  token: string | null;
  newDamageCount: number;
  alreadyThereCount: number;
};

export default function RatingCard({ token, newDamageCount, alreadyThereCount }: Props) {
  const utils = trpc.useUtils();
  const search = trpc.places.search.useQuery({ query: "" });
  const rate = trpc.places.rate.useMutation();
  const flag = trpc.places.flag.useMutation();

  const [query, setQuery] = useState("");
  const [placeId, setPlaceId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<string>("PG");
  const [area, setArea] = useState("");
  const [stars, setStars] = useState(0);
  const [deposit, setDeposit] = useState<string>("");
  const [saved, setSaved] = useState(false);
  const [flagged, setFlagged] = useState(false);
  const [error, setError] = useState("");

  const places = (search.data?.places ?? []).filter(place =>
    `${place.name} ${place.area}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!token) return setError("Sample data cannot be rated. Run a move-out check with your photos.");
    if (!adding && placeId === null) return setError(ERRORS.PLACE_REQUIRED);
    if (stars < 1) return setError("Pick 1 to 5 stars.");
    if (!deposit) return setError("Pick how much deposit came back.");
    try {
      await rate.mutateAsync({
        placeId: adding ? undefined : placeId ?? undefined,
        place: adding ? { name, type, area } : undefined,
        stars,
        depositReturned: deposit,
        token,
        browserId: getBrowserId(),
      });
      setSaved(true);
      await utils.places.search.invalidate();
    } catch (err) {
      const message = (err as { message?: string }).message ?? "";
      const key = Object.keys(ERRORS).find(code => message.includes(code));
      setError(key ? ERRORS[key] : "The rating was not saved. Please try again.");
    }
  }

  async function onFlag() {
    if (placeId === null) return;
    try {
      await flag.mutateAsync({ placeId });
      setFlagged(true);
    } catch {
      setError("The report was not saved. Please try again.");
    }
  }

  return (
    <section id="rate-card" className="mt-6 rounded-lg border border-line bg-sheet p-4">
      <h2 className="font-display text-[1.05rem] font-semibold text-ink">
        Is this a PG or a co-living flat? Rate it.
      </h2>
      <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
        Rate a business only: a PG, a co-living brand or a property management company. Do not rate a
        private person. The public page shows only the stars and the counts.
      </p>

      {!token ? (
        <p className="mt-3 rounded-md border border-line bg-white px-3 py-2 text-[13px] text-ink-soft">
          Sample data cannot be rated. Run a move-out check with your own photos to give a rating.
        </p>
      ) : saved ? (
        <div className="mt-3">
          <p className="text-[14px] font-semibold text-teal-deep">Thank you. Your rating is saved.</p>
          <p className="mt-1 text-[12px] text-ink-soft">
            {alreadyThereCount} issues were already there and {newDamageCount} were new damage.
          </p>
          {placeId !== null && (
            <button
              type="button"
              onClick={onFlag}
              disabled={flagged}
              className="mt-2 inline-flex min-h-9 items-center gap-1 text-[12px] font-medium text-risk-high underline"
            >
              <Flag className="h-3 w-3" />
              {flagged ? "Report saved. We will check this place." : "Report this place"}
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-3 space-y-4">
          <div>
            <label className="text-[13px] font-medium text-ink" htmlFor="place-search">
              Pick the place
            </label>
            <input
              id="place-search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search a name or an area"
              className="mt-1 min-h-11 w-full rounded-md border border-line bg-white px-3 text-[14px] text-ink"
            />
            <div className="mt-2 max-h-44 space-y-1 overflow-y-auto">
              {places.map(place => (
                <button
                  type="button"
                  key={place.id}
                  onClick={() => {
                    setPlaceId(place.id);
                    setAdding(false);
                  }}
                  className={`flex min-h-11 w-full items-center justify-between rounded-md border px-3 text-left text-[13px] ${
                    placeId === place.id && !adding
                      ? "border-teal bg-teal-soft text-teal-deep"
                      : "border-line bg-white text-ink"
                  }`}
                >
                  <span className="font-medium">{place.name}</span>
                  <span className="text-[11px] text-ink-soft">
                    {place.type} · {place.area}
                  </span>
                </button>
              ))}
              {places.length === 0 && (
                <p className="text-[12px] text-ink-soft">No place found. Add it below.</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setAdding(value => !value);
                setPlaceId(null);
              }}
              className="mt-2 min-h-9 text-[12px] font-medium text-teal underline"
            >
              {adding ? "Use a place from the list" : "Add a new place"}
            </button>
          </div>

          {adding && (
            <div className="space-y-2">
              <input
                value={name}
                onChange={event => setName(event.target.value)}
                maxLength={80}
                placeholder="Name (maximum 80 characters)"
                className="min-h-11 w-full rounded-md border border-line bg-white px-3 text-[14px] text-ink"
              />
              <div className="grid grid-cols-3 gap-1">
                {TYPES.map(option => (
                  <button
                    type="button"
                    key={option}
                    onClick={() => setType(option)}
                    className={`min-h-10 rounded-md border px-1 text-[11px] font-medium ${
                      type === option ? "border-teal bg-teal-soft text-teal-deep" : "border-line bg-white text-ink"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <input
                value={area}
                onChange={event => setArea(event.target.value)}
                maxLength={80}
                placeholder="Area in Bangalore (for example HSR Layout)"
                className="min-h-11 w-full rounded-md border border-line bg-white px-3 text-[14px] text-ink"
              />
            </div>
          )}

          <div>
            <span className="text-[13px] font-medium text-ink">Your stars</span>
            <div className="mt-1 flex gap-1">
              {[1, 2, 3, 4, 5].map(value => (
                <button
                  type="button"
                  key={value}
                  aria-label={`${value} stars`}
                  onClick={() => setStars(value)}
                  className="flex h-10 w-10 items-center justify-center rounded-md border border-line bg-white"
                >
                  <Star
                    className="h-5 w-5"
                    style={{
                      color: value <= stars ? "var(--color-teal)" : "var(--color-line)",
                      fill: value <= stars ? "var(--color-teal)" : "transparent",
                    }}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-[13px] font-medium text-ink">How much deposit came back?</span>
            <div className="mt-1 space-y-1">
              {DEPOSITS.map(option => (
                <button
                  type="button"
                  key={option.value}
                  onClick={() => setDeposit(option.value)}
                  className={`min-h-11 w-full rounded-md border px-3 text-left text-[13px] ${
                    deposit === option.value
                      ? "border-teal bg-teal-soft text-teal-deep"
                      : "border-line bg-white text-ink"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-line bg-white px-3 py-2 text-[12px] text-ink-soft">
            From your move-out check: {alreadyThereCount} issues were already there, {newDamageCount}{" "}
            were new damage. These counts come from your photos and cannot be changed.
          </div>

          {error && <p className="text-[13px] text-risk-high">{error}</p>}
          <button
            type="submit"
            disabled={rate.isPending}
            className="min-h-12 w-full rounded-md bg-teal px-4 text-base font-semibold text-white disabled:opacity-60"
          >
            {rate.isPending ? "Saving..." : "Save my rating"}
          </button>
        </form>
      )}
    </section>
  );
}
