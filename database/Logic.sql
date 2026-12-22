-- =========================================================
-- 05_logic.sql
-- Signup profile, audit trigger, FEFO sale RPC, stock/expiry
-- alert logic, RLS and permissions.
-- Run after 01_schema.sql, 02_tables.sql and 03_rules.sql.
-- =========================================================

-- PART A: Create a public.users profile after Supabase signup.
-- Important: new accounts are CASHIER by default, not ADMIN.
-- An existing admin should promote staff roles when appropriate.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.users (user_id, full_name, email, role)
    values (
        new.id,
        coalesce(
            nullif(new.raw_user_meta_data ->> 'full_name', ''),
            split_part(new.email, '@', 1)
        ),
        new.email,
        'cashier'
    );
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();


-- PART B: Audit every INSERT, UPDATE and DELETE on batches.
create or replace function public.log_batch_change()
returns trigger
language plpgsql
security definer
set search_path = public, audit
as $$
declare
    uid uuid;
begin
    select user_id into uid
    from public.users
    where user_id = auth.uid();

    if tg_op = 'INSERT' then
        insert into audit.audit_logs
            (user_id, table_name, record_id, action, new_data)
        values
            (uid, 'batches', new.batch_id, 'INSERT', to_jsonb(new));
        return new;

    elsif tg_op = 'UPDATE' then
        insert into audit.audit_logs
            (user_id, table_name, record_id, action, old_data, new_data)
        values
            (uid, 'batches', new.batch_id, 'UPDATE',
             to_jsonb(old), to_jsonb(new));
        return new;

    else
        insert into audit.audit_logs
            (user_id, table_name, record_id, action, old_data)
        values
            (uid, 'batches', old.batch_id, 'DELETE', to_jsonb(old));
        return old;
    end if;
end;
$$;

drop trigger if exists trg_audit_batches on public.batches;
create trigger trg_audit_batches
after insert or update or delete on public.batches
for each row execute function public.log_batch_change();


-- PART C: FEFO sale RPC.
-- FEFO = First Expiry, First Out. The earliest-expiring valid batch
-- is used first. If stock is insufficient, the transaction is rolled back.
create or replace function public.make_sale(p_medicine_id int, p_qty int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
    v_sale int;
    b record;
    need int := p_qty;
    take_qty int;
    price numeric(10,2);
begin
    if auth.uid() is null then
        raise exception 'You must be logged in to make a sale';
    end if;

    if p_qty is null or p_qty <= 0 then
        raise exception 'Quantity must be more than 0';
    end if;

    select unit_price into price
    from public.medicines
    where medicine_id = p_medicine_id;

    if not found then
        raise exception 'Medicine not found';
    end if;

    insert into public.sales(user_id)
    values (auth.uid())
    returning sale_id into v_sale;

    -- Lock batches while consuming them in expiry-date order.
    for b in
        select batch_id, quantity
        from public.batches
        where medicine_id = p_medicine_id
          and expiry_date >= current_date
          and quantity > 0
        order by expiry_date, batch_id
        for update
    loop
        exit when need = 0;

        take_qty := least(b.quantity, need);

        insert into public.sale_items(sale_id, batch_id, quantity, unit_price)
        values (v_sale, b.batch_id, take_qty, price);

        update public.batches
        set quantity = quantity - take_qty
        where batch_id = b.batch_id;

        need := need - take_qty;
    end loop;

    if need > 0 then
        raise exception 'Not enough non-expired stock';
    end if;

    return v_sale;
end;
$$;


-- PART D: Automatically create/resolve low-stock alerts.
create or replace function public.check_low_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    total_stock int;
    minimum_stock int;
begin
    select min_stock into minimum_stock
    from public.medicines
    where medicine_id = new.medicine_id;

    select coalesce(sum(quantity), 0)::int into total_stock
    from public.batches
    where medicine_id = new.medicine_id
      and expiry_date >= current_date;

    if total_stock <= minimum_stock then
        if not exists (
            select 1 from public.alerts
            where alert_type = 'low_stock'
              and medicine_id = new.medicine_id
              and is_resolved = false
        ) then
            insert into public.alerts(alert_type, medicine_id)
            values ('low_stock', new.medicine_id);
        end if;
    else
        update public.alerts
        set is_resolved = true
        where alert_type = 'low_stock'
          and medicine_id = new.medicine_id
          and is_resolved = false;
    end if;

    return new;
end;
$$;

drop trigger if exists trg_low_stock on public.batches;
create trigger trg_low_stock
after insert or update of quantity on public.batches
for each row execute function public.check_low_stock();


-- PART E: Find batches expiring in the next 30 days.
-- Already-expired batches are excluded.
create or replace function public.check_near_expiry()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
    inserted_count int;
begin
    insert into public.alerts(alert_type, batch_id)
    select 'near_expiry', b.batch_id
    from public.batches b
    where b.quantity > 0
      and b.expiry_date between current_date and current_date + 30
      and not exists (
          select 1
          from public.alerts a
          where a.batch_id = b.batch_id
            and a.alert_type = 'near_expiry'
            and a.is_resolved = false
      );

    get diagnostics inserted_count = row_count;
    return inserted_count;
end;
$$;


-- PART F: Schedule the expiry check daily at 2:00 AM.
-- Rerunning this file replaces the existing job with the same name.
do $$
declare
    existing_job record;
begin
    for existing_job in
        select jobid from cron.job where jobname = 'daily-expiry-check'
    loop
        perform cron.unschedule(existing_job.jobid);
    end loop;

    perform cron.schedule(
        'daily-expiry-check',
        '0 2 * * *',
        'select public.check_near_expiry();'
    );
end;
$$;


-- PART G: Row Level Security.
-- MVP policy: any authenticated staff account can use app tables.
-- This is broad access; role-specific policies can be added as a
-- separate security enhancement before production deployment.
do $$
declare
    table_name text;
begin
    foreach table_name in array array[
        'users', 'suppliers', 'medicines', 'batches',
        'sales', 'sale_items', 'alerts'
    ]
    loop
        execute format(
            'alter table public.%I enable row level security',
            table_name
        );

        execute format(
            'drop policy if exists %I on public.%I',
            'logged in full access', table_name
        );

        execute format(
            'create policy %I on public.%I for all to authenticated using (true) with check (true)',
            'logged in full access', table_name
        );
    end loop;
end;
$$;

alter table audit.audit_logs enable row level security;
drop policy if exists "admins can read audit logs" on audit.audit_logs;
create policy "admins can read audit logs"
on audit.audit_logs
for select
to authenticated
using (
    exists (
        select 1
        from public.users u
        where u.user_id = auth.uid()
          and u.role = 'admin'
    )
);

-- Schema/table permissions.
grant usage on schema public, audit, analytics to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on audit.audit_logs to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant usage, select on all sequences in schema audit to authenticated;

-- Allow signed-in users to call the FEFO RPC and expiry-check function.
grant execute on function public.make_sale(int, int) to authenticated;
grant execute on function public.check_near_expiry() to authenticated;

alter default privileges in schema public
grant select, insert, update, delete on tables to authenticated;

alter default privileges in schema public
grant usage, select on sequences to authenticated;
