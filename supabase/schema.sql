-- =====================================================================
--  Car Accessories Inventory — Supabase setup
--  Run once in: Supabase Dashboard > SQL Editor > New query > Run
--  Safe to re-run (idempotent).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------
create table if not exists public.suppliers (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  platform_or_source text not null default 'Direct',   -- Shopee, Alibaba, Local Wholesaler, Direct...
  contact_info       text,
  lead_time_days     int  check (lead_time_days is null or lead_time_days >= 0),
  notes              text,
  created_at         timestamptz not null default now()
);

create table if not exists public.products (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null,
  category              text not null default 'Interior'
                        check (category in ('Interior','Exterior','Lighting','Electronics','Care/Detailing')),
  vehicle_compatibility text not null default 'Universal',  -- comma separated: "Montero, Vios"
  description           text,
  image_url             text,
  image_path            text,                                -- storage object path, used to replace/delete files
  supplier_id           uuid references public.suppliers(id) on delete set null,
  created_at            timestamptz not null default now()
);

create table if not exists public.product_variants (
  id                  uuid primary key default gen_random_uuid(),
  product_id          uuid not null references public.products(id) on delete cascade,
  sku                 text,
  variant_name        text not null default 'Standard',
  cost_price          numeric(12,2) not null default 0 check (cost_price >= 0),
  selling_price       numeric(12,2) not null default 0 check (selling_price >= 0),
  stock_qty           int not null default 0 check (stock_qty >= 0),   -- can never go negative
  low_stock_threshold int not null default 5 check (low_stock_threshold >= 0),
  created_at          timestamptz not null default now()
);

-- Orders keep a text snapshot (item_label) so history survives if a product/variant is deleted.
create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  customer_name   text not null,
  fb_profile_link text,
  variant_id      uuid references public.product_variants(id) on delete set null,
  item_label      text,
  quantity        int not null check (quantity > 0),
  total_price     numeric(12,2) not null default 0,
  payment_status  text not null default 'Reserved'
                  check (payment_status in ('Reserved','Paid','COD','Delivered')),
  created_at      timestamptz not null default now()
);

create index if not exists idx_products_supplier   on public.products (supplier_id);
create index if not exists idx_variants_product    on public.product_variants (product_id);
create index if not exists idx_orders_variant      on public.orders (variant_id);
create index if not exists idx_orders_created      on public.orders (created_at desc);
create unique index if not exists uq_variants_sku  on public.product_variants (lower(sku)) where sku is not null and sku <> '';

-- ---------------------------------------------------------------------
-- 2. ATOMIC STOCK FUNCTIONS (SECURITY DEFINER, callable by service_role only)
-- ---------------------------------------------------------------------

-- Log a Facebook order and deduct stock in ONE statement-safe transaction.
-- The UPDATE ... WHERE stock_qty >= qty takes a row lock, so two simultaneous
-- orders can never oversell the same variant.
create or replace function public.log_order(
  p_customer_name   text,
  p_fb_profile_link text,
  p_variant_id      uuid,
  p_quantity        int,
  p_payment_status  text default 'Reserved'
) returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v record;
  o public.orders;
begin
  if p_quantity is null or p_quantity < 1 then
    raise exception 'Quantity must be at least 1';
  end if;

  update public.product_variants
     set stock_qty = stock_qty - p_quantity
   where id = p_variant_id
     and stock_qty >= p_quantity
  returning product_id, variant_name, selling_price into v;

  if not found then
    if exists (select 1 from public.product_variants where id = p_variant_id) then
      raise exception 'Not enough stock for that quantity';
    else
      raise exception 'Variant not found';
    end if;
  end if;

  insert into public.orders (customer_name, fb_profile_link, variant_id, item_label,
                             quantity, total_price, payment_status)
  values (
    trim(p_customer_name),
    nullif(trim(coalesce(p_fb_profile_link, '')), ''),
    p_variant_id,
    (select name from public.products where id = v.product_id) || ' – ' || coalesce(v.variant_name, ''),
    p_quantity,
    v.selling_price * p_quantity,
    coalesce(p_payment_status, 'Reserved')
  )
  returning * into o;

  return o;
end;
$$;

-- Cancel an order and put the units back in stock.
create or replace function public.cancel_order(p_order_id uuid)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare o public.orders;
begin
  delete from public.orders where id = p_order_id returning * into o;
  if not found then
    raise exception 'Order not found';
  end if;
  if o.variant_id is not null then
    update public.product_variants set stock_qty = stock_qty + o.quantity where id = o.variant_id;
  end if;
  return o;
end;
$$;

-- Instant +/- stock buttons. Atomic and refuses to go below zero.
create or replace function public.adjust_stock(p_variant_id uuid, p_delta int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare new_qty int;
begin
  update public.product_variants
     set stock_qty = stock_qty + p_delta
   where id = p_variant_id
     and stock_qty + p_delta >= 0
  returning stock_qty into new_qty;

  if not found then
    raise exception 'Stock cannot go below zero';
  end if;
  return new_qty;
end;
$$;

revoke all on function public.log_order(text, text, uuid, int, text) from public, anon, authenticated;
revoke all on function public.cancel_order(uuid)                      from public, anon, authenticated;
revoke all on function public.adjust_stock(uuid, int)                 from public, anon, authenticated;
grant execute on function public.log_order(text, text, uuid, int, text) to service_role;
grant execute on function public.cancel_order(uuid)                      to service_role;
grant execute on function public.adjust_stock(uuid, int)                 to service_role;

-- ---------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY
-- RLS is ON and there are intentionally NO policies for anon/authenticated:
-- the public (publishable) key can neither read nor write anything.
-- Only the Netlify Functions (service_role key, which bypasses RLS) touch data,
-- and they only do so after verifying the signed admin session cookie.
-- ---------------------------------------------------------------------
alter table public.suppliers        enable row level security;
alter table public.products         enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders           enable row level security;

revoke all on public.suppliers, public.products, public.product_variants, public.orders
  from anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. STORAGE: public bucket "product-images"
-- Public bucket = anyone with a file URL can VIEW it (needed for the image URLs and
-- Facebook posts). No storage.objects policies are created, so only the service role
-- (via the Netlify Function) can upload, replace or delete files.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images', 'product-images', true, 5242880,
  array['image/jpeg','image/png','image/webp','image/gif']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
