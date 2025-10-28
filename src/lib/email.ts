import { Resend } from "resend";
const resend = new Resend(process.env.RESEND_API_KEY!);

export async function sendEmail({
  to, subject, html, text, from,
}: {to:string; subject:string; html:string; text:string; from:string}) {
  const r = await resend.emails.send({ from, to, subject, html, text });
  if (!r || !("id" in r) || !r.id) throw new Error("Resend did not return an id");
  return r.id as string;
}
