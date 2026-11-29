import clausesData from "./clauses.json";

/** One entry of the risky-clause library (research/clauses/clauses.json). */
export type LibraryClause = {
  id: string;
  category: string;
  risky_text: string;
  plain_meaning: string;
  why_risky: string;
  risk_level: string;
  law_reference: string;
  safer_text: string;
  safer_text_kn: string;
  safer_text_hi: string;
  source_url: string;
};

export const LIBRARY: LibraryClause[] = clausesData as LibraryClause[];

/** The 14 category names in the library. The model may also answer "other". */
export const CATEGORIES: string[] = Array.from(new Set(LIBRARY.map(item => item.category)));
export const RISK_CATEGORIES: string[] = [...CATEGORIES, "other"];

/** A clause needs at least this many shared words to use a library entry. */
const MIN_SHARED = 2;

const STOPWORDS = new Set([
  "the", "and", "for", "with", "any", "all", "may", "shall", "must", "will", "can", "not", "his",
  "her", "its", "their", "this", "that", "these", "those", "from", "into", "upon", "before",
  "after", "during", "under", "over", "such", "which", "who", "whom", "when", "where", "what",
  "have", "has", "had", "are", "was", "were", "been", "being", "also", "only", "other", "than",
  "then", "there", "here", "each", "every", "both", "either", "neither", "without", "within",
  "about", "above", "below", "more", "most", "less", "least", "same", "some", "one", "two",
  "three", "part", "whole", "tenant", "landlord", "flat", "premises", "agreement", "clause",
  "party", "parties", "pay", "pays", "paid", "payment", "amount", "time", "term",
]);

/** Lower-case words of a text, without punctuation, stopwords and words shorter than 3 letters. */
export function words(text: string): string[] {
  return String(text ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(word => word.length >= 3 && !STOPWORDS.has(word));
}

/** Number of different words that both texts contain. */
export function sharedWordCount(a: string, b: string): number {
  const setA = new Set(words(a));
  let count = 0;
  for (const word of new Set(words(b))) {
    if (setA.has(word)) count++;
  }
  return count;
}

/** Keep only the 14 library categories. Any other value becomes "other". */
export function normalizeCategory(value: unknown): string {
  const text = String(value ?? "").trim().toLowerCase();
  return CATEGORIES.includes(text) ? text : "other";
}

/**
 * Find the best library entry for a risky clause.
 * Filter the library by category, then pick the entry with the most shared words.
 * Return null when the category has no entry or no entry shares enough words.
 */
export function matchClause(clause: string, category: unknown): LibraryClause | null {
  const key = normalizeCategory(category);
  if (key === "other") return null;
  let best: LibraryClause | null = null;
  let bestScore = 0;
  for (const entry of LIBRARY) {
    if (entry.category !== key) continue;
    const score = sharedWordCount(clause, entry.risky_text);
    if (score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }
  return bestScore >= MIN_SHARED ? best : null;
}

/** Add category, library_id, law_reference and safer_text (English, Kannada, Hindi) to a risky clause. */
export function enrichWithLibrary<T extends { clause: string; category?: unknown }>(
  item: T
): T & {
  category: string;
  library_id: string;
  law_reference: string;
  safer_text: string;
  safer_text_kn: string;
  safer_text_hi: string;
} {
  const category = normalizeCategory(item.category);
  const entry = matchClause(item.clause, category);
  return {
    ...item,
    category,
    library_id: entry?.id ?? "",
    law_reference: entry?.law_reference ?? "",
    safer_text: entry?.safer_text ?? "",
    safer_text_kn: entry?.safer_text_kn ?? "",
    safer_text_hi: entry?.safer_text_hi ?? "",
  };
}
