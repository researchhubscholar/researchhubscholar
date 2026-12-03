-- Scoped live checkout QA. No account is enabled by this migration.
-- Keep flexible_plans_enabled=false; only a confirmed, expiring, private permit
-- may allow one Foco purchase. A successful purchase consumes its permit.
begin;
do $preflight$
declare item record; actual_hash text;
begin
 if to_regclass('public.scholar_license_periods') is null then raise exception 'RESEARCHHUB_QA_PREFLIGHT: instale primeiro os planos flexíveis revisados'; end if;
 for item in select * from (values
  ('public.scholar_commerce_quote(text,text,integer,integer,text)',array['e1360b6507ebe7f177b39282ed16adf2','c64b52feed30d9fafb4fc6e935bdc407']::text[]),
  ('public.scholar_create_purchase_request(text,text,text,integer,integer,text,uuid,text)',array['bdc06a28c8a01ddfda6211631fade881','81cb9969b8fc5d2f718f91224d588e0d']::text[]),
  ('public.scholar_fulfill_paid_request(uuid,text,text,text)',array['ba4a59563d6058882bb3e0f31937103f','ef4225bab1e965aca4c4778223834b21']::text[])
 ) as expected(signature,hashes) loop
  select md5(prosrc) into actual_hash from pg_proc where oid=to_regprocedure(item.signature);
  if actual_hash is null or not actual_hash=any(item.hashes) then raise exception 'RESEARCHHUB_QA_PREFLIGHT: função % fora da versão revisada (%). Nenhuma alteração aplicada.',item.signature,coalesce(actual_hash,'ausente'); end if;
 end loop;
end $preflight$;

create table if not exists scholar_private.flexible_checkout_qa (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 plan text not null default 'foco' check(plan='foco'),
 expires_at timestamptz not null,
 created_at timestamptz not null default now()
);
alter table scholar_private.flexible_checkout_qa enable row level security;
revoke all on table scholar_private.flexible_checkout_qa from public,anon,authenticated,service_role;
create or replace function scholar_private.flexible_checkout_qa_allowed(p_owner uuid,p_plan text) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select p_owner is not null and p_plan='foco' and exists(
  select 1 from scholar_private.flexible_checkout_qa permit
  join auth.users u on u.id=permit.owner_id
  where permit.owner_id=p_owner and permit.plan=p_plan and permit.expires_at>now() and u.email_confirmed_at is not null
 );
$$;
revoke all on function scholar_private.flexible_checkout_qa_allowed(uuid,text) from public,anon,authenticated,service_role;
create or replace function public.scholar_flexible_checkout_qa_allowed(p_plan text) returns boolean
language sql stable security definer set search_path=public,pg_temp as $$
 select scholar_private.flexible_checkout_qa_allowed(auth.uid(),p_plan);
$$;
revoke all on function public.scholar_flexible_checkout_qa_allowed(text) from public,anon,authenticated;
grant execute on function public.scholar_flexible_checkout_qa_allowed(text) to authenticated;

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
  'paymentsEnabled',settings.payments_enabled and (settings.flexible_plans_enabled or scholar_private.flexible_checkout_qa_allowed(auth.uid(),p_plan)) and settings.flexible_recharge_rollover is not null,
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
 if not (settings.flexible_plans_enabled or scholar_private.flexible_checkout_qa_allowed(uid,p_plan)) or settings.flexible_recharge_rollover is null then raise exception 'Planos flexíveis em preparação'; end if;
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
 if not settings.payments_enabled or not (settings.flexible_plans_enabled or scholar_private.flexible_checkout_qa_allowed(req.requester_id,req.plan)) or settings.flexible_recharge_rollover is null then raise exception 'Pagamentos flexíveis em preparação'; end if;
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
 delete from scholar_private.flexible_checkout_qa where owner_id=req.requester_id and plan=req.plan;
 return lic.id;
end $$;
revoke all on function public.scholar_commerce_quote(text,text,integer,integer,text),public.scholar_create_purchase_request(text,text,text,integer,integer,text,uuid,text),public.scholar_fulfill_paid_request(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.scholar_commerce_quote(text,text,integer,integer,text) to anon,authenticated;
grant execute on function public.scholar_create_purchase_request(text,text,text,integer,integer,text,uuid,text) to authenticated;
grant execute on function public.scholar_fulfill_paid_request(uuid,text,text,text) to service_role;
commit;
