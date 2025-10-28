create or replace function increment_outbox_opens(p_provider_id text)
returns void language plpgsql as $$
begin
  update outbox set opens = coalesce(opens,0)+1 where provider_message_id = p_provider_id;
end $$;

create or replace function increment_outbox_clicks(p_provider_id text)
returns void language plpgsql as $$
begin
  update outbox set clicks = coalesce(clicks,0)+1 where provider_message_id = p_provider_id;
end $$;
