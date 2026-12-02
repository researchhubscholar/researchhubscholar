-- ResearchHub: flexible periods, auditable base/top-up balances and renewal bonus.
-- Review and install LAST. Never apply the old conceptual-preview branch.
-- Repeatable; existing annual wallets and dates are not rewritten.
-- New sales remain disabled until commercial policy is explicitly configured.
begin;

-- Verificação da instalação real: nenhuma DDL é aplicada se houver divergência.
do $researchhub_preflight$
declare target record; actual_hash text; required_table text;
begin
 foreach required_table in array array['scholar_commerce_settings','scholar_plan_catalog','scholar_licenses','scholar_purchase_requests','scholar_wallets','scholar_payment_events','scholar_usage','scholar_memberships','research_projects','scholar_manuscripts','scholar_manuscript_comments','scholar_project_collaborators','scholar_advisor_invites','scholar_ai_budget_settings','scholar_ai_budget_admissions','scholar_ai_emergency_controls'] loop
  if to_regclass('public.'||required_table) is null then
   raise exception 'RESEARCHHUB_PREFLIGHT: tabela % ausente. Confira o projeto e os pré-requisitos; não aplique outros arquivos automaticamente.',required_table;
  end if;
 end loop;
 if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='scholar_wallets' and column_name='unlimited') then
  raise exception 'RESEARCHHUB_PREFLIGHT: a proteção atual das carteiras não foi localizada. Nenhuma alteração aplicada.';
 end if;
 for target in select * from (values
    ('scholar_private.track_flexible_wallet()', array['865a7b3aea4efc029506eb2b5d0c660a']::text[], false),
    ('scholar_private.owner_active(uuid)', array['c3ea4e63801641182527c699cc717d00']::text[], false),
    ('scholar_private.project_writable(uuid)', array['b6cd4be7386e54a83d268f9e4a9a30e7']::text[], false),
    ('public.scholar_workspace_state()', array['070464593d60a16d43d325454b693c1e']::text[], false),
    ('scholar_private.guard_project_write()', array['7cc8b95c33ec3818f74ed5cdb4bd4dd1']::text[], false),
    ('public.scholar_set_project_archived(uuid,boolean)', array['a770d0f5ec8085ced4293a4aacd7036d']::text[], false),
    ('public.scholar_reserve(uuid,uuid,uuid,text,text,integer,uuid)', array['217838b3b12f37d31a76ea31113ee07e','945a952766f630b00b4d39c77d622240','a1428022c019050ac4bc08b2207bbed6','b1d673ee1783cf277ece91d429e751cd','e97519dc2bd7dc83b2a228de0e0ec337']::text[], true),
    ('scholar_private.account_advisor(uuid)', array['bf4efd71c61ff3a350dd44757ed823aa']::text[], false),
    ('scholar_private.account_advising(uuid)', array['8aee0120540930c9b3f39879b1d49375']::text[], false),
    ('scholar_private.advisor_limit(uuid)', array['12f6e8eed6222d9f2467ce978ee6782f','e73611971c7e698d212e4d78bc29524e']::text[], true),
    ('public.scholar_is_project_advisor(uuid)', array['7553647cf5136d72c294aea0b5105cec','7694adc313172139e1ec90df959ee536','f0ec2b92866dea1033977362cf7d486a']::text[], true),
    ('public.scholar_advisor_capacity(uuid)', array['7b56b66f6389b15862e0f0649a6f125d','de1e1b80136f31482da108c625671031']::text[], true),
    ('public.scholar_create_advisor_invite(uuid,text)', array['8b712cf1921cd1fb74040994d83e8a92','a2c5d55e1e45566463ae5afe3cb80b23','d62d5a6620571b767b51f72ba7810207']::text[], true),
    ('public.scholar_redeem_advisor_invite(text)', array['4e85b2eb859abc92c0e6304a6c77e7c4','bbb0d9442100cfb352fe43b40aa183e4','dafad76a1b11d0abdc9a5d1cb189fbca']::text[], true),
    ('public.scholar_revoke_advisor_invite(uuid,uuid)', array['17399993fe1ea31968ea179248a78e01','e43b3fb067e78c89ed38e093c1e52c96']::text[], true),
    ('public.scholar_revoke_advisor(uuid,uuid)', array['0b4ad0e988a847a9429d8d53cc8b6c80','59699645dd20478a53fc1a7f3c4ac601','f7560df71a0c7f0b79e948a90fab5b37']::text[], true)
 ) as expected(signature,accepted_hashes,required) loop
  select md5(prosrc) into actual_hash from pg_proc where oid=to_regprocedure(target.signature);
  if (actual_hash is null and target.required) or (actual_hash is not null and not actual_hash=any(target.accepted_hashes)) then
   raise exception 'RESEARCHHUB_PREFLIGHT: função % ausente ou diferente da versão revisada (assinatura %). Nenhuma alteração aplicada. Envie este erro para conferência.',target.signature,coalesce(actual_hash,'ausente');
  end if;
 end loop;
 if to_regprocedure('public.scholar_commerce_quote(text,text,integer,integer,text)') is null then raise exception 'RESEARCHHUB_PREFLIGHT: função comercial public.scholar_commerce_quote ausente'; end if;
 if to_regprocedure('public.scholar_commerce_quote_before_flex(text,text,integer,integer,text)') is not null then
  select md5(prosrc) into actual_hash from pg_proc where oid=to_regprocedure('public.scholar_commerce_quote(text,text,integer,integer,text)');
  if actual_hash is distinct from 'e1360b6507ebe7f177b39282ed16adf2' then raise exception 'RESEARCHHUB_PREFLIGHT: public.scholar_commerce_quote foi alterada após a instalação anterior. Nenhuma alteração aplicada.'; end if;
 end if;
 if to_regprocedure('public.scholar_create_purchase_request(text,text,text,integer,integer,text,uuid,text)') is null then raise exception 'RESEARCHHUB_PREFLIGHT: função comercial public.scholar_create_purchase_request ausente'; end if;
 if to_regprocedure('public.scholar_create_purchase_request_before_flex(text,text,text,integer,integer,text,uuid,text)') is not null then
  select md5(prosrc) into actual_hash from pg_proc where oid=to_regprocedure('public.scholar_create_purchase_request(text,text,text,integer,integer,text,uuid,text)');
  if actual_hash is distinct from 'bdc06a28c8a01ddfda6211631fade881' then raise exception 'RESEARCHHUB_PREFLIGHT: public.scholar_create_purchase_request foi alterada após a instalação anterior. Nenhuma alteração aplicada.'; end if;
 end if;
 if to_regprocedure('public.scholar_fulfill_paid_request(uuid,text,text,text)') is null then raise exception 'RESEARCHHUB_PREFLIGHT: função comercial public.scholar_fulfill_paid_request ausente'; end if;
 if to_regprocedure('public.scholar_fulfill_paid_request_before_flex(uuid,text,text,text)') is not null then
  select md5(prosrc) into actual_hash from pg_proc where oid=to_regprocedure('public.scholar_fulfill_paid_request(uuid,text,text,text)');
  if actual_hash is distinct from 'ba4a59563d6058882bb3e0f31937103f' then raise exception 'RESEARCHHUB_PREFLIGHT: public.scholar_fulfill_paid_request foi alterada após a instalação anterior. Nenhuma alteração aplicada.'; end if;
 end if;
end $researchhub_preflight$;

create schema if not exists scholar_private;
revoke all on schema scholar_private from public,anon,authenticated;
alter table public.scholar_commerce_settings add column if not exists flexible_plans_enabled boolean not null default false;
alter table public.scholar_commerce_settings add column if not exists flexible_recharge_rollover boolean;
alter table public.scholar_commerce_settings add column if not exists flexible_bonus_expiry_days integer check(flexible_bonus_expiry_days>0);
alter table public.scholar_plan_catalog add column if not exists duration_months integer not null default 12 check(duration_months in (3,6,12));
alter table public.scholar_licenses drop constraint if exists scholar_licenses_plan_check;
alter table public.scholar_licenses add constraint scholar_licenses_plan_check check(plan in ('foco','evolucao','jornada','essential','plus','premium') and (organization_id is null or plan in ('essential','plus','premium')));
alter table public.scholar_plan_catalog drop constraint if exists scholar_plan_catalog_plan_check;
alter table public.scholar_plan_catalog add constraint scholar_plan_catalog_plan_check check(plan in ('foco','evolucao','jornada','essential','plus','premium') and (audience='individual' or plan in ('essential','plus','premium')));
alter table public.scholar_purchase_requests drop constraint if exists scholar_purchase_requests_plan_check;
alter table public.scholar_purchase_requests add constraint scholar_purchase_requests_plan_check check(plan is null or (plan in ('foco','evolucao','jornada','essential','plus','premium') and (kind<>'institutional' or plan in ('essential','plus','premium'))));
alter table public.scholar_purchase_requests drop constraint if exists scholar_purchase_requests_billing_schedule_check;
alter table public.scholar_purchase_requests add constraint scholar_purchase_requests_billing_schedule_check check(billing_schedule in ('annual','12x','upfront'));
alter table public.scholar_purchase_requests add column if not exists duration_months integer not null default 12 check(duration_months in (3,6,12));
insert into public.scholar_plan_catalog(audience,plan,display_name,annual_unit_cents,tokens_per_unit,duration_months,sort_order) values
 ('individual','foco','Foco',9999,500000,3,1),('individual','evolucao','Evolução',14999,1000000,3,2),('individual','jornada','Jornada',21999,1500000,6,3)
on conflict(audience,plan) do update set display_name=excluded.display_name,annual_unit_cents=excluded.annual_unit_cents,tokens_per_unit=excluded.tokens_per_unit,duration_months=excluded.duration_months,sort_order=excluded.sort_order;

create table if not exists public.scholar_license_periods(
 id uuid primary key default gen_random_uuid(),license_id uuid not null references public.scholar_licenses on delete cascade,
 owner_id uuid not null references auth.users on delete cascade,plan text not null check(plan in ('foco','evolucao','jornada')),
 starts_at timestamptz not null,ends_at timestamptz not null,base_allowance bigint not null check(base_allowance>0),
 base_used bigint not null default 0 check(base_used>=0 and base_used<=base_allowance),
 closed_at timestamptz,bonus_used_by uuid references public.scholar_purchase_requests(id) on delete set null,
 unique(license_id,starts_at),check(ends_at>starts_at)
);
alter table public.scholar_license_periods enable row level security;
drop policy if exists "Read own license periods" on public.scholar_license_periods;
create policy "Read own license periods" on public.scholar_license_periods for select to authenticated using(owner_id=auth.uid());
revoke all on public.scholar_license_periods from public,anon,authenticated;
grant select on public.scholar_license_periods to authenticated;
grant all on public.scholar_license_periods to service_role;
alter table public.scholar_wallets add column if not exists current_period_id uuid references public.scholar_license_periods on delete set null;
alter table public.scholar_wallets add column if not exists topup_remaining bigint not null default 0 check(topup_remaining>=0);
alter table public.scholar_purchase_requests add column if not exists renewal_period_id uuid references public.scholar_license_periods on delete set null;
create unique index if not exists scholar_one_period_bonus_order on public.scholar_purchase_requests(renewal_period_id) where renewal_period_id is not null and status not in ('cancelled','expired');
alter table public.research_projects add column if not exists archived_at timestamptz;

-- Preserve legacy annual/institutional behavior under private, non-callable names.
do $rename$ begin
 if to_regprocedure('public.scholar_commerce_quote_before_flex(text,text,integer,integer,text)') is null then alter function public.scholar_commerce_quote(text,text,integer,integer,text) rename to scholar_commerce_quote_before_flex; end if;
 if to_regprocedure('public.scholar_create_purchase_request_before_flex(text,text,text,integer,integer,text,uuid,text)') is null then alter function public.scholar_create_purchase_request(text,text,text,integer,integer,text,uuid,text) rename to scholar_create_purchase_request_before_flex; end if;
 if to_regprocedure('public.scholar_fulfill_paid_request_before_flex(uuid,text,text,text)') is null then alter function public.scholar_fulfill_paid_request(uuid,text,text,text) rename to scholar_fulfill_paid_request_before_flex; end if;
end $rename$;
revoke all on function public.scholar_commerce_quote_before_flex(text,text,integer,integer,text) from public,anon,authenticated,service_role;
revoke all on function public.scholar_create_purchase_request_before_flex(text,text,text,integer,integer,text,uuid,text) from public,anon,authenticated,service_role;
revoke all on function public.scholar_fulfill_paid_request_before_flex(uuid,text,text,text) from public,anon,authenticated,service_role;

-- Base is consumed first. Only settled usage changes balances; reservations remain
-- in the original wallet. A late settlement must finish before a period closes.
create or replace function scholar_private.track_flexible_wallet() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare period public.scholar_license_periods; spent bigint; base_spent bigint;
begin
 if old.current_period_id is null or new.current_period_id is distinct from old.current_period_id then return new; end if;
 select * into period from public.scholar_license_periods where id=old.current_period_id for update;
 spent:=new.used-old.used;
 if spent<0 then raise exception 'Consumo do período não pode diminuir'; end if;
 if spent>0 then
  if period.closed_at is not null then raise exception 'Período encerrado'; end if;
  base_spent:=least(spent,period.base_allowance-period.base_used);
  new.topup_remaining:=old.topup_remaining-(spent-base_spent);
  if new.topup_remaining<0 then raise exception 'Saldo de recarga insuficiente'; end if;
  update public.scholar_license_periods set base_used=base_used+base_spent where id=period.id;
 elsif new.allowance>old.allowance then
  new.topup_remaining:=old.topup_remaining+new.allowance-old.allowance;
 end if;
 return new;
end $$;
drop trigger if exists scholar_track_flexible_wallet on public.scholar_wallets;
create trigger scholar_track_flexible_wallet before update on public.scholar_wallets for each row execute function scholar_private.track_flexible_wallet();

create or replace function public.scholar_commerce_quote(
 p_kind text,p_plan text default null,p_seats integer default 1,p_quantity integer default 1,p_coupon text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare catalog public.scholar_plan_catalog; lic public.scholar_licenses; w public.scholar_wallets;
 period public.scholar_license_periods; settings public.scholar_commerce_settings; discount integer:=0; result jsonb;
begin
 if upper(trim(p_coupon))='PESQUISA100' and (p_kind is distinct from 'individual' or p_plan is null or p_plan not in ('essential','plus','premium')) then raise exception 'PESQUISA100 está disponível apenas nos planos anuais'; end if;
 if p_kind is distinct from 'individual' or p_plan is null or p_plan not in ('foco','evolucao','jornada') then
  return public.scholar_commerce_quote_before_flex(p_kind,p_plan,p_seats,p_quantity,p_coupon);
 end if;
 if nullif(trim(p_coupon),'') is not null then raise exception 'Cupons não se aplicam aos planos flexíveis'; end if;
 select * into catalog from public.scholar_plan_catalog where audience='individual' and plan=p_plan and active;
 if catalog.plan is null then raise exception 'Plano indisponível'; end if;
 select * into settings from public.scholar_commerce_settings where id=true;
 if auth.uid() is not null then
  select * into lic from public.scholar_licenses where owner_id=auth.uid() for update;
  if lic.id is not null then
   if lic.plan<>p_plan then raise exception 'Troca de plano disponível com o suporte'; end if;
   if lic.ends_at>now() then raise exception 'A recontratação fica disponível após o vencimento do plano'; end if;
   if lic.status='suspended' then raise exception 'Licença suspensa; contate o suporte'; end if;
   select * into w from public.scholar_wallets where license_id=lic.id and user_id=auth.uid() for update;
   if w.reserved>0 then raise exception 'Aguarde a conclusão da operação de IA antes de recontratar'; end if;
   select * into period from public.scholar_license_periods where id=w.current_period_id for update;
   if period.id is null then raise exception 'Histórico do período indisponível; contate o suporte'; end if;
   if period.closed_at is null then update public.scholar_license_periods set closed_at=period.ends_at where id=period.id; end if;
   if period.bonus_used_by is null and (settings.flexible_bonus_expiry_days is null or now()<period.ends_at+make_interval(days=>settings.flexible_bonus_expiry_days)) then
    discount:=round(catalog.annual_unit_cents::numeric*(period.base_allowance-period.base_used)/period.base_allowance/5)::integer;
   end if;
  end if;
 end if;
 return jsonb_build_object('kind',p_kind,'plan',p_plan,'seats',1,'quantity',1,'unitAmountCents',catalog.annual_unit_cents,
  'grossAmountCents',catalog.annual_unit_cents,'discountCents',discount,'totalAmountCents',catalog.annual_unit_cents-discount,
  'installmentCents',catalog.annual_unit_cents-discount,'tokenAllowance',catalog.tokens_per_unit,'couponCode',null,
  'durationMonths',catalog.duration_months,'renewalPeriodId',period.id,'bonusDiscountCents',discount,
  'paymentsEnabled',settings.payments_enabled and settings.flexible_plans_enabled and settings.flexible_recharge_rollover is not null,
  'aiEnabled',settings.ai_enabled,'accessEnforcementEnabled',settings.access_enforcement_enabled);
end $$;

create or replace function public.scholar_create_purchase_request(
 p_kind text,p_plan text default null,p_billing_schedule text default 'annual',p_seats integer default 1,p_quantity integer default 1,
 p_organization_name text default null,p_target_license uuid default null,p_coupon text default null
) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare quote jsonb; result uuid; uid uuid:=auth.uid(); settings public.scholar_commerce_settings;
begin
 if uid is null then raise exception 'Entre na sua conta'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,6212026));
 if p_kind='individual' and exists(select 1 from public.scholar_licenses where owner_id=uid and plan in ('foco','evolucao','jornada') and plan is distinct from p_plan) then raise exception 'Troca de plano disponível com o suporte'; end if;
 if p_kind is distinct from 'individual' or p_plan is null or p_plan not in ('foco','evolucao','jornada') then
  return public.scholar_create_purchase_request_before_flex(p_kind,p_plan,p_billing_schedule,p_seats,p_quantity,p_organization_name,p_target_license,p_coupon);
 end if;
 select * into settings from public.scholar_commerce_settings where id=true;
 if not settings.flexible_plans_enabled or settings.flexible_recharge_rollover is null then raise exception 'Planos flexíveis em preparação'; end if;
 if p_billing_schedule is distinct from 'upfront' then raise exception 'O plano flexível tem pagamento único'; end if;
 if exists(select 1 from public.scholar_purchase_requests where requester_id=uid and kind='individual' and status in ('requested','approved','payment_pending')) then raise exception 'Retome ou cancele o pedido em andamento'; end if;
 quote:=public.scholar_commerce_quote(p_kind,p_plan,1,1,p_coupon);
 insert into public.scholar_purchase_requests(requester_id,kind,plan,billing_schedule,duration_months,renewal_period_id,
  unit_amount_cents,gross_amount_cents,discount_cents,total_amount_cents,token_allowance)
 values(uid,'individual',p_plan,'upfront',(quote->>'durationMonths')::integer,(quote->>'renewalPeriodId')::uuid,
  (quote->>'unitAmountCents')::integer,(quote->>'grossAmountCents')::integer,(quote->>'discountCents')::integer,
  (quote->>'totalAmountCents')::integer,(quote->>'tokenAllowance')::bigint) returning id into result;
 return result;
end $$;

create or replace function public.scholar_fulfill_paid_request(
 p_request uuid,p_provider_event text,p_provider_payment text default null,p_provider_subscription text default null
) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare req public.scholar_purchase_requests; lic public.scholar_licenses; settings public.scholar_commerce_settings;
 w public.scholar_wallets; period public.scholar_license_periods; new_period uuid; retained bigint:=0; finish timestamptz;
begin
 select * into req from public.scholar_purchase_requests where id=p_request;
 if req.kind is distinct from 'individual' or req.plan is null or req.plan not in ('foco','evolucao','jornada') then
  return public.scholar_fulfill_paid_request_before_flex(p_request,p_provider_event,p_provider_payment,p_provider_subscription);
 end if;
 perform pg_advisory_xact_lock(hashtextextended(req.requester_id::text,6212026));
 select * into req from public.scholar_purchase_requests where id=p_request for update;
 if exists(select 1 from public.scholar_payment_events where provider_event_id=p_provider_event and purchase_request_id<>p_request) then raise exception 'Identificador de pagamento já vinculado a outra compra'; end if;
 if req.status='activated' and req.fulfilled_license_id is not null then return req.fulfilled_license_id; end if;
 if req.id is null or req.status not in ('approved','payment_pending') then raise exception 'Solicitação indisponível'; end if;
 select * into settings from public.scholar_commerce_settings where id=true;
 if not settings.payments_enabled or not settings.flexible_plans_enabled or settings.flexible_recharge_rollover is null then raise exception 'Pagamentos flexíveis em preparação'; end if;
 if req.billing_schedule<>'upfront' or req.duration_months<>(case when req.plan='jornada' then 6 else 3 end) then raise exception 'Vigência inválida'; end if;
 select * into lic from public.scholar_licenses where owner_id=req.requester_id for update;
 if lic.id is not null then
  if lic.plan<>req.plan or lic.ends_at>now() or lic.status='suspended' then raise exception 'Licença incompatível com recontratação'; end if;
  select * into w from public.scholar_wallets where license_id=lic.id and user_id=req.requester_id for update;
  if w.reserved>0 then raise exception 'Há uma operação em andamento'; end if;
  select * into period from public.scholar_license_periods where id=w.current_period_id for update;
  if period.id is distinct from req.renewal_period_id or period.bonus_used_by is not null then raise exception 'Período de recontratação indisponível'; end if;
  if settings.flexible_recharge_rollover then retained:=w.topup_remaining; end if;
 elsif req.renewal_period_id is not null then raise exception 'Período de recontratação inválido'; end if;
 finish:=now()+make_interval(months=>req.duration_months);
 if lic.id is null then
  insert into public.scholar_licenses(owner_id,plan,status,mode,starts_at,ends_at,token_allowance)
  values(req.requester_id,req.plan,'active','live',now(),finish,req.token_allowance) returning * into lic;
 else
  update public.scholar_licenses set status='active',mode='live',starts_at=now(),ends_at=finish,token_allowance=req.token_allowance+retained where id=lic.id;
 end if;
 -- Keep the most recently updated projects active when a legacy account first buys a flexible plan.
 -- Extra projects are archived reversibly, without deleting content or history.
 update public.research_projects set archived_at=now() where id in (select id from public.research_projects where owner_id=req.requester_id and archived_at is null order by updated_at desc,id offset (case req.plan when 'foco' then 1 when 'evolucao' then 2 else 3 end));
 insert into public.scholar_license_periods(license_id,owner_id,plan,starts_at,ends_at,base_allowance)
 values(lic.id,req.requester_id,req.plan,now(),finish,req.token_allowance) returning id into new_period;
 insert into public.scholar_wallets(license_id,user_id,allowance,current_period_id,topup_remaining)
 values(lic.id,req.requester_id,req.token_allowance+retained,new_period,retained)
 on conflict(license_id,user_id) do update set allowance=excluded.allowance,used=0,reserved=0,current_period_id=excluded.current_period_id,topup_remaining=excluded.topup_remaining;
 if period.id is not null then update public.scholar_license_periods set closed_at=coalesce(closed_at,ends_at),bonus_used_by=req.id where id=period.id; end if;
 insert into public.scholar_payment_events(purchase_request_id,provider_event_id,provider_payment_id,amount_cents,status)
 values(req.id,p_provider_event,p_provider_payment,req.total_amount_cents,'paid');
 update public.scholar_purchase_requests set status='activated',fulfilled_license_id=lic.id,provider_subscription_id=p_provider_subscription,updated_at=now() where id=req.id;
 return lic.id;
end $$;
revoke all on function public.scholar_commerce_quote(text,text,integer,integer,text),public.scholar_create_purchase_request(text,text,text,integer,integer,text,uuid,text),public.scholar_fulfill_paid_request(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.scholar_commerce_quote(text,text,integer,integer,text) to anon,authenticated;
grant execute on function public.scholar_create_purchase_request(text,text,text,integer,integer,text,uuid,text) to authenticated;
grant execute on function public.scholar_fulfill_paid_request(uuid,text,text,text) to service_role;

create or replace function scholar_private.owner_active(p_owner uuid) returns boolean
language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.scholar_licenses l where l.status in ('active','trial') and l.starts_at<=now() and l.ends_at>now()
  and ((l.owner_id=p_owner and l.organization_id is null) or exists(select 1 from public.scholar_memberships m where m.organization_id=l.organization_id and m.user_id=p_owner and m.active)));
$$;
create or replace function scholar_private.project_writable(p_project uuid) returns boolean
language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.research_projects p where p.id=p_project and p.archived_at is null and scholar_private.owner_active(p.owner_id));
$$;
create or replace function public.scholar_workspace_state() returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object('canEdit',scholar_private.owner_active(auth.uid()),'canRead',
  scholar_private.owner_active(auth.uid()) or exists(select 1 from public.scholar_purchase_requests r where r.requester_id=auth.uid() and r.kind='individual' and r.status='activated' and r.total_amount_cents>0
   and exists(select 1 from public.scholar_payment_events e where e.purchase_request_id=r.id and e.status='paid')));
$$;
revoke all on function public.scholar_workspace_state() from public,anon;
grant execute on function public.scholar_workspace_state() to authenticated;

create or replace function scholar_private.guard_project_write() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare n jsonb:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
 o jsonb:=case when tg_op='INSERT' then null else to_jsonb(old) end;
 owner uuid; pid uuid; previous_pid uuid; cap integer; active_count integer;
begin
 -- Operational deletion/export cleanup retains its existing independent permissions.
 if tg_op='DELETE' and (auth.uid() is null or (n->>'owner_id' is not null and not exists(select 1 from auth.users where id=(n->>'owner_id')::uuid))) then return old; end if;
 if tg_table_name='research_projects' then
  owner:=(n->>'owner_id')::uuid;
  if tg_op='UPDATE' and new.owner_id is distinct from old.owner_id then raise exception 'Proprietário não pode ser alterado'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner::text,6212026));
  if not scholar_private.owner_active(owner) then raise exception 'SCHOLAR_WORKSPACE_READ_ONLY'; end if;
  if tg_op='UPDATE' and old.archived_at is not null and new.archived_at is not null then raise exception 'SCHOLAR_PROJECT_ARCHIVED'; end if;
  if tg_op='UPDATE' and new.archived_at is distinct from old.archived_at and
   (n - array['archived_at','updated_at','revision']) is distinct from (o - array['archived_at','updated_at','revision']) then raise exception 'Altere o arquivamento separadamente do conteúdo'; end if;
  if tg_op<>'DELETE' and (tg_op='INSERT' or (old.archived_at is not null and new.archived_at is null)) and new.archived_at is null then
   select case l.plan when 'foco' then 1 when 'evolucao' then 2 when 'jornada' then 3 else null end into cap
   from public.scholar_licenses l where l.owner_id=owner and l.status in ('active','trial') and l.starts_at<=now() and l.ends_at>now();
   -- A valid institutional license preserves the institution's current project policy.
   if exists(select 1 from public.scholar_memberships m join public.scholar_licenses l on l.organization_id=m.organization_id where m.user_id=owner and m.active and l.status in ('active','trial') and l.starts_at<=now() and l.ends_at>now()) then cap:=null; end if;
   select count(*) into active_count from public.research_projects p where p.owner_id=owner and p.archived_at is null and p.id<>(n->>'id')::uuid;
   if cap is not null and active_count>=cap then raise exception 'SCHOLAR_ACTIVE_PROJECT_LIMIT'; end if;
  end if;
  if tg_op='DELETE' and old.archived_at is not null then raise exception 'SCHOLAR_PROJECT_ARCHIVED'; end if;
 else
  pid:=(n->>'project_id')::uuid;
  if pid is null and n->>'manuscript_id' is not null then select project_id into pid from public.scholar_manuscripts where id=(n->>'manuscript_id')::uuid; end if;
  if pid is null and n->>'comment_id' is not null then select project_id into pid from public.scholar_manuscript_comments where id=(n->>'comment_id')::uuid; end if;
  if tg_op='DELETE' and pid is not null and not exists(select 1 from public.research_projects where id=pid) then return old; end if;
  select owner_id into owner from public.research_projects where id=pid;
  if owner is not null then perform pg_advisory_xact_lock(hashtextextended(owner::text,6212026)); end if;
  previous_pid:=(o->>'project_id')::uuid;
  if previous_pid is null and o->>'manuscript_id' is not null then select project_id into previous_pid from public.scholar_manuscripts where id=(o->>'manuscript_id')::uuid; end if;
  if tg_table_name in ('library_articles','evidence_matrix') and to_regclass('public.library_article_projects') is not null then
   if exists(select 1 from public.library_article_projects ap join public.research_projects p on p.id=ap.project_id where ap.article_id=coalesce((n->>'article_id')::uuid,(n->>'id')::uuid) and p.archived_at is not null) then raise exception 'SCHOLAR_PROJECT_ARCHIVED'; end if;
  end if;
  if (pid is not null and not scholar_private.project_writable(pid)) or (previous_pid is not null and previous_pid is distinct from pid and exists(select 1 from public.research_projects where id=previous_pid) and not scholar_private.project_writable(previous_pid)) then raise exception 'SCHOLAR_PROJECT_READ_ONLY'; end if;
  if pid is null and n->>'owner_id' is not null and not scholar_private.owner_active((n->>'owner_id')::uuid) then raise exception 'SCHOLAR_WORKSPACE_READ_ONLY'; end if;
 end if;
 return case when tg_op='DELETE' then old else new end;
end $$;
-- Cover direct table writes and existing SECURITY DEFINER save functions alike.
-- No permissive RLS policy is added; existing ownership/grant checks still apply.
do $guards$ declare target record; begin
 for target in select distinct c.table_name from information_schema.columns c
 where c.table_schema='public' and (c.table_name in ('research_projects','evidence_matrix','library_articles','idea_versions') or c.column_name in ('project_id','manuscript_id','comment_id'))
 and c.table_name not in ('scholar_usage','scholar_project_shares','scholar_advisor_invites','scholar_project_collaborators')
 loop
  execute format('drop trigger if exists zz_scholar_project_write_guard on public.%I',target.table_name);
  execute format('create trigger zz_scholar_project_write_guard before insert or update or delete on public.%I for each row execute function scholar_private.guard_project_write()',target.table_name);
 end loop;
end $guards$;
create or replace function public.scholar_set_project_archived(p_project uuid,p_archived boolean) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.scholar_owns_project(p_project) then raise exception 'Projeto indisponível'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,6212026));
 update public.research_projects set archived_at=case when p_archived then now() else null end where id=p_project and owner_id=auth.uid() and (archived_at is not null) is distinct from p_archived;
end $$;
revoke all on function public.scholar_set_project_archived(uuid,boolean) from public,anon;
grant execute on function public.scholar_set_project_archived(uuid,boolean) to authenticated;

create or replace function public.scholar_reserve(p_request uuid,p_wallet uuid,p_user uuid,p_feature text,p_model text,p_tokens integer,p_project uuid default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare lic public.scholar_licenses; w public.scholar_wallets; previous public.scholar_usage; budget public.scholar_ai_budget_settings; day_start timestamptz; global_reserved numeric; license_reserved numeric;
begin
 if p_tokens is null or p_tokens<1 or p_tokens>10000 then raise exception 'Limite de 10.000 tokens por operação'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 select * into previous from public.scholar_usage where id=p_request;
 if previous.id is not null then
  if previous.user_id<>p_user or previous.wallet_id<>p_wallet or previous.feature<>p_feature or previous.model<>p_model or previous.reserved_tokens<>p_tokens or previous.project_id is distinct from p_project then raise exception 'Identificador de operação já utilizado'; end if;
  return previous.id;
 end if;
 select l.* into lic from public.scholar_licenses l join public.scholar_wallets x on x.license_id=l.id where x.id=p_wallet for update of l;
 select * into w from public.scholar_wallets where id=p_wallet for update;
 if w.id is null or w.user_id<>p_user or lic.status not in ('active','trial') or now() not between lic.starts_at and lic.ends_at then raise exception 'Franquia indisponível'; end if;
 if lic.organization_id is not null and not exists(select 1 from public.scholar_memberships where organization_id=lic.organization_id and user_id=p_user and active) then raise exception 'Vínculo institucional indisponível'; end if;
 if p_project is not null and public.scholar_project_owner(p_project) is distinct from p_user then raise exception 'Projeto indisponível'; end if;
 if p_project is not null and not scholar_private.project_writable(p_project) then raise exception 'SCHOLAR_PROJECT_READ_ONLY'; end if;
 if exists(select 1 from public.scholar_usage where user_id=p_user and status='reserved') then raise exception 'Já existe uma operação em andamento'; end if;
 -- Commercial usage policy: Essential has 20 completed generations per UTC day.
 -- Failed generations do not consume a generation; Plus/Premium have no daily generation cap.
 if lic.plan in ('essential','foco','evolucao','jornada') and (
   select count(*) from public.scholar_usage u
   join public.scholar_wallets sw on sw.id=u.wallet_id
   where sw.license_id=lic.id and u.user_id=p_user and u.status='completed'
     and u.created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'
 )>=20 then raise exception 'Limite de 20 gerações diárias do plano atingido'; end if;
 -- Protect against repeated failing calls without penalizing ordinary successful research.
 if (select count(*) from public.scholar_usage
   where user_id=p_user and status='failed' and created_at>=now()-interval '5 minutes'
 )>=12 then raise exception 'Muitas falhas recentes de IA; aguarde alguns minutos'; end if;
 if not w.unlimited and w.allowance-w.used-w.reserved<p_tokens then raise exception 'Franquia insuficiente'; end if;
 if lic.mode='live' and exists(select 1 from public.scholar_ai_budget_settings where id=true and enabled) then
  -- Envelope accounting is not a customer-facing daily US$ cap.
  -- This lock also serializes any optional platform-wide emergency cutoff.
  perform pg_advisory_xact_lock(hashtextextended('scholar-ai-financial-admission',0));
  select * into budget from public.scholar_ai_budget_settings where id=true;
  if budget.id is null or not budget.enabled then raise exception 'Limite financeiro de IA ainda não configurado'; end if;
  day_start:=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
  select coalesce(sum(reserved_usd),0) into global_reserved from public.scholar_ai_budget_admissions where created_at>=day_start;
  select coalesce(sum(reserved_usd),0) into license_reserved from public.scholar_ai_budget_admissions where created_at>=day_start and license_id=lic.id;
  -- Financial amounts above are retained for monitoring, not to deny paid token access.
  -- Explicit emergency stop is a platform-operations safety control, disabled by default.
  if exists (
    select 1 from public.scholar_ai_emergency_controls ec
    where ec.id=true and ec.enabled
      and global_reserved+budget.operation_envelope_usd > ec.hard_limit_usd
  ) then raise exception 'Proteção financeira emergencial da plataforma ativada'; end if;
 end if;
 update public.scholar_wallets set reserved=reserved+p_tokens where id=w.id;
 insert into public.scholar_usage(id,wallet_id,user_id,project_id,feature,model,mode,reserved_tokens) values(p_request,w.id,p_user,p_project,p_feature,p_model,lic.mode,p_tokens);
 if lic.mode='live' and exists(select 1 from public.scholar_ai_budget_settings where id=true and enabled) then
  insert into public.scholar_ai_budget_admissions(usage_id,license_id,reserved_usd) values(p_request,lic.id,budget.operation_envelope_usd);
 end if;
 return p_request;
end $$;


create or replace function scholar_private.account_advisor(p_owner uuid) returns uuid
language sql stable security definer set search_path=public,pg_temp as $$
 select c.user_id from public.scholar_project_collaborators c join public.research_projects p on p.id=c.project_id
 where p.owner_id=p_owner and c.active and c.role='advisor' order by c.added_at,c.user_id limit 1;
$$;
create or replace function scholar_private.account_advising(p_owner uuid) returns boolean
language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.scholar_licenses l where l.owner_id=p_owner and l.plan in ('evolucao','jornada') and l.status in ('active','trial') and l.starts_at<=now() and l.ends_at>now())
 and not exists(select 1 from public.scholar_memberships m join public.scholar_licenses l on l.organization_id=m.organization_id where m.user_id=p_owner and m.active and l.status in ('active','trial') and l.starts_at<=now() and l.ends_at>now() and l.plan in ('plus','premium'));
$$;
create or replace function scholar_private.advisor_limit(p_owner uuid) returns integer
language sql stable set search_path=public,pg_temp as $$
 select coalesce(max(case l.plan when 'premium' then 3 when 'plus' then 1 when 'evolucao' then 1 when 'jornada' then 1 else 0 end),0)
 from public.scholar_licenses l where l.status in ('active','trial') and l.starts_at<=now() and l.ends_at>now()
 and (l.owner_id=p_owner or exists(select 1 from public.scholar_memberships m where m.organization_id=l.organization_id and m.user_id=p_owner and m.active));
$$;
create or replace function public.scholar_is_project_advisor(p_project uuid) returns boolean
language sql stable security definer set search_path=public,pg_temp as $$
 select auth.uid() is not null and exists(select 1 from (
  select c.user_id,row_number() over(order by c.added_at,c.user_id) as position from public.scholar_project_collaborators c
  where c.project_id=p_project and c.active and c.role='advisor'
 ) a join public.research_projects p on p.id=p_project where a.user_id=auth.uid() and a.position<=scholar_private.advisor_limit(p.owner_id)
 and (not scholar_private.account_advising(p.owner_id) or a.user_id=scholar_private.account_advisor(p.owner_id)));
$$;
create or replace function public.scholar_advisor_capacity(p_project uuid) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare cap integer; members integer; reserved integer; account_scope boolean;
begin
 if not public.scholar_owns_project(p_project) then raise exception 'Projeto indisponível'; end if;
 cap:=scholar_private.advisor_limit(auth.uid());account_scope:=scholar_private.account_advising(auth.uid());
 select count(*) into members from public.scholar_project_collaborators where project_id=p_project and active and role='advisor';
 select count(*) into reserved from public.scholar_advisor_invites where project_id=p_project and not revoked and redeemed_at is null and expires_at>now();
 return jsonb_build_object('limit',cap,'scope',case when account_scope then 'account' else 'project' end,'active',members,'pending',reserved,
 'available',case when scholar_private.project_writable(p_project) then greatest(0,cap-members-reserved) else 0 end);
end $$;
create or replace function public.scholar_create_advisor_invite(p_project uuid,p_email text default null) returns text
language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare code text; normalized text; capacity jsonb; chosen uuid; chosen_email text;
begin
 if not public.scholar_owns_project(p_project) or not scholar_private.project_writable(p_project) then raise exception 'Projeto indisponível'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,6212026));
 perform 1 from public.research_projects where id=p_project for update;
 capacity:=public.scholar_advisor_capacity(p_project);
 if (capacity->>'limit')::integer=0 then raise exception 'SCHOLAR_ADVISOR_PLAN_REQUIRED'; end if;
 if (capacity->>'available')::integer=0 then raise exception 'SCHOLAR_ADVISOR_LIMIT_REACHED'; end if;
 normalized:=lower(nullif(trim(p_email),''));
 if normalized is not null and (length(normalized)<3 or length(normalized)>320 or position('@' in normalized)<2) then raise exception 'E-mail inválido'; end if;
 if capacity->>'scope'='account' then
  if normalized is null then raise exception 'Informe o e-mail do orientador da conta'; end if;
  chosen:=scholar_private.account_advisor(auth.uid());
  if chosen is not null then
   select lower(email) into chosen_email from auth.users where id=chosen;
   if normalized is distinct from chosen_email then raise exception 'SCHOLAR_ACCOUNT_ADVISOR_LIMIT'; end if;
  end if;
  if exists(select 1 from public.scholar_advisor_invites i join public.research_projects p on p.id=i.project_id where p.owner_id=auth.uid() and not i.revoked and i.redeemed_at is null and i.expires_at>now() and i.email is distinct from normalized) then raise exception 'SCHOLAR_ACCOUNT_ADVISOR_LIMIT'; end if;
 end if;
 code:=encode(gen_random_bytes(16),'hex');
 insert into public.scholar_advisor_invites(project_id,created_by,code_hash,email,expires_at)
 values(p_project,auth.uid(),encode(digest(lower(code),'sha256'),'hex'),normalized,now()+interval '14 days');
 return code;
end $$;
create or replace function public.scholar_redeem_advisor_invite(p_code text) returns uuid
language plpgsql security definer set search_path=public,extensions,pg_temp as $$
declare inv public.scholar_advisor_invites; who uuid:=auth.uid(); account_email text; cap integer; members integer; owner uuid; chosen uuid;
begin
 if who is null then raise exception 'Entre na sua conta'; end if;
 select * into inv from public.scholar_advisor_invites where code_hash=encode(digest(lower(trim(p_code)),'sha256'),'hex');
 if inv.id is null then raise exception 'Convite inválido, expirado ou utilizado'; end if;
 select owner_id into owner from public.research_projects where id=inv.project_id;
 perform pg_advisory_xact_lock(hashtextextended(owner::text,6212026));
 perform 1 from public.research_projects where id=inv.project_id for update;
 select * into inv from public.scholar_advisor_invites where id=inv.id for update;
 if inv.revoked or inv.redeemed_at is not null or inv.expires_at<=now() then raise exception 'Convite inválido, expirado ou utilizado'; end if;
 if not scholar_private.project_writable(inv.project_id) then raise exception 'Projeto indisponível'; end if;
 if owner=who then raise exception 'O proprietário não pode ser o próprio orientador'; end if;
 select lower(email) into account_email from auth.users where id=who and email_confirmed_at is not null;
 if account_email is null or (inv.email is not null and inv.email<>account_email) then raise exception 'Confirme o e-mail autorizado para este convite'; end if;
 cap:=scholar_private.advisor_limit(owner);
 if cap=0 then raise exception 'SCHOLAR_ADVISOR_PLAN_REQUIRED'; end if;
 if scholar_private.account_advising(owner) then
  chosen:=scholar_private.account_advisor(owner);
  if inv.email is null or (chosen is not null and chosen<>who) then raise exception 'SCHOLAR_ACCOUNT_ADVISOR_LIMIT'; end if;
 end if;
 if exists(select 1 from public.scholar_project_collaborators where project_id=inv.project_id and user_id=who and active) then raise exception 'SCHOLAR_ADVISOR_ALREADY_JOINED'; end if;
 select count(*) into members from public.scholar_project_collaborators where project_id=inv.project_id and active and role='advisor';
 if members>=cap then raise exception 'SCHOLAR_ADVISOR_LIMIT_REACHED'; end if;
 insert into public.scholar_project_collaborators(project_id,user_id,role,active) values(inv.project_id,who,'advisor',true)
 on conflict(project_id,user_id) do update set active=true,added_at=now();
 update public.scholar_advisor_invites set redeemed_by=who,redeemed_at=now() where id=inv.id;
 return inv.project_id;
end $$;

create or replace function public.scholar_revoke_advisor_invite(p_project uuid,p_invite uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not public.scholar_owns_project(p_project) then raise exception 'Projeto indisponível'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,6212026));
 perform 1 from public.research_projects where id=p_project for update;
 update public.scholar_advisor_invites set revoked=true where id=p_invite and project_id=p_project and redeemed_at is null and not revoked;
 if not found then raise exception 'Convite indisponível'; end if;
end $$;

create or replace function public.scholar_revoke_advisor(p_project uuid,p_user uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not public.scholar_owns_project(p_project) then raise exception 'Projeto indisponível'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,6212026));
 perform 1 from public.research_projects where id=p_project for update;
 update public.scholar_project_collaborators set active=false where project_id=p_project and user_id=p_user and role='advisor';
 if not found then raise exception 'Orientador não encontrado'; end if;
end $$;


revoke all on all functions in schema scholar_private from public,anon,authenticated;
commit;

-- Conferência após COMMIT: estas consultas são somente leitura.
select audience,plan,display_name,annual_unit_cents as preco_centavos,
       duration_months as vigencia_meses,tokens_per_unit as tokens_por_periodo,active
from public.scholar_plan_catalog
where audience='individual'
order by sort_order,plan;

select payments_enabled as pagamentos_atuais,
       flexible_plans_enabled as vendas_flexiveis_ativadas,
       flexible_recharge_rollover as preservar_recargas_ao_recontratar,
       flexible_bonus_expiry_days as prazo_bonus_dias
from public.scholar_commerce_settings where id=true;
