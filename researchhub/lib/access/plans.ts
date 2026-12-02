export const annualPlans = {
  essential: { name: "Essencial", annualCents: 59900, priceCents: 59900, months: 12, advisorsPerProject: 0, advisorsPerAccount: 0, activeProjects: null, dailyGenerations: 20, tokens: 3000000 },
  plus: { name: "Plus", annualCents: 79900, priceCents: 79900, months: 12, advisorsPerProject: 1, advisorsPerAccount: 0, activeProjects: null, dailyGenerations: null, tokens: 6000000 },
  premium: { name: "Premium", annualCents: 99900, priceCents: 99900, months: 12, advisorsPerProject: 3, advisorsPerAccount: 0, activeProjects: null, dailyGenerations: null, tokens: 12000000 },
} as const;
export const flexiblePlans = {
  foco: { name: "Foco", priceCents: 9999, months: 3, advisorsPerProject: 0, advisorsPerAccount: 0, activeProjects: 1, dailyGenerations: 20, tokens: 500000 },
  evolucao: { name: "Evolução", priceCents: 14999, months: 3, advisorsPerProject: 0, advisorsPerAccount: 1, activeProjects: 2, dailyGenerations: 20, tokens: 1000000 },
  jornada: { name: "Jornada", priceCents: 21999, months: 6, advisorsPerProject: 0, advisorsPerAccount: 1, activeProjects: 3, dailyGenerations: 20, tokens: 1500000 },
} as const;
export const plans = { ...flexiblePlans, ...annualPlans } as const;
export type AnnualPlanKey = keyof typeof annualPlans;
export type FlexiblePlanKey = keyof typeof flexiblePlans;
export function isFlexiblePlan(plan: string): plan is FlexiblePlanKey { return Object.hasOwn(flexiblePlans, plan); }
export function isAnnualPlan(plan: string): plan is AnnualPlanKey { return Object.hasOwn(annualPlans, plan); }

/** Money is rounded once, in cents. Purchased top-ups are never eligible. */
export function rehireDiscountCents(priceCents: number, baseAllowance: number, unusedBase: number) {
  if (![priceCents, baseAllowance, unusedBase].every(Number.isSafeInteger) || priceCents < 0 || baseAllowance <= 0 || unusedBase < 0 || unusedBase > baseAllowance) throw new Error("Saldo base inválido.");
  return Math.round(priceCents * unusedBase / baseAllowance / 5);
}
export const policy = { maxOperationTokens: 10000, dailyOperations: 20, concurrentOperations: 1, rechargeCents: 7900, rechargeTokens: 1000000 } as const;
export const institutional = { seats: 30, annualCents: 1440000, tokens: 90000000, directorsIncluded: 1 } as const;
export const initialModels = { ideas: "gpt-6-luna", assistance: "gpt-6-luna" } as const;
export type PlanKey = keyof typeof plans;
export function usageAlert(used: number, granted: number): string {
  if (!granted) return "Sem franquia ativa";
  const ratio = used / granted;
  return ratio >= 1 ? "Franquia esgotada" : ratio >= .9 ? "Você já utilizou 90% ou mais da franquia" : ratio >= .75 ? "Você já utilizou 75% ou mais da franquia" : "Franquia disponível";
}
export function operationBudget(input: number, output: number) {
  if (![input, output].every(Number.isSafeInteger) || input < 0 || output < 1 || input + output > policy.maxOperationTokens) throw new Error("A operação deve caber em até 10.000 tokens de entrada e saída.");
  return input + output;
}
export function money(cents: number) { return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }

export function licenseStatus(value: string) { return ({pending: "Aguardando ativação",trial: "Teste",active: "Ativa",suspended: "Suspensa",expired: "Expirada"} as Record<string,string>)[value] || value; }
export function generationStatus(value: string) { return ({reserved: "Em andamento",completed: "Concluída",failed: "Falhou"} as Record<string,string>)[value] || value; }
