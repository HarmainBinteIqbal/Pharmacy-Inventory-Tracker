
-- ---------- PART A: 8 TABLES ----------
create table users (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  full_name  varchar(100) not null,
  email      varchar(150) unique not null,
  role       varchar(20) not null check (role in ('admin','pharmacist','cashier')),
  created_at timestamp default now()
);

create table suppliers (
  supplier_id serial primary key,
  name        varchar(100) unique not null,
  phone       varchar(20) not null,
  address     text
);

create table medicines (
  medicine_id  serial primary key,
  name         varchar(100) unique not null,
  generic_name varchar(100),
  unit_price   numeric(10,2) not null check (unit_price > 0),
  min_stock    int not null check (min_stock >= 0)
);

create table batches (
  batch_id    serial primary key,
  medicine_id int not null references medicines(medicine_id),
  supplier_id int not null references suppliers(supplier_id),
  batch_no    varchar(50) not null,
  expiry_date date not null,
  quantity    int not null check (quantity >= 0),
  cost_price  numeric(10,2) check (cost_price > 0),
  received_at timestamp default now()
);

create table sales (
  sale_id   serial primary key,
  user_id   uuid not null references users(user_id),
  sale_date timestamp default now()
);

create table sale_items (
  sale_item_id serial primary key,
  sale_id      int not null references sales(sale_id) on delete cascade,
  batch_id     int not null references batches(batch_id),
  quantity     int not null check (quantity > 0),
  unit_price   numeric(10,2) not null,
  unique (sale_id, batch_id)
);

create table alerts (
  alert_id    serial primary key,
  alert_type  varchar(20) not null check (alert_type in ('low_stock','near_expiry')),
  medicine_id int references medicines(medicine_id),
  batch_id    int references batches(batch_id),
  is_resolved boolean default false,
  created_at  timestamp default now(),
  check (
    (alert_type = 'low_stock'   and medicine_id is not null and batch_id is null) or
    (alert_type = 'near_expiry' and batch_id is not null and medicine_id is null)
  )
);

create table audit_logs (
  log_id     serial primary key,
  user_id    uuid references users(user_id),
  table_name varchar(50) not null,
  record_id  int not null,
  action     varchar(10) check (action in ('INSERT','UPDATE','DELETE')),
  old_data   jsonb,
  new_data   jsonb,
  changed_at timestamp default now()
);

-- ---------- PART B: auto-create a users row when someone signs up ----------
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (user_id, full_name, email, role)
  values (new.id, split_part(new.email, '@', 1), new.email, 'admin');
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function handle_new_user();

-- ---------- FEATURE 1 SUPPORT: audit log trigger on batches ----------
create or replace function log_batch_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid := (select user_id from users where user_id = auth.uid());
begin
  if tg_op = 'INSERT' then
    insert into audit_logs(user_id, table_name, record_id, action, new_data)
    values (uid, 'batches', new.batch_id, 'INSERT', to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    insert into audit_logs(user_id, table_name, record_id, action, old_data, new_data)
    values (uid, 'batches', new.batch_id, 'UPDATE', to_jsonb(old), to_jsonb(new));
    return new;
  else
    insert into audit_logs(user_id, table_name, record_id, action, old_data)
    values (uid, 'batches', old.batch_id, 'DELETE', to_jsonb(old));
    return old;
  end if;
end $$;

create trigger trg_audit_batches
after insert or update or delete on batches
for each row execute function log_batch_change();

-- ---------- FEATURE 2: SALE WITH FEFO ----------
-- Takes stock from the earliest-expiring, non-expired batch first.
create or replace function make_sale(p_medicine_id int, p_qty int) returns int
language plpgsql as $$
declare
  v_sale int;
  b      record;
  need   int := p_qty;
  take   int;
  price  numeric;
begin
  if p_qty <= 0 then raise exception 'Quantity must be more than 0'; end if;

  if (select coalesce(sum(quantity),0) from batches
      where medicine_id = p_medicine_id and expiry_date > current_date) < p_qty then
    raise exception 'Not enough non-expired stock';
  end if;

  select unit_price into price from medicines where medicine_id = p_medicine_id;
  insert into sales(user_id) values (auth.uid()) returning sale_id into v_sale;

  for b in
    select batch_id, quantity from batches
    where medicine_id = p_medicine_id and expiry_date > current_date and quantity > 0
    order by expiry_date, batch_id
    for update
  loop
    exit when need = 0;
    take := least(b.quantity, need);
    insert into sale_items(sale_id, batch_id, quantity, unit_price)
    values (v_sale, b.batch_id, take, price);
    update batches set quantity = quantity - take where batch_id = b.batch_id;
    need := need - take;
  end loop;
    if need > 0 then raise exception 'Not enough stock'; end if;
  return v_sale;
end $$;

-- ---------- FEATURE 3a: LOW-STOCK TRIGGER ----------
create or replace function check_low_stock() returns trigger
language plpgsql security definer set search_path = public as $$
declare total int; minst int;
begin
  select min_stock into minst from medicines where medicine_id = new.medicine_id;
  select coalesce(sum(quantity),0) into total from batches
   where medicine_id = new.medicine_id and expiry_date > current_date;

  if total <= minst then
    if not exists (select 1 from alerts where alert_type = 'low_stock'
                   and medicine_id = new.medicine_id and not is_resolved) then
      insert into alerts(alert_type, medicine_id) values ('low_stock', new.medicine_id);
    end if;
  else
    update alerts set is_resolved = true
     where alert_type = 'low_stock' and medicine_id = new.medicine_id and not is_resolved;
  end if;
  return new;
end $$;

create trigger trg_low_stock
after insert or update of quantity on batches
for each row execute function check_low_stock();

-- ---------- FEATURE 3b: NEAR-EXPIRY CHECK (batches expiring within 30 days) ----------
create or replace function check_near_expiry() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into alerts(alert_type, batch_id)
  select 'near_expiry', b.batch_id
  from batches b
  where b.quantity > 0
    and b.expiry_date <= current_date + 30
    and not exists (select 1 from alerts a
                    where a.batch_id = b.batch_id and a.alert_type = 'near_expiry' and not a.is_resolved);
  get diagnostics n = row_count;
  return n;
end $$;

-- Daily job at 2 AM (pg_cron)
create extension if not exists pg_cron;
select cron.schedule('daily-expiry-check', '0 2 * * *', 'select public.check_near_expiry()');

-- ---------- SECURITY: only logged-in users can use the tables ----------
do $$
declare t text;
begin
  foreach t in array array['users','suppliers','medicines','batches','sales','sale_items','alerts','audit_logs']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "logged in full access" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- ---------- PERMISSIONS: let logged-in users use the tables ----------
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant usage, select on sequences to authenticated;