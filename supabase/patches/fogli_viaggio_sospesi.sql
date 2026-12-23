-- Supporto fogli sospesi: installazione una tantum. Non modifica fogli esistenti.
BEGIN;
alter table public.fogli_viaggio drop constraint fogli_viaggio_stato_check;
alter table public.fogli_viaggio add constraint fogli_viaggio_stato_check check (stato in ('APERTO','CHIUSO','SOSPESO'));
create or replace function private.cge_proteggi_foglio_sospeso()
returns trigger language plpgsql set search_path to '' as $$
declare s public.servizi_giornalieri%rowtype;
begin
  if TG_OP='INSERT' then
    if new.stato='SOSPESO' then raise exception 'Sospendere un foglio già predisposto'; end if;
    return new;
  end if;
  if old.stato is not distinct from new.stato then return new; end if;
  if new.stato='SOSPESO' then
    if old.stato<>'APERTO' or (auth.uid() is not null and not exists(
      select 1 from public.accessi_app a where a.user_id=auth.uid() and a.attivo and a.ruolo='AMMINISTRATORE'
    )) then raise exception 'Sospensione consentita soltanto all’amministratore su un foglio aperto'; end if;
    select * into s from public.servizi_giornalieri where id=old.servizio_giornaliero_id;
    if not found or s.stato<>'DA ESEGUIRE' or s.iniziato_il is not null or s.terminato_il is not null or s.chiuso_il is not null
      or s.ora_partenza_effettiva is not null or s.ora_carico_paziente_effettiva is not null or s.ora_rientro_effettivo is not null
      or s.data_servizio < (now() at time zone 'Europe/Rome')::date
      or s.foglio_viaggio_id is distinct from old.id
      or old.ora_partenza_servizio is not null or old.ora_carico_paziente is not null or old.ora_arrivo_destinazione is not null
      or old.ora_ripartenza is not null or old.ora_arrivo_sede is not null or old.km_arrivo is not null
      or old.pdf_path is not null or old.privacy_firma_il is not null or old.data_pagamento is not null
      or exists(select 1 from public.pagamenti_servizi p where p.foglio_viaggio_id=old.id or p.servizio_id=s.id)
      or exists(select 1 from public.registro_viaggi r where r.foglio_viaggio_id=old.id or r.servizio_giornaliero_id=s.id)
      or exists(select 1 from public.fogli_viaggio_ricevute r where r.foglio_viaggio_id=old.id)
      or exists(select 1 from public.note_di_debito n where n.foglio_viaggio_id=old.id)
      or exists(select 1 from public.note_debito_fogli l where l.foglio_id=old.id)
    then raise exception 'Sospensione non consentita: il foglio ha dati operativi oppure contabili'; end if;
    return new;
  end if;
  if old.stato='SOSPESO' then
    if new.stato<>'APERTO' then raise exception 'Prendere in carico il servizio prima di chiudere il foglio sospeso'; end if;
    select * into s from public.servizi_giornalieri where id=old.servizio_giornaliero_id;
    if not found or s.stato not in ('DA ESEGUIRE','PRESO IN CARICO','IN CORSO')
      or s.foglio_viaggio_id is distinct from old.id or s.data_servizio is distinct from old.data_servizio
      or old.data_servizio > (now() at time zone 'Europe/Rome')::date
    then raise exception 'Il foglio è sospeso fino alla data del servizio'; end if;
    -- Ricalcola la proposta iniziale con i chilometri disponibili il giorno della riapertura.
    select greatest(
       (select f.km_arrivo from public.fogli_viaggio f where f.mezzo=old.mezzo and f.stato='CHIUSO' and f.km_arrivo is not null order by f.progressivo desc limit 1),
       (select m.km_attuali from public.mezzi m where m.codice=old.mezzo)
    ) into new.km_partenza;
  end if;
  return new;
end $$;
create trigger aab_cge_proteggi_foglio_sospeso before insert or update of stato on public.fogli_viaggio
for each row execute function private.cge_proteggi_foglio_sospeso();
CREATE OR REPLACE FUNCTION public.cge_azione_servizio(p_servizio uuid, p_azione text, p_motivo text DEFAULT NULL::text)
 RETURNS servizi_giornalieri
 LANGUAGE plpgsql
 SET search_path TO 'public', 'private'
AS $function$
declare
  s public.servizi_giornalieri%rowtype;
  completo boolean;
  minimo_effettivo integer;
  capo_obbligatorio_effettivo boolean;
begin
  select * into s
  from public.servizi_giornalieri
  where id=p_servizio
  for update;

  if not found then
    raise exception 'Servizio non trovato';
  end if;

  minimo_effettivo := case
    when lower(trim(coalesce(s.tipo_servizio,'')))='servizio interno' then 1
    else greatest(1,coalesce(s.equipaggio_minimo,1))
  end;

  capo_obbligatorio_effettivo := case
    when lower(trim(coalesce(s.tipo_servizio,'')))='servizio interno' then false
    else coalesce(s.capo_servizio_obbligatorio,false)
  end;

  select
    count(*) >= minimo_effettivo
    and coalesce(bool_or(ruolo='AUTISTA'),false)
    and (not capo_obbligatorio_effettivo or coalesce(bool_or(ruolo='CAPO_SERVIZIO'),false))
  into completo
  from public.servizi_equipaggio
  where servizio_id=p_servizio;

  -- Il foglio sospeso conserva il proprio numero: si riattiva soltanto nel flusso operativo.
  if upper(trim(p_azione)) in ('PRENDI_IN_CARICO','AVVIA') and coalesce(completo,false)
     and s.stato not in ('COMPLETATO','ANNULLATO') and s.stato_gestionale not in ('CHIUSO','ANNULLATO') then
    update public.fogli_viaggio set stato='APERTO'
    where servizio_giornaliero_id=p_servizio and stato='SOSPESO';
  end if;

  case upper(trim(p_azione))
    when 'PRENDI_IN_CARICO' then
      if s.stato in ('COMPLETATO','ANNULLATO') or s.stato_gestionale in ('CHIUSO','ANNULLATO') then
        raise exception 'Il servizio è già concluso';
      end if;
      if not coalesce(completo,false) then
        raise exception 'Equipaggio non completo';
      end if;

      if lower(trim(coalesce(s.tipo_servizio,'')))='servizio interno'
         and (s.equipaggio_minimo is distinct from 1 or coalesce(s.capo_servizio_obbligatorio,false)<>false) then
        update public.servizi_giornalieri
        set equipaggio_minimo=1, capo_servizio_obbligatorio=false
        where id=p_servizio;
      end if;

      perform public.cge_prepara_foglio_viaggio(p_servizio);

      update public.servizi_giornalieri
      set stato='PRESO IN CARICO',
          stato_gestionale='CONFERMATO'
      where id=p_servizio;

    when 'AVVIA' then
      if s.stato in ('COMPLETATO','ANNULLATO') or s.stato_gestionale in ('CHIUSO','ANNULLATO') then
        raise exception 'Il servizio è già concluso';
      end if;
      if not coalesce(completo,false) then
        raise exception 'Equipaggio non completo';
      end if;

      if lower(trim(coalesce(s.tipo_servizio,'')))='servizio interno'
         and (s.equipaggio_minimo is distinct from 1 or coalesce(s.capo_servizio_obbligatorio,false)<>false) then
        update public.servizi_giornalieri
        set equipaggio_minimo=1, capo_servizio_obbligatorio=false
        where id=p_servizio;
      end if;

      if s.foglio_viaggio_id is null then
        perform public.cge_prepara_foglio_viaggio(p_servizio);
      end if;

      update public.servizi_giornalieri
      set stato='IN CORSO',
          stato_gestionale='IN CORSO',
          ora_partenza_effettiva=coalesce(ora_partenza_effettiva,(now() at time zone 'Europe/Rome')::time),
          iniziato_il=coalesce(iniziato_il,now())
      where id=p_servizio;

      perform public.cge_sincronizza_foglio_viaggio(p_servizio);

    when 'TERMINA' then
      if s.stato='ANNULLATO' or s.stato_gestionale='ANNULLATO' then
        raise exception 'Il servizio è annullato';
      end if;
      if s.stato not in ('PRESO IN CARICO','IN CORSO') then
        raise exception 'Il servizio deve essere preso in carico o in corso';
      end if;

      update public.servizi_giornalieri
      set stato='COMPLETATO',
          stato_gestionale='DA CONTABILIZZARE',
          ora_rientro_effettivo=coalesce(ora_rientro_effettivo,(now() at time zone 'Europe/Rome')::time),
          terminato_il=coalesce(terminato_il,now())
      where id=p_servizio;

      if s.foglio_viaggio_id is not null then
        perform public.cge_sincronizza_foglio_viaggio(p_servizio);
      end if;

    when 'ANNULLA' then
      if s.stato_gestionale='CHIUSO' then
        raise exception 'Un servizio chiuso non può essere annullato';
      end if;
      if nullif(btrim(coalesce(p_motivo,'')),'') is null then
        raise exception 'Indicare il motivo dell''annullamento';
      end if;

      update public.servizi_giornalieri
      set stato='ANNULLATO',
          stato_gestionale='ANNULLATO',
          annullato_il=now(),
          motivo_annullamento=btrim(p_motivo)
      where id=p_servizio;

    when 'CHIUDI' then
      if s.stato<>'COMPLETATO' then
        raise exception 'Il servizio deve essere completato prima della chiusura';
      end if;
      if s.stato_pagamento not in ('PAGATO','NON DOVUTO') and upper(btrim(coalesce(s.modalita_pagamento_prevista,''))) <> 'BONIFICO DIFFERITO' then
        raise exception 'Il servizio deve essere saldato o non dovuto prima della chiusura';
      end if;

      update public.servizi_giornalieri
      set stato_gestionale='CHIUSO',
          chiuso_il=coalesce(chiuso_il,now())
      where id=p_servizio;

    else
      raise exception 'Azione servizio non valida';
  end case;

  select * into s from public.servizi_giornalieri where id=p_servizio;
  return s;
end;
$function$;
COMMIT;
