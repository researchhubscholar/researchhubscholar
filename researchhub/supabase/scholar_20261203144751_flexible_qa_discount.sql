-- Optional, private, one-activation QA discount. No account is enabled here.
-- Apply only after the scoped flexible checkout QA migration.
begin;
do $preflight$
declare actual_hash text;
begin
 if to_regclass('scholar_private.flexible_checkout_qa') is null then
  raise exception 'RESEARCHHUB_QA_DISCOUNT_PREFLIGHT: instale primeiro a autorização privada de checkout';
 end if;
 select md5(prosrc) into actual_hash from pg_proc
 where oid=to_regprocedure('public.scholar_commerce_quote(text,text,integer,integer,text)');
 if actual_hash is null or not actual_hash=any(array['c64b52feed30d9fafb4fc6e935bdc407','2d54ba10c044b4aee1737a215909e115']) then
  raise exception 'RESEARCHHUB_QA_DISCOUNT_PREFLIGHT: cotação fora da versão revisada (%). Nenhuma alteração aplicada.',coalesce(actual_hash,'ausente');
 end if;
end $preflight$;
alter table scholar_private.flexible_checkout_qa add column if not exists test_amount_cents integer;
do $constraint$
begin
 if not exists(select 1 from pg_constraint where conrelid='scholar_private.flexible_checkout_qa'::regclass and conname='flexible_qa_test_amount') then
  alter table scholar_private.flexible_checkout_qa add constraint flexible_qa_test_amount check(test_amount_cents is null or test_amount_cents=500);
 end if;
end $constraint$;
alter table scholar_private.flexible_checkout_qa enable row level security;
revoke all on table scholar_private.flexible_checkout_qa from public,anon,authenticated,service_role;

create or replace function public.scholar_commerce_quote(
 p_kind text,p_plan text default null,p_seats integer default 1,p_quantity integer default 1,p_coupon text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare catalog public.scholar_plan_catalog; lic public.scholar_licenses; w public.scholar_wallets;
 period public.scholar_license_periods; settings public.scholar_commerce_settings; discount integer:=0; qa_discount integer:=0; result jsonb;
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
 -- A private QA price is allowed only for a first Foco purchase while public
 -- sales are closed. No customer-editable coupon or renewal bonus is involved.
 if lic.id is null and p_plan='foco' and settings.flexible_plans_enabled=false
    and scholar_private.flexible_checkout_qa_allowed(auth.uid(),p_plan) then
  select catalog.annual_unit_cents-q.test_amount_cents into qa_discount
  from scholar_private.flexible_checkout_qa q
  where q.owner_id=auth.uid() and q.plan=p_plan and q.test_amount_cents=500
    and catalog.annual_unit_cents=9999 and catalog.tokens_per_unit=500000
    and catalog.duration_months=3;
  qa_discount:=coalesce(qa_discount,0);
 end if;
 return jsonb_build_object('kind',p_kind,'plan',p_plan,'seats',1,'quantity',1,'unitAmountCents',catalog.annual_unit_cents,
  'grossAmountCents',catalog.annual_unit_cents,'discountCents',discount+qa_discount,'totalAmountCents',catalog.annual_unit_cents-discount-qa_discount,
  'installmentCents',catalog.annual_unit_cents-discount-qa_discount,'tokenAllowance',catalog.tokens_per_unit,'couponCode',null,
  'durationMonths',catalog.duration_months,'renewalPeriodId',period.id,'bonusDiscountCents',discount,
  'paymentsEnabled',settings.payments_enabled and (settings.flexible_plans_enabled or scholar_private.flexible_checkout_qa_allowed(auth.uid(),p_plan)) and settings.flexible_recharge_rollover is not null,
  'aiEnabled',settings.ai_enabled,'accessEnforcementEnabled',settings.access_enforcement_enabled);
end $$;
revoke all on function public.scholar_commerce_quote(text,text,integer,integer,text) from public,anon,authenticated;
grant execute on function public.scholar_commerce_quote(text,text,integer,integer,text) to anon,authenticated;
commit;
