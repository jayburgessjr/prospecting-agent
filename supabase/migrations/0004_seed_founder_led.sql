-- Campaign
insert into campaigns (name, objective, from_name, from_email, daily_cap, status)
values ('Founder-Led Breakthrough', 'Book intro calls with ICP founders', 'Jay at TRS', 'jay@yourdomain.com', 50, 'active')
on conflict do nothing;

-- Template(s)
insert into templates (name, subject, body_markdown, variables_json)
values
  ('FLB #1', 'Quick TRS question for {{company}}', 
  'Hi {{first_name}} — {{opener}}

We help founders compress time-to-revenue by systematizing outbound that books meetings (not vanity opens). 
Curious if a 12-minute screen-share is worth it to see the cadence and benchmarks {{benchmark}}.

Book: {{calendly_link}}', '["first_name","company","opener","benchmark","calendly_link"]'),

  ('FLB #2', 'Worth a quick look for {{company}}?', 
  'Hi {{first_name}}, following up.

Two reasons founders like this: 1) deterministic sends with guardrails, 2) Calendly bookings tracked to pipeline. 
If it''s a no for now, all good. If yes, {{calendly_link}}', '["first_name","company","calendly_link"]'),

  ('FLB #3', '{{first_name}}, keep or kill?', 
  '{{first_name}} — closing the loop.

Happy to shelve this if not useful. If you want the quick walkthrough (cadence + numbers), grab time: {{calendly_link}}', '["first_name","calendly_link"]'),

  ('FLB #4', 'Last note — should I close the file?', 
  'Last nudge. If timing''s off, I''ll pause. If seeing the working system helps decide, here''s my link: {{calendly_link}}', '["calendly_link"]')
on conflict do nothing;

-- Resolve ids
with c as (select id from campaigns where name='Founder-Led Breakthrough'),
t as (select id, name from templates where name in ('FLB #1','FLB #2','FLB #3','FLB #4'))
insert into cadence_steps (campaign_id, step_no, channel, wait_hours, template_id, ai_personalize)
select c.id, 1, 'email', 0, (select id from t where name='FLB #1'), true from c
union all
select c.id, 2, 'email', 48, (select id from t where name='FLB #2'), false from c
union all
select c.id, 3, 'email', 120, (select id from t where name='FLB #3'), false from c
union all
select c.id, 4, 'email', 216, (select id from t where name='FLB #4'), false from c
on conflict do nothing;
