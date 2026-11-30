"use client";

import { useState } from "react";
import Link from "next/link";
import PageHeading from "@/components/public/page-heading";
import { useLanguage } from "@/components/i18n/language-provider";
import { publicDesignCopy } from "@/lib/i18n/public-design-copy";
import styles from "./planos-preview.module.css";

type Category = "short" | "annual";
type Scope = "none" | "account" | "project";
type PreviewPlan = {
  id: string;
  name: string;
  category: Category;
  priceCents: number;
  months: number;
  tokens: number;
  projects: number | null;
  advisors: number;
  scope: Scope;
  tagPt: string;
  tagEs: string;
  featured?: boolean;
};

const plans: PreviewPlan[] = [
  { id: "foco", name: "Foco", category: "short", priceCents: 9999, months: 3,
    tokens: 500000, projects: 1, advisors: 0, scope: "none",
    tagPt: "Para começar", tagEs: "Para comenzar" },
  { id: "evolucao", name: "Evolução", category: "short", priceCents: 14999, months: 3,
    tokens: 1000000, projects: 2, advisors: 1, scope: "account", featured: true,
    tagPt: "Com orientação", tagEs: "Con tutoría" },
  { id: "jornada", name: "Jornada", category: "short", priceCents: 21999, months: 6,
    tokens: 1500000, projects: 3, advisors: 1, scope: "account",
    tagPt: "Mais tempo para pesquisar", tagEs: "Más tiempo para investigar" },
  { id: "essential", name: "Essencial", category: "annual", priceCents: 59900, months: 12,
    tokens: 3000000, projects: null, advisors: 0, scope: "none",
    tagPt: "Para começar", tagEs: "Para comenzar" },
  { id: "plus", name: "Plus", category: "annual", priceCents: 79900, months: 12,
    tokens: 6000000, projects: null, advisors: 1, scope: "project", featured: true,
    tagPt: "Para avançar", tagEs: "Para avanzar" },
  { id: "premium", name: "Premium", category: "annual", priceCents: 99900, months: 12,
    tokens: 12000000, projects: null, advisors: 3, scope: "project",
    tagPt: "Maior franquia de IA", tagEs: "Mayor cuota de IA" }
];

export default function PlanosPreview() {
  const { locale } = useLanguage();
  const es = locale === "es";
  const copy = publicDesignCopy(locale);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId ? plans.find(p => p.id === selectedId) : null;
  const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const tokens = (n: number) => n === 500000 ? "500 mil" :
    new Intl.NumberFormat(es ? "es" : "pt-BR", { maximumFractionDigits: 1 }).format(n / 1_000_000) + (es ? " millones" : " milhões");
  const advisors = (p: PreviewPlan) => p.scope === "none" ? (es ? "Sin tutor incluido" : "Sem orientador incluído") :
    (p.advisors === 1 ? (es ? "1 tutor" : "1 orientador") : (es ? "Hasta 3 tutores" : "Até 3 orientadores")) +
    (p.scope === "account" ? (es ? " por cuenta" : " por conta") : (es ? " por proyecto" : " por projeto"));
  const projects = (p: PreviewPlan) => p.projects === null ?
    (es ? "Política actual de proyectos" : "Política atual de projetos") :
    (p.projects === 1 ? (es ? "1 proyecto activo" : "1 projeto ativo") : (es ? "Hasta " + p.projects + " proyectos activos" : "Até " + p.projects + " projetos ativos"));

  function inspect(id: string) {
    setSelectedId(id);
    requestAnimationFrame(() => document.getElementById("planos-conceito-detalhes")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  const short = plans.filter(plan => plan.category === "short");
  const annual = plans.filter(plan => plan.category === "annual");

  function card(plan: PreviewPlan) {
    return (
      <section key={plan.id} className={"pricing-card " + (plan.featured ? "pricing-featured" : "")}>
        <p className="public-eyebrow">{es ? plan.tagEs : plan.tagPt}</p>
        <h2 className="font-display text-3xl mt-3">{plan.name}</h2>
        <p className="plan-price">{money(plan.priceCents)}
          <span className="text-sm text-ink-soft"> / {es ? plan.months + " meses" : plan.months + " meses"}</span>
        </p>
        <p className="plan-quota">{tokens(plan.tokens)} {es ? "de tokens durante el período" : "de tokens na franquia do período"}</p>
        <p className="text-sm text-ink-soft mt-4">
          {es ? "Ideas, Radar, biblioteca, matriz, proyectos e historial." : "Ideias, Radar, biblioteca, matriz, projetos e histórico."}
        </p>
        <p className="text-sm mt-3">{projects(plan)}</p>
        <p className="text-sm mt-3">{advisors(plan)}</p>
        <button type="button" className="public-button plan-button"
          onClick={() => inspect(plan.id)} aria-label={(es ? "Ver detalles de " : "Ver detalhes de ") + plan.name}>
          {es ? "Ver detalles del plan" : "Ver detalhes do plano"}
        </button>
      </section>
    );
  }

  return (
    <div className="marketing-page">
      <PageHeading
        eyebrow={es ? "PLANES DE RESEARCHHUB" : "PLANOS RESEARCHHUB"}
        title={copy.pricingTitle}
        description={es
          ? "Elige el tiempo de acceso y la cuota de IA adecuada para tu investigación. Compara las opciones de 3, 6 y 12 meses."
          : "Escolha o tempo de acesso e a franquia de IA adequados à sua pesquisa. Compare as opções de 3, 6 e 12 meses."}
      />
      <p className="concept-annual">{es ? "Seis planes, dos formas de investigar." : "Seis planos, duas formas de pesquisar."}</p>
      <div className={styles.previewNotice} role="note">
        <strong>{es ? "Vista previa para evaluación" : "Prévia para avaliação"}</strong>
        <span>{es ? "Esta página no procesa compras, pagos ni cambios de licencia." : "Esta página não realiza compras, pagamentos nem alterações de licenças."}</span>
      </div>

      <div className={styles.categoryIntro}>
        <p className="public-eyebrow">{es ? "PLANES FLEXIBLES" : "PLANOS FLEXÍVEIS"}</p>
        <h2>{es ? "Para tu proyecto o semestre" : "Para o seu projeto ou semestre"}</h2>
        <p className="text-ink-soft">{es
          ? "Planes de duración más corta para desarrollar una investigación con flexibilidad."
          : "Planos de duração mais curta para desenvolver sua pesquisa com flexibilidade."}</p>
      </div>
      <div className="pricing-grid">{short.map(card)}</div>
      <p className={styles.smallNote}>{es
        ? "La contratación puede repetirse por el mismo precio. En Evolução y Jornada, el tutor está vinculado a la cuenta, no a cada proyecto."
        : "A recontratação mantém o mesmo preço. Em Evolução e Jornada, o orientador é vinculado à conta, não a cada projeto."}</p>

      <div className={styles.categoryIntro}>
        <p className="public-eyebrow">{es ? "PLANES ANUALES" : "PLANOS ANUAIS"}</p>
        <h2>{es ? "Para tu recorrido científico" : "Para a sua jornada científica"}</h2>
        <p className="text-ink-soft">{es
          ? "Los tres planes anuales existentes se mantienen, con sus precios, cuota de IA y tutores por proyecto."
          : "Os três planos anuais existentes permanecem, com seus preços, franquias de IA e orientadores por projeto."}</p>
      </div>
      <div className="pricing-grid">{annual.map(card)}</div>

      <div id="planos-conceito-detalhes" className={styles.details} aria-live="polite">
        {selected ? <>
          <div>
            <p className="public-eyebrow">{es ? "DETALLES DEL PLAN" : "DETALHES DO PLANO"}</p>
            <h2>{selected.name}</h2>
            <p className="text-ink-soft">{es ? "Resumen de beneficios para evaluación visual." : "Resumo dos benefícios para avaliação visual."}</p>
          </div>
          <div className={styles.detailsItems}>
            <span>{money(selected.priceCents)} · {selected.months} {es ? "meses" : "meses"}</span>
            <span>{tokens(selected.tokens)} {es ? "de tokens" : "de tokens"}</span>
            <span>{projects(selected)}</span>
            <span>{advisors(selected)}</span>
          </div>
        </> : <p className="text-ink-soft">{es
          ? "Selecciona «Ver detalles del plan» en uno de los seis planes para compararlos sin iniciar una compra."
          : "Selecione «Ver detalhes do plano» em um dos seis cartões para conferir seus benefícios sem iniciar uma compra."}</p>}
      </div>

      <section className="plan-comparison">
        <h2>{es ? "Compara los planes" : "Compare os planos"}</h2>
        <div className="table-scroll">
          <table>
            <caption className={styles.srOnly}>{es ? "Comparación de seis planes" : "Comparação dos seis planos"}</caption>
            <thead><tr><th scope="col">{es ? "Recurso" : "Recurso"}</th>{plans.map(p => <th key={p.id} scope="col">{p.name}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">{es ? "Precio total" : "Preço total"}</th>{plans.map(p => <td key={p.id}>{money(p.priceCents)}</td>)}</tr>
              <tr><th scope="row">{es ? "Duración" : "Duração"}</th>{plans.map(p => <td key={p.id}>{p.months} {es ? "meses" : "meses"}</td>)}</tr>
              <tr><th scope="row">{es ? "Tokens de IA" : "Tokens de IA"}</th>{plans.map(p => <td key={p.id}>{tokens(p.tokens)}</td>)}</tr>
              <tr><th scope="row">{es ? "Proyectos activos" : "Projetos ativos"}</th>{plans.map(p => <td key={p.id}>{p.projects === null ? "—*" : p.projects}</td>)}</tr>
              <tr><th scope="row">{es ? "Tutorización" : "Orientação"}</th>{plans.map(p => <td key={p.id}>{advisors(p)}</td>)}</tr>
              <tr><th scope="row">{es ? "Nueva contratación" : "Recontratação"}</th>{plans.map(p => <td key={p.id}>{p.category === "short" ? (es ? "Mismo precio" : "Mesmo preço") : (es ? "Política anual actual" : "Política anual atual")}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p>{es
          ? "*No se crea un límite nuevo de proyectos para los planes anuales. La información de los planes nuevos es conceptual y aún no está disponible para contratar."
          : "*Não foi criado um novo limite de projetos para os planos anuais. As informações dos novos planos são conceituais e ainda não estão disponíveis para contratação."}</p>
      </section>

      <div className="plan-extras">
        <section className="plan-extra plan-extra-recharge">
          <h2>{es ? "Cuota de IA y recargas" : "Franquia de IA e recargas"}</h2>
          <p>{es
            ? "Cada plan incluye una cantidad total de tokens por su período de acceso. Las recargas dependen de las reglas comerciales vigentes."
            : "Cada plano inclui uma quantidade total de tokens pelo período contratado. As recargas seguem as regras comerciais vigentes."}</p>
        </section>
        <section className="plan-extra plan-extra-institutional">
          <h2>{es ? "Residencias y planes institucionales" : "Residências e planos institucionais"}</h2>
          <p>{es
            ? "Para residencias médicas y multiprofesionales e instituciones que acompañan proyectos de investigación."
            : "Para residências médicas e multiprofissionais e instituições que acompanham projetos de pesquisa."}</p>
          <Link href="/para-residencias" className="public-button public-button-light">
            {es ? "Conocer los planes institucionales" : "Conhecer os planos institucionais"} <span aria-hidden="true">→</span>
          </Link>
        </section>
      </div>

      <p className={styles.previewFooter}>{es
        ? "Vista conceptual — los botones de contratación están desactivados y la página de Planes actual no se ha modificado."
        : "Prévia conceitual — os botões de contratação estão desativados e a página de Planos atual não foi modificada."}
        {" · "}<Link href="/planos">{es ? "Ver página actual" : "Ver página atual"}</Link>
      </p>
    </div>
  );
}
