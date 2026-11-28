/** Compare models on the Kannada translation of one sample risk. */
import sampleData from "../server/lease/sampleData.json";

const item = sampleData.risks[0];

const PROMPT = `Translate these three sentences into natural, everyday Kannada for a young renter in Bengaluru.
Write only in Kannada script. Do not write English or other languages. Do not add transliteration.
Keep "Rs." and the numbers in digits. Return three lines only.

meaning: ${item.meaning}
why_it_matters: ${item.why_it_matters}
ask_landlord: ${item.ask_landlord}`;

async function translate(model: string) {
  const started = Date.now();
  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: "You are a native Kannada translator." },
      { role: "user", content: PROMPT },
    ],
  };
  if (model.startsWith("gemini")) body.max_tokens = 4000;
  else {
    body.max_completion_tokens = 3000;
    body.reasoning = { effort: "low" };
  }

  const response = await fetch(`${process.env.MANUS_API_URL}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.MANUS_API_KEY}`,
    },
    body: JSON.stringify(body),
  });
  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    error?: { message?: string };
  };
  return { ms: Date.now() - started, text: data.choices?.[0]?.message?.content ?? data.error?.message ?? "?" };
}

async function main() {
  for (const model of ["gpt-5-mini", "gemini-3.8-flash", "gpt-5"]) {
    const result = await translate(model);
    console.log(`\n=== ${model} (${result.ms} ms)\n${result.text}`);
  }
}

main();
