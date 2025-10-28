-- prospects & accounts
create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  company text not null,
  domain text unique,
  industry text,
  employee_range text,
  funding_stage text,
  notes text,
  created_at timestamptz default now()
);

create table if not exists prospects (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  first_name text,
  last_name text,
  title text,
  company text,
  domain text,
  linkedin_url text,
  account_id uuid references accounts(id) on delete set null,
  source text,
  status text check (status in ('new','active','paused','bounced','unsub','booked')) default 'new',
  created_at timestamptz default now()
);

-- campaigns & cadences
create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  icp_json jsonb default '{}'::jsonb,
  objective text,
  from_name text,
  from_email text,
  daily_cap int default 50,
  status text check (status in ('draft','active','paused','archived')) default 'draft',
  created_at timestamptz default now()
);

create table if not exists templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  subject text not null,
  body_markdown text not null,
  variables_json jsonb default '[]'::jsonb
);

create table if not exists cadence_steps (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references campaigns(id) on delete cascade,
  step_no int not null,
  channel text check (channel in ('email','linkedin','task')) not null,
  wait_hours int not null default 0,
  template_id uuid references templates(id),
  ai_personalize boolean default false
);

-- sending & events
create table if not exists outbox (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid references prospects(id) on delete cascade,
  campaign_id uuid references campaigns(id) on delete cascade,
  step_id uuid references cadence_steps(id) on delete cascade,
  scheduled_at timestamptz not null,
  sent_at timestamptz,
  status text check (status in ('queued','sent','failed','skipped')) default 'queued',
  provider_message_id text,
  opens int default 0,
  clicks int default 0,
  reply_captured boolean default false
);

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  type text check (type in ('delivered','open','click','reply','bounce','unsubscribe','meeting_booked')) not null,
  prospect_id uuid references prospects(id) on delete set null,
  campaign_id uuid references campaigns(id) on delete set null,
  metadata_json jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

create table if not exists meetings (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid references prospects(id) on delete set null,
  calendly_event_uri text not null,
  start_time timestamptz,
  end_time timestamptz,
  meeting_type text,
  created_at timestamptz default now()
);

create table if not exists suppressions (
  email text primary key,
  reason text,
  created_at timestamptz default now()
);

-- indices
create extension if not exists pg_trgm;
create index if not exists idx_prospects_status on prospects(status);
create index if not exists idx_outbox_scheduled on outbox(scheduled_at) where status='queued';
create index if not exists idx_events_prospect on events(prospect_id);
