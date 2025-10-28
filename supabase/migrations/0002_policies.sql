alter table accounts enable row level security;
alter table prospects enable row level security;
alter table campaigns enable row level security;
alter table cadence_steps enable row level security;
alter table templates enable row level security;
alter table outbox enable row level security;
alter table events enable row level security;
alter table meetings enable row level security;
alter table suppressions enable row level security;

-- simple owner-based policy (swap to multi-tenant later)
create table if not exists app_users (
  user_id uuid primary key references auth.users(id),
  role text default 'owner'
);

-- helper
create or replace function is_owner(uid uuid) returns boolean
language sql stable as $$
  select exists(select 1 from app_users where user_id = uid and role = 'owner');
$$;

-- read/write only if owner
do $$ declare t record;
begin
  for t in select tablename from pg_tables where schemaname='public' and tablename in
    ('accounts','prospects','campaigns','cadence_steps','templates','outbox','events','meetings','suppressions')
  loop
    execute format('create policy p_%I_rw on %I for all using (is_owner(auth.uid())) with check (is_owner(auth.uid()));', t.tablename, t.tablename);
  end loop;
end $$;
