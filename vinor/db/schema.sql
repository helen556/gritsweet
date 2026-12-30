-- VINOR: сховище замовлень та оптових запитів (Supabase / Postgres).
-- Таблиці закриті RLS без політик: прямого доступу з публічним ключем немає.
-- Уся робота йде через функції нижче, які вимагають серверний секрет (VINOR_DB_SECRET у Vercel).
-- У базі зберігається лише SHA-256 секрету.

create table if not exists public.vinor_config (
  key text primary key,
  value text not null
);
alter table public.vinor_config enable row level security;

create table if not exists public.vinor_orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  token text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  lang text not null default 'uk',
  customer jsonb not null,
  delivery jsonb not null,
  payment_method text not null check (payment_method in ('card', 'invoice')),
  payment_status text not null default 'none' check (payment_status in ('none', 'pending', 'paid', 'failed', 'cancelled')),
  payment_provider text check (payment_provider in ('upc', 'portmone', 'novapay')),
  payment_attempt int not null default 1,
  payment_data jsonb,
  paid_at timestamptz,
  items jsonb not null,
  subtotal numeric(12, 2) not null,
  delivery_cost numeric(12, 2),
  discount numeric(12, 2) not null default 0,
  total numeric(12, 2) not null,
  comment text,
  status text not null default 'new',
  ip_hash text
);
alter table public.vinor_orders enable row level security;
create index if not exists vinor_orders_created_idx on public.vinor_orders (created_at desc);
create index if not exists vinor_orders_ip_idx on public.vinor_orders (ip_hash, created_at desc);

create table if not exists public.vinor_wholesale_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  lang text, company text not null, name text not null, phone text not null, email text not null,
  country text, product text, volume text, quantity text, comment text,
  status text not null default 'new',
  ip_hash text
);
alter table public.vinor_wholesale_requests enable row level security;

create or replace function public.vinor_check(p_secret text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_secret is null or not exists (
    select 1 from public.vinor_config where key = 'api_secret_sha256' and value = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create or replace function public.vinor_create_order(p_secret text, p_order jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_number text;
  v_row public.vinor_orders;
  v_try int := 0;
begin
  perform public.vinor_check(p_secret);
  if (select count(*) from public.vinor_orders where ip_hash = p_order->>'ip_hash' and created_at > now() - interval '1 hour') >= 20 then
    return jsonb_build_object('error', 'rate');
  end if;
  loop
    v_try := v_try + 1;
    v_number := 'VN-' || to_char(now() at time zone 'Europe/Kyiv', 'YYMMDD') || '-' || lpad((floor(random() * 10000))::int::text, 4, '0');
    begin
      insert into public.vinor_orders (number, token, lang, customer, delivery, payment_method, payment_provider, payment_status, items, subtotal, delivery_cost, discount, total, comment, ip_hash)
      values (
        v_number, p_order->>'token', coalesce(p_order->>'lang', 'uk'), p_order->'customer', p_order->'delivery',
        p_order->>'payment_method', nullif(p_order->>'payment_provider', ''), case when p_order->>'payment_method' = 'card' then 'pending' else 'none' end,
        p_order->'items', (p_order->>'subtotal')::numeric, nullif(p_order->>'delivery_cost', '')::numeric,
        coalesce((p_order->>'discount')::numeric, 0), (p_order->>'total')::numeric, p_order->>'comment', p_order->>'ip_hash'
      ) returning * into v_row;
      exit;
    exception when unique_violation then
      if v_try > 8 then raise; end if;
    end;
  end loop;
  return to_jsonb(v_row);
end $$;

create or replace function public.vinor_get_order(p_secret text, p_number text, p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.vinor_orders;
begin
  perform public.vinor_check(p_secret);
  select * into v_row from public.vinor_orders where number = p_number and token = p_token;
  if not found then return null; end if;
  return to_jsonb(v_row);
end $$;

create or replace function public.vinor_get_order_admin(p_secret text, p_number text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.vinor_orders;
begin
  perform public.vinor_check(p_secret);
  select * into v_row from public.vinor_orders where number = p_number;
  if not found then return null; end if;
  return to_jsonb(v_row);
end $$;

-- Зміна статусу оплати. Оплачене замовлення вдруге не обробляється (захист від повторної обробки платежу).
create or replace function public.vinor_set_payment(p_secret text, p_number text, p_status text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.vinor_orders; v_became boolean := false;
begin
  perform public.vinor_check(p_secret);
  select * into v_row from public.vinor_orders where number = p_number for update;
  if not found then return null; end if;
  if v_row.payment_status <> 'paid' and p_status in ('pending', 'paid', 'failed', 'cancelled') then
    v_became := p_status = 'paid';
    update public.vinor_orders
       set payment_status = p_status, payment_data = coalesce(p_data, payment_data), updated_at = now(),
           paid_at = case when p_status = 'paid' then now() else paid_at end,
           status = case when p_status = 'paid' then 'paid' else status end
     where id = v_row.id returning * into v_row;
  end if;
  return jsonb_build_object('order', to_jsonb(v_row), 'became_paid', v_became);
end $$;

create or replace function public.vinor_new_attempt(p_secret text, p_number text, p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.vinor_orders;
begin
  perform public.vinor_check(p_secret);
  update public.vinor_orders set payment_attempt = payment_attempt + 1, payment_status = 'pending', updated_at = now()
   where number = p_number and token = p_token and payment_method = 'card' and payment_status <> 'paid'
   returning * into v_row;
  if not found then raise exception 'not payable'; end if;
  return to_jsonb(v_row);
end $$;

create or replace function public.vinor_create_wholesale(p_secret text, p_req jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  perform public.vinor_check(p_secret);
  if (select count(*) from public.vinor_wholesale_requests where ip_hash = p_req->>'ip_hash' and created_at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('error', 'rate');
  end if;
  insert into public.vinor_wholesale_requests (lang, company, name, phone, email, country, product, volume, quantity, comment, ip_hash)
  values (p_req->>'lang', p_req->>'company', p_req->>'name', p_req->>'phone', p_req->>'email', p_req->>'country', p_req->>'product', p_req->>'volume', p_req->>'quantity', p_req->>'comment', p_req->>'ip_hash')
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

-- Функції викликає лише сервер із секретом; для чужих ролей за замовчуванням доступ закрито.
revoke all on function public.vinor_check(text) from public, anon, authenticated;
