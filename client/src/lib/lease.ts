/** pdf.js is large. Load it only when the user uploads a PDF. */
async function loadPdfjs() {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

export type RiskLevel = "High" | "Medium" | "Low";
export type Language = "en" | "kn" | "hi";

export type RiskItem = {
  clause: string;
  risk: RiskLevel;
  meaning: string;
  why_it_matters: string;
  ask_landlord: string;
  /** One of the 14 library categories, or "other". */
  category?: string;
  /** Library entry id, or "" when no entry matches. */
  library_id?: string;
  /** Law section from the library, or "" when no entry matches. */
  law_reference?: string;
  /** Fairer wording from the library, or "" when no entry matches. */
  safer_text?: string;
  /** Fairer wording in Kannada. */
  safer_text_kn?: string;
  /** Fairer wording in Hindi. */
  safer_text_hi?: string;
  /** Number of residential cases in the same category (0 when fewer than 2). */
  cases_total?: number;
  /** Number of those cases where the court ordered a refund. */
  cases_refund?: number;
  /** The cases, newest first. */
  cases?: CourtCase[];
};

/** One residential deposit case from the saved case list. */
export type CourtCase = {
  name: string;
  court: string;
  year: number;
  outcome: "tenant won" | "landlord won" | "partly";
  source_url: string;
};

export type Analysis = {
  lease_score: number;
  summary: string;
  risks: RiskItem[];
};

export type Translation = {
  summary: string;
  risks: { meaning: string; why_it_matters: string; ask_landlord: string }[];
};

export type AnalysisResult = Analysis & { translations: Partial<Record<Language, Translation>> };

export const LANGUAGE_LABEL: Record<Language, string> = {
  en: "English",
  kn: "ಕನ್ನಡ",
  hi: "हिन्दी",
};

export const LANGUAGE_NAME: Record<Language, string> = {
  en: "English",
  kn: "Kannada",
  hi: "Hindi",
};

const RISK_ORDER: Record<RiskLevel, number> = { High: 0, Medium: 1, Low: 2 };

/** Sort risky clauses from High to Low. Keep the order stable inside one level. */
export function sortRisks(risks: RiskItem[]): RiskItem[] {
  return risks
    .map((item, index) => ({ item, index }))
    .sort((a, b) => RISK_ORDER[a.item.risk] - RISK_ORDER[b.item.risk] || a.index - b.index)
    .map(entry => entry.item);
}

/** Words used in the court-case sentence for each library category. */
export const CASE_CATEGORY_LABEL: Record<string, string> = {
  deposit: "deposits",
  "painting-charges": "painting charges",
  "cleaning-charges": "cleaning charges",
  repairs: "repairs",
  maintenance: "maintenance charges",
  "notice-period": "notice periods",
  "deductions-at-move-out": "deposit deductions at move-out",
  "landlord-entry": "landlord entry",
  "lock-in": "lock-in periods",
  "rent-increase": "rent increases",
  subletting: "subletting",
  pets: "pets",
  guests: "guests",
  "broker-fees": "broker fees",
  other: "other topics",
};

export function caseCategoryLabel(category?: string): string {
  return CASE_CATEGORY_LABEL[category ?? ""] ?? "rental deposit";
}

/** Short result words for the case list. */
export function outcomeLabel(outcome: string): string {
  if (outcome === "tenant won") return "Tenant won";
  if (outcome === "landlord won") return "Landlord won";
  return "Partly";
}

export type ScoreBand = {
  name: "red" | "amber" | "green";
  color: string;
  word: string;
};

/** Red for 0-40, amber for 41-70, green for 71-100. */
export function scoreBand(score: number): ScoreBand {
  if (score <= 40) return { name: "red", color: "var(--color-risk-high)", word: "risky" };
  if (score <= 70) return { name: "amber", color: "var(--color-risk-mid)", word: "mixed" };
  return { name: "green", color: "var(--color-risk-low)", word: "fair" };
}

export function riskColor(level: RiskLevel): string {
  if (level === "High") return "var(--color-risk-high)";
  if (level === "Medium") return "var(--color-risk-mid)";
  return "var(--color-risk-low)";
}

export function riskTag(level: RiskLevel): string {
  if (level === "High") return "High risk";
  if (level === "Medium") return "Medium risk";
  return "Low risk";
}

/** Copy text to the clipboard. Use the old command when the browser blocks the API. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

/** Read all the text from a PDF file in the browser. */
export async function extractPdfText(file: File): Promise<string> {
  const data = new Uint8Array(await file.arrayBuffer());
  const { getDocument } = await loadPdfjs();
  const pdf = await getDocument({ data }).promise;
  const pages: string[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    const content = await page.getTextContent();
    const line = content.items
      .map(item => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (line) pages.push(line);
  }
  return pages.join("\n\n");
}

/** Turn a photo into a smaller data URL, so the request stays small. */
export async function imageToDataUrl(file: File, maxSide = 1800): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** One WhatsApp-ready message with all the questions. */
export function questionsMessage(risks: RiskItem[]): string {
  const lines = risks.map((item, index) => `${index + 1}. ${item.ask_landlord}`);
  return [
    "Hi, I read the rental agreement again. Can we please change these points before we sign?",
    "",
    ...lines,
    "",
    "Thank you.",
  ].join("\n");
}
