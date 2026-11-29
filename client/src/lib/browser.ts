/** One random id for this browser. It is used only to limit ratings to 5 in one day. */
const KEY = "leaselens.browserId";

export function getBrowserId(): string {
  if (typeof window === "undefined") return "";
  const saved = window.localStorage.getItem(KEY);
  if (saved) return saved;
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  window.localStorage.setItem(KEY, id);
  return id;
}
