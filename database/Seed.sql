-- =========================================================
-- 06_seed.sql
-- Sample data for testing only.
-- Run after all previous files, especially 05_logic.sql.
-- Safe to rerun: suppliers/medicines and batch numbers are checked.
-- =========================================================

insert into public.suppliers(name, phone, address) values
    ('Getz Pharma', '0300-1111111', 'Lahore'),
    ('Searle Pakistan', '0300-2222222', 'Karachi')
on conflict (name) do nothing;

insert into public.medicines(name, generic_name, unit_price, min_stock) values
    ('Panadol 500mg', 'Paracetamol', 10, 50),
    ('Brufen 400mg', 'Ibuprofen', 15, 30),
    ('Augmentin 625mg', 'Amoxicillin', 60, 20)
on conflict (name) do nothing;

-- Panadol: one expired batch, one near-expiry batch, one far-expiry batch.
-- Brufen: 25 valid units, below minimum stock of 30.
with sample_batches (
    medicine_name, supplier_name, batch_no,
    expiry_date, quantity, cost_price
) as (
    values
    ('Panadol 500mg', 'Getz Pharma', 'PAN-OLD',
        current_date - 10, 40, 6::numeric),
    ('Panadol 500mg', 'Getz Pharma', 'PAN-NEAR',
        current_date + 20, 30, 6::numeric),
    ('Panadol 500mg', 'Getz Pharma', 'PAN-FAR',
        current_date + 300, 100, 7::numeric),
    ('Brufen 400mg', 'Searle Pakistan', 'BRU-01',
        current_date + 200, 25, 9::numeric),
    ('Augmentin 625mg', 'Searle Pakistan', 'AUG-01',
        current_date + 400, 80, 40::numeric)
)
insert into public.batches (
    medicine_id, supplier_id, batch_no, expiry_date, quantity, cost_price
)
select
    m.medicine_id,
    s.supplier_id,
    sb.batch_no,
    sb.expiry_date,
    sb.quantity,
    sb.cost_price
from sample_batches sb
join public.medicines m on m.name = sb.medicine_name
join public.suppliers s on s.name = sb.supplier_name
where not exists (
    select 1
    from public.batches existing
    where existing.medicine_id = m.medicine_id
      and existing.batch_no = sb.batch_no
);

-- Create near-expiry alerts for the sample data immediately.
select public.check_near_expiry();

-- Useful checks after inserting seed data:
-- select * from public.v_medicine_stock;
-- select * from public.v_low_stock_medicines;
-- select * from public.v_near_expiry_batches;
-- select * from public.alerts order by created_at desc;
