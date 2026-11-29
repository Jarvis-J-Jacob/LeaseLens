import { invokeLLM, type InvokeResult } from "../_core/llm";
import { enrichWithCases, type CourtCase } from "./cases";
import { enrichWithLibrary, RISK_CATEGORIES } from "./library";

/** Low-cost reasoning model with strict JSON-schema output. */
const MODEL = "gpt-5-mini";
/** Model used to read text from a photo of an agreement. */
const VISION_MODEL = "gpt-5-mini";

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

export type Analysis = {
  lease_score: number;
  summary: string;
  risks: RiskItem[];
};

export type TranslatedItem = {
  meaning: string;
  why_it_matters: string;
  ask_landlord: string;
};

export type Translation = {
  summary: string;
  risks: TranslatedItem[];
};

export type AnalysisResult = Analysis & { translations: Partial<Record<Language, Translation>> };

const ANALYSIS_SCHEMA = {
  type: "object",
  properties: {
    lease_score: { type: "integer" },
    summary: { type: "string" },
    risks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          clause: { type: "string" },
          risk: { type: "string", enum: ["High", "Medium", "Low"] },
          meaning: { type: "string" },
          why_it_matters: { type: "string" },
          ask_landlord: { type: "string" },
          category: { type: "string", enum: RISK_CATEGORIES },
        },
        required: ["clause", "risk", "meaning", "why_it_matters", "ask_landlord", "category"],
        additionalProperties: false,
      },
    },
  },
  required: ["lease_score", "summary", "risks"],
  additionalProperties: false,
};

const TRANSLATION_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    risks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          meaning: { type: "string" },
          why_it_matters: { type: "string" },
          ask_landlord: { type: "string" },
        },
        required: ["meaning", "why_it_matters", "ask_landlord"],
        additionalProperties: false,
      },
    },
  },
  required: ["summary", "risks"],
  additionalProperties: false,
};

const SYSTEM_PROMPT = [
  "You review rental agreements for tenants in Bangalore, India.",
  "Most tenants are students and young professionals. They are not lawyers.",
  "Use short, simple sentences. Use common words. Explain legal words.",
  "Return JSON only. Do not write any text before or after the JSON.",
].join(" ");

const ANALYSIS_PROMPT = `Read this rental agreement. Find each clause that is risky for the tenant.

For each risky clause, return these fields:
- clause: copy the exact sentence from the agreement. Do not change the words.
- risk: "High", "Medium" or "Low".
  Use "High" when the clause can cost the tenant more than 2 months of rent, or when it removes a basic right.
  Use "Medium" when the clause can cost 1 to 2 months of rent, or is much worse than common practice.
  Use "Low" when the clause is slightly unfair or unclear.
- meaning: what the clause means, in 1 or 2 short sentences.
- why_it_matters: the possible cost or problem for the tenant, in 1 sentence. Give a rupee amount when the rent is in the text.
- ask_landlord: 1 polite sentence that the tenant can say to the landlord to change the clause.
- category: the topic of the clause. Use exactly one of these words: ${RISK_CATEGORIES.join(", ")}.
  Use "other" when no category fits.

Compare each clause with common practice in Bangalore:
- Security deposit: 2 to 3 months of rent is common for unfurnished flats. 5 to 10 months is high.
- Lock-in: a lock-in of 6 months or less is common. A lock-in with loss of the full deposit is very risky.
- Painting charge: many landlords deduct painting costs. This is common but it must be stated as a fixed amount.
- Rent increase: 5% to 10% once a year is common. An increase every 6 months is high.
- Entry by the landlord: the law expects the tenant to get quiet enjoyment of the home. Entry needs prior notice.
- Repairs: structural repairs are normally the landlord's duty.
- Notice period: 1 to 2 months is fair for both parties.

Find all the risky clauses. Do not skip a risky clause. Do not add fair clauses to the list.
Do not list a clause that protects the tenant. Example: a deposit return date of 30 days is fair.

Also return:
- lease_score: an integer from 0 to 100. A high score means a fair agreement for the tenant. Start at 100. Remove points for each risky clause, more points for a "High" risk. Keep the score between 10 and 95. Do not return 0.
- summary: 1 sentence of 25 words or less. Name the biggest problem only. Do not make a list.

Rental agreement:
"""
{{AGREEMENT}}
"""`;

const LANGUAGE_NAME: Record<Exclude<Language, "en">, string> = {
  kn: "Kannada (ಕನ್ನಡ script)",
  hi: "Hindi (Devanagari script)",
};

/** Characters that must not appear in a translation: other Indic scripts, Arabic, Cyrillic. */
const FOREIGN_SCRIPT: Record<Exclude<Language, "en">, RegExp> = {
  kn: /[\u0900-\u097F\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0AFF\u0B00-\u0B7F\u0B80-\u0BFF\u0C00-\u0C7F\u0D00-\u0D7F\u0600-\u06FF\u0400-\u04FF]/g,
  hi: /[\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0AFF\u0B00-\u0B7F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F\u0600-\u06FF\u0400-\u04FF]/g,
};

function hasForeignScript(translation: Translation, language: Exclude<Language, "en">): boolean {
  const pattern = FOREIGN_SCRIPT[language];
  const texts = [translation.summary, ...translation.risks.flatMap(item => Object.values(item))];
  return texts.some(text => {
    pattern.lastIndex = 0;
    return pattern.test(text);
  });
}

function messageText(result: InvokeResult): string {
  const content = result.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map(part => (part.type === "text" ? part.text : ""))
      .join("\n");
  }
  return "";
}

/** Read the first JSON object in the text. Remove a Markdown fence if present. */
export function parseJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start === -1 || end <= start) throw new Error("No JSON found");
    return JSON.parse(trimmed.slice(start, end + 1));
  }
}

function asRiskLevel(value: unknown): RiskLevel {
  const text = String(value ?? "").toLowerCase();
  if (text.startsWith("h")) return "High";
  if (text.startsWith("l")) return "Low";
  return "Medium";
}

function validateAnalysis(value: unknown): Analysis {
  const data = value as Partial<Analysis>;
  if (!data || !Array.isArray(data.risks)) throw new Error("Invalid analysis shape");
  const risks: RiskItem[] = data.risks
    .filter(item => item && typeof item.clause === "string" && item.clause.trim().length > 0)
    .map(item =>
      enrichWithCases(
        enrichWithLibrary({
          clause: String(item.clause).trim(),
          risk: asRiskLevel(item.risk),
          meaning: String(item.meaning ?? "").trim(),
          why_it_matters: String(item.why_it_matters ?? "").trim(),
          ask_landlord: String(item.ask_landlord ?? "").trim(),
          category: item.category,
        })
      )
    );
  const score = Math.max(10, Math.min(95, Math.round(Number(data.lease_score ?? 50))));
  return {
    lease_score: Number.isFinite(score) ? score : 50,
    summary: String(data.summary ?? "").trim(),
    risks,
  };
}

function validateTranslation(value: unknown, count: number): Translation {
  const data = value as Partial<Translation>;
  if (!data || !Array.isArray(data.risks) || data.risks.length !== count) {
    throw new Error("Invalid translation shape");
  }
  return {
    summary: String(data.summary ?? "").trim(),
    risks: data.risks.map(item => ({
      meaning: String(item?.meaning ?? "").trim(),
      why_it_matters: String(item?.why_it_matters ?? "").trim(),
      ask_landlord: String(item?.ask_landlord ?? "").trim(),
    })),
  };
}

/** Read the agreement text and return the risky clauses. Retry one time when the JSON is not valid. */
export async function analyzeAgreement(agreement: string): Promise<Analysis> {
  const prompt = ANALYSIS_PROMPT.replace("{{AGREEMENT}}", agreement.slice(0, 40000));
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await invokeLLM({
        model: MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: prompt },
        ],
        reasoning: { effort: "low" },
        max_completion_tokens: 4000,
        response_format: {
          type: "json_schema",
          json_schema: { name: "lease_analysis", strict: true, schema: ANALYSIS_SCHEMA },
        },
      } as Parameters<typeof invokeLLM>[0]);
      return validateAnalysis(parseJson(messageText(result)));
    } catch (error) {
      lastError = error;
      console.warn(`[Lease] Analysis attempt ${attempt + 1} failed:`, (error as Error).message);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Analysis failed");
}

/** Translate the plain-language fields into Kannada or Hindi. */
export async function translateAnalysis(
  analysis: Analysis,
  language: Exclude<Language, "en">
): Promise<Translation> {
  const payload = {
    summary: analysis.summary,
    risks: analysis.risks.map(item => ({
      meaning: item.meaning,
      why_it_matters: item.why_it_matters,
      ask_landlord: item.ask_landlord,
    })),
  };
  const prompt = `Translate this rental-clause summary into ${LANGUAGE_NAME[language]}.
Write every sentence only in the ${LANGUAGE_NAME[language]} script.
Do not mix other scripts or other languages. Do not add transliteration or English notes.
Keep "Rs." and the numbers in digits.
Use simple words that a young renter understands. Keep the meaning and the rupee amounts the same.
Keep the same number of items in the same order. Do not add new items. Return JSON only.

${JSON.stringify(payload)}`;

  // The second attempt uses another model, because a mixed script means the first model failed.
  const attempts = [
    { model: MODEL, reasoning: { effort: "low" }, max_completion_tokens: 4000 },
    { model: "gemini-3.8-flash", max_tokens: 4000 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    try {
      const result = await invokeLLM({
        ...attempt,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: prompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: { name: "lease_translation", strict: true, schema: TRANSLATION_SCHEMA },
        },
      } as Parameters<typeof invokeLLM>[0]);
      const translation = validateTranslation(parseJson(messageText(result)), analysis.risks.length);
      if (hasForeignScript(translation, language)) throw new Error("Mixed script in translation");
      return translation;
    } catch (error) {
      lastError = error;
      console.warn(`[Lease] Translation with ${attempt.model} failed:`, (error as Error).message);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Translation failed");
}

/** Read the text from a photo of an agreement. */
export async function readAgreementImage(dataUrl: string): Promise<string> {
  const result = await invokeLLM({
    model: VISION_MODEL,
    messages: [
      {
        role: "system",
        content: "You copy text from photos of documents. Return the text only.",
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: "Copy all the readable text in this rental agreement photo. Keep the clause numbers. Do not add comments.",
          },
          { type: "image_url", image_url: { url: dataUrl, detail: "high" } },
        ],
      },
    ],
    reasoning: { effort: "low" },
    max_completion_tokens: 4000,
  } as Parameters<typeof invokeLLM>[0]);

  const text = messageText(result).trim();
  if (!text) throw new Error("No text in image");
  return text;
}
