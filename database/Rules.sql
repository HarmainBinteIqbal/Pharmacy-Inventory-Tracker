-- =========================================================
-- 03_rules.sql
-- Named CHECK and UNIQUE constraints.
-- Run after 02_tables.sql. Run once on a fresh database.
-- =========================================================

alter table public.users
    add constraint users_role_check
    check (role in ('admin', 'pharmacist', 'cashier'));

alter table public.users
    add constraint users_email_unique unique (email);

alter table public.suppliers
    add constraint suppliers_name_unique unique (name);

alter table public.medicines
    add constraint medicines_name_unique unique (name);

alter table public.medicines
    add constraint medicines_unit_price_positive
    check (unit_price > 0);

alter table public.medicines
    add constraint medicines_min_stock_nonnegative
    check (min_stock >= 0);

alter table public.batches
    add constraint batches_quantity_nonnegative
    check (quantity >= 0);

alter table public.batches
    add constraint batches_cost_price_positive
    check (cost_price > 0);

alter table public.sale_items
    add constraint sale_items_quantity_positive
    check (quantity > 0);

alter table public.sale_items
    add constraint sale_items_sale_batch_unique
    unique (sale_id, batch_id);

alter table public.alerts
    add constraint alerts_type_check
    check (alert_type in ('low_stock', 'near_expiry'));

alter table public.alerts
    add constraint alerts_correct_reference_check
    check (
        (alert_type = 'low_stock'
            and medicine_id is not null and batch_id is null)
        or
        (alert_type = 'near_expiry'
            and batch_id is not null and medicine_id is null)
    );

alter table audit.audit_logs
    add constraint audit_logs_action_check
    check (action in ('INSERT', 'UPDATE', 'DELETE'));
