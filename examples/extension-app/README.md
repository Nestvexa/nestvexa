# Extension app

A small Nest (Express) app that uses an extension from its own package,
[`extension-release-info`](../extension-release-info/src/index.ts). The
extension adds the running release to every request context, and the home page
shows it.

## How the extension was installed

The package was added to `dependencies` as a workspace package, then wired in
from this directory:

```sh
nestvexa add plugin @nestvexa/example-release-info
```

The command checks the `nestvexa` manifest in the package's `package.json`
without running the package's code. It then writes
`src/nestvexa/extensions.ts`, passes `nestvexaKernel` to
`NestvexaModule.forRoot` in `src/app.module.ts`, and records the generated file
in `.nestvexa/manifest.json`.

## Run

From the repository root: `pnpm install`, `pnpm build`, then

```sh
RELEASE=2026.11.30 pnpm --filter @nestvexa/example-extension-app start   # http://127.0.0.1:3127
```

`RELEASE` is optional (default `development`). It can have up to 64 letters,
digits, dots, underscores and hyphens, and any other value stops startup.
`PORT` changes the port.

## Security notes

- The app imports the extension when it starts. Review an extension like any
  other dependency: it runs with the app's permissions.
- Extension values stay on the server, in `context.extensions`. The controller
  chooses which of them the page shows, and the view escapes them.

## Tests

[`tests/extension-example.test.ts`](../../tests/extension-example.test.ts)
checks that a dry run of `nestvexa add plugin` reports the extension as already
installed and changes nothing. It also checks that the page shows the release
and that an invalid `RELEASE` stops startup.
