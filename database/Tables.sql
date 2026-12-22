-- =========================================================
-- 02_tables.sql
-- Creates the 8 tables from the project proposal.
-- Seven app-facing tables are in public; internal audit_logs
-- is in the custom audit schema as required.
-- Run after 01_schema.sql.
-- =========================================================

-- 1. Staff profiles (linked to Supabase Auth)
create table if not exists public.users (
    user_id    uuid primary key references auth.users(id) on delete cascade,
    full_name  varchar(100) not null,
    email      varchar(150) not null,
    role       varchar(20) not null,
    created_at timestamp default now()
);

-- 2. Suppliers
create table if not exists public.suppliers (
    supplier_id serial primary key,
    name        varchar(100) not null,
    phone       varchar(20) not null,
    address     text
);

-- 3. Medicines
create table if not exists public.medicines (
    medicine_id  serial primary key,
    name         varchar(100) not null,
    generic_name varchar(100),
    unit_price   numeric(10,2) not null,
    min_stock    int not null
);

-- 4. Received medicine batches
create table if not exists public.batches (
    batch_id    serial primary key,
    medicine_id int not null references public.medicines(medicine_id),
    supplier_id int not null references public.suppliers(supplier_id),
    batch_no    varchar(50) not null,
    expiry_date date not null,
    quantity    int not null,
    cost_price  numeric(10,2),
    received_at timestamp default now()
);

-- 5. Sales bills
create table if not exists public.sales (
    sale_id   serial primary key,
    user_id   uuid not null references public.users(user_id),
    sale_date timestamp default now()
);

-- 6. Items/batches included in each sale
create table if not exists public.sale_items (
    sale_item_id serial primary key,
    sale_id      int not null references public.sales(sale_id) on delete cascade,
    batch_id     int not null references public.batches(batch_id),
    quantity     int not null,
    unit_price   numeric(10,2) not null
);

-- 7. Low-stock and near-expiry alerts
create table if not exists public.alerts (
    alert_id    serial primary key,
    alert_type  varchar(20) not null,
    medicine_id int references public.medicines(medicine_id),
    batch_id    int references public.batches(batch_id),
    is_resolved boolean default false,
    created_at  timestamp default now()
);

-- 8. Internal audit history (custom schema)
create table if not exists audit.audit_logs (
    log_id     serial primary key,
    user_id    uuid references public.users(user_id),
    table_name varchar(50) not null,
    record_id  int not null,
    action     varchar(10),
    old_data   jsonb,
    new_data   jsonb,
    changed_at timestamp default now()
);
