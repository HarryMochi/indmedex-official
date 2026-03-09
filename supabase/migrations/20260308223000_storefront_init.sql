-- IndMedEx storefront baseline schema for Supabase

create extension if not exists pgcrypto;

create table if not exists public.categories (
  id bigserial primary key,
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id bigserial primary key,
  external_id text unique,
  name text not null,
  slug text not null unique,
  category_id bigint references public.categories(id) on delete set null,
  price numeric(10,2),
  currency text not null default 'USD',
  in_stock boolean not null default true,
  short_description text,
  created_at timestamptz not null default now()
);

alter table public.products add column if not exists external_id text;
alter table public.products add column if not exists short_description text;
alter table public.products add column if not exists in_stock boolean not null default true;

create table if not exists public.orders (
  id bigserial primary key,
  user_id uuid references auth.users(id) on delete set null,
  full_name text,
  email text,
  phone text,
  address text,
  status text not null default 'pending',
  subtotal numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);

alter table public.orders add column if not exists full_name text;
alter table public.orders add column if not exists email text;
alter table public.orders add column if not exists phone text;
alter table public.orders add column if not exists address text;
alter table public.orders add column if not exists status text not null default 'pending';
alter table public.orders add column if not exists subtotal numeric(10,2) not null default 0;
alter table public.orders add column if not exists total numeric(10,2) not null default 0;

create table if not exists public.order_items (
  id bigserial primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  product_id bigint not null references public.products(id),
  quantity int not null check (quantity > 0),
  unit_price numeric(10,2) not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_products_category_id on public.products(category_id);
create index if not exists idx_products_name on public.products(name);
create unique index if not exists idx_products_external_id_unique on public.products(external_id);
create unique index if not exists idx_categories_name_unique on public.categories(name);
create unique index if not exists idx_categories_slug_unique on public.categories(slug);
create index if not exists idx_orders_user_id on public.orders(user_id);
create index if not exists idx_order_items_order_id on public.order_items(order_id);

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Public catalog read
drop policy if exists "Public read categories" on public.categories;
create policy "Public read categories"
  on public.categories
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read products" on public.products;
create policy "Public read products"
  on public.products
  for select
  to anon, authenticated
  using (true);

-- Authenticated users can read/insert only their own orders
drop policy if exists "Users read own orders" on public.orders;
create policy "Users read own orders"
  on public.orders
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users insert own orders" on public.orders;
create policy "Users insert own orders"
  on public.orders
  for insert
  to authenticated
  with check (auth.uid() = user_id);

-- Authenticated users can read/insert order items tied to their orders
drop policy if exists "Users read own order items" on public.order_items;
create policy "Users read own order items"
  on public.order_items
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.orders
      where public.orders.id = public.order_items.order_id
        and public.orders.user_id = auth.uid()
    )
  );

drop policy if exists "Users insert own order items" on public.order_items;
create policy "Users insert own order items"
  on public.order_items
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.orders
      where public.orders.id = public.order_items.order_id
        and public.orders.user_id = auth.uid()
    )
  );
