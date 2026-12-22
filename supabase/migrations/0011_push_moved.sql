-- Mi Día — Avisar otra vez si una actividad cambia de hora el mismo día.
-- Igual que en 0003, pero la clave de push_log incluye la hora de inicio: una tarea que ya avisó
-- por la mañana y se arrastra a la tarde vuelve a avisar a su nueva hora.
-- Se puede ejecutar más de una vez.

create or replace function public.claim_due_push(p_now timestamptz default now())
returns table (user_id uuid, key text, title text, body text, url text)
language sql
security definer
set search_path = public
as $$
  delete from push_log where sent_at < p_now - interval '7 days';

  with
  local_now as (
    select (p_now at time zone 'Europe/Madrid') as ts
  ),
  s as (
    select st.user_id, st.planning_reminder_weekday, st.planning_reminder_time
    from settings st
    where st.notifications_enabled
      and exists (select 1 from push_subscriptions ps where ps.user_id = st.user_id)
  ),
  acts as (
    select a.*,
           ((a.date + a.start_time) at time zone 'Europe/Madrid') as starts_at
    from day_activities a
    join s on s.user_id = a.user_id
    cross join local_now
    where a.date between local_now.ts::date - 1 and local_now.ts::date + 1
  ),
  due_acts as (
    select a.user_id,
           'act:' || a.id || ':' || a.date || ':' || to_char(a.start_time, 'HH24:MI') as key,
           a.title,
           'Hasta las ' || case when a.end_time = time '24:00' then '00:00' else to_char(a.end_time, 'HH24:MI') end
             || coalesce(' · Siguiente: ' || nx.title, '') as body,
           '/' as url
    from acts a
    left join lateral (
      select b.title from acts b
      where b.user_id = a.user_id
        and b.starts_at > a.starts_at
        and (a.split_group_id is null or b.split_group_id is distinct from a.split_group_id)
      order by b.starts_at
      limit 1
    ) nx on true
    where a.notify
      and a.starts_at > p_now - interval '3 minutes'
      and a.starts_at <= p_now
      and not (
        a.start_time = time '00:00'
        and a.split_group_id is not null
        and exists (
          select 1 from day_activities c
          where c.split_group_id = a.split_group_id and c.end_time = time '24:00'
        )
      )
  ),
  due_plan as (
    select s.user_id,
           'plan:' || (local_now.ts::date)::text as key,
           'Planifica tu semana' as title,
           'Revisa la semana que viene y añade ensayos, bolos y citas.' as body,
           '/planificar' as url
    from s cross join local_now
    where extract(isodow from local_now.ts) = s.planning_reminder_weekday
      and ((local_now.ts::date + s.planning_reminder_time) at time zone 'Europe/Madrid') > p_now - interval '3 minutes'
      and ((local_now.ts::date + s.planning_reminder_time) at time zone 'Europe/Madrid') <= p_now
  ),
  due as (
    select * from due_acts
    union all
    select * from due_plan
  ),
  claimed as (
    insert into push_log (user_id, key)
    select d.user_id, d.key from due d
    on conflict do nothing
    returning push_log.user_id, push_log.key
  )
  select d.user_id, d.key, d.title, d.body, d.url
  from due d
  join claimed c on c.user_id = d.user_id and c.key = d.key;
$$;

revoke all on function public.claim_due_push(timestamptz) from public, anon, authenticated;
grant execute on function public.claim_due_push(timestamptz) to service_role;
