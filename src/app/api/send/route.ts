import { NextRequest } from "next/server";
import { admin } from "@/src/lib/db";
import { renderTemplate } from "@/src/lib/render";
import { sendEmail } from "@/src/lib/email";
import { fillVariables } from "@/src/lib/ai";
import { globalCap, shouldBlockForBounce } from "@/src/lib/guards";

const GLOBAL_CAP = globalCap();

export async function POST(_req: NextRequest) {
  const { data: recentOutbox, error: oErr } = await admin
    .from("outbox")
    .select("id,status,provider_message_id")
    .order("scheduled_at", { ascending: false })
    .limit(200);
  if (oErr) return new Response(oErr.message, { status: 500 });

  const sentCount = recentOutbox?.filter(r => r.status === "sent").length ?? 0;
  const { data: recentBounces, error: bErr } = await admin
    .from("events").select("id").eq("type","bounce").order("created_at",{ascending:false}).limit(200);
  if (bErr) return new Response(bErr.message, { status: 500 });

  if (shouldBlockForBounce(recentBounces?.length ?? 0, sentCount)) {
    return new Response("deliverability guard tripped (bounce rate > 2%)", { status: 202 });
  }

  const todayStart = new Date();
  todayStart.setHours(0,0,0,0);

  const { data: todayOutbox, error: toErr } = await admin
    .from("outbox")
    .select("id,campaign_id")
    .gte("sent_at", todayStart.toISOString())
    .eq("status","sent");
  if (toErr) return new Response(toErr.message, { status: 500 });

  const globalSentToday = todayOutbox?.length ?? 0;
  const dueLimit = Math.max(0, GLOBAL_CAP - globalSentToday);
  if (dueLimit === 0) return new Response("global cap reached", { status: 202 });

  const { data: due, error: dErr } = await admin
    .from("outbox")
    .select(`
      id, prospect_id, campaign_id, step_id, scheduled_at, status,
      prospects:prospect_id ( id, email, first_name, last_name, title, company, domain, status ),
      campaigns:campaign_id ( id, name, from_name, from_email, daily_cap, status ),
      cadence_steps:step_id ( id, template_id, ai_personalize ),
      templates:cadence_steps!inner(template_id) ( id, subject, body_markdown )
    `)
    .lte("scheduled_at", new Date().toISOString())
    .eq("status", "queued")
    .order("scheduled_at", { ascending: true })
    .limit(dueLimit);
  if (dErr) return new Response(dErr.message, { status: 500 });
  if (!due || due.length === 0) return new Response("no due messages", { status: 200 });

  const campaignSendsToday = (todayOutbox ?? []).reduce<Record<string, number>>((acc, o) => {
    acc[o.campaign_id] = (acc[o.campaign_id] ?? 0) + 1;
    return acc;
  }, {});

  let sent = 0, skipped = 0, failed = 0;

  for (const row of due) {
    const campaign = (row as any).campaigns;
    const prospect = (row as any).prospects;
    const step = (row as any).cadence_steps;
    const template = (row as any).templates;

    if (!campaign || campaign.status !== "active") {
      await admin.from("outbox").update({ status: "skipped" }).eq("id", row.id);
      skipped++; continue;
    }
    const cap = campaign.daily_cap ?? 50;
    const cSent = campaignSendsToday[campaign.id] ?? 0;
    if (cSent >= cap) {
      await admin.from("outbox").update({ status: "skipped" }).eq("id", row.id);
      skipped++; continue;
    }
    if (!prospect || ["paused","unsub","bounced"].includes(prospect.status)) {
      await admin.from("outbox").update({ status: "skipped" }).eq("id", row.id);
      skipped++; continue;
    }

    let aiVars = { opener:"", proof_point:"", benchmark:"" };
    if (step?.ai_personalize) {
      aiVars = await fillVariables({
        first_name: prospect.first_name ?? undefined,
        title: prospect.title ?? undefined,
        company: prospect.company ?? undefined,
        industry: undefined,
      });
    }

    const calendlyBase = process.env.CALENDLY_OWNER_URI!;
    const calendlyLink = `${calendlyBase}?utm_source=email&utm_campaign=${campaign.id}&utm_prospect=${prospect.id}`;

    const vars = {
      first_name: prospect.first_name ?? "",
      company: prospect.company ?? "",
      industry: "",
      calendly_link: calendlyLink,
      opener: aiVars.opener ?? "",
      benchmark: aiVars.benchmark ?? "",
      proof_point: aiVars.proof_point ?? "",
    };

    const subject = renderTemplate(template.subject, vars);
    const bodyMd = renderTemplate(template.body_markdown, vars);
    const html = bodyMd
      .replace(/\n\n/g, "<br/><br/>")
      .concat(`<br/><br/>Book here: <a href="${calendlyLink}">${calendlyLink}</a><br/>` +
              `Don’t want notes from me? Reply ‘stop’ or unsubscribe: <a href="${process.env.NEXT_PUBLIC_BASE_URL}/api/webhooks/unsubscribe?email=${encodeURIComponent(prospect.email)}">unsubscribe</a>`);

    const text = bodyMd + `\n\nBook here: ${calendlyLink}\nUnsubscribe: ${process.env.NEXT_PUBLIC_BASE_URL}/api/webhooks/unsubscribe?email=${encodeURIComponent(prospect.email)}`;

    try {
      const fromName = campaign.from_name ?? process.env.FROM_NAME ?? "Prospecting";
      const fromEmail = campaign.from_email ?? process.env.FROM_EMAIL!;
      const from = `${fromName} <${fromEmail}>`;

      const providerId = await sendEmail({ to: prospect.email, subject, html, text, from });

      const nowIso = new Date().toISOString();
      await admin.from("outbox").update({
        status: "sent",
        sent_at: nowIso,
        provider_message_id: providerId,
      }).eq("id", row.id);

      await admin.from("events").insert({
        type: "delivered",
        prospect_id: prospect.id,
        campaign_id: campaign.id,
        metadata_json: { provider_id: providerId, step_id: (row as any).step_id },
      });

      campaignSendsToday[campaign.id] = (campaignSendsToday[campaign.id] ?? 0) + 1;
      sent++;
    } catch (e: any) {
      await admin.from("outbox").update({ status: "failed" }).eq("id", row.id);
      await admin.from("events").insert({
        type: "bounce",
        prospect_id: prospect.id,
        campaign_id: campaign.id,
        metadata_json: { error: String(e?.message ?? e) },
      });
      await admin.from("prospects").update({ status: "bounced" }).eq("id", prospect.id);
      failed++;
    }
  }

  return new Response(JSON.stringify({ sent, skipped, failed }), { status: 200, headers: { "content-type": "application/json" }});
}
