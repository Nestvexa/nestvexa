---
'nestvexa': minor
'@nestvexa/islands': minor
'@nestvexa/forms': minor
'@nestvexa/cache': minor
'@nestvexa/i18n': minor
---

Optional packages and extra view engines now appear in `NestvexaRegistry`
(and so in devtools `kernel.features`) without importing `@nestvexa/core`:

- `registerViewEngine(app, extension, engine, options?)` lists the engine as
  the feature `views.<extension>` with its renderer name and declared
  `ViewCapabilities`; `options.package` names the package (default
  `@nestvexa/engine-<name>` for the first-party adapters). Registration after
  the application has bootstrapped fails with `REGISTRY_SEALED`, and an engine
  `name` must be a lowercase identifier.
- `IslandRegistry` options `featureRegistry`/`featureName` declare the island
  ids, frameworks and the `ssr`/`signed-props` capabilities.
- `Cache` config `featureRegistry`/`featureName` declare the `store`,
  `invalidation-events` and `instrumentation` capabilities.
- `I18nOptions.featureRegistry` declares negotiation sources, right-to-left
  locales and strict missing keys.
- `registerFormsFeature(registry, options)` declares the adapters, drafts,
  single-use submissions and Live validation an application uses.
