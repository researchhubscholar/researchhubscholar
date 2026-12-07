// Load real, side-effect-free helpers used by the shared AI HTTP handler.
// Provider, database and network dependencies stay explicit in each harness.
const pureModules = new Set([
  "@/lib/research-data/evidence", "@/lib/research-data/extraction", "@/lib/research-data/anchor-review",
  '@/lib/ideas/translation', '@/lib/ai/areas', '@/lib/ai/guide',
  '@/lib/literature/manuscript-draft-sources',
  '@/lib/ai/manuscript-draft-citations', '@/lib/ai/manuscript-draft-batches',
  '@/lib/ai/manuscript-draft-aggregate', '@/lib/ai/manuscript-section-rules',
  '@/lib/ai/manuscript-results-context', '@/lib/ai/manuscript-section-output',
  '@/lib/ai/manuscript-coherence', '@/lib/ai/manuscript-native-output',
]);

exports.pureHandlerDependency = name => pureModules.has(name)
  ? require('../' + name.slice(2) + '.ts') : undefined;
