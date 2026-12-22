-- =========================================================
-- 04_queries_views.sql
-- Useful app views plus sample JOIN, CTE and subquery examples.
-- App-facing views are in public.
-- Run after 02_tables.sql and 03_rules.sql.
-- =========================================================

-- Current stock for every medicine (expired stock is shown separately).
create or replace view public.v_medicine_stock
with (security_invoker = true) as
select
    m.medicine_id,
    m.name,
    m.generic_name,
    m.unit_price,
    m.min_stock,
    coalesce(sum(b.quantity) filter (
        where b.expiry_date >= current_date
    ), 0)::int as valid_stock,
    coalesce(sum(b.quantity) filter (
        where b.expiry_date < current_date
    ), 0)::int as expired_stock
from public.medicines m
left join public.batches b on b.medicine_id = m.medicine_id
group by m.medicine_id, m.name, m.generic_name, m.unit_price, m.min_stock;

-- Medicines whose non-expired stock is at or below the minimum level.
create or replace view public.v_low_stock_medicines
with (security_invoker = true) as
select *
from public.v_medicine_stock
where valid_stock <= min_stock;

-- Batches expiring within the next 30 days.
create or replace view public.v_near_expiry_batches
with (security_invoker = true) as
select
    b.batch_id,
    b.batch_no,
    b.expiry_date,
    b.quantity,
    m.medicine_id,
    m.name as medicine_name,
    s.name as supplier_name
from public.batches b
join public.medicines m on m.medicine_id = b.medicine_id
join public.suppliers s on s.supplier_id = b.supplier_id
where b.quantity > 0
  and b.expiry_date between current_date and current_date + 30;

-- Full sale detail: bill, cashier, medicine, batch and sold quantity.
create or replace view public.v_sale_details
with (security_invoker = true) as
select
    sa.sale_id,
    sa.sale_date,
    u.full_name as cashier_name,
    m.name as medicine_name,
    b.batch_no,
    si.quantity,
    si.unit_price,
    (si.quantity * si.unit_price) as line_total
from public.sales sa
join public.users u on u.user_id = sa.user_id
join public.sale_items si on si.sale_id = sa.sale_id
join public.batches b on b.batch_id = si.batch_id
join public.medicines m on m.medicine_id = b.medicine_id;

-- Example JOIN query: show each batch with its medicine and supplier.
-- select b.batch_no, m.name, s.name as supplier, b.quantity, b.expiry_date
-- from public.batches b
-- join public.medicines m on m.medicine_id = b.medicine_id
-- join public.suppliers s on s.supplier_id = b.supplier_id;

-- Example CTE: total valid stock per medicine.
-- with stock as (
--   select medicine_id, sum(quantity) as total
--   from public.batches
--   where expiry_date >= current_date
--   group by medicine_id
-- )
-- select m.name, coalesce(stock.total, 0) as total_stock
-- from public.medicines m
-- left join stock on stock.medicine_id = m.medicine_id;

-- Example subquery: medicines with stock below their minimum.
-- select name from public.medicines
-- where min_stock >= (
--   select coalesce(sum(b.quantity), 0)
--   from public.batches b
--   where b.medicine_id = medicines.medicine_id
--     and b.expiry_date >= current_date
-- );
