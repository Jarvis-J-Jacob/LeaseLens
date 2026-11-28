/** Build the saved sample result for the 4 sample photos. */
import { readFileSync, writeFileSync } from "node:fs";
import { counterClauses, scanFurniture, type SavedFurniture } from "../server/lease/furniture";
import sampleData from "../server/lease/sampleData.json";

const LIST = [
  { name: "sofa (3-seater)", quantity: 1 },
  { name: "double bed with mattress", quantity: 1 },
  { name: "wardrobes", quantity: 2 },
  { name: "dining table", quantity: 1 },
  { name: "dining chairs", quantity: 4 },
  { name: "refrigerator", quantity: 1 },
  { name: "washing machine", quantity: 1 },
  { name: "ceiling fans", quantity: 3 },
  { name: "geysers", quantity: 2 },
  { name: "TV unit", quantity: 1 },
];

const PHOTOS = [1, 2, 3, 4].map(number => {
  const file = {
    1: "1-living-room.jpg",
    2: "2-bedroom.jpg",
    3: "3-dining.jpg",
    4: "4-ceiling-fan.jpg",
  }[number]!;
  const data = readFileSync(new URL(`../client/public/sample-photos/${file}`, import.meta.url));
  return `data:image/jpeg;base64,${data.toString("base64")}`;
});

async function main() {
  const items = await scanFurniture(PHOTOS, LIST);
  items.forEach(item =>
    console.log(`photo ${item.photo}: ${item.item} x${item.count} - ${item.condition} - ${item.issues.join("; ")}`)
  );

  const risks = sampleData.risks
    .filter(item => item.risk !== "Low")
    .map(item => ({ clause: item.clause, risk: item.risk }));
  const counter = await counterClauses(risks);

  const saved: SavedFurniture = { list: LIST, scan: { items }, counter };
  writeFileSync(
    new URL("../server/lease/sampleFurniture.json", import.meta.url),
    JSON.stringify(saved, null, 2) + "\n"
  );
  console.log(`saved ${items.length} items and ${counter.length} counter clauses`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
