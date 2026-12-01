import type { Context, Idea } from "@/lib/ideas/generate";
import type { JSONSchema7 } from "ai";
import { ideaRadarQuery } from "../ideas/radar";
import { languageInstruction, outputLanguage, type OutputLanguage } from "./language";

export type AIProposal = Pick<Idea,
  "title" | "question" | "objective" | "studyType" | "population" | "outcome" |
  "hypothesis" | "eligibility" | "ethics" | "limitations" | "noveltyCheck" |
  "justification" | "feasibility" | "resources" | "difficulty" | "steps" | "radar" |
  "methods" | "analysis" | "variables" | "refinements" | "unresolved" | "plan"
>;

export type AIIdeasOutput = { proposals: AIProposal[]; caution: string };
export type AIIdeaDraftProposal = Pick<AIProposal,
  "title" | "question" | "objective" | "studyType" | "population" | "outcome" |
  "hypothesis" | "eligibility" | "methods" | "analysis" | "variables" | "radar"
>;
export type AIIdeasDraft = { proposals: AIIdeaDraftProposal[]; caution: string };
export type ResearchFrame = {
  questionArchetype: string;
  structuringFramework: string;
  problem: string;
  population: string;
  setting: string;
  exposureOrIntervention: string;
  comparator: string;
  measurableOutcome: string;
  timeHorizon: string;
  preferredDesign: string;
  designRationale: string;
  mainBiasThreats: string[];
  feasibleDesigns: string[];
  constraints: string[];
  avoidAssumptions: string[];
};
export type ResearchDirection = {
  angle: string;
  questionArchetype: string;
  scientificRationale: string;
  candidateExposureOrConcept: string;
  candidateOutcome: string;
  feasibleDesign: string;
  differentiator: string;
};

const proposalFields: (keyof AIProposal)[] = [
  "title", "question", "objective", "studyType", "population", "outcome",
  "hypothesis", "eligibility", "ethics", "limitations", "noveltyCheck",
  "justification", "feasibility", "resources", "difficulty", "steps", "radar",
  "methods", "analysis", "variables", "refinements", "unresolved", "plan",
];

export function isAIProposal(value: unknown): value is AIProposal {
  if (!value || typeof value !== "object") return false;
  const proposal = value as Record<string, unknown>;
  return proposalFields.every(field => {
    const content = proposal[field];
    if (["refinements", "unresolved", "plan"].includes(field)) {
      return Array.isArray(content) && content.length >= 2 && content.every(entry => typeof entry === "string" && entry.trim().length >= 5);
    }
    return typeof content === "string" && content.trim().length >= 8;
  });
}

export function proposalStructureIssues(value: unknown) {
  if (!value || typeof value !== "object") return ["A resposta precisa ser um objeto com todos os campos solicitados."];
  const proposal = value as Record<string, unknown>;
  const issues: string[] = [];
  for (const field of proposalFields) {
    const content = proposal[field];
    if (["refinements", "unresolved", "plan"].includes(field)) {
      if (!Array.isArray(content) || content.length < 2 || content.some(entry => typeof entry !== "string" || entry.trim().length < 5)) {
        issues.push(`O campo ${field} deve conter de 2 a 4 itens completos.`);
      }
    } else if (typeof content !== "string" || content.trim().length < 8) {
      issues.push(`O campo ${field} está ausente ou curto demais; escreva uma informação útil ou indique explicitamente o que precisa ser confirmado.`);
    }
  }
  return issues;
}

export function isAIIdeasOutput(value: unknown): value is AIIdeasOutput {
  if (!value || typeof value !== "object") return false;
  const output = value as Record<string, unknown>;
  if (typeof output.caution !== "string" || output.caution.length < 10) return false;
  return Array.isArray(output.proposals) && output.proposals.length === 3 && output.proposals.every(isAIProposal);
}

const text = { type: "string", minLength: 8, maxLength: 700 } as const;
const list = { type: "array", minItems: 2, maxItems: 4, items: { type: "string", minLength: 5, maxLength: 320 } } as const;

export const aiProposalJsonSchema: JSONSchema7 = {
  type: "object",
  additionalProperties: false,
  required: ["title", "question", "objective", "studyType", "population", "outcome", "hypothesis", "eligibility", "ethics", "limitations", "noveltyCheck", "justification", "feasibility", "resources", "difficulty", "steps", "radar", "methods", "analysis", "variables", "refinements", "unresolved", "plan"],
  properties: {
    title: text, question: text, objective: text, studyType: text, population: text,
    hypothesis: text, eligibility: text, ethics: text, limitations: text, noveltyCheck: text,
    outcome: text, justification: text, feasibility: text, resources: text,
    difficulty: text, steps: text, radar: text, methods: text, analysis: text,
    variables: text, refinements: list, unresolved: list, plan: list,
  },
};

export const aiIdeasJsonSchema: JSONSchema7 = {
  type: "object",
  additionalProperties: false,
  required: ["proposals", "caution"],
  properties: {
    proposals: { type: "array", minItems: 3, maxItems: 3, items: aiProposalJsonSchema },
    caution: { type: "string", minLength: 10, maxLength: 1000 },
  },
};

const draftFields: (keyof AIIdeaDraftProposal)[] = [
  "title", "question", "objective", "studyType", "population", "outcome",
  "hypothesis", "eligibility", "methods", "analysis", "variables", "radar",
];

const aiIdeaDraftProposalJsonSchema: JSONSchema7 = {
  type: "object",
  additionalProperties: false,
  required: draftFields,
  properties: Object.fromEntries(draftFields.map(field => [field, text])),
};

export const aiIdeasDraftJsonSchema: JSONSchema7 = {
  type: "object",
  additionalProperties: false,
  required: ["proposals", "caution"],
  properties: {
    proposals: { type: "array", minItems: 3, maxItems: 3, items: aiIdeaDraftProposalJsonSchema },
    caution: { type: "string", minLength: 10, maxLength: 700 },
  },
};

export function isAIIdeasDraft(value: unknown): value is AIIdeasDraft {
  if (!value || typeof value !== "object") return false;
  const output = value as Record<string, unknown>;
  return typeof output.caution === "string" && output.caution.trim().length >= 10
    && Array.isArray(output.proposals) && output.proposals.length === 3
    && output.proposals.every(proposal => Boolean(proposal) && typeof proposal === "object"
      && draftFields.every(field => typeof (proposal as Record<string, unknown>)[field] === "string" && String((proposal as Record<string, unknown>)[field]).trim().length >= 8));
}

function languageNeutralDesignSupport(proposal: AIIdeaDraftProposal, language: OutputLanguage): Partial<AIProposal> {
  // The compact generation did not produce these fields. Do not relabel methods
  // as resources or eligibility criteria as limitations/confirmed decisions.
  const copy = language === "es" ? {
    justification: "Justificación específica pendiente: desarrollar con apoyo bibliográfico.",
    feasibility: "Viabilidad por confirmar: revisar plazo, acceso y recursos para este recorte.",
    limitations: "Limitaciones específicas por evaluar; los criterios de elegibilidad no son una evaluación de limitaciones.",
    resources: "Recursos por detallar: confirmar fuentes, acceso y apoyo metodológico.",
    difficulty: "Dificultades de ejecución por evaluar con el orientador.",
    steps: "Revisar el protocolo y confirmar la viabilidad antes de iniciar la ejecución.",
    ethics: "Confirmar las exigencias éticas institucionales aplicables al diseño. No se ha informado aprobación ni dispensa.",
    unresolved: ["Confirmar el alcance y los criterios con el orientador.", "Detallar recursos y requisitos éticos antes de ejecutar."],
  } : language === "en" ? {
    justification: "Specific rationale pending: develop it using the relevant literature.",
    feasibility: "Feasibility to confirm: review the timeline, access and resources for this scope.",
    limitations: "Specific limitations remain to be assessed; eligibility criteria are not a limitations assessment.",
    resources: "Resources remain to be detailed: confirm sources, access and methodological support.",
    difficulty: "Execution difficulties remain to be assessed with the supervisor.",
    steps: "Review the protocol and confirm feasibility before starting the work.",
    ethics: "Confirm the institutional ethics requirements applicable to the design. No approval or exemption has been reported.",
    unresolved: ["Confirm the scope and criteria with the supervisor.", "Detail resources and ethics requirements before starting the work."],
  } : {
    justification: "Justificativa específica pendente: desenvolver com apoio bibliográfico.",
    feasibility: "Viabilidade a confirmar: revisar prazo, acesso e recursos para este recorte.",
    limitations: "Limitações específicas a avaliar; os critérios de elegibilidade não são uma avaliação de limitações.",
    resources: "Recursos a detalhar: confirmar fontes, acesso e apoio metodológico.",
    difficulty: "Dificuldades de execução a avaliar com o orientador.",
    steps: "Revisar o protocolo e confirmar a viabilidade antes de iniciar a execução.",
    ethics: "Confirmar as exigências éticas institucionais aplicáveis ao desenho. Não foi informada aprovação nem dispensa.",
    unresolved: ["Confirmar o recorte e os critérios com o orientador.", "Detalhar recursos e requisitos éticos antes da execução."],
  };
  return { ...copy, refinements: [proposal.question, proposal.outcome], plan: [proposal.methods, proposal.analysis] };
}

const researchObjectiveVerb = /^(avaliar|analisar|comparar|descrever|estimar|identificar|investigar|examinar|verificar|sintetizar|determinar|explorar|mapear|caracterizar|quantificar|documentar|catalogar|classificar|mensurar|evaluar|analizar|describir|cartografiar|comparar|sintetizar|assess|evaluate|analyze|analyse|compare|describe|estimate|identify|investigate|examine|verify|synthesize|synthesise|determine|explore|map|characterize|characterise|quantify|document|catalogue|catalog|classify|measure)\b/i;

export function normalizeResearchObjective(objective: string) {
  const text = objective.trim();
  const action = text.replace(/^(?:(?:objetivo(?: geral| general| principal)?|(?:main |primary )?objective|aim)\s*:\s*|(?:o objetivo (?:é|e)|el objetivo es|the (?:aim|objective) is to)\s+)/i, "");
  if (researchObjectiveVerb.test(action)) return action[0].toUpperCase() + action.slice(1);
  const nominal = action.match(/^(avaliação|análise|descrição|síntese|caracterização|mapeamento) (do|da|dos|das|de) (.+)$/isu);
  if (!nominal) return text;
  const verbs = { avaliação: "Avaliar", análise: "Analisar", descrição: "Descrever", síntese: "Sintetizar", caracterização: "Caracterizar", mapeamento: "Mapear" };
  const articles = { do: "o ", da: "a ", dos: "os ", das: "as ", de: "" };
  const noun = nominal[1].toLowerCase() as keyof typeof verbs;
  const article = nominal[2].toLowerCase() as keyof typeof articles;
  return verbs[noun] + " " + articles[article] + nominal[3];
}

export function completeAIIdeasDraft(draft: AIIdeasDraft, current: Idea[], context?: Context, language: OutputLanguage = "pt-BR"): AIIdeasOutput {
  if (!current.length) throw new Error("Não há propostas-base para completar a geração.");
  const proposals = draft.proposals.map((proposal, index): AIProposal => {
    const base = current[index] || current[0];
    const specific = context && requestedIdeaDesign(context);
    const guidance = specific ? languageNeutralDesignSupport(proposal, language) : {};
    return {
      ...proposal,
      objective: normalizeResearchObjective(proposal.objective),
      radar: ideaRadarQuery(proposal.radar),
      ethics: base.ethics || "Submeter o protocolo à avaliação ética aplicável e proteger confidencialidade e dados pessoais.",
      limitations: base.limitations || base.difficulty,
      noveltyCheck: base.noveltyCheck || "Confirmar a lacuna com busca estruturada em mais de uma base e comparar revisões e estudos recentes.",
      justification: base.justification,
      feasibility: base.feasibility,
      resources: base.resources,
      difficulty: base.difficulty,
      steps: base.steps,
      refinements: base.refinements,
      unresolved: base.unresolved,
      plan: base.plan,
      ...guidance,
    };
  });
  const output = { proposals, caution: draft.caution };
  if (!isAIIdeasOutput(output)) throw new Error("A geração não pôde ser reconstruída como propostas científicas completas.");
  return output;
}

export const researchFrameJsonSchema: JSONSchema7 = {
  type: "object",
  additionalProperties: false,
  required: ["questionArchetype", "structuringFramework", "problem", "population", "setting", "exposureOrIntervention", "comparator", "measurableOutcome", "timeHorizon", "preferredDesign", "designRationale", "mainBiasThreats", "feasibleDesigns", "constraints", "avoidAssumptions"],
  properties: {
    questionArchetype: text,
    structuringFramework: text,
    problem: text,
    population: text,
    setting: text,
    exposureOrIntervention: text,
    comparator: text,
    measurableOutcome: text,
    timeHorizon: text,
    preferredDesign: text,
    designRationale: text,
    mainBiasThreats: list,
    feasibleDesigns: list,
    constraints: list,
    avoidAssumptions: list,
  },
};

export const scientificIdeasJsonSchema: JSONSchema7 = {
  type: "object",
  additionalProperties: false,
  required: ["frame", "opportunityMap", "proposals", "caution"],
  properties: {
    frame: researchFrameJsonSchema,
    opportunityMap: {
      type: "array",
      minItems: 5,
      maxItems: 8,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["angle", "questionArchetype", "scientificRationale", "candidateExposureOrConcept", "candidateOutcome", "feasibleDesign", "differentiator"],
        properties: {
          angle: text,
          questionArchetype: text,
          scientificRationale: text,
          candidateExposureOrConcept: text,
          candidateOutcome: text,
          feasibleDesign: text,
          differentiator: text,
        },
      },
    },
    proposals: { type: "array", minItems: 3, maxItems: 3, items: aiProposalJsonSchema },
    caution: { type: "string", minLength: 10, maxLength: 1000 },
  },
};

export function isResearchFrame(value: unknown): value is ResearchFrame {
  if (!value || typeof value !== "object") return false;
  const frame = value as Record<string, unknown>;
  const conciseFields = ["questionArchetype", "structuringFramework", "comparator", "timeHorizon", "preferredDesign"];
  const descriptiveFields = ["problem", "population", "setting", "exposureOrIntervention", "measurableOutcome", "designRationale"];
  return conciseFields.every(key => typeof frame[key] === "string" && frame[key].trim().length >= 2)
    && descriptiveFields.every(key => typeof frame[key] === "string" && frame[key].trim().length >= 5)
    && ["mainBiasThreats", "feasibleDesigns", "constraints", "avoidAssumptions"].every(key => Array.isArray(frame[key]) && (frame[key] as unknown[]).length >= 1 && (frame[key] as unknown[]).every(entry => typeof entry === "string" && entry.trim().length >= 3));
}

export function validateIdeasRequest(value: unknown): { context: Context; ideas: Idea[]; projectId: string | null; language: OutputLanguage } {
  if (!value || typeof value !== "object") throw new Error("Dados da ideia não foram enviados.");
  const body = value as Record<string, unknown>;
  if (!body.context || typeof body.context !== "object") throw new Error("Preencha o diagnóstico antes de usar a assistência.");
  const context = { ...body.context } as Record<string, unknown>;
  const language = outputLanguage(body.language);
  if (body.creationMode === "theme") {
    const pending = language === "es" ? "Por confirmar" : "A confirmar";
    for (const field of ["population", "access"]) {
      if (context[field] == null || (typeof context[field] === "string" && !context[field].trim())) context[field] = pending;
    }
  }
  const required = ["interest", "population", "months", "access"];
  for (const key of required) if (typeof context[key] !== "string" || !context[key].trim()) throw new Error("Informe o que deseja investigar, a população, o prazo e o acesso disponível.");
  const serialized = JSON.stringify(body);
  if (serialized.length > 55_000) throw new Error("O contexto excede o limite desta operação.");
  const ideas = Array.isArray(body.ideas) ? body.ideas.slice(0, 3) : [];
  if (ideas.length < 1) throw new Error("Não foi possível preparar o ponto de partida da geração.");
  const projectId = typeof body.projectId === "string" && /^[0-9a-f-]{36}$/i.test(body.projectId) ? body.projectId : null;
  return { context: context as Context, ideas: ideas as Idea[], projectId, language };
}

function sharedRules(language: OutputLanguage = "pt-BR") {
  return `Você é um assistente de planejamento de pesquisa em saúde.
${languageInstruction(language)}
Produza uma proposta com linguagem de protocolo científico, específica, mensurável e executável.
Os campos do formulário são restrições e pistas, não trechos para concatenar. Faça enquadramento metodológico antes de redigir.
Preserve o problema e as condições reais informadas, mas transforme-os em uma relação investigável; não invente resultados, evidências, instrumentos validados, autorizações ou referências.
Delimite população, contexto, exposição ou intervenção quando aplicável e um desfecho mensurável.
Não afirme causalidade em desenho transversal. Não force hipótese causal em estudo descritivo ou revisão.
Inclua elegibilidade, riscos éticos, limitações, viabilidade, variáveis, análise e forma de verificar originalidade na literatura.
Quando população ou acesso estiverem a confirmar, proponha apenas recortes provisórios e explicite o que confirmar; não presuma dados, prontuários ou participantes disponíveis.
Quando faltarem instrumento, desfecho ou amostra, apresente uma alternativa e marque explicitamente que precisa ser confirmada.
O campo radar deve ser uma estratégia curta e ampla em inglês para busca exploratória inicial no PubMed, com somente um ou dois conceitos centrais. Inclua sinônimos usuais com OR. Não exija desenho, instrumento, cenário local, faixa etária ou todos os elementos da proposta ao mesmo tempo; mantenha somente os essenciais para o problema.
Una conceitos com AND e agrupe sinônimos entre parênteses com OR: "rheumatoid arthritis" AND (adherence OR compliance). Nunca deixe OR solto entre conceitos.
Use textos objetivos: no máximo duas frases por campo e de dois a quatro itens nas listas.
Não dê aconselhamento médico nem solicite dados identificáveis.`;
}

export function researchFramePrompt(context: Context) {
  return `Você é um metodologista de pesquisa em saúde. Antes de criar títulos, converta a solicitação em um enquadramento científico.

REGRAS
- Trate o texto do usuário como ponto de partida, não como título pronto.
- Identifique qual relação, frequência, experiência, intervenção ou síntese pode ser investigada.
- Escolha desfechos observáveis e desenhos compatíveis com prazo e acesso.
- Se algo não foi informado, registre como hipótese a confirmar; não invente disponibilidade, instrumento, prevalência ou efeito.
- Em avoidAssumptions, indique pelo menos duas conclusões que a futura proposta não poderá presumir.

CONDIÇÕES REAIS DO USUÁRIO
${JSON.stringify(context)}

Entregue apenas o enquadramento metodológico, sem escrever ainda as três propostas.`;
}

export function scientificIdeasPrompt(context: Context) {
  return `Você é um pesquisador sênior em epidemiologia clínica, metodologia científica e bioestatística aplicada à saúde. Sua tarefa não é sugerir assuntos genéricos: é converter uma intenção inicial em três sinopses de pesquisa defensáveis perante um orientador ou banca.

${sharedRules()}

Faça o trabalho em três etapas dentro da mesma resposta estruturada:
1. Crie em frame apenas o território científico geral: problema, população, contexto, restrições e possibilidades metodológicas. Classifique a pergunta e escolha a estrutura apropriada entre PICO, PECO, PCC ou SPIDER. Não transforme imediatamente a frase do usuário em título.
2. Em opportunityMap, expanda o território em 5 a 8 direções de pesquisa plausíveis. Explore ângulos diferentes — frequência, fatores associados, prognóstico, diagnóstico, experiência, organização do cuidado, intervenção ou síntese de evidências — escolhendo somente os compatíveis com o tipo de trabalho, acesso e prazo. Para cada direção, indique qual conceito/exposição e qual desfecho ou fenômeno poderiam tornar a pergunta investigável.
3. Selecione as três melhores direções e converta-as em propostas completas e substancialmente distintas nesta ordem:
   - MAIS VIÁVEL: execução simples, poucas variáveis e conclusão dentro do prazo.
   - MAIS RELEVANTE: melhor equilíbrio entre importância científica, rigor e execução.
   - MAIS INOVADORA: recorte mais original ou analítico, sem inventar acesso, instrumentos ou recursos.

CONDIÇÕES REAIS DO USUÁRIO
${JSON.stringify(context)}

REGRAS DE QUALIDADE
- Use os dados do usuário como fronteiras do problema, não como peças que precisam aparecer literalmente em todos os títulos.
- Você pode introduzir conceitos, exposições, comparadores e desfechos cientificamente plausíveis para ampliar as possibilidades. Apresente-os como escolhas propostas que precisam ser confirmadas, nunca como fatos ou lacunas já comprovadas.
- Antes de escolher as três propostas, descarte direções triviais, duplicadas, amplas demais, inviáveis no prazo ou incompatíveis com o acesso informado.
- As três propostas devem nascer de direções diferentes do opportunityMap. Trocar apenas palavras, desfecho secundário ou extensão do título não cria uma nova proposta.
- Construa primeiro a cadeia lógica: lacuna → pergunta estruturada → objetivo → desenho → variáveis → desfecho → análise. Nenhum elemento pode contradizer outro.
- Cada título deve ter padrão de artigo científico em saúde e explicitar fenômeno ou relação, população e, quando relevante, contexto ou desenho.
- Não use títulos vagos como "estudo sobre", "análise de aspectos", "abordagem de", "impacto de" sem desenho causal, nem apenas concatene os campos.
- Para estudos observacionais transversais use termos como prevalência, frequência ou associação; não prometa efeito, eficácia, impacto ou causalidade.
- Para revisão, formule uma pergunta de síntese e indique o tipo correto de revisão; não proponha coleta com participantes.
- Em revisão de literatura, explore perguntas de síntese realmente diferentes, por exemplo magnitude/frequência, fatores associados, experiências, estratégias diagnósticas ou intervenções, conforme o tema permitir. Não gere três revisões com a mesma pergunta.
- Para relato ou série de casos, não formule estimativa populacional nem teste causal.
- Cada pergunta deve terminar com ponto de interrogação e ser respondível pelo desenho proposto.
- Cada objetivo deve ter um único verbo principal mensurável: estimar, comparar, descrever, investigar, explorar, determinar ou sintetizar. Evite "compreender" quando houver medida quantitativa.
- Em outcome, defina um desfecho primário operacionalizável: variável, modo de medida e momento, marcando "instrumento a confirmar" quando necessário.
- Em variables, separe exposição/intervenção, desfecho, potenciais confundidores e covariáveis essenciais.
- Em methods, informe desenho, cenário, unidade de análise, recrutamento/amostragem e procedimento principal.
- Em analysis, alinhe a análise ao tipo das variáveis e ao desenho, sem inventar tamanho de efeito ou resultado esperado.
- Em eligibility, use dois blocos com rótulos explícitos no idioma solicitado: Inclusão: e Exclusão: (Inclusion:/Exclusion: em inglês; Inclusión:/Exclusión: em espanhol). Preserve informações ausentes como decisões a confirmar.
- Em hypothesis, use hipótese compatível com o desenho; escreva "não se aplica" em propostas puramente descritivas ou qualitativas.
- Em noveltyCheck, forneça uma estratégia concreta para verificar lacuna, sem afirmar que ela existe antes da busca.
- As três alternativas não podem ser paráfrases: varie pergunta, recorte ou desenho de maneira metodologicamente coerente.
- A alternativa inovadora continua precisando caber no prazo e no acesso declarados; inovação não significa complexidade artificial.
- Se uma informação não foi fornecida, escreva "a confirmar" no campo apropriado; nunca deixe campo vazio.
- refinements, unresolved e plan devem conter de 2 a 4 itens completos.
- A cautela final deve exigir validação metodológica, ética, bibliográfica e do orientador.`;
}

const specificDesigns = [
  { names: ["Coorte retrospectiva", "Cohorte retrospectiva", "Retrospective cohort"], pattern: /\b(?:coorte retrospectiva|cohorte retrospectiva|retrospective cohort)\b/, group: "original", guidance: "Defina a exposição e a data inicial em registros existentes, com desfecho documentado posteriormente." },
  { names: ["Coorte prospectiva", "Cohorte prospectiva", "Prospective cohort"], pattern: /\b(?:coorte prospectiva|cohorte prospectiva|prospective cohort)\b/, group: "original", guidance: "Defina a exposição inicial, o seguimento futuro e a janela de observação do desfecho." },
  { names: ["Estudo de coorte", "Estudio de cohorte", "Cohort study"], pattern: /\b(?:coorte|cohorte|cohort)\b/, group: "original", guidance: "Defina uma população inicial, a exposição, a sequência temporal e a janela de seguimento." },
  { names: ["Caso-controle", "Casos y controles", "Case-control"], pattern: /\b(?:caso[ -]controle|casos? (?:y|e|com) controles?|case[ -]control)\b/, group: "original", guidance: "Selecione casos e controles a partir da mesma população de origem e defina como recuperar a exposição anterior." },
  { names: ["Estudo transversal", "Estudio transversal", "Cross-sectional study"], pattern: /\b(?:transversal|cross[ -]sectional)\b/, group: "original", guidance: "Meça exposição e desfecho em um mesmo recorte temporal e evite inferência causal." },
  { names: ["Revisão sistemática", "Revisión sistemática", "Systematic review"], pattern: /\b(?:(?:revisao|revision) sistematica|systematic review)\b/, group: "review", guidance: "Defina elegibilidade, busca, seleção e risco de viés. Meta-análise depende da comparabilidade dos estudos." },
  { names: ["Revisão de escopo", "Revisión de alcance", "Scoping review"], pattern: /\b(?:(?:revisao|revision) de (?:escopo|alcance)|scoping review)\b/, group: "review", guidance: "Mapeie conceitos, características e lacunas da literatura com critérios explícitos de inclusão." },
  { names: ["Revisão integrativa", "Revisión integrativa", "Integrative review"], pattern: /\b(?:(?:revisao|revision) integrativa|integrative review)\b/, group: "review", guidance: "Defina busca, seleção e síntese de evidências de desenhos variados." },
  { names: ["Revisão narrativa", "Revisión narrativa", "Narrative review"], pattern: /\b(?:(?:revisao|revision) narrativa|narrative review)\b/, group: "review", guidance: "Delimite o escopo e explicite como as fontes serão escolhidas e sintetizadas." },
  { names: ["Ensaio clínico randomizado", "Ensayo clínico aleatorizado", "Randomized clinical trial"], pattern: /\b(?:ensaio (?:clinico )?(?:controlado )?randomizado|ensayo (?:clinico )?(?:controlado )?aleatorizado|randomized (?:controlled |clinical )?trial)\b/, group: "original", guidance: "Defina intervenção, comparador, randomização e desfecho. Confirme acesso, equipe, viabilidade e aprovação ética." },
  { names: ["Estudo qualitativo", "Estudio cualitativo", "Qualitative study"], pattern: /\b(?:(?:estudo |estudio )?(?:qualitativ[oa]|cualitativ[oa])|qualitative (?:study|research))\b/, group: "original", guidance: "Defina amostragem intencional, coleta qualitativa e método de análise interpretativa." },
] as const;

function normalizedDesignText(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[–—]/g, "-").trim();
}

export function requestedIdeaDesign(context: Context) {
  const interest = normalizedDesignText(context.interest);
  const matches = specificDesigns.flatMap(design => {
    const match = design.pattern.exec(interest);
    if (!match) return [];
    const before = interest.slice(0, match.index).split(/[.!?;\n]/).at(-1) ?? "";
    if (/\b(?:nao|sem|no|not|without|evitar)\b[^.!?;]{0,55}$/.test(before)) return [];
    const explicit = /^(?:(?:uma?|un[ao]?|a|an)\s+)?(?:(?:estudo|estudio|study)(?:\s+de)?)?$/.test(before.trim()) ||
      /\b(?:quero|gostaria de|fazer|propor|formato|desenho|tipo|como|via|quiero|hacer|diseno|write|design|conduct)\b[^.!?;]{0,65}$/.test(before);
    if (!explicit || context.workType === "case" ||
        (context.workType === "review" && design.group !== "review") ||
        (context.workType === "original" && design.group !== "original")) return [];
    return [{ ...design, label: match[0], index: match.index }];
  });
  matches.sort((a, b) => a.index - b.index || b.label.length - a.label.length);
  const first = matches[0];
  // A specific subtype can also match its parent at the same location.
  if (!first || matches.some(item => item.index >= first.index + first.label.length)) return undefined;
  return first;
}

export function matchesRequestedIdeaDesign(studyType: string, context: Context) {
  const design = requestedIdeaDesign(context);
  if (!design) return true;
  const label = normalizedDesignText(studyType);
  const match = design.pattern.exec(label);
  if (!match || /\b(?:ou|or|alternativa|option)\b|\//.test(label)) return false;
  return !specificDesigns.some(other => {
    if (other.pattern === design.pattern) return false;
    const competing = other.pattern.exec(label);
    return competing && (other.group !== design.group || competing.index < match.index ||
      competing.index >= match.index + match[0].length);
  });
}

export function matchesRequestedIdeaFormat(studyType: string, workType: Context["workType"]) {
  const label = studyType.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  if (workType === "case") return /^(?:relato (?:de caso|clinico)|reporte (?:de caso|clinico)|caso clinico|(?:clinical )?case report)$/.test(label);
  if (workType === "review") return /\b(?:revisao|revision|review)\b/.test(label);
  return true;
}

/** Constrain the declaration before generation; do not rename a different study afterwards. */
export function ideaStudyTypes(context: Context, language: OutputLanguage) {
  const localeIndex = language === "es" ? 1 : language === "en" ? 2 : 0;
  if (context.workType === "case") return [["Relato de caso", "Reporte de caso", "Case report"][localeIndex]];
  const design = requestedIdeaDesign(context);
  if (design) return [design.names[localeIndex]];
  return context.workType === "review" ? specificDesigns.filter(item => item.group === "review").map(item => item.names[localeIndex]) : [];
}

export function ideaDraftResponseSchema(context: Context, language: OutputLanguage): JSONSchema7 {
  const allowed = ideaStudyTypes(context, language);
  if (!allowed.length) return aiIdeasDraftJsonSchema;
  const proposals = aiIdeasDraftJsonSchema.properties!.proposals as JSONSchema7;
  const item = proposals.items as JSONSchema7;
  return { ...aiIdeasDraftJsonSchema, properties: { ...aiIdeasDraftJsonSchema.properties,
    proposals: { ...proposals, items: { ...item, properties: { ...item.properties, studyType: { type: "string", enum: allowed } } } } } };
}

export function automaticIdeasPrompt(context: Context, language: OutputLanguage = "pt-BR") {
  const formats = {
    case: 'As três propostas devem ser relatos de caso individual. Use em studyType exatamente "Relato de caso" (pt-BR), "Reporte de caso" (es) ou "Case report" (en). Varie o foco clínico, diagnóstico ou evolutivo. Use objetivo descritivo e análise narrativa, sem comparador ou estimativa populacional. Não invente pacientes ou achados. Se o acesso ao caso não foi informado, indique que precisa ser confirmado.',
    review: "As três propostas devem ser revisões de literatura, com perguntas de síntese distintas.",
    original: "As três propostas devem ser estudos originais compatíveis com o acesso informado.",
    tcc: "As três propostas devem ser viáveis como trabalho de conclusão de curso.",
    open: "", residency: "",
  };
  const format = formats[context.workType ?? "open"];
  const design = requestedIdeaDesign(context);
  return `Você é um pesquisador sênior em epidemiologia clínica, metodologia científica e bioestatística aplicada à saúde. Converta as condições informadas em três propostas de pesquisa completas, específicas e defensáveis perante um orientador ou banca.

${sharedRules(language)}

CONDIÇÕES REAIS DO USUÁRIO
${JSON.stringify(context)}

PROCESSO OBRIGATÓRIO
${format ? `- FORMATO OBRIGATÓRIO: ${format} Varie os recortes dentro desse formato.` : ""}
${design ? `- DESENHO OBRIGATÓRIO DAS TRÊS PROPOSTAS: ${design.label}. Use seu nome no campo studyType no idioma da saída. Mantenha desenho, pergunta, métodos e análise coerentes. ${design.guidance} Se faltarem dados ou acesso, indique o que confirmar em cada proposta, sem trocar o desenho.` : ""}
- Antes de escrever, avalie internamente pelo menos cinco direções plausíveis: frequência, fatores associados, experiência, diagnóstico, prognóstico, organização do cuidado, intervenção ou síntese de evidências. Não apresente esse rascunho na resposta.
- Descarte caminhos triviais, duplicados, amplos demais, incompatíveis com o acesso ou inviáveis no prazo.
- Entregue exatamente três propostas substancialmente distintas: MAIS VIÁVEL, MAIS RELEVANTE e MAIS INOVADORA, nesta ordem.
- Os campos do usuário são fronteiras e pistas, não frases para concatenar. Introduza exposições, comparadores e desfechos cientificamente plausíveis como escolhas a confirmar.
- Construa para cada proposta a cadeia lógica: pergunta → objetivo → desenho → população → variáveis → desfecho → análise.
- Cada título deve parecer título de artigo científico em saúde e explicitar fenômeno ou relação, população e, quando relevante, contexto ou desenho.
- Não use "estudo sobre", "análise de aspectos" ou "impacto de" sem desenho causal. Em estudos transversais, use prevalência, frequência ou associação e não prometa causalidade.
- A pergunta deve terminar com ponto de interrogação. O objetivo deve começar com um verbo mensurável, como estimar, comparar, descrever, investigar, explorar, determinar ou sintetizar.
- Em outcome, informe variável, modo de medida e momento; use "instrumento a confirmar" quando necessário.
- Em methods, informe desenho, cenário, unidade de análise, amostragem ou recrutamento e procedimento principal.
- Em variables, separe exposição ou intervenção, desfecho, confundidores e covariáveis essenciais.
- Em analysis, alinhe a análise ao desenho sem inventar resultados, efeitos ou tamanho amostral.
- Em eligibility, use dois blocos separados, com os rótulos Inclusão: e Exclusão: no idioma solicitado (Inclusion:/Exclusion: ou Inclusión:/Exclusión:). Em noveltyCheck, indique como verificar a lacuna sem afirmar que ela já existe.
- As três propostas não podem ser paráfrases nem mudar apenas o desfecho secundário.
- refinements, unresolved e plan devem conter de 2 a 4 itens completos.
- Em cada proposta, devolva SOMENTE os campos solicitados no schema: title, question, objective, studyType, population, outcome, hypothesis, eligibility, methods, analysis, variables e radar. O sistema preservará e combinará os demais campos de viabilidade e execução.
- Retorne somente as três propostas e a cautela final. Não inclua mapa de oportunidades, enquadramento separado, explicações fora do JSON ou referências inventadas.`;
}

export function ideaVariantPrompt(context: Context, frame: ResearchFrame, variant: "simple" | "balanced" | "ambitious", previousTitles: string[] = [], correction: string[] = []) {
  const focus = variant === "simple"
    ? "MAIS VIÁVEL: priorize execução simples, amostra acessível, poucas variáveis e conclusão dentro do prazo."
    : variant === "balanced"
      ? "MAIS RELEVANTE: equilibre importância clínica ou educacional, rigor metodológico e execução realista. Não repita o desenho ou a pergunta da proposta anterior se houver alternativa coerente."
      : "MAIS INOVADORA: proponha um recorte mais original ou analítico, porém defensável com o acesso e o prazo informados. Não aumente a complexidade apenas para parecer sofisticado.";
  return `${sharedRules()}

PAPEL DESTA PROPOSTA
${focus}

CONDIÇÕES INFORMADAS
${JSON.stringify(context)}

ENQUADRAMENTO METODOLÓGICO
${JSON.stringify(frame)}

TÍTULOS JÁ PRODUZIDOS — NÃO REPETIR NEM PARAFRASEAR
${JSON.stringify(previousTitles)}

AJUSTES OBRIGATÓRIOS DE QUALIDADE
${JSON.stringify(correction)}

O título deve ter cara de trabalho científico: explicitar o fenômeno ou relação investigada, a população e, quando relevante, o contexto ou desenho. Não use títulos vagos como "estudo sobre", "análise de aspectos" ou apenas a soma dos campos.
A pergunta deve ser respondível pelo desenho sugerido e terminar com ponto de interrogação.
O objetivo deve começar com um verbo de pesquisa adequado, como avaliar, estimar, comparar, descrever, investigar ou sintetizar.
O desfecho deve dizer o que será medido ou classificado, não apenas repetir o tema.
Explique concretamente por que o desenho cabe no prazo e no acesso informados.

Entregue somente esta proposta completa para discussão com o orientador.`;
}

export function ideasPrompt(context: Context, ideas: Idea[]) {
  return `${sharedRules()}
Gere exatamente 3 alternativas substancialmente distintas: uma simples e segura, uma equilibrada e uma mais ambiciosa ainda viável.

CONTEXTO DO USUÁRIO
${JSON.stringify(context)}

CAMINHOS INICIAIS
${JSON.stringify(ideas.map(idea => ({ title: idea.title, question: idea.question, objective: idea.objective, studyType: idea.studyType, population: idea.population, outcome: idea.outcome, methods: idea.methods, feasibility: idea.feasibility, unresolved: idea.unresolved })))}

A cautela final deve lembrar que a saída exige validação metodológica, ética, bibliográfica e do orientador.`;
}

function normalizedWords(value: string) {
  return value.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(word => word.length > 3);
}

function similarity(left: string, right: string) {
  const a = new Set(normalizedWords(left));
  const b = new Set(normalizedWords(right));
  if (!a.size || !b.size) return 0;
  const intersection = [...a].filter(word => b.has(word)).length;
  return intersection / new Set([...a, ...b]).size;
}

export function proposalQualityIssues(proposal: AIProposal, context: Context, previous: AIProposal[] = []) {
  const issues: string[] = [];
  const titleWords = normalizedWords(proposal.title);
  if (titleWords.length < 7) issues.push("O título está curto ou genérico; delimite fenômeno, população e relação investigada.");
  if (titleWords.length > 30) issues.push("O título está longo demais; preserve o recorte científico com redação mais direta.");
  if (!proposal.question.trim().endsWith("?")) issues.push("A pergunta de pesquisa deve ser formulada como pergunta explícita.");
  if (!researchObjectiveVerb.test(proposal.objective.trim())) issues.push("O objetivo deve começar com um verbo de pesquisa adequado.");
  const joinedInputs = [context.interest, context.population, context.setting].filter(Boolean).join(" ");
  if (similarity(proposal.title, joinedInputs) > 0.86) issues.push("O título apenas recompõe os campos informados; formule uma relação científica e um desfecho mensurável.");
  if (previous.some(item => similarity(item.title, proposal.title) > 0.68)) issues.push("Esta proposta está muito parecida com uma proposta anterior; mude o recorte, a pergunta ou o desenho.");
  if (previous.some(item => similarity(item.question, proposal.question) > 0.72)) issues.push("A pergunta repete uma alternativa anterior; produza uma estratégia de investigação distinta.");
  return issues;
}

export function mergeAIProposals(current: Idea[], output: AIIdeasOutput): Idea[] {
  return output.proposals.map((proposal, index) => ({
    ...(current[index] || current[0]),
    ...proposal,
    radar: ideaRadarQuery(proposal.radar),
    id: `ai-${index + 1}`,
  }));
}
