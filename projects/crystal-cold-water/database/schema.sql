-- CRYSTAL COLD WATER COMPANY - initial PostgreSQL schema
-- Review and run only after configuring a database and backup process.

create extension if not exists pgcrypto;

create table if not exists app_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text not null,
  phone text,
  status text not null default 'active' check (status in ('active','suspended','invited')),
  created_at timestamptz not null default now()
);

create table if not exists user_roles (
  user_id uuid not null references app_users(id) on delete cascade,
  role text not null check (role in ('super_admin','manager','accountant','sales','production','inventory','delivery','customer')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table if not exists customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references app_users(id),
  label text,
  address_text text not null,
  area text,
  instructions text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  sku text unique,
  name text not null,
  volume_ml integer not null check (volume_ml > 0),
  pack_description text,
  description text,
  retail_price_tzs numeric(14,2) check (retail_price_tzs >= 0),
  wholesale_price_tzs numeric(14,2) check (wholesale_price_tzs >= 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  movement_type text not null check (movement_type in ('production_in','sale_out','adjustment_in','adjustment_out','return_in')),
  quantity integer not null check (quantity > 0),
  reference_type text,
  reference_id uuid,
  notes text,
  created_by uuid references app_users(id),
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references app_users(id),
  delivery_address_id uuid references customer_addresses(id),
  status text not null default 'pending' check (status in ('pending','confirmed','processing','ready','out_for_delivery','delivered','cancelled')),
  subtotal_tzs numeric(14,2) not null default 0 check (subtotal_tzs >= 0),
  delivery_fee_tzs numeric(14,2) not null default 0 check (delivery_fee_tzs >= 0),
  total_tzs numeric(14,2) not null default 0 check (total_tzs >= 0),
  customer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid not null references products(id),
  quantity integer not null check (quantity > 0),
  unit_price_tzs numeric(14,2) not null check (unit_price_tzs >= 0),
  line_total_tzs numeric(14,2) not null check (line_total_tzs >= 0)
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id),
  method text not null check (method in ('mpesa','mixx_by_yas','airtel_money','halopesa','bank_transfer','cash_on_delivery','cash_on_pickup','cash')),
  amount_tzs numeric(14,2) not null check (amount_tzs > 0),
  status text not null default 'pending' check (status in ('pending','verified','failed','refunded')),
  provider_reference text unique,
  verified_by uuid references app_users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists production_batches (
  id uuid primary key default gen_random_uuid(),
  batch_code text not null unique,
  product_id uuid not null references products(id),
  quantity_produced integer not null check (quantity_produced > 0),
  production_date date not null,
  quality_status text not null default 'pending' check (quality_status in ('pending','passed','failed','held')),
  quality_notes text,
  recorded_by uuid references app_users(id),
  created_at timestamptz not null default now()
);

create table if not exists delivery_assignments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id),
  driver_id uuid references app_users(id),
  status text not null default 'unassigned' check (status in ('unassigned','assigned','picked_up','delivered','failed')),
  assigned_at timestamptz,
  delivered_at timestamptz,
  proof_note text,
  created_at timestamptz not null default now()
);

create table if not exists audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references app_users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_customer_created on orders(customer_id, created_at desc);
create index if not exists idx_orders_status_created on orders(status, created_at desc);
create index if not exists idx_inventory_product_created on inventory_movements(product_id, created_at desc);
create index if not exists idx_payments_order_status on payments(order_id, status);
