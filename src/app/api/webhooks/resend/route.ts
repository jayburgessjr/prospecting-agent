import { NextRequest } from "next/server";
import { admin } from "@/src/lib/db";
import { classifyReply } from "@/src/lib/ai";

function mapResend(evt: string): "delivered" | "open" | "click" | "bounce" | "unsubscribe" | "reply" | null {
  if (evt.endsWith("delivered")) return "delivered";
  if (evt.endsWith("opened")) return "open";
  if (evt.endsWith("clicked")) return "click";
  if (evt.endsWith("bounced")) return "bounce";
  if (evt.endsWith("complained")) return "unsubscribe";
  if (evt.endsWith("unsubscribed")) return "unsubscribe";
  if (evt.endsWith("reply")) return "reply";
  return null;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) return new Response("bad json", { status: 400 });

  const evtName: string = body?.type ?? body?.event ?? "";
  const normalized = mapResend(evtName);
  if (!normalized) return new Response("ignored", { status: 202 });

  const providerId: string | undefined = body?.data?.email?.id ?? body?.data?.id ?? body?.id;
  const toEmail: string | undefined = body?.data?.email?.to?.[0] ?? body?.data?.to ?? body?.to;
  const metadata = body?.data?.email?.metadata ?? body?.data?.metadata ?? {};

  let prospectId: string | null = null;
  let campaignId: string | null = null;

  if (providerId) {
    const { data: ob } = await admin
      .from("outbox")
      .select("id, prospect_id, campaign_id")
      .eq("provider_message_id", providerId)
      .maybeSingle();
    if (ob) {
      prospectId = ob.prospect_id;
      campaignId = ob.campaign_id;
    }
  }

  if (!prospectId && toEmail) {
    const { data: p } = await admin
      .from("prospects")
      .select("id")
      .eq("email", toEmail)
      .maybeSingle();
    if (p) prospectId = p.id;
  }

  await admin.from("events").insert({
    type: normalized,
    prospect_id: prospectId,
    campaign_id: campaignId,
    metadata_json: { providerId, raw: body, ...metadata },
  });

  if (normalized === "open" && providerId) {
    await admin.rpc("increment_outbox_opens", { p_provider_id: providerId }).catch(() => {});
  }
  if (normalized === "click" && providerId) {
    await admin.rpc("increment_outbox_clicks", { p_provider_id: providerId }).catch(() => {});
  }
  if (normalized === "bounce" && prospectId) {
    await admin.from("prospects").update({ status: "bounced" }).eq("id", prospectId);
  }
  if (normalized === "unsubscribe" && toEmail) {
    await admin.from("suppressions").upsert({ email: toEmail, reason: "complaint_or_unsub" });
    if (prospectId) {
      await admin.from("prospects").update({ status: "unsub" }).eq("id", prospectId);
    }
  }
  if (normalized === "reply") {
    const text: string = body?.data?.text ?? body?.data?.email?.text ?? "";
    const label = await classifyReply(text);
    if (label === "positive" && prospectId) {
      await admin.from("prospects").update({ status: "active" }).eq("id", prospectId);
    }
  }

  return new Response("ok", { status: 200 });
}
