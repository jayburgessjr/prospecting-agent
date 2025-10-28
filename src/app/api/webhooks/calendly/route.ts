import { NextRequest } from "next/server";
import { admin } from "@/src/lib/db";
import { verifyCalendlySignature } from "@/src/lib/calendly";

export async function POST(req: NextRequest) {
  const raw = await req.text();
  const signature = req.headers.get("Calendly-Webhook-Signature");
  if (!verifyCalendlySignature(raw, signature)) {
    // If you don't enable signature in Calendly, you can relax this.
    // return new Response("invalid signature", { status: 401 });
  }
  const body = JSON.parse(raw);

  if (body.event === "invitee.created") {
    const meta = body.payload?.tracking || {};
    const prospectId = meta?.utm_prospect || null;
    const calendlyEventUri = body.payload?.event ?? "";
    const start = body.payload?.invitee?.start_time ?? null;
    const end = body.payload?.invitee?.end_time ?? null;
    const mtype = body.payload?.event_type?.kind ?? null;

    await admin.from("meetings").insert({
      prospect_id: prospectId,
      calendly_event_uri: calendlyEventUri,
      start_time: start,
      end_time: end,
      meeting_type: mtype,
    });

    if (prospectId) {
      await admin.from("prospects").update({ status: "booked" }).eq("id", prospectId);
    }

    await admin.from("events").insert({
      type: "meeting_booked",
      prospect_id: prospectId,
      metadata_json: { raw: body },
    });
  }

  if (body.event === "invitee.canceled") {
    const meta = body.payload?.tracking || {};
    const prospectId = meta?.utm_prospect || null;
    await admin.from("events").insert({
      type: "meeting_booked",
      prospect_id: prospectId,
      metadata_json: { canceled: true, raw: body },
    });
  }

  return new Response("ok");
}
