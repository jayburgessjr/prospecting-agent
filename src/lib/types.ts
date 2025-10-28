export type Prospect = {
  id: string;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  title?: string | null;
  company?: string | null;
  domain?: string | null;
  status: "new" | "active" | "paused" | "bounced" | "unsub" | "booked";
};

export type Campaign = {
  id: string;
  name: string;
  from_name: string | null;
  from_email: string | null;
  daily_cap: number;
  status: "draft" | "active" | "paused" | "archived";
};

export type CadenceStep = {
  id: string;
  campaign_id: string;
  step_no: number;
  channel: "email" | "linkedin" | "task";
  wait_hours: number;
  template_id: string | null;
  ai_personalize: boolean | null;
};

export type Outbox = {
  id: string;
  prospect_id: string;
  campaign_id: string;
  step_id: string;
  scheduled_at: string;
  sent_at: string | null;
  status: "queued" | "sent" | "failed" | "skipped";
  provider_message_id: string | null;
  opens: number;
  clicks: number;
  reply_captured: boolean;
};

export type EventType =
  | "delivered"
  | "open"
  | "click"
  | "reply"
  | "bounce"
  | "unsubscribe"
  | "meeting_booked";
