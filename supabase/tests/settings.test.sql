-- Store settings / policy drafts carry the client's confirmed answers. Rolled back.
begin;

do $$
declare s public.store_settings;
begin
  select * into s from public.store_settings where id = 1;
  if s.legal_name <> 'Pawan Jain' then raise exception 'legal name not set'; end if;
  if s.gstin <> '08AVLPJ7937R1ZH' then raise exception 'gstin not set'; end if;
  if s.grievance_officer_name is null or s.grievance_officer_phone is null then raise exception 'grievance officer missing'; end if;
  if s.policy_returns not like '%within 6 hours of delivery%' then raise exception 'returns policy not updated'; end if;
  if s.policy_shipping not like '%within 6 hours of delivery%' then raise exception 'shipping policy not updated'; end if;
  if s.policy_terms not like '%**Pawan Jain**%' or s.policy_terms like '%xchange section%' then raise exception 'terms not updated'; end if;
  if concat(s.policy_returns, s.policy_shipping, s.policy_terms) like '%[TO CONFIRM%' then
    raise exception 'answered policies still contain [TO CONFIRM]';
  end if;
end;
$$;

rollback;
