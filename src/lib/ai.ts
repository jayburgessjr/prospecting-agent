import OpenAI from "openai";
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

export async function fillVariables(input: {
  first_name?:string; title?:string; company?:string; industry?:string; pain_hint?:string;
}) {
  const prompt = `Fill variables for a cold email. <=20 words each.
Return JSON only as {"opener":"","proof_point":"","benchmark":""}.
Inputs: ${JSON.stringify(input)}`;
  const res = await openai.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [{ role: "user", content: prompt }],
    temperature: 0.3,
  });
  try { return JSON.parse(res.choices[0].message?.content ?? "{}"); }
  catch { return { opener:"", proof_point:"", benchmark:"" }; }
}

export async function classifyReply(body: string) {
  const prompt = `Classify the intent of this email reply as one of: positive, neutral, negative.
Return only the label.
Text:\n${body}`;
  const res = await openai.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [{ role: "user", content: prompt }],
    temperature: 0,
  });
  const label = (res.choices[0].message?.content ?? "neutral").trim().toLowerCase();
  if (!["positive","neutral","negative"].includes(label)) return "neutral";
  return label as "positive" | "neutral" | "negative";
}
