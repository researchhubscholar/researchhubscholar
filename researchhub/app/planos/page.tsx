import { supabaseServer } from "@/lib/supabase/server";
import { purchaseHref, readPurchaseIntent } from "@/lib/access/purchase-journey";
import { getRequestLocale } from "@/lib/i18n/server";
import PageHeading from "@/components/public/page-heading";
import Link from "next/link";
import { plans, flexiblePlans, annualPlans, money, type PlanKey } from "@/lib/access/plans";

export default async function Plans({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const es = await getRequestLocale() === "es";
  const intent = readPurchaseIntent(await searchParams);
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  const purchasePath = user ? "/contratacao" : "/cadastro";
  const text = (pt: string, spanish: string) => es ? spanish : pt;
  const advisors = (p: (typeof plans)[PlanKey]) => p.advisorsPerAccount
    ? text("1 orientador por conta, nos projetos que você compartilhar", "1 tutor por cuenta, en los proyectos que compartas")
    : p.advisorsPerProject ? (p.advisorsPerProject === 1 ? text("1 orientador por projeto", "1 tutor por proyecto") : text("Até 3 orientadores por projeto", "Hasta 3 tutores por proyecto"))
    : text("Sem orientador incluído", "Sin tutor incluido");
  function cards(keys: PlanKey[]) {
    return <div className="pricing-grid">{keys.map(key => {
      const p = plans[key];
      return <section key={key} className={`pricing-card ${key === "evolucao" ? "pricing-featured" : ""}`}>
        <p className="public-eyebrow">{p.months === 12 ? text("Plano anual", "Plan anual") : text("Plano flexível", "Plan flexible")}</p>
        <h3 className="font-display text-3xl mt-3">{p.name}</h3>
        <p className="plan-price">{money(p.priceCents)}</p>
        <p className="text-sm text-ink-soft">{text("Valor total por", "Valor total por")} {p.months} {text("meses de acesso", "meses de acceso")}</p>
        <p className="plan-quota">{p.tokens.toLocaleString(es ? "es-ES" : "pt-BR")} tokens {text("no período", "en el período")}</p>
        <ul className="mt-4 space-y-3 text-sm">
          {p.activeProjects !== null && <li>{p.activeProjects === 1 ? text("1 projeto ativo por vez", "1 proyecto activo a la vez") : `${p.activeProjects} ${text("projetos ativos por vez", "proyectos activos a la vez")}`}</li>}
          <li>{advisors(p)}</li>
          <li>{text("Escrever com IA incluído na franquia", "Escribir con IA incluido en la cuota")}</li>
          <li>{p.dailyGenerations === null ? text("Sem teto diário de gerações, respeitando o saldo", "Sin límite diario de generaciones, sujeto al saldo") : text("Até 20 gerações concluídas por dia, respeitando o saldo", "Hasta 20 generaciones completadas al día, sujeto al saldo")}</li>
        </ul>
        <Link href={purchaseHref(purchasePath, { plan: key, coupon: p.months === 12 ? intent.coupon : undefined })} className="public-button plan-button">{text("Contratar", "Contratar")}</Link>
      </section>;
    })}</div>;
  }
  return <div className="marketing-page">
    <PageHeading eyebrow={text("Planos ResearchHub", "Planes ResearchHub")} title={text("Escolha o ritmo da sua pesquisa", "Elige el ritmo de tu investigación")} description={text("Da ideia ao manuscrito, com organização, referências e assistência de IA em todos os planos.", "De la idea al manuscrito, con organización, referencias y asistencia de IA en todos los planes.")} />
    <section className="mt-8" aria-labelledby="flexible-plans"><h2 id="flexible-plans" className="font-display text-3xl">{text("Planos flexíveis", "Planes flexibles")}</h2><p className="mt-3 text-ink-soft">{text("Acesso por 3 ou 6 meses. Franquia para todo o período contratado.", "Acceso por 3 o 6 meses. Cuota para todo el período contratado.")}</p>{cards(Object.keys(flexiblePlans) as PlanKey[])}</section>
    <section className="mt-10" aria-labelledby="annual-plans"><h2 id="annual-plans" className="font-display text-3xl">{text("Planos anuais", "Planes anuales")}</h2><p className="mt-3 text-ink-soft">{text("12 meses para desenvolver sua produção científica.", "12 meses para desarrollar tu producción científica.")}</p>{cards(Object.keys(annualPlans) as PlanKey[])}</section>
    <section className="plan-comparison"><h2>{text("Seu trabalho acompanha você", "Tu trabajo te acompaña")}</h2>
      <p>{text("Arquive um projeto para liberar uma vaga. Os projetos arquivados continuam disponíveis para leitura e exportação. A reativação exige licença ativa e uma vaga livre.", "Archiva un proyecto para liberar una plaza. Los proyectos archivados siguen disponibles para lectura y exportación. La reactivación requiere una licencia activa y una plaza libre.")}</p>
      <p className="mt-3">{text("Após o vencimento, seus trabalhos permanecem disponíveis para leitura e exportação. Edição e IA são retomadas com a recontratação.", "Tras el vencimiento, tus trabajos siguen disponibles para lectura y exportación. La edición y la IA se reanudan al volver a contratar.")}</p>
      <p className="mt-3">{text("Nos flexíveis, a parcela não utilizada da franquia base pode gerar desconto proporcional de até 20% na próxima contratação do mesmo plano. Recargas não entram no cálculo. O bônus não se acumula com cupons.", "En los flexibles, la parte no utilizada de la cuota base puede generar un descuento proporcional de hasta el 20% en la próxima contratación del mismo plan. Las recargas no entran en el cálculo. La bonificación no se acumula con cupones.")}</p>
      <p className="mt-3">{text("PESQUISA100 é exclusivo dos planos anuais, conforme a elegibilidade da campanha. O orientador convidado pode ler e comentar gratuitamente.", "PESQUISA100 es exclusivo de los planes anuales, según la elegibilidad de la campaña. El tutor invitado puede leer y comentar gratis.")}</p>
    </section>
    <div className="plan-extras"><section className="plan-extra plan-extra-recharge"><h2>{text("Franquia de IA e recargas", "Cuota de IA y recargas")}</h2><p>{text("Se precisar de mais tokens, você pode comprar uma recarga com a licença ativa.", "Si necesitas más tokens, puedes comprar una recarga con la licencia activa.")}</p></section>
      <section className="plan-extra plan-extra-institutional"><h2>{text("Residências e planos institucionais", "Residencias y planes institucionales")}</h2><p>{text("Vagas configuráveis, organização de turmas e acompanhamento institucional.", "Plazas configurables, organización de cohortes y seguimiento institucional.")}</p><Link href="/para-residencias" className="public-button public-button-light">{text("Conhecer os planos institucionais", "Conocer los planes institucionales")} →</Link></section></div>
    <p className="text-xs text-ink-soft mt-6"><Link href="/cancelamento" className="underline">{text("Cancelamento", "Cancelación")}</Link> · <Link href="/termos" className="underline">{text("Termos de uso", "Términos de uso")}</Link></p>
  </div>;
}
