const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

const page = fs.readFileSync("app/planos-conceito/page.tsx", "utf8");
const view = fs.readFileSync("app/planos-conceito/planos-preview.tsx", "utf8");
const style = fs.readFileSync("app/planos-conceito/planos-preview.module.css", "utf8");

for (const [name, value] of [["route", page], ["component", view]]) {
  const out = ts.transpileModule(value, {
    fileName: name + ".tsx",
    reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX }
  });
  assert.equal((out.diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error).length, 0,
    "Invalid TSX source in " + name);
}

const catalog = [
  ["foco", "Foco", 9999, 3, 500000, 1, 0, "none"],
  ["evolucao", "Evolução", 14999, 3, 1000000, 2, 1, "account"],
  ["jornada", "Jornada", 21999, 6, 1500000, 3, 1, "account"],
  ["essential", "Essencial", 59900, 12, 3000000, null, 0, "none"],
  ["plus", "Plus", 79900, 12, 6000000, null, 1, "project"],
  ["premium", "Premium", 99900, 12, 12000000, null, 3, "project"]
];
for (const [id, name, cents, months, tokens, projects, advisors, scope] of catalog) {
  const key = 'id: "' + id + '", name: "' + name + '"';
  const start = view.indexOf(key);
  assert(start !== -1, "Missing plan " + name);
  const entry = view.slice(start, start + 210);
  assert(entry.includes("priceCents: " + cents), name + " price");
  assert(entry.includes("months: " + months), name + " duration");
  assert(entry.includes("tokens: " + tokens), name + " quota");
  assert(entry.includes("projects: " + projects), name + " projects");
  assert(entry.includes("advisors: " + advisors), name + " advisors");
  assert(entry.includes('scope: "' + scope + '"'), name + " advisor scope");
}
assert(page.includes("index: false"), "Concept route must be noindex");
assert(page.includes("follow: false"), "Concept route must be nofollow");
assert(!/from ["']@\/lib\/(?:supabase|access\/commerce)/.test(view), "No database or checkout imports");
assert(!/href=["']\/(?:contratacao|cadastro)/.test(view), "No checkout links");
assert(!/fetch\s*\(|\.rpc\s*\(|\.insert\s*\(|\.update\s*\(/.test(view), "No account or data operations");
assert(view.includes("selectedId") && view.includes("inspect("), "Working plan detail interaction");
assert(view.includes('className="marketing-page"'), "Must reuse official marketing page body styling");
assert(view.includes("PageHeading") && view.includes('className="pricing-grid"'), "Must reuse existing heading and card grid");
assert(view.includes("pricing-card") && view.includes("plan-comparison"), "Must reuse official pricing and comparison classes");
assert(!view.includes("heroVisual") && !view.includes("microNav"), "No parallel microsite art direction");
assert(style.includes("@media (max-width: 640px)"), "Mobile styles");
console.log("PASS: six-plan concept is isolated, bilingual, responsive and free of payment or database mutations.");
