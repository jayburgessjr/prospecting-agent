import { NextRequest } from "next/server";
import { admin } from "@/src/lib/db";

export async function POST(req: NextRequest) {
  const { email, reason } = await req.json().catch(() => ({ email: null, reason: "self_unsub" }));
  if (!email) return new Response("missing email", { status: 400 });

  await admin.from("suppressions").upsert({ email, reason: reason ?? "self_unsub" });
  await admin.from("prospects").update({ status: "unsub" }).eq("email", email);

  return new Response("ok");
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const email = searchParams.get("email");
  if (!email) return new Response("missing email", { status: 400 });

  await admin.from("suppressions").upsert({ email, reason: "self_unsub" });
  await admin.from("prospects").update({ status: "unsub" }).eq("email", email);

  return new Response("You are unsubscribed. You'll no longer receive emails.");
}
