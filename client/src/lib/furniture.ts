/** jsPDF and html2canvas are large. Load them only when the user makes the PDF. */
async function loadJsPDF() {
  const { jsPDF } = await import("jspdf");
  return jsPDF;
}

export type FurnitureItem = { name: string; quantity: number };
export type Condition = "Good" | "Fair" | "Damaged";
export type FoundItem = {
  item: string;
  count: number;
  condition: Condition;
  issues: string[];
  photo: number;
};
export type Row = {
  name: string;
  agreed: number;
  found: number;
  condition: Condition;
  issues: string[];
  photo: number;
  /** "Missing" wins over a damage note. "Minor wear" is a light mark. */
  status: "Missing" | "Damaged" | "Minor wear" | "OK";
  missing: number;
  notSeen: boolean;
};
export type CounterClause = { clause: string; risk: string; fairer: string };
export type Photo = { preview: string; dataUrl?: string; takenAt?: number };

export const SAMPLE_PHOTOS = [
  "/sample-photos/1-living-room.jpg",
  "/sample-photos/2-bedroom.jpg",
  "/sample-photos/3-dining.jpg",
  "/sample-photos/4-ceiling-fan.jpg",
];

const CONDITION_ORDER: Record<Condition, number> = { Good: 0, Fair: 1, Damaged: 2 };

function key(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z ]/g, " ")
    .replace(/\b(chair|wardrobe|fan|geyser)s?\b/g, (word, root: string) => root)
    .replace(/\s+/g, " ")
    .trim();
}

function matches(agreed: string, found: string): boolean {
  const a = key(agreed);
  const b = key(found);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

/** Compare the agreement list with the items found in the photos. */
export function compareList(list: FurnitureItem[], items: FoundItem[]): Row[] {
  return list.map(entry => {
    const found = items.filter(item => matches(entry.name, item.item));
    const count = found.reduce((most, item) => Math.max(most, item.count), 0);
    const condition = found.reduce<Condition>(
      (worst, item) => (CONDITION_ORDER[item.condition] > CONDITION_ORDER[worst] ? item.condition : worst),
      "Good"
    );
    const notSeen = found.length === 0;
    const issues = notSeen ? [] : found.flatMap(item => item.issues);
    const photo = found.find(item => item.issues.length > 0)?.photo ?? found[0]?.photo ?? 0;
    const missing = Math.max(0, entry.quantity - count);
    const status: Row["status"] = notSeen
      ? "Missing"
      : missing > 0
        ? "Missing"
        : condition === "Damaged"
          ? "Damaged"
          : issues.length > 0
            ? "Minor wear"
            : "OK";
    return {
      name: entry.name,
      agreed: entry.quantity,
      found: count,
      condition,
      issues,
      photo,
      status,
      missing,
      notSeen,
    };
  });
}

export function summaryLine(rows: Row[]): string {
  const missing = rows.filter(row => row.status === "Missing").length;
  const damaged = rows.filter(row => row.condition === "Damaged").length;
  const minor = rows.filter(row => row.status === "Minor wear").length;
  const ok = rows.filter(row => row.status === "OK").length;
  const part = `${minor} ${minor === 1 ? "item" : "items"} with minor wear.`;
  return `${missing} ${missing === 1 ? "item" : "items"} missing. ${damaged} ${
    damaged === 1 ? "item" : "items"
  } damaged. ${ok} ${ok === 1 ? "item" : "items"} OK.${minor > 0 ? ` ${part}` : ""}`;
}

export function statusColor(status: Row["status"]): string {
  if (status === "Missing" || status === "Damaged") return "var(--color-risk-high)";
  if (status === "Minor wear") return "var(--color-risk-mid)";
  return "var(--color-risk-low)";
}

/** Read any image URL as a data URL, for the PDF. */
export async function toDataUrl(url: string): Promise<string | null> {
  try {
    const blob = await (await fetch(url)).blob();
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, 700 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL("image/jpeg", 0.7);
  } catch {
    return null;
  }
}

/** Shrink a photo before it goes to the server. */
export async function photoToDataUrl(file: File, maxSide = 1400): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

const PROTECTION_CLAUSE =
  "The landlord does not deduct from the deposit for any damage that this report lists. The landlord supplies the missing items, or reduces the item list in Annexure A.";

export const PROTECTION_TEXT = PROTECTION_CLAUSE;
export const DRAFT_LINE = "This is a draft for discussion. It is not legal advice.";

/** A report ID for the move-in proof: LL-2026-4F7K. */
export function makeReportId(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `LL-${new Date().getFullYear()}-${code}`;
}

export function dateTimeText(time: number): string {
  return new Date(time).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Save the move-in result in this browser only. */
const MOVE_IN_KEY = "leaselens.moveIn";

export type MoveInReport = {
  reportId: string;
  createdAt: number;
  rows: Row[];
  photos: string[];
  photoTimes: number[];
};

export function saveMoveIn(report: MoveInReport) {
  try {
    window.localStorage.setItem(MOVE_IN_KEY, JSON.stringify(report));
  } catch {
    /* storage may be full or blocked */
  }
}

export function loadMoveIn(): MoveInReport | null {
  try {
    const raw = window.localStorage.getItem(MOVE_IN_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as MoveInReport;
    return data && Array.isArray(data.rows) ? data : null;
  } catch {
    return null;
  }
}

export function todayText(): string {
  return new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });
}

type DocInput = {
  rows: Row[];
  changes: CounterClause[];
  photos: string[];
  reportId: string;
  createdAt: number;
  photoTimes: number[];
};

/** Build the counter agreement as a PDF and start the download. */
export async function downloadCounterPdf({ rows, changes, photos, reportId, createdAt, photoTimes }: DocInput) {
  const JsPDF = await loadJsPDF();
  const doc = new JsPDF({ unit: "pt", format: "a4" });
  const margin = 48;
  const width = 595 - margin * 2;
  let y = 64;

  const line = (text: string, size = 10, style: "normal" | "bold" = "normal", gap = 14) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, width) as string[];
    lines.forEach(part => {
      if (y > 780) {
        doc.addPage();
        y = 64;
      }
      doc.text(part, margin, y);
      y += gap;
    });
  };

  // Logo: house outline with a lens and a check, drawn with the app green.
  doc.setDrawColor(11, 107, 95);
  doc.setLineWidth(1.3);
  doc.setLineCap("round");
  doc.line(margin + 1, y - 11, margin + 10, y - 21);
  doc.line(margin + 10, y - 21, margin + 19, y - 11);
  doc.line(margin + 3.5, y - 12.5, margin + 3.5, y + 2);
  doc.line(margin + 3.5, y + 2, margin + 10, y + 2);
  doc.setFillColor(255, 255, 255);
  doc.circle(margin + 13.5, y - 5, 5.6, "FD");
  doc.line(margin + 11, y - 5.2, margin + 12.6, y - 3.6);
  doc.line(margin + 12.6, y - 3.6, margin + 15.6, y - 7);
  doc.line(margin + 17.3, y - 1.2, margin + 20, y + 2);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Counter agreement and move-in report", margin + 28, y);
  y += 26;
  line(`Date and time: ${dateTimeText(createdAt)}`, 10);
  line(`Report ID: ${reportId}`, 10, "bold");
  line("Flat: ______________________________     Landlord: ______________________________", 10, "normal", 18);

  line("Part 1: Proposed changes", 13, "bold", 18);
  changes.forEach((change, index) => {
    line(`${index + 1}. [${change.risk} risk] Current clause: "${change.clause}"`, 9, "normal", 12);
    line(`   Proposed clause: ${change.fairer}`, 9, "bold", 16);
  });

  line("Part 2: Move-in condition report", 13, "bold", 18);
  rows.forEach(row => {
    const issues = row.issues.length > 0 ? ` Issues: ${row.issues.join("; ")}.` : "";
    line(
      `${row.name}: ${row.found} of ${row.agreed} seen. Condition: ${row.condition}.${issues} (${
        row.status === "Missing" ? "Missing" : row.status
      })`,
      9,
      "normal",
      12
    );
  });

  y += 6;
  const dataUrls = (await Promise.all(photos.slice(0, 4).map(toDataUrl))).filter(Boolean) as string[];
  dataUrls.forEach((url, index) => {
    if (y > 660) {
      doc.addPage();
      y = 64;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`Photo ${index + 1}`, margin, y);
    try {
      doc.addImage(url, "JPEG", margin, y + 4, 220, 150);
      doc.setFontSize(7);
      doc.setTextColor(255, 255, 255);
      doc.setFillColor(20, 20, 20);
      const stamp = dateTimeText(photoTimes[index] ?? createdAt);
      doc.rect(margin + 4, y + 140, doc.getTextWidth(stamp) + 8, 11, "F");
      doc.text(stamp, margin + 8, y + 148);
      doc.setTextColor(0, 0, 0);
    } catch {
      /* skip a photo that the PDF cannot read */
    }
    y += 162;
  });

  line("Part 3: Tenant protection clause", 13, "bold", 18);
  line(PROTECTION_CLAUSE, 10);

  y += 24;
  line("Signatures", 11, "bold", 22);
  line("Landlord: ______________________________     Date: ______________", 10, "normal", 26);
  line("Tenant: ______________________________     Date: ______________", 10, "normal", 26);

  y += 10;
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text(DRAFT_LINE, margin, y);
  doc.save("LeaseLens-counter-agreement.pdf");
}

/** The WhatsApp message: a short summary and the list of proposed changes. */
export function whatsappText(rows: Row[], changes: CounterClause[], reportId: string): string {
  const lines = [
    "Hi, before I move in I want to agree the flat condition and a few changes to the rental agreement.",
    "",
    `Move-in check: ${summaryLine(rows)}`,
    "",
    "Proposed changes:",
    ...changes.map((change, index) => `${index + 1}. [${change.risk}] ${change.fairer}`),
    "",
    `Please reply 'Agreed' to confirm this move-in condition report. Report ID: ${reportId}.`,
  ];
  return lines.join("\n");
}

/** One polite letter for the landlord, built from the selected changes only. */
export function landlordLetter(changes: CounterClause[]): string {
  const openers = [
    "Could we agree this point:",
    "I would be grateful if we could agree this point:",
    "I suggest this point:",
  ];
  const lines = [
    "Dear Sir or Madam,",
    "",
    "Thank you for showing me the flat. I would like to sign the agreement, and I would like to agree a few points with you first.",
    "",
    ...changes.map((change, index) => `${openers[index % openers.length]} ${change.fairer}`),
    "",
    "I am happy to discuss. Thank you.",
    "",
    "Yours sincerely,",
    "The tenant",
  ];
  return lines.join("\n");
}
