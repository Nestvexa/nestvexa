# Phase 7 acceptance review

Alternative template engines and view extensibility. Last checked: 2026-11-29, at commit `11ea7e6` plus the changes
on `r12-phasesa12`.

This is an **internal acceptance review by the project, not an independent
one**. It is not a security review or a screen-reader test, and it does not say
that any package has been published.

## Verdicts

The first column quotes the specification. "Met" means that the cited test
assertions were read and cover the requirement. It does not mean that those
tests passed on this commit; the evidence section below covers that. For large
test files, the review read the relevant tests, not every test in the file.

| Specification text | Verdict | Implementation | Tests | Documentation | Example | What the evidence shows |
| --- | --- | --- | --- | --- | --- | --- |
| **PHASE-071** 7.1 Implement EJS, Pug, Nunjucks adapters with clear feature capability flags and safe escaping strategies. | Met | [engine-ejs/src/index.ts](../../packages/engine-ejs/src/index.ts)<br>[engine-pug/src/index.ts](../../packages/engine-pug/src/index.ts)<br>[engine-nunjucks/src/index.ts](../../packages/engine-nunjucks/src/index.ts) | [engine-live.test.ts](../../tests/engine-live.test.ts)<br>[property-view-paths.test.ts](../../tests/property-view-paths.test.ts)<br>[engine-ejs.test.ts](../../tests/engine-ejs.test.ts)<br>[engine-pug.test.ts](../../tests/engine-pug.test.ts)<br>[engine-nunjucks.test.ts](../../tests/engine-nunjucks.test.ts) | [guides/template-engines.md](../guides/template-engines.md)<br>[engine-ejs/README.md](../../packages/engine-ejs/README.md)<br>[engine-pug/README.md](../../packages/engine-pug/README.md)<br>[engine-nunjucks/README.md](../../packages/engine-nunjucks/README.md) | [starter-ejs/README.md](../../examples/starter-ejs/README.md) | All three engines escape values and hostile model input in Live pages. Property tests cover unsafe file references. The guide lists what each engine supports. |
| **PHASE-072** 7.2 Ensure Live mount/render works for each engine **where supported** without requiring user to hand-escape framework markers; document engine-specific syntax and fallback boundaries. | Met | [live/src/runtime.ts](../../packages/live/src/runtime.ts)<br>[engine-ejs/src/index.ts](../../packages/engine-ejs/src/index.ts)<br>[engine-pug/src/index.ts](../../packages/engine-pug/src/index.ts)<br>[engine-nunjucks/src/index.ts](../../packages/engine-nunjucks/src/index.ts) | [engine-live.test.ts](../../tests/engine-live.test.ts)<br>[browser/starter-ejs.spec.ts](../../tests/browser/starter-ejs.spec.ts) | [guides/template-engines.md](../guides/template-engines.md) | [starter-ejs/README.md](../../examples/starter-ejs/README.md) | Each engine can mount a component, run actions and sync model values on Express and Fastify, with no hand-escaping. The audit note that they could only mount components is out of date. |
| **PHASE-073** 7.3 Test layouts, slots/partials, helpers, namespaces, hot reload, caching, error line output and Windows filesystem behavior per engine. | Partly met | [engine-ejs/src/index.ts](../../packages/engine-ejs/src/index.ts)<br>[engine-pug/src/index.ts](../../packages/engine-pug/src/index.ts)<br>[engine-nunjucks/src/index.ts](../../packages/engine-nunjucks/src/index.ts) | [engine-ejs.test.ts](../../tests/engine-ejs.test.ts)<br>[engine-pug.test.ts](../../tests/engine-pug.test.ts)<br>[engine-nunjucks.test.ts](../../tests/engine-nunjucks.test.ts)<br>[views-composition.test.ts](../../tests/views-composition.test.ts) | [guides/template-engines.md](../guides/template-engines.md) | [starter-ejs/README.md](../../examples/starter-ejs/README.md)<br>[custom-engine/README.md](../../examples/custom-engine/README.md) | The tests read here cover reload, caching and file-and-line errors for each engine, and Windows-style paths for EJS and Pug. The HBS tests cover namespaces and themes. **Still open:** Layout, slot, helper and namespace tests for each engine exist, but this review read only their names. Read them and record what they check. |
| **PHASE-074** 7.4 Implement and document public custom engine plugin example; startup rejects unsupported capabilities helpfully. | Met | [custom-engine/src/main.ts](../../examples/custom-engine/src/main.ts)<br>[views/src/adapter-kit.ts](../../packages/views/src/adapter-kit.ts)<br>[views/src/index.ts](../../packages/views/src/index.ts) | [custom-engine.test.ts](../../tests/custom-engine.test.ts)<br>[browser/custom-engine.spec.ts](../../tests/browser/custom-engine.spec.ts) | [guides/template-engines.md](../guides/template-engines.md)<br>[views/README.md](../../packages/views/README.md) | [custom-engine/README.md](../../examples/custom-engine/README.md) | The custom engine renders a page and a Live counter. Startup errors list every invalid adapter setting or unsupported capability. |
| **PHASE-075** 7.5 CLI `add engine` commands install and configure correctly without breaking existing project. | Met | [cli/src/features.ts](../../packages/cli/src/features.ts)<br>[cli/src/generators.ts](../../packages/cli/src/generators.ts) | [cli-generators.test.ts](../../tests/cli-generators.test.ts)<br>[browser/cli-generated.spec.ts](../../tests/browser/cli-generated.spec.ts) | [reference/cli.md](../reference/cli.md)<br>[cli/README.md](../../packages/cli/README.md) | [cli-generated/README.md](../../examples/cli-generated/README.md) | Adding each engine twice makes no second change. The generated pages build and render alongside the existing ones. |
| **PHASE-076** **Exit gate**: every engine genuinely renders a sample Nest view and supported Live counter; compile/build/test in external consumer; unsupported engine features honestly declared. | Partly met | [scripts/pack.mjs](../../scripts/pack.mjs)<br>[engine-ejs/src/index.ts](../../packages/engine-ejs/src/index.ts)<br>[engine-pug/src/index.ts](../../packages/engine-pug/src/index.ts)<br>[engine-nunjucks/src/index.ts](../../packages/engine-nunjucks/src/index.ts) | [engine-live.test.ts](../../tests/engine-live.test.ts)<br>[cli-generators.test.ts](../../tests/cli-generators.test.ts)<br>[browser/cli-generated.spec.ts](../../tests/browser/cli-generated.spec.ts)<br>[browser/custom-engine.spec.ts](../../tests/browser/custom-engine.spec.ts) | [guides/template-engines.md](../guides/template-engines.md) | [cli-generated/README.md](../../examples/cli-generated/README.md)<br>[starter-ejs/README.md](../../examples/starter-ejs/README.md) | Every engine renders Nest pages and runs a Live counter in repository tests. The guide lists unsupported features. **Still open:** No external packed app checks a page and a Live counter with each of EJS, Pug and Nunjucks. PHASE-073 is also open. |

## Remaining gaps

- `make:component` generates HBS views only. Live components in EJS, Pug and Nunjucks work, but their views must be written by hand.
- `NestvexaModule.forRoot({ views: { engine } })` cannot select another default engine. Applications register other engines with `registerViewEngine`.
- EJS, Pug and Nunjucks do not support streaming, async helpers or precompilation. The template engine guide says so.
- The packed third-party adapter check runs a custom engine outside the repository. No packed test installs EJS, Pug and Nunjucks, renders a page with each, and runs a Live counter with each.

## Evidence

This phase is judged against the CI and Services runs for one commit, which the
coordinator names below. That commit must include these changes. Test results
from older checkpoints do not count. A green run does not close the open items
above.

Evidence run: pending (set by the coordinator from a green CI run)
