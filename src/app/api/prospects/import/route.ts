import { NextRequest } from "next/server";
import { admin } from "@/src/lib/db";

function parseCSVSimple(csv: string): string[][] {
  return csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((l) => l.split(",").map((c) => c.trim()));
}

export async function POST(req: NextRequest) {
  const contentType = req.headers.get("content-type") || "";
  let rows: string[][] = [];
  if (contentType.includes("application/json")) {
    const body = await req.json();
    if (Array.isArray(body)) {
      rows = body;
    } else if (Array.isArray(body?.rows)) {
      rows = body.rows;
    } else {
      return new Response("invalid body", { status: 400 });
    }
  } else {
    const text = await req.text();
    rows = parseCSVSimple(text);
  }
  if (rows.length === 0) return new Response("no rows", { status: 400 });

  const header = rows[0].map((h) => h.toLowerCase());
  const idx = {
    email: header.indexOf("email"),
    first_name: header.indexOf("first_name"),
    last_name: header.indexOf("last_name"),
    title: header.indexOf("title"),
    company: header.indexOf("company"),
    domain: header.indexOf("domain"),
    linkedin_url: header.indexOf("linkedin_url"),
    source: header.indexOf("source"),
  };
  const missing = ["email"].filter((k) => idx[k as keyof typeof idx] === -1);
  if (missing.length) return new Response("missing required: " + missing.join(","), { status: 400 });

  const records = rows.slice(1).map((r) => ({
    email: r[idx.email],
    first_name: idx.first_name >= 0 ? r[idx.first_name] : null,
    last_name: idx.last_name >= 0 ? r[idx.last_name] : null,
    title: idx.title >= 0 ? r[idx.title] : null,
    company: idx.company >= 0 ? r[idx.company] : null,
    domain: idx.domain >= 0 ? r[idx.domain] : null,
    linkedin_url: idx.linkedin_url >= 0 ? r[idx.linkedin_url] : null,
    source: idx.source >= 0 ? r[idx.source] : "import",
  })).filter((r) => r.email && !r.email.startsWith("info@") && !r.email.startsWith("admin@"));

  const emails = records.map(r => r.email);
  if (emails.length === 0) return new Response("no valid emails", { status: 400 });

  // suppressions check
  const { data: suppressed } = await admin.from("suppressions").select("email").in("email", emails);
  const suppressedSet = new Set((suppressed ?? []).map(s => s.email));

  const toInsert = records.filter(r => !suppressedSet.has(r.email));
  for (const rec of toInsert) {
    await admin.from("prospects").upsert(rec, { onConflict: "email" });
  }

  return new Response(JSON.stringify({ inserted: toInsert.length, skipped: emails.length - toInsert.length }), {
    status: 200, headers: { "content-type": "application/json" }
  });
}
