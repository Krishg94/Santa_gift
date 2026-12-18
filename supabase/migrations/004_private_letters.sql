begin;
-- Convert both current and historical states without losing their order or dates.
create type letter_state as enum ('Submitted','Under review','Shortlisted','Contacted','Selected','Fulfilled','Not selected');
create function map_letter_state(s wish_state) returns letter_state language sql immutable as $$
 select (case s::text when 'Additional information requested' then 'Contacted'
 when 'Verified' then 'Shortlisted' when 'Planning fulfilment' then 'Selected'
 when 'Fulfilment in progress' then 'Selected' when 'Withdrawn' then 'Not selected'
 else s::text end)::letter_state
$$;
drop trigger status_change on wishes;
alter table wishes alter column status drop default;
alter table wishes alter column status type letter_state using map_letter_state(status);
alter table wish_status_history alter column status type letter_state using map_letter_state(status);
alter table wishes alter column status set default 'Submitted';
drop function map_letter_state(wish_state);
drop type wish_state;
create trigger status_change after insert or update of status on wishes for each row execute function record_state();

-- Keep only object keys for operator cleanup via Storage. Do not delete storage metadata directly.
create table retired_letter_objects(bucket text, path text,primary key(bucket,path));
alter table retired_letter_objects enable row level security;
insert into retired_letter_objects select distinct 'evidence',path from wish_documents where path is not null;
insert into retired_letter_objects select distinct 'approved',replace(image,'/api/media?file=','') from public_wishes where image like '/api/media?file=%';
drop table wish_documents;
drop table wish_verification_notes;
alter table wishes add column applicant text,add column email text,add column letter text,add column agreed_at timestamptz;
update wishes set applicant=data->>'name',letter=data->>'need',
 email=case when data->>'contact' like '%@%' then lower(trim(data->>'contact')) end,
 agreed_at=case when data->>'terms'='on' then created end;
alter table wishes drop column data,drop column estimate,drop column request,alter column token drop not null,alter column fingerprint drop not null;
alter table wishes add constraint letter_size check(char_length(letter)<=2000);
alter table wish_fulfilments drop column support;
alter table public_wishes drop column image,drop column alias;
-- Require fresh, wording-specific consent even for legacy entries.
update public_wishes set published=false;
update publication_consents set allowed=false;
update campaigns set content=content-'privacy'-'terms'-'faq'-'selection';
create function erase_letter(target uuid) returns void language plpgsql as $$
begin
 update wishes set applicant=null,email=null,letter=null,token=null,fingerprint=null,agreed_at=null where id=target;
 delete from public_wishes where wish=target;
 delete from publication_consents where wish=target;
 delete from impact_stories where wish=target;
 delete from wish_status_history where wish=target;
end$$;
create function expire_letters() returns void language plpgsql as $$
declare target uuid;
begin
 for target in select w.id from wishes w join campaigns c on w.year=c.year
 where w.token is not null and (now() at time zone 'Asia/Kolkata')::date > c.closes+90 for update of w
 loop perform erase_letter(target); end loop;
 delete from limits where created<now()-interval '1 day';
 delete from contact_messages where created<now()-interval '90 days';
end$$;
revoke execute on function erase_letter(uuid),expire_letters() from public;
select expire_letters();
commit;
