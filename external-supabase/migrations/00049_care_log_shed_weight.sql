-- Add structured weight and shedding events to the append-only care history.
alter table public.care_logs drop constraint if exists care_logs_type_check;
alter table public.care_logs add constraint care_logs_type_check
  check (type in ('Fütterung', 'Medizin', 'Beobachtung', 'Klima', 'Reinigung', 'Häutung', 'Gewicht'));

create or replace function public.validate_care_log_insert()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_whitespace constant text := U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF';
  v_rules constant jsonb := '{
    "Beobachtung": {"minLen":20,"groups":[
      ["verhalten","zustand","aktiv","ruhig","apath","stress","häut","haut"],
      ["wie","gegenüber","vergleich","baseline","vortag","gestern","seit","weiterhin","unverändert"]
    ]},
    "Fütterung": {"minLen":25,"groups":[
      ["maus","ratte","küken","insekt","heuschreck","frost","lebend","futter"],
      ["genommen","verweigert","gefressen","angenommen","abgelehnt","interesse"],
      ["tag","woche","intervall","letzte","zyklus","rhythm"]
    ]},
    "Medizin": {"minLen":30,"groups":[
      ["mg","ml","dosis","wirkstoff","antibio","metronid","ivermec","f10","betaisodona"],
      ["parasit","infekt","verletz","wunde","stomat","atemweg","milben","prophyl"],
      ["vet","tierarzt","anordnung","rezept","verschrieb","dr."]
    ]},
    "Klima": {"minLen":20,"groups":[
      ["temp","°c","luftfeucht","%","rf","uv","spot","gradient","nacht","tag"],
      ["erhöht","gesenkt","korrigiert","nachjustiert","lampe","nebler","thermostat","stabil"]
    ]},
    "Reinigung": {"minLen":15,"groups":[
      ["teil","komplett","spot","boden","wasser","näpfe","becken","terrarium"],
      ["desinf","f10","gewechsel","ersetzt","gespült","gereinigt","sterilis"]
    ]},
    "Häutung": {"minLen":15,"groups":[["häut","haut"]]},
    "Gewicht": {"minLen":12,"groups":[["gewicht","waage","g"]]}
  }'::jsonb;
  v_ranges constant jsonb := '{"tempC":{"min":-50,"max":60},"humidity":{"min":0,"max":100},"feedAmountG":{"min":0,"max":100000},"weightG":{"min":0,"max":1000000}}'::jsonb;
  v_rule jsonb := v_rules -> new.type;
  v_text text := btrim(coalesce(new.rationale, ''), v_whitespace);
  v_length integer;
  v_group jsonb;
  v_metric record;
  v_value numeric;
begin
  if nullif(btrim(new.note, v_whitespace), '') is null then
    raise exception 'care-log note is required' using errcode = '22023';
  end if;
  if v_rule is null then
    raise exception 'invalid care-log type' using errcode = '22023';
  end if;
  select coalesce(sum(case when ascii(c) > 65535 then 2 else 1 end), 0)
    into v_length from regexp_split_to_table(v_text, '') as chars(c);
  if v_length < (v_rule ->> 'minLen')::integer then
    raise exception 'care-log rationale is too short' using errcode = '22023';
  end if;
  for v_group in select value from jsonb_array_elements(v_rule -> 'groups') loop
    if not exists (
      select 1 from jsonb_array_elements_text(v_group) as keywords(keyword)
      where strpos(lower(v_text), keyword) > 0
    ) then
      raise exception 'care-log rationale is missing required aspects' using errcode = '22023';
    end if;
  end loop;
  if jsonb_typeof(new.metrics) is distinct from 'object' then
    raise exception 'care-log metrics must be a JSON object' using errcode = '22023';
  end if;
  for v_metric in select key, value from jsonb_each(v_ranges) loop
    if new.metrics ? v_metric.key then
      if jsonb_typeof(new.metrics -> v_metric.key) is distinct from 'number' then
        raise exception 'care-log metric % must be a JSON number', v_metric.key using errcode = '22023';
      end if;
      v_value := (new.metrics ->> v_metric.key)::numeric;
      if v_value < (v_metric.value ->> 'min')::numeric or v_value > (v_metric.value ->> 'max')::numeric then
        raise exception 'care-log metric % is out of range', v_metric.key using errcode = '22023';
      end if;
    end if;
  end loop;
  if new.type = 'Klima' and not (new.metrics ? 'tempC' or new.metrics ? 'humidity') then
    raise exception 'care-log climate measurement is required' using errcode = '22023';
  end if;
  if new.type = 'Gewicht' and (
    jsonb_typeof(new.metrics -> 'weightG') is distinct from 'number'
    or (new.metrics ->> 'weightG')::numeric <= 0
  ) then raise exception 'care-log weight is required' using errcode = '22023'; end if;
  if new.type = 'Häutung' and not (new.metrics ? 'shedStatus') then
    raise exception 'care-log shed status is required' using errcode = '22023';
  end if;
  if new.type = 'Fütterung' and (
    jsonb_typeof(new.metrics -> 'feedItem') is distinct from 'string'
    or nullif(btrim(new.metrics ->> 'feedItem', v_whitespace), '') is null
  ) then
    raise exception 'care-log feed item is required' using errcode = '22023';
  end if;
  return new;
end;
$$;
