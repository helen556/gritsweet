-- VINOR: адмінка сайту (/admin/). Додається до db/schema.sql; усі зміни — лише додавання (наявні дані не змінюються).
-- Доступ — тільки через функції з серверним секретом (vinor_check) і перевіркою, що e-mail є в списку адміністраторів.

alter table public.vinor_orders add column if not exists tracking text;
alter table public.vinor_orders add column if not exists manager_note text;
alter table public.vinor_wholesale_requests add column if not exists note text;
alter table public.vinor_wholesale_requests add column if not exists updated_at timestamptz;

create table if not exists public.vinor_admins (
  email text primary key,
  created_at timestamptz not null default now(),
  added_by text,
  last_login timestamptz
);
alter table public.vinor_admins enable row level security;

-- Одноразові коди входу: у базі лише хеш коду, строк дії 10 хвилин, не більше 5 спроб.
create table if not exists public.vinor_admin_codes (
  id bigserial primary key,
  email text not null,
  code_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  attempts int not null default 0,
  used boolean not null default false,
  ip_hash text
);
alter table public.vinor_admin_codes enable row level security;
create index if not exists vinor_admin_codes_email_idx on public.vinor_admin_codes (email, created_at desc);

create table if not exists public.vinor_admin_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  email text,
  action text not null,
  details jsonb
);
alter table public.vinor_admin_log enable row level security;

create or replace function public.vinor_admin_check(p_secret text, p_email text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.vinor_check(p_secret);
  if p_email is null or not exists (select 1 from public.vinor_admins where email = lower(p_email)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create or replace function public.vinor_admin_is(p_secret text, p_email text) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.vinor_check(p_secret);
  return exists (select 1 from public.vinor_admins where email = lower(p_email));
end $$;

-- Обмеження: не більше 5 кодів на годину з однієї адреси мережі та 12 на годину на один e-mail.
create or replace function public.vinor_admin_code_new(p_secret text, p_email text, p_hash text, p_ip text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.vinor_check(p_secret);
  delete from public.vinor_admin_codes where created_at < now() - interval '2 days';
  if not exists (select 1 from public.vinor_admins where email = lower(p_email)) then return 'unknown'; end if;
  if (select count(*) from public.vinor_admin_codes where email = lower(p_email) and created_at > now() - interval '1 hour') >= 12 then return 'rate'; end if;
  if (select count(*) from public.vinor_admin_codes where ip_hash = p_ip and created_at > now() - interval '1 hour') >= 5 then return 'rate'; end if;
  update public.vinor_admin_codes set used = true where email = lower(p_email) and not used;
  insert into public.vinor_admin_codes (email, code_hash, expires_at, ip_hash) values (lower(p_email), p_hash, now() + interval '10 minutes', p_ip);
  return 'ok';
end $$;

create or replace function public.vinor_admin_code_check(p_secret text, p_email text, p_hash text) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.vinor_admin_codes;
begin
  perform public.vinor_check(p_secret);
  select * into v from public.vinor_admin_codes
   where email = lower(p_email) and not used and expires_at > now() order by created_at desc limit 1 for update;
  if not found or v.attempts >= 5 then return false; end if;
  if v.code_hash = p_hash and exists (select 1 from public.vinor_admins where email = lower(p_email)) then
    update public.vinor_admin_codes set used = true where id = v.id;
    update public.vinor_admins set last_login = now() where email = lower(p_email);
    insert into public.vinor_admin_log (email, action) values (lower(p_email), 'login');
    return true;
  end if;
  update public.vinor_admin_codes set attempts = attempts + 1 where id = v.id;
  return false;
end $$;

-- Налаштування сайту: один JSON у vinor_config (ключ settings). Читає і збірка сайту, і серверні функції.
create or replace function public.vinor_settings_get(p_secret text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.vinor_check(p_secret);
  return coalesce((select value::jsonb from public.vinor_config where key = 'settings'), '{}'::jsonb);
end $$;

create or replace function public.vinor_settings_set(p_secret text, p_email text, p_settings jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_old jsonb; v_new jsonb;
begin
  perform public.vinor_admin_check(p_secret, p_email);
  select value::jsonb into v_old from public.vinor_config where key = 'settings' for update;
  v_new := p_settings || jsonb_build_object('v', coalesce((v_old->>'v')::int, 0) + 1, 'updatedAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'updatedBy', lower(p_email));
  insert into public.vinor_config (key, value) values ('settings', v_new::text)
    on conflict (key) do update set value = excluded.value;
  insert into public.vinor_admin_log (email, action, details) values (lower(p_email), 'settings', jsonb_build_object('v', v_new->'v', 'before', v_old));
  return v_new;
end $$;

create or replace function public.vinor_admin_list(p_secret text, p_email text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.vinor_admin_check(p_secret, p_email);
  return coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at) from public.vinor_admins a), '[]'::jsonb);
end $$;

create or replace function public.vinor_admin_add(p_secret text, p_email text, p_new text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.vinor_admin_check(p_secret, p_email);
  if p_new is null or p_new !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or length(p_new) > 160 then return jsonb_build_object('error', 'email'); end if;
  if (select count(*) from public.vinor_admins) >= 20 then return jsonb_build_object('error', 'limit'); end if;
  insert into public.vinor_admins (email, added_by) values (lower(p_new), lower(p_email)) on conflict do nothing;
  insert into public.vinor_admin_log (email, action, details) values (lower(p_email), 'admin-add', jsonb_build_object('email', lower(p_new)));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.vinor_admin_remove(p_secret text, p_email text, p_target text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.vinor_admin_check(p_secret, p_email);
  if lower(p_target) = lower(p_email) then return jsonb_build_object('error', 'self'); end if;
  delete from public.vinor_admins where email = lower(p_target);
  delete from public.vinor_admin_codes where email = lower(p_target);
  insert into public.vinor_admin_log (email, action, details) values (lower(p_email), 'admin-remove', jsonb_build_object('email', lower(p_target)));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.vinor_admin_orders(p_secret text, p_email text, p_status text, p_pay text, p_q text, p_limit int, p_offset int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_q text := '%' || replace(replace(coalesce(p_q, ''), '%', ''), '_', '\_') || '%'; v_total int; v_rows jsonb;
begin
  perform public.vinor_admin_check(p_secret, p_email);
  select count(*) into v_total from public.vinor_orders o
   where (coalesce(p_status, '') = '' or o.status = p_status) and (coalesce(p_pay, '') = '' or o.payment_status = p_pay)
     and (coalesce(p_q, '') = '' or o.number ilike v_q or o.customer->>'phone' ilike v_q or o.customer->>'email' ilike v_q or o.customer->>'lastName' ilike v_q or o.customer->>'firstName' ilike v_q or o.customer->>'company' ilike v_q or o.tracking ilike v_q);
  select coalesce(jsonb_agg(to_jsonb(x) - 'ip_hash'), '[]'::jsonb) into v_rows from (
    select * from public.vinor_orders o
     where (coalesce(p_status, '') = '' or o.status = p_status) and (coalesce(p_pay, '') = '' or o.payment_status = p_pay)
       and (coalesce(p_q, '') = '' or o.number ilike v_q or o.customer->>'phone' ilike v_q or o.customer->>'email' ilike v_q or o.customer->>'lastName' ilike v_q or o.customer->>'firstName' ilike v_q or o.customer->>'company' ilike v_q or o.tracking ilike v_q)
     order by o.created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 2000) offset greatest(coalesce(p_offset, 0), 0)
  ) x;
  return jsonb_build_object('total', v_total, 'rows', v_rows);
end $$;

-- Зміна замовлення менеджером. Оплату карткою вручну змінити не можна — її підтверджує лише платіжний шлюз.
create or replace function public.vinor_admin_order_update(p_secret text, p_email text, p_number text, p_patch jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.vinor_orders;
begin
  perform public.vinor_admin_check(p_secret, p_email);
  select * into v from public.vinor_orders where number = p_number for update;
  if not found then return null; end if;
  if p_patch ? 'status' and p_patch->>'status' not in ('new', 'paid', 'processing', 'shipped', 'done', 'cancelled') then return jsonb_build_object('error', 'status'); end if;
  if p_patch ? 'paid' then
    if v.payment_method <> 'invoice' then return jsonb_build_object('error', 'card'); end if;
    if (p_patch->>'paid')::boolean and v.payment_status <> 'paid' then
      update public.vinor_orders set payment_status = 'paid', paid_at = now(), payment_data = jsonb_build_object('manual', true, 'by', lower(p_email)),
             status = case when status = 'new' then 'paid' else status end where id = v.id;
    elsif not (p_patch->>'paid')::boolean and v.payment_status = 'paid' then
      update public.vinor_orders set payment_status = 'none', paid_at = null, payment_data = null,
             status = case when status = 'paid' then 'new' else status end where id = v.id;
    end if;
  end if;
  update public.vinor_orders set
     status = case when p_patch ? 'status' then p_patch->>'status' else status end,
     tracking = case when p_patch ? 'tracking' then nullif(left(p_patch->>'tracking', 60), '') else tracking end,
     manager_note = case when p_patch ? 'note' then nullif(left(p_patch->>'note', 2000), '') else manager_note end,
     delivery_cost = case when p_patch ? 'delivery_cost' then nullif(p_patch->>'delivery_cost', '')::numeric else delivery_cost end,
     updated_at = now()
   where id = v.id returning * into v;
  insert into public.vinor_admin_log (email, action, details) values (lower(p_email), 'order', jsonb_build_object('number', p_number, 'patch', p_patch));
  return to_jsonb(v) - 'ip_hash';
end $$;

create or replace function public.vinor_admin_requests(p_secret text, p_email text, p_status text, p_limit int, p_offset int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_total int; v_rows jsonb;
begin
  perform public.vinor_admin_check(p_secret, p_email);
  select count(*) into v_total from public.vinor_wholesale_requests r where coalesce(p_status, '') = '' or r.status = p_status;
  select coalesce(jsonb_agg(to_jsonb(x) - 'ip_hash'), '[]'::jsonb) into v_rows from (
    select * from public.vinor_wholesale_requests r where coalesce(p_status, '') = '' or r.status = p_status
     order by r.created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 2000) offset greatest(coalesce(p_offset, 0), 0)
  ) x;
  return jsonb_build_object('total', v_total, 'rows', v_rows);
end $$;

create or replace function public.vinor_admin_request_update(p_secret text, p_email text, p_id uuid, p_patch jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.vinor_wholesale_requests;
begin
  perform public.vinor_admin_check(p_secret, p_email);
  if p_patch ? 'status' and p_patch->>'status' not in ('new', 'processing', 'done', 'rejected') then return jsonb_build_object('error', 'status'); end if;
  update public.vinor_wholesale_requests set
     status = case when p_patch ? 'status' then p_patch->>'status' else status end,
     note = case when p_patch ? 'note' then nullif(left(p_patch->>'note', 2000), '') else note end,
     updated_at = now()
   where id = p_id returning * into v;
  if not found then return null; end if;
  insert into public.vinor_admin_log (email, action, details) values (lower(p_email), 'request', jsonb_build_object('id', p_id, 'patch', p_patch));
  return to_jsonb(v) - 'ip_hash';
end $$;

create or replace function public.vinor_admin_stats(p_secret text, p_email text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_day timestamptz := date_trunc('day', now() at time zone 'Europe/Kyiv') at time zone 'Europe/Kyiv';
begin
  perform public.vinor_admin_check(p_secret, p_email);
  return jsonb_build_object(
    'ordersNew', (select count(*) from public.vinor_orders where status in ('new', 'paid')),
    'ordersToday', (select count(*) from public.vinor_orders where created_at >= v_day),
    'orders7', (select count(*) from public.vinor_orders where created_at >= now() - interval '7 days'),
    'paid30', (select coalesce(sum(total), 0) from public.vinor_orders where payment_status = 'paid' and paid_at >= now() - interval '30 days'),
    'paidCount30', (select count(*) from public.vinor_orders where payment_status = 'paid' and paid_at >= now() - interval '30 days'),
    'awaiting', (select count(*) from public.vinor_orders where payment_status in ('pending', 'none') and status not in ('cancelled', 'done')),
    'requestsNew', (select count(*) from public.vinor_wholesale_requests where status = 'new'),
    'log', (select coalesce(jsonb_agg(jsonb_build_object('at', l.at, 'email', l.email, 'action', l.action, 'details', l.details - 'before')), '[]'::jsonb) from (select * from public.vinor_admin_log order by at desc limit 30) l)
  );
end $$;
