-- Standalone install on a new project OR upgrade after 004_private_letters.
-- Back up first. Run as the project database owner, never as a browser role.
begin;
set local search_path=public,pg_catalog;
do $$
begin
 if to_regclass('public.wishes') is not null and not exists(select 1 from information_schema.columns where table_schema='public' and table_name='wishes' and column_name='letter') then
 raise exception 'Older installation detected. Complete migration 004 first.';
 end if;
 if to_regtype('public.letter_state') is null then
 create type letter_state as enum ('Submitted','Under review','Shortlisted','Contacted','Selected','Fulfilled','Not selected');
 end if;
end$$;
create table if not exists campaigns(year int primary key check(year between 2026 and 2100),opens date not null,closes date not null check(closes>=opens),announcement text default '',content jsonb default '{}');
insert into campaigns(year,opens,closes) values(2026,'2026-12-18','2026-12-31') on conflict do nothing;
create table if not exists site_settings(id boolean primary key check(id),active int references campaigns);
insert into site_settings values(true,2026) on conflict do nothing;
create table if not exists admin_profiles(id uuid primary key,role text not null check(role in ('admin','reviewer')));
do $$begin
 if to_regclass('auth.users') is not null and not exists(select 1 from pg_constraint where conrelid='public.admin_profiles'::regclass and contype='f') then
 alter table admin_profiles add foreign key(id) references auth.users on delete cascade;
 end if;
end$$;
create table if not exists wishes(id uuid primary key default gen_random_uuid(),year int not null references campaigns,created timestamptz default now(),applicant text,email text,letter text check(char_length(letter)<=2000),agreed_at timestamptz,token text unique,fingerprint text,status letter_state default 'Submitted' not null,unique(year,fingerprint));
alter table wishes add column if not exists notes text check(char_length(notes)<=2000);
create index if not exists wish_filter on wishes(year,status);
create table if not exists wish_status_history(id uuid primary key default gen_random_uuid(),wish uuid references wishes on delete cascade,status letter_state,created timestamptz default now());
create or replace function record_state() returns trigger language plpgsql set search_path=public,pg_catalog as $$begin
insert into wish_status_history(wish,status) values(new.id,new.status);return new;end$$;
drop trigger if exists status_change on wishes;
create trigger status_change after insert or update of status on wishes for each row execute function record_state();
create table if not exists publication_consents(wish uuid primary key references wishes on delete cascade,allowed boolean not null default false,created timestamptz default now());
create table if not exists public_wishes(id uuid primary key default gen_random_uuid(),wish uuid unique references wishes on delete cascade,summary text,published boolean default false);
create table if not exists wish_fulfilments(wish uuid primary key references wishes,created timestamptz default now());
create table if not exists impact_stories(wish uuid primary key references wish_fulfilments,story text);
create table if not exists audit_logs(id uuid primary key default gen_random_uuid(),year int references campaigns,actor uuid,action text,target text,created timestamptz default now());
create table if not exists limits(key text primary key,n int default 1,created timestamptz default now());
create or replace function immutable() returns trigger language plpgsql as $$begin raise exception 'Append only'; end$$;
drop trigger if exists protect_audit on audit_logs;
create trigger protect_audit before update or delete on audit_logs for each row execute function immutable();
create table if not exists published_results(year int primary key references campaigns,announcement_date date not null,published_at timestamptz,published_by uuid);
insert into published_results(year,announcement_date) select year,make_date(year,12,25) from campaigns on conflict do nothing;
-- Retire old features. Empty app tables are dropped, populated ones are isolated for private export and disposal.
do $$declare t text; has_data boolean;
begin
 if exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaigns' and column_name='publish_spending') then
 update campaigns set content='{}', announcement='';
 alter table campaigns drop column publish_spending;
 alter table campaigns drop column if exists contact;
 else return;
 end if;
 foreach t in array array['offers','brands','commercial_revenue','personal_expenses','retired_letter_objects','contact_messages'] loop
 if to_regclass('public.'||t) is not null then
 execute format('select exists(select from public.%I)',t) into has_data;
 if has_data then
 create schema if not exists santa_archive;
 revoke all on schema santa_archive from public;
 -- Migration 003 already archived a different table with this name.
 if t='commercial_revenue' and to_regclass('santa_archive.commercial_revenue') is not null then
 alter table public.commercial_revenue rename constraint commercial_revenue_pkey to revenue_004_pkey;
 alter table public.commercial_revenue rename to revenue_004;
 alter table public.revenue_004 set schema santa_archive;
 else
 execute format('alter table public.%I set schema santa_archive',t);
 end if;
 else
 execute format('drop table public.%I',t);
 end if;
 end if;
 end loop;
end$$;
create or replace function erase_letter(target uuid) returns void language plpgsql set search_path=public,pg_catalog as $$
begin
 update wishes set applicant=null,email=null,letter=null,notes=null,token=null,fingerprint=null,agreed_at=null where id=target;
 delete from public_wishes where wish=target;
 delete from publication_consents where wish=target;
 delete from impact_stories where wish=target;
 delete from wish_status_history where wish=target;
end$$;
create or replace function expire_letters() returns void language plpgsql set search_path=public,pg_catalog as $$
declare target uuid;
begin
 for target in select w.id from wishes w join campaigns c on w.year=c.year
 where w.token is not null and (now() at time zone 'Asia/Kolkata')::date > c.closes+90 for update of w
 loop perform erase_letter(target); end loop;
 delete from limits where created<now()-interval '1 day';
end$$;
-- Deny direct Data API reads and writes. Server uses the privileged pooler role.
do $$declare t text; r text;
begin
 foreach t in array array['campaigns','site_settings','admin_profiles','wishes','wish_status_history','publication_consents','public_wishes','wish_fulfilments','impact_stories','published_results','audit_logs','limits'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public',t);
 for r in select rolname from pg_roles where rolname in ('anon','authenticated') loop
 execute format('revoke all on public.%I from %I',t,r);
 end loop;
 end loop;
 for r in select rolname from pg_roles where rolname in ('anon','authenticated') loop
 execute format('revoke execute on function public.erase_letter(uuid),public.expire_letters() from %I',r);
 if to_regnamespace('santa_archive') is not null then execute format('revoke all on schema santa_archive from %I',r);end if;
 end loop;
end$$;
revoke execute on function erase_letter(uuid),expire_letters() from public;
select expire_letters();
commit;
