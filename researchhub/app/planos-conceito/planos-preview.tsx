"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/components/i18n/language-provider";
import styles from "./planos-preview.module.css";

type Category = "short" | "annual";
type Filter = "all" | Category;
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
  featured?: boolean;
  tagPt: string;
  tagEs: string;
  summaryPt: string;
  summaryEs: string;
};

const plans: PreviewPlan[] = [
  {
    id: "foco", name: "Foco", category: "short", priceCents: 9999, months: 3,
    tokens: 500000, projects: 1, advisors: 0, scope: "none",
    tagPt: "Para começar", tagEs: "Para comenzar",
    summaryPt: "Um espaço para tirar uma pesquisa do papel, com foco no que importa.",
    summaryEs: "Un espacio para iniciar una investigación y concentrarse en lo esencial."
  },
  {
    id: "evolucao", name: "Evolução", category: "short", priceCents: 14999, months: 3,
    tokens: 1000000, projects: 2, advisors: 1, scope: "account", featured: true,
    tagPt: "Com orientação", tagEs: "Con tutoría",
    summaryPt: "Mais espaço para desenvolver ideias e compartilhar sua evolução com um orientador.",
    summaryEs: "Más espacio para desarrollar ideas y avanzar con el apoyo de un tutor."
  },
  {
    id: "jornada", name: "Jornada", category: "short", priceCents: 21999, months: 6,
    tokens: 1500000, projects: 3, advisors: 1, scope: "account",
    tagPt: "Mais tempo de pesquisa", tagEs: "Más tiempo para investigar",
    summaryPt: "Uma janela maior para acompanhar diferentes projetos ao longo do semestre.",
    summaryEs: "Más tiempo para desarrollar distintos proyectos a lo largo del semestre."
  },
  {
    id: "essential", name: "Essencial", category: "annual", priceCents: 59900, months: 12,
    tokens: 3000000, projects: null, advisors: 0, scope: "none",
    tagPt: "Seu ano científico", tagEs: "Tu año científico",
    summaryPt: "Para organizar sua produção científica ao longo de doze meses.",
    summaryEs: "Para organizar tu producción científica durante doce meses."
  },
  {
    id: "plus", name: "Plus", category: "annual", priceCents: 79900, months: 12,
    tokens: 6000000, projects: null, advisors: 1, scope: "project", featured: true,
    tagPt: "Para avançar mais", tagEs: "Para avanzar más",
    summaryPt: "Mais franquia de IA, com acompanhamento de um orientador por projeto.",
    summaryEs: "Más cuota de IA y acompañamiento de un tutor por proyecto."
  },
  {
    id: "premium", name: "Premium", category: "annual", priceCents: 99900, months: 12,
    tokens: 12000000, projects: null, advisors: 3, scope: "project",
    tagPt: "Mais possibilidades", tagEs: "Más posibilidades",
    summaryPt: "Maior franquia de IA e até três orientadores por projeto.",
    summaryEs: "Mayor cuota de IA y hasta tres tutores por proyecto."
  }
];

const byId = (id: string) => plans.find(plan => plan.id === id) || plans[0];

export default function PlanosPreview() {
  const { locale } = useLanguage();
  const es = locale === "es";
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState("evolucao");
  const [showDetails, setShowDetails] = useState(false);
  const filtered = useMemo(() => plans.filter(plan => filter === "all" || plan.category === filter), [filter]);
  const chosen = byId(selectedId);

  const currency = (cents: number) => new Intl.NumberFormat(es ? "es-BR" : "pt-BR", {
    style: "currency", currency: "BRL", minimumFractionDigits: 2
  }).format(cents / 100);
  const tokenLabel = (tokens: number) => {
    if (tokens === 500000) return es ? "500 mil tokens" : "500 mil tokens";
    const number = tokens / 1000000;
    return new Intl.NumberFormat(es ? "es" : "pt-BR", {maximumFractionDigits: 1}).format(number)
      + (es ? " millones de tokens" : " milhões de tokens");
  };
  const projectLabel = (plan: PreviewPlan) => plan.projects === null
    ? (es ? "Sin límite específico definido en el catálogo actual" : "Sem limite específico definido no catálogo atual")
    : plan.projects === 1
      ? (es ? "1 proyecto activo" : "1 projeto ativo")
      : (es ? "Hasta " + plan.projects + " proyectos activos" : "Até " + plan.projects + " projetos ativos");
  const advisorLabel = (plan: PreviewPlan) => plan.scope === "none"
    ? (es ? "Sin tutor incluido" : "Sem orientador incluído")
    : (es ? "Hasta " : "Até ") + plan.advisors
      + (plan.advisors === 1 ? (es ? " tutor " : " orientador ") : (es ? " tutores " : " orientadores "))
      + (plan.scope === "account" ? (es ? "por cuenta" : "por conta") : (es ? "por proyecto" : "por projeto"));
  const monthsLabel = (months: number) => months === 12
    ? (es ? "12 meses" : "12 meses")
    : String(months) + (es ? " meses" : " meses");

  function openPlan(id: string) {
    setSelectedId(id);
    setShowDetails(true);
    window.requestAnimationFrame(() => document.getElementById("explorar-plano")?.scrollIntoView({behavior:"smooth",block:"start"}));
  }
  const filterOptions: {key: Filter;pt:string;es:string}[] = [
    {key:"all",pt:"Todos os planos",es:"Todos los planes"},
    {key:"short",pt:"3 e 6 meses",es:"3 y 6 meses"},
    {key:"annual",pt:"12 meses",es:"12 meses"}
  ];
  const checks = (plan: PreviewPlan) => [
    tokenLabel(plan.tokens),
    projectLabel(plan),
    advisorLabel(plan)
  ];

  return (
    <div className={styles.root}>
      <div className={styles.topRibbon}>
        <span className={styles.draftDot} aria-hidden="true" />
        <strong>{es ? "Vista conceptual" : "Prévia conceitual"}</strong>
        <span className={styles.ribbonDivider} aria-hidden="true">/</span>
        <span>{es ? "Sin contratación ni cambios en las licencias" : "Sem contratação e sem alteração de licenças"}</span>
      </div>

      <div className={styles.page}>
        <div className={styles.microNav}>
          <span className={styles.microBrand}>ResearchHub <span> / {es ? "Planes" : "Planos"}</span></span>
          <div className={styles.microLinks}>
            <a href="#modalidades">{es ? "Modalidades" : "Modalidades"}</a>
            <a href="#comparativo">{es ? "Comparar" : "Comparar"}</a>
            <a href="#duvidas">{es ? "Dudas" : "Dúvidas"}</a>
          </div>
        </div>

        <header className={styles.hero}>
          <div className={styles.heroCopy}>
            <span className={styles.eyebrow}>{es ? "UNA INVESTIGACIÓN A TU RITMO" : "PESQUISA NO SEU RITMO"}</span>
            <h1>{es ? <>Tu investigación,<br/><em>tu recorrido.</em></> : <>Sua pesquisa,<br/><em>seu caminho.</em></>}</h1>
            <p>{es
              ? "Desde un proyecto puntual hasta un año completo de producción científica. Encuentra el tiempo y las herramientas que acompañen tu próxima etapa."
              : "De um projeto pontual a um ano inteiro de produção científica. Escolha o tempo e as ferramentas que acompanham a sua próxima etapa."}</p>
            <div className={styles.heroActions}>
              <a className={styles.primaryLink} href="#modalidades">{es ? "Explorar planes" : "Explorar planos"} <span aria-hidden="true">↗</span></a>
              <a className={styles.textLink} href="#comparativo">{es ? "Ver comparación" : "Comparar benefícios"} <span aria-hidden="true">↓</span></a>
            </div>
          </div>
          <aside className={styles.heroVisual} aria-label={es ? "Dos formas de planificar el acceso" : "Duas modalidades de acesso"}>
            <div className={styles.visualTop}>
              <span>RH / 06</span>
              <span>{es ? "UNA PLATAFORMA" : "UMA PLATAFORMA"}</span>
            </div>
            <div className={styles.orbit} aria-hidden="true">
              <div className={styles.orbitCore}>R</div>
              <span className={styles.orbitA} />
              <span className={styles.orbitB} />
              <span className={styles.orbitC} />
            </div>
            <div className={styles.visualBottom}>
              <div><strong>03</strong><span>{es ? "planes cortos" : "planos de curta duração"}</span></div>
              <div><strong>03</strong><span>{es ? "planes anuales" : "planos anuais"}</span></div>
            </div>
          </aside>
        </header>

        <div id="modalidades" className={styles.filterRow}>
          <div>
            <span className={styles.sectionEyebrow}>{es ? "ELIGE UNA MODALIDAD" : "ESCOLHA UMA MODALIDADE"}</span>
            <h2>{es ? "Un plan para cada etapa." : "Um plano para cada etapa."}</h2>
          </div>
          <div className={styles.segment} role="group" aria-label={es ? "Filtrar planes" : "Filtrar planos"}>
            {filterOptions.map(option => (
              <button key={option.key} type="button" className={filter === option.key ? styles.segmentActive : ""}
                aria-pressed={filter === option.key} onClick={() => setFilter(option.key)}>
                {es ? option.es : option.pt}
              </button>
            ))}
          </div>
        </div>

        {(filter === "all" || filter === "short") && <section aria-labelledby="short-title" className={styles.planSection}>
          <div className={styles.sectionHeader}>
            <div><span className={styles.sectionNumber}>01 / {es ? "ACCESO FLEXIBLE" : "ACESSO FLEXÍVEL"}</span>
              <h3 id="short-title">{es ? "Para tu proyecto o semestre." : "Para o seu projeto ou semestre."}</h3>
              <p>{es ? "Planes de 3 y 6 meses para desarrollar tus ideas con flexibilidad." : "Planos de 3 e 6 meses para desenvolver suas ideias com flexibilidade."}</p>
            </div>
            <span className={styles.sectionMark}>{es ? "CORTA DURACIÓN" : "CURTA DURAÇÃO"}</span>
          </div>
          <div className={styles.cards}>
            {plans.filter(plan => plan.category === "short").map(plan => (
              <PlanCard key={plan.id} plan={plan} es={es} currency={currency}
                monthsLabel={monthsLabel} checks={checks} onExplore={openPlan} />
            ))}
          </div>
          <p className={styles.inlineNote}>{es
            ? "Los tres planes permiten volver a contratar por el mismo precio. Un tutor por cuenta se comparte entre los proyectos activos."
            : "Os três planos permitem recontratação pelo mesmo preço. O orientador por conta acompanha os projetos ativos permitidos."}</p>
        </section>}

        {(filter === "all" || filter === "annual") && <section aria-labelledby="annual-title" className={styles.planSection}>
          <div className={styles.sectionHeader}>
            <div><span className={styles.sectionNumber}>02 / {es ? "ACCESO ANUAL" : "ACESSO ANUAL"}</span>
              <h3 id="annual-title">{es ? "Para tu recorrido científico." : "Para a sua jornada científica."}</h3>
              <p>{es ? "Más tiempo y una cuota de IA mayor para investigaciones durante todo el año." : "Mais tempo e uma franquia maior de IA para pesquisar ao longo de todo o ano."}</p>
            </div>
            <span className={styles.sectionMark}>{es ? "12 MESES" : "12 MESES"}</span>
          </div>
          <div className={styles.cards}>
            {plans.filter(plan => plan.category === "annual").map(plan => (
              <PlanCard key={plan.id} plan={plan} es={es} currency={currency}
                monthsLabel={monthsLabel} checks={checks} onExplore={openPlan} />
            ))}
          </div>
          <p className={styles.inlineNote}>{es
            ? "Los planes anuales conservan su estructura vigente. La cantidad de tutores, cuando corresponda, se define por proyecto."
            : "Os planos anuais preservam a estrutura atual. A quantidade de orientadores, quando disponível, é definida por projeto."}</p>
        </section>}

        <section id="explorar-plano" className={styles.exploreSection} aria-label={es ? "Detalle del plan seleccionado" : "Detalhes do plano selecionado"}>
          <div className={styles.exploreAccent} aria-hidden="true">RH</div>
          <div className={styles.exploreContent}>
            <span className={styles.sectionEyebrow}>{es ? "EXPLORA SIN COMPRAR" : "EXPLORE SEM CONTRATAR"}</span>
            <h3>{showDetails
              ? (es ? "Tu selección: " : "Sua seleção: ") + chosen.name
              : (es ? "Conoce los beneficios antes de elegir." : "Conheça os benefícios antes de escolher.")}</h3>
            <p>{es ? chosen.summaryEs : chosen.summaryPt}</p>
            <div className={styles.chosenHighlights}>
              <span>{currency(chosen.priceCents)} / {monthsLabel(chosen.months)}</span>
              <span>{tokenLabel(chosen.tokens)}</span>
              <span>{advisorLabel(chosen)}</span>
            </div>
            <p className={styles.exploreDisclaimer}>{es
              ? "Esta es una demostración visual. No crea cuentas, no contrata y no altera la licencia."
              : "Esta é uma demonstração visual. Não cria contas, não contrata e não altera licenças."}</p>
          </div>
          <div className={styles.exploreChoice}>
            <label htmlFor="preview-plan-choice">{es ? "Cambiar selección" : "Trocar seleção"}</label>
            <select id="preview-plan-choice" value={selectedId} onChange={event => {setSelectedId(event.target.value);setShowDetails(true);}}>
              {plans.map(plan => <option key={plan.id} value={plan.id}>{plan.name} — {monthsLabel(plan.months)}</option>)}
            </select>
          </div>
        </section>

        <section id="comparativo" className={styles.comparisonSection}>
          <div className={styles.comparisonHeading}>
            <div>
              <span className={styles.sectionEyebrow}>{es ? "CADA DETALLE IMPORTA" : "CADA DETALHE IMPORTA"}</span>
              <h2>{es ? "Compara con claridad." : "Compare com clareza."}</h2>
              <p>{es ? "Todos los precios son por el período completo, no cuotas mensuales." : "Os preços correspondem ao período completo, não a mensalidades."}</p>
            </div>
            <div className={styles.comparisonCount}>{String(filtered.length).padStart(2, "0")} <small>{es ? "planes" : "planos"}</small></div>
          </div>
          <div className={styles.comparisonScroll} tabIndex={0} aria-label={es ? "Tabla de comparación desplazable" : "Tabela comparativa com rolagem horizontal"}>
            <table className={styles.comparisonTable}>
              <caption className={styles.srOnly}>{es ? "Comparación de beneficios de ResearchHub" : "Comparação dos benefícios dos planos ResearchHub"}</caption>
              <thead><tr><th scope="col">{es ? "BENEFICIO" : "BENEFÍCIO"}</th>{filtered.map(plan => <th key={plan.id} scope="col">{plan.name}</th>)}</tr></thead>
              <tbody>
                <tr><th scope="row">{es ? "Inversión total" : "Investimento total"}</th>{filtered.map(p => <td key={p.id}><strong>{currency(p.priceCents)}</strong></td>)}</tr>
                <tr><th scope="row">{es ? "Vigencia" : "Vigência"}</th>{filtered.map(p => <td key={p.id}>{monthsLabel(p.months)}</td>)}</tr>
                <tr><th scope="row">{es ? "Cuota de IA" : "Franquia de IA"}</th>{filtered.map(p => <td key={p.id}>{tokenLabel(p.tokens)}</td>)}</tr>
                <tr><th scope="row">{es ? "Proyectos activos" : "Projetos ativos"}</th>{filtered.map(p => <td key={p.id}>{p.projects === null ? (es ? "Política actual" : "Política atual") : p.projects}</td>)}</tr>
                <tr><th scope="row">{es ? "Tutores" : "Orientadores"}</th>{filtered.map(p => <td key={p.id}>{advisorLabel(p)}</td>)}</tr>
                <tr><th scope="row">{es ? "Nueva contratación" : "Recontratação"}</th>{filtered.map(p => <td key={p.id}>{p.category === "short" ? (es ? "Mismo precio" : "Mesmo preço") : (es ? "Regla anual actual" : "Regra anual atual")}</td>)}</tr>
                <tr><th scope="row">{es ? "Investigación y organización" : "Pesquisa e organização"}</th>{filtered.map(p => <td key={p.id}>{es ? "Recursos de la plataforma*" : "Recursos da plataforma*"}</td>)}</tr>
              </tbody>
            </table>
          </div>
          <p className={styles.tableFootnote}>{es
            ? "*La inclusión de herramientas de IA y los límites de los nuevos planes están sujetos a la implementación y las pruebas. Los planes anuales mantienen su configuración vigente."
            : "*O acesso às ferramentas e os limites dos novos planos estão sujeitos à implementação e aos testes. Os planos anuais preservam sua configuração vigente."}</p>
        </section>

        <section id="duvidas" className={styles.faqSection}>
          <div className={styles.faqIntro}>
            <span className={styles.sectionEyebrow}>{es ? "PREGUNTAS FRECUENTES" : "DÚVIDAS FREQUENTES"}</span>
            <h2>{es ? "Todo más claro." : "Tudo mais claro."}</h2>
            <p>{es ? "Estas son las reglas previstas para la nueva experiencia." : "Estas são as regras propostas para a nova experiência."}</p>
          </div>
          <div className={styles.faqItems}>
            <details><summary>{es ? "¿Qué cambia entre tutor por cuenta y por proyecto?" : "Qual a diferença entre orientador por conta e por projeto?"}</summary>
              <p>{es ? "En Evolução y Jornada, un tutor se vincula a la cuenta y puede acompañar sus proyectos activos autorizados. En Plus y Premium, los tutores se asignan por proyecto."
                : "Em Evolução e Jornada, um orientador é vinculado à conta e pode acompanhar os projetos ativos autorizados. Em Plus e Premium, os orientadores são definidos por projeto."}</p></details>
            <details><summary>{es ? "¿Puedo volver a contratar Foco, Evolução o Jornada?" : "Posso recontratar Foco, Evolução ou Jornada?"}</summary>
              <p>{es ? "Sí. La propuesta mantiene exactamente el mismo precio en cada nueva contratación de estos tres planes, sin renovación automática."
                : "Sim. A proposta mantém exatamente o mesmo preço em cada nova contratação desses três planos, sem renovação automática."}</p></details>
            <details><summary>{es ? "¿Los tokens son mensuales?" : "Os tokens são mensais?"}</summary>
              <p>{es ? "No. Cada plan concede una cuota total para el período contratado, que se consume de acuerdo con las operaciones de IA."
                : "Não. Cada plano concede uma franquia total para o período contratado, consumida conforme as operações de IA."}</p></details>
            <details><summary>{es ? "¿Qué sucede con mis proyectos al terminar el plan?" : "O que acontece com meus projetos quando o plano vence?"}</summary>
              <p>{es ? "La propuesta es preservar los proyectos y su contenido. El acceso a las funciones pagas dependerá de una nueva licencia válida."
                : "A proposta é preservar os projetos e seus conteúdos. O acesso aos recursos pagos dependerá de uma nova licença válida."}</p></details>
            <details><summary>{es ? "¿Puedo contratar desde esta página?" : "Já posso contratar por esta página?"}</summary>
              <p>{es ? "No. Esta página es exclusivamente una vista conceptual y no procesa pagos ni altera cuentas."
                : "Não. Esta página é exclusivamente uma prévia conceitual e não processa pagamentos nem altera contas."}</p></details>
          </div>
        </section>

        <footer className={styles.previewFooter}>
          <div><span className={styles.sectionEyebrow}>{es ? "VERSIÓN PARA REVISIÓN" : "VERSÃO PARA AVALIAÇÃO"}</span>
            <h2>{es ? "Tu investigación merece tiempo y dirección." : "Sua pesquisa merece tempo e direção."}</h2>
            <p>{es ? "Compara esta propuesta con la página actual. No hay ventas habilitadas aquí."
              : "Compare esta proposta com a página atual. Não há vendas habilitadas aqui."}</p></div>
          <Link href="/planos" className={styles.outlineLink}>{es ? "Ver página actual de planes" : "Ver página atual de planos"} <span aria-hidden="true">↗</span></Link>
        </footer>
      </div>
    </div>
  );
}

function PlanCard({plan,es,currency,monthsLabel,checks,onExplore}: {
  plan:PreviewPlan;es:boolean;currency:(cents:number)=>string;
  monthsLabel:(months:number)=>string;
  checks:(plan:PreviewPlan)=>string[];
  onExplore:(id:string)=>void;
}) {
  return <article className={[styles.card,plan.featured?styles.cardFeatured:""].filter(Boolean).join(" ")}>
    <div className={styles.cardTop}>
      <div className={styles.planSymbol} aria-hidden="true">{plan.category==="short"?"0":"1"}{plan.id==="foco"||plan.id==="essential"?"1":plan.id==="evolucao"||plan.id==="plus"?"2":"3"}</div>
      <span className={styles.cardTag}>{es ? plan.tagEs : plan.tagPt}</span>
    </div>
    <h4>{plan.name}</h4>
    <p className={styles.cardSummary}>{es ? plan.summaryEs : plan.summaryPt}</p>
    <div className={styles.cardPrice}>{currency(plan.priceCents)}</div>
    <p className={styles.cardPeriod}>{es ? "por " : "por "}{monthsLabel(plan.months)} <span>· {es ? "pago único" : "pagamento único"}</span></p>
    <div className={styles.cardRule} />
    <ul className={styles.cardFeatures}>
      {checks(plan).map(line=><li key={line}><span className={styles.check} aria-hidden="true">✓</span>{line}</li>)}
    </ul>
    <button type="button" className={styles.cardAction} onClick={()=>onExplore(plan.id)}>
      {es ? "Explorar beneficios" : "Explorar benefícios"} <span aria-hidden="true">↗</span>
    </button>
    <p className={styles.cardDisclaimer}>{es ? "Vista previa — sin compra" : "Prévia — sem compra"}</p>
  </article>;
}
