-- Additive, no historical backfill; only subsequent checklist INSERTs generate reports.
create table public.checklist_anomalie (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references public.checklist_ambulanze(id) on delete restrict,
  mezzo text not null check (mezzo in ('07','08','09')),
  data_controllo date not null,
  ora_controllo time not null,
  compilatore text not null,
  chiave_controllo text not null check (octet_length(chiave_controllo) between 1 and 1000),
  categoria text not null check (categoria in ('MEZZI','MATERIALE_SANITARIO','DA_VERIFICARE')),
  esito text not null check (esito in ('KO','SCADUTO','VUOTA','IN SCADENZA')),
  nota text,
  creato_il timestamptz not null default now(),
  created_by uuid,
  stato text not null default 'APERTA' check (stato in ('APERTA','PRESA_IN_CARICO','CHIUSA')),
  presa_in_carico_il timestamptz,
  presa_in_carico_da uuid,
  chiusa_il timestamptz,
  chiusa_da uuid,
  nota_risoluzione text,
  unique (checklist_id,chiave_controllo),
  check (char_length(coalesce(nota_risoluzione,'')) <= 2000),
  check ((stato='APERTA' and presa_in_carico_il is null and presa_in_carico_da is null and chiusa_il is null and chiusa_da is null and nota_risoluzione is null)
      or (stato='PRESA_IN_CARICO' and presa_in_carico_il is not null and presa_in_carico_da is not null and chiusa_il is null and chiusa_da is null and nota_risoluzione is null)
      or (stato='CHIUSA' and presa_in_carico_il is not null and presa_in_carico_da is not null and chiusa_il is not null and chiusa_da is not null and length(trim(coalesce(nota_risoluzione,'')))>0))
);
create index checklist_anomalie_mezzo_stato_idx on public.checklist_anomalie (mezzo,stato,creato_il desc);
create index checklist_anomalie_stato_data_idx on public.checklist_anomalie (stato,creato_il desc);
alter table public.checklist_anomalie enable row level security;
revoke all on table public.checklist_anomalie from public, anon, authenticated;
grant select on table public.checklist_anomalie to authenticated;
grant update (stato,nota_risoluzione) on table public.checklist_anomalie to authenticated;
create policy checklist_anomalie_select
on public.checklist_anomalie for select to authenticated
using (exists(select 1 from public.accessi_app a
  where a.user_id=(select auth.uid()) and a.attivo
    and (a.ruolo in ('AMMINISTRATORE','CENTRALINO') or (a.ruolo='TABLET' and a.mezzo=checklist_anomalie.mezzo))));
create policy checklist_anomalie_admin_update
on public.checklist_anomalie for update to authenticated
using (exists(select 1 from public.accessi_app a where a.user_id=(select auth.uid()) and a.attivo and a.ruolo='AMMINISTRATORE'))
with check (exists(select 1 from public.accessi_app a where a.user_id=(select auth.uid()) and a.attivo and a.ruolo='AMMINISTRATORE'));

-- Only accessible via the checklist INSERT trigger; no public RPC or direct insert grants.
create function private.cge_checklist_anomalie_da_checklist()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.mezzo not in ('07','08','09') or (auth.uid() is not null and new.created_by is distinct from auth.uid()) then
    return new;
  end if;
  insert into public.checklist_anomalie
    (checklist_id,mezzo,data_controllo,ora_controllo,compilatore,chiave_controllo,categoria,esito,nota,creato_il,created_by)
  select new.id,new.mezzo,new.data,new.ora,new.compilatore,e.key,
    case when e.key like 'Vano guida · %||%' then 'MEZZI'
         when e.key like 'Vano sanitario · %||%' or e.key like 'Zaino principale · %||%' or e.key like 'Cassetto medicazione %||%' or e.key like 'Ossigeno||%' then 'MATERIALE_SANITARIO'
         else 'DA_VERIFICARE' end,
    e.value->>'value',
    case when jsonb_typeof(e.value->'note')='string' then nullif(btrim(e.value->>'note'),'') else null end,
    new.created_at,new.created_by
  from jsonb_each(case when jsonb_typeof(new.risposte)='object' then new.risposte else '{}'::jsonb end) e
  where jsonb_typeof(e.value)='object'
    and e.value->>'value' in ('KO','SCADUTO','VUOTA','IN SCADENZA')
    and octet_length(e.key) between 1 and 1000
    and strpos(e.key,'||')>1
  on conflict (checklist_id,chiave_controllo) do nothing;
  return new;
end;
$$;
revoke all on function private.cge_checklist_anomalie_da_checklist() from public, anon, authenticated;
create trigger cge_checklist_anomalie_after_insert
  after insert on public.checklist_ambulanze
  for each row execute function private.cge_checklist_anomalie_da_checklist();

-- The database sets actor and timestamp; neither can be forged through API updates.
create function private.cge_checklist_anomalie_stato()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if auth.uid() is null or not exists(select 1 from public.accessi_app a where a.user_id=auth.uid() and a.attivo and a.ruolo='AMMINISTRATORE') then
    raise exception 'Solo amministratore può modificare lo stato';
  end if;
  if old.stato='APERTA' and new.stato='PRESA_IN_CARICO' then
    new.presa_in_carico_il=now();
    new.presa_in_carico_da=auth.uid();
    new.nota_risoluzione=null;
  elsif old.stato='PRESA_IN_CARICO' and new.stato='CHIUSA' then
    new.nota_risoluzione=nullif(btrim(new.nota_risoluzione),'');
    if new.nota_risoluzione is null then raise exception 'Specificare la risoluzione prima di chiudere'; end if;
    new.chiusa_il=now();
    new.chiusa_da=auth.uid();
  else
    raise exception 'Passaggio di stato non consentito';
  end if;
  return new;
end;
$$;
revoke all on function private.cge_checklist_anomalie_stato() from public, anon, authenticated;
create trigger cge_checklist_anomalie_before_update
  before update on public.checklist_anomalie
  for each row execute function private.cge_checklist_anomalie_stato();

-- Storage never public. Canonical path limits each anomaly to one optional, immutable photo.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('checklist-anomalie-foto','checklist-anomalie-foto',false,5242880,array['image/jpeg']);

create policy checklist_anomalie_foto_select
on storage.objects for select to authenticated
using (bucket_id='checklist-anomalie-foto' and exists(
  select 1 from public.checklist_anomalie r
  where objects.name=r.mezzo || '/' || r.id::text || '/foto.jpg'
));

create policy checklist_anomalie_foto_insert
on storage.objects for insert to authenticated
with check (bucket_id='checklist-anomalie-foto' and exists(
  select 1 from public.checklist_anomalie r
  where objects.name=r.mezzo || '/' || r.id::text || '/foto.jpg'
    and r.stato in ('APERTA','PRESA_IN_CARICO')
));

-- An administrator may remove an accidentally attached sensitive photo; records remain intact.
create policy checklist_anomalie_foto_admin_delete
on storage.objects for delete to authenticated
using (bucket_id='checklist-anomalie-foto' and exists(
  select 1 from public.checklist_anomalie r
  where objects.name=r.mezzo || '/' || r.id::text || '/foto.jpg'
) and exists(select 1 from public.accessi_app a
  where a.user_id=(select auth.uid()) and a.attivo and a.ruolo='AMMINISTRATORE'));
