import { NextRequest } from "next/server";
import { admin } from "@/src/lib/db";

function jitterMinutes(min = 0, max = 120) {
  const span = max - min;
  return min + Math.floor(Math.random() * (span + 1));
}

export async function POST(_req: NextRequest) {
  const { data: campaigns, error: cErr } = await admin.from("campaigns")
    .select("id, status").eq("status","active");
  if (cErr) return new Response(cErr.message, { status: 500 });

  const now = new Date();
  let created = 0;

  for (const c of campaigns ?? []) {
    const { data: prospects, error: pErr } = await admin
      .from("prospects").select("id,status,created_at").in("status", ["new","active"]);
    if (pErr) return new Response(pErr.message, { status: 500 });

    const { data: steps, error: sErr } = await admin
      .from("cadence_steps").select("id,step_no,wait_hours,template_id")
      .eq("campaign_id", c.id).order("step_no", { ascending: true });
    if (sErr) return new Response(sErr.message, { status: 500 });

    for (const p of prospects ?? []) {
      const { data: last, error: lErr } = await admin
        .from("outbox").select("step_id, sent_at, status, scheduled_at")
        .eq("prospect_id", p.id).eq("campaign_id", c.id)
        .order("scheduled_at", { ascending: false }).limit(1);
      if (lErr) return new Response(lErr.message, { status: 500 });

      let nextStep = steps?.[0];
      if (last && last.length > 0 && steps && steps.length > 0) {
        const lastIndex = steps.findIndex(s => s.id === last[0].step_id);
        if (lastIndex >= 0 && lastIndex + 1 < steps.length) {
          nextStep = steps[lastIndex + 1];
        } else {
          nextStep = null;
        }
      }
      if (!nextStep) continue;

      const base = new Date(now);
      base.setHours(9, 0, 0, 0);
      base.setHours(base.getHours() + nextStep.wait_hours);
      base.setMinutes(base.getMinutes() + jitterMinutes(5, 95));

      await admin.from("outbox").insert({
        prospect_id: p.id,
        campaign_id: c.id,
        step_id: nextStep.id,
        scheduled_at: base.toISOString(),
        status: "queued",
      });
      created++;
    }
  }

  return new Response(JSON.stringify({ created }), { status: 200, headers: { "content-type": "application/json" }});
}
