-- =========================================================
-- 01_schema.sql
-- Pharmacy Inventory & Expiry Tracker
-- Run this file first in Supabase SQL Editor.
-- =========================================================

-- Internal schemas. App-facing tables and RPC functions stay in public.
create schema if not exists audit;
create schema if not exists analytics;

-- Used for the daily near-expiry scheduled job.
-- If Supabase reports that pg_cron is unavailable, enable it from
-- Supabase Dashboard -> Database -> Extensions, then rerun this line.
create extension if not exists pg_cron;

comment on schema audit is 'Internal audit history; not used as the main app schema.';
comment on schema analytics is 'Reserved for reporting and analytics views.';
