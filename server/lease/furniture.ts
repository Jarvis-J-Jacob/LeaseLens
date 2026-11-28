import { invokeLLM, type InvokeResult } from "../_core/llm";

const MODEL = "gpt-5-mini";

export type FurnitureItem = { name: string; quantity: number };
export type Condition = "Good" | "Fair" | "Damaged";
export type FoundItem = {
  item: string;
  count: number;
  condition: Condition;
  issues: string[];
  photo: number;
};
export type CounterClause = { clause: string; risk: string; fairer: string };

export type SavedFurniture = {
  list: FurnitureItem[];
  scan: { items: FoundItem[] };
  counter: CounterClause[];
};

const LIST_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          quantity: { type: "integer" },
        },
        required: ["name", "quantity"],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
};

const SCAN_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          item: { type: "string" },
          count: { type: "integer" },
          condition: { type: "string", enum: ["Good", "Fair", "Damaged"] },
          issues: { type: "array", items: { type: "string" } },
          photo: { type: "integer" },
        },
        required: ["item", "count", "condition", "issues", "photo"],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
};

const COUNTER_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: { fairer: { type: "string" } },
        required: ["fairer"],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
};

function messageText(result: InvokeResult): string {
  const content = result.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map(part => (part.type === "text" ? part.text : "")).join("\n");
  return "";
}

function parseJson(text: string): unknown {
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

/** Read the furniture list (for example Annexure A) from the agreement. */
export async function extractFurnitureList(agreement: string): Promise<FurnitureItem[]> {
  const prompt = `Find the furniture and fittings list in this rental agreement. It is often at the end, for example "Annexure A".
For each item, give the name and the quantity. Use short names in English, for example "dining chairs" and "wardrobes".
If the agreement has no furniture list, return an empty items array. Return JSON only.

Rental agreement:
"""
${agreement.slice(0, 20000)}
"""`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await invokeLLM({
        model: MODEL,
        messages: [
          { role: "system", content: "You read rental agreements. Return JSON only." },
          { role: "user", content: prompt },
        ],
        reasoning: { effort: "low" },
        max_completion_tokens: 2000,
        response_format: { type: "json_schema", json_schema: { name: "furniture_list", strict: true, schema: LIST_SCHEMA } },
      } as Parameters<typeof invokeLLM>[0]);
      const data = parseJson(messageText(result)) as { items?: FurnitureItem[] };
      if (!Array.isArray(data.items)) throw new Error("Invalid list");
      return data.items
        .filter(item => item && typeof item.name === "string" && item.name.trim())
        .map(item => ({ name: item.name.trim(), quantity: Math.max(1, Math.round(Number(item.quantity) || 1)) }));
    } catch (error) {
      console.warn(`[Furniture] List attempt ${attempt + 1} failed:`, (error as Error).message);
    }
  }
  throw new Error("Furniture list failed");
}

/** Look at the photos and report each item, its count, its condition and the visible issues. */
export async function scanFurniture(photos: string[], list: FurnitureItem[]): Promise<FoundItem[]> {
  const listText = list.map(item => `${item.name}: ${item.quantity}`).join("\n");
  const prompt = `You check the furniture in a rented flat on move-in day.
The agreement lists these items:
${listText}

Look at each photo. Report every item that you can see.
- item: use the exact name from the agreement list.
- count: the number of these items that you can see in this photo.
- condition: "Good", "Fair" or "Damaged". Use "Damaged" for a tear, a stain, a crack, a broken part or deep scratches.
- issues: a short list of the problems that you can see. Examples: "tear on left cushion", "stain on mattress".
- photo: the number of the photo, starting at 1.

Report only what you can see. Do not guess. Do not report an item that is not in a photo.
Use only photo numbers from 1 to ${photos.length}. Count only items that you can see.
Return JSON only.`;

  const content: Array<Record<string, unknown>> = [{ type: "text", text: prompt }];
  photos.forEach((url, index) => {
    content.push({ type: "text", text: `Photo ${index + 1}:` });
    content.push({ type: "image_url", image_url: { url, detail: "high" } });
  });

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await invokeLLM({
        model: MODEL,
        messages: [
          { role: "system", content: "You inspect photos of rental flats. Return JSON only." },
          { role: "user", content: content as never },
        ],
        reasoning: { effort: "low" },
        max_completion_tokens: 4000,
        response_format: { type: "json_schema", json_schema: { name: "furniture_scan", strict: true, schema: SCAN_SCHEMA } },
      } as Parameters<typeof invokeLLM>[0]);
      const data = parseJson(messageText(result)) as { items?: FoundItem[] };
      if (!Array.isArray(data.items)) throw new Error("Invalid scan");
      return data.items
        .map(item => ({
          item: String(item.item ?? "").trim(),
          count: Math.max(0, Math.round(Number(item.count) || 0)),
          condition: (item.condition === "Damaged" ? "Damaged" : item.condition === "Fair" ? "Fair" : "Good") as
            | "Good"
            | "Fair"
            | "Damaged",
          issues: Array.isArray(item.issues) ? item.issues.map(String) : [],
          photo: Math.round(Number(item.photo) || 0),
        }))
        .filter(item => item.photo >= 1 && item.photo <= photos.length);
    } catch (error) {
      console.warn(`[Furniture] Scan attempt ${attempt + 1} failed:`, (error as Error).message);
    }
  }
  throw new Error("Furniture scan failed");
}

/**
 * Write a fairer clause for each risky clause.
 * Use the safer wording from the clause library when it exists. Only ask the model for the rest.
 */
export async function counterClauses(
  risks: { clause: string; risk: string; safer_text?: string }[]
): Promise<CounterClause[]> {
  const fromLibrary = (risk: { safer_text?: string }) => String(risk.safer_text ?? "").trim();
  const missing = risks.filter(risk => !fromLibrary(risk));
  if (missing.length === 0) {
    return risks.map(risk => ({ clause: risk.clause, risk: risk.risk, fairer: fromLibrary(risk) }));
  }
  const written = await writtenCounterClauses(missing);
  let index = 0;
  return risks.map(risk => ({
    clause: risk.clause,
    risk: risk.risk,
    fairer: fromLibrary(risk) || written[index++].fairer,
  }));
}

/** Ask the model to write a fairer clause for each item. */
async function writtenCounterClauses(
  risks: { clause: string; risk: string }[]
): Promise<CounterClause[]> {
  const prompt = `Rewrite each risky rental clause as a fair clause for a tenant in Bangalore.
Use common practice in Bangalore: a deposit of 2 to 3 months, a lock-in of 6 months or less, a rent increase of 5 to 10% once a year, entry with 24 hours notice, structural repairs paid by the landlord.
Write one short clause for each item. Keep the same order. Return JSON only.

${JSON.stringify(risks)}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await invokeLLM({
        model: MODEL,
        messages: [
          { role: "system", content: "You write fair rental clauses. Return JSON only." },
          { role: "user", content: prompt },
        ],
        reasoning: { effort: "low" },
        max_completion_tokens: 3000,
        response_format: { type: "json_schema", json_schema: { name: "counter_clauses", strict: true, schema: COUNTER_SCHEMA } },
      } as Parameters<typeof invokeLLM>[0]);
      const data = parseJson(messageText(result)) as { items?: { fairer: string }[] };
      if (!Array.isArray(data.items) || data.items.length !== risks.length) throw new Error("Invalid counter clauses");
      return risks.map((risk, index) => ({ clause: risk.clause, risk: risk.risk, fairer: String(data.items![index].fairer).trim() }));
    } catch (error) {
      console.warn(`[Furniture] Counter attempt ${attempt + 1} failed:`, (error as Error).message);
    }
  }
  throw new Error("Counter clauses failed");
}

/** A move-out item: the item, the status and one short sentence. */
export type MoveOutItem = {
  item: string;
  status: "Already there" | "New damage" | "No change";
  detail: string;
  photo: number;
};

const MOVE_OUT_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          item: { type: "string" },
          status: { type: "string", enum: ["Already there", "New damage", "No change"] },
          detail: { type: "string" },
          photo: { type: "integer" },
        },
        required: ["item", "status", "detail", "photo"],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
};

/** Compare the move-in photos with the move-out photos. */
export async function compareMoveOut(
  moveIn: { item: string; photo: string }[],
  moveOut: string[]
): Promise<MoveOutItem[]> {
  const prompt = `You compare photos of the same rented flat on move-in day and on move-out day.
The move-in photos are first, then the move-out photos.
For each item below, look at its move-in photo and its move-out photo.
- item: use the exact item name.
- status: "Already there" if the damage is also in the move-in photo, "New damage" if the damage is new in the move-out photo, "No change" if there is no damage in either photo.
- detail: one short sentence about the difference. Say "the same tear" or "a new broken door".
- photo: the number of the move-out photo for this item, from 1 to ${moveOut.length}.
Report only what you can see. Use only photo numbers from 1 to ${moveOut.length} for the move-out photos.
Items and their move-in photos:
${moveIn.map((entry, index) => `${entry.item} (move-in photo ${index + 1})`).join("\n")}
Return JSON only.`;
  const content: Array<Record<string, unknown>> = [{ type: "text", text: prompt }];
  moveIn.forEach((entry, index) => {
    content.push({ type: "text", text: `Move-in photo ${index + 1} (${entry.item}):` });
    content.push({ type: "image_url", image_url: { url: entry.photo, detail: "high" } });
  });
  moveOut.forEach((url, index) => {
    content.push({ type: "text", text: `Move-out photo ${index + 1}:` });
    content.push({ type: "image_url", image_url: { url, detail: "high" } });
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await invokeLLM({
        model: MODEL,
        messages: [
          { role: "system", content: "You compare flat inspection photos. Return JSON only." },
          { role: "user", content: content as never },
        ],
        reasoning: { effort: "low" },
        max_completion_tokens: 3000,
        response_format: { type: "json_schema", json_schema: { name: "move_out", strict: true, schema: MOVE_OUT_SCHEMA } },
      } as Parameters<typeof invokeLLM>[0]);
      const data = parseJson(messageText(result)) as { items?: MoveOutItem[] };
      if (!Array.isArray(data.items)) throw new Error("Invalid move-out check");
      return data.items.map(item => ({
        item: String(item.item ?? "").trim(),
        status:
          item.status === "New damage" ? "New damage" : item.status === "Already there" ? "Already there" : "No change",
        detail: String(item.detail ?? "").trim(),
        photo: Math.max(1, Math.round(Number(item.photo) || 1)),
      }));
    } catch (error) {
      console.warn(`[Furniture] Move-out attempt ${attempt + 1} failed:`, (error as Error).message);
    }
  }
  throw new Error("Move-out check failed");
}
