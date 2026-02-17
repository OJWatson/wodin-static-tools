# wodin-static-tools

This repository builds a **static scrollytelling Wodin site** via `mrc-ide/wodin-builder-action`.

## Repository structure

- `index.md`
  - Authoring source (Markdown) using shortcodes like `{{< wodin-run ... >}}`.
- `index.html`
  - Generated page consumed by the static Wodin runtime.
- `stores/<storeType>/model.R`
  - Odin model source (build-time compiled to `stores/<storeType>/model.json`).
- `stores/<storeType>/config.json`
  - Store config (e.g. `appType`, `endTime`).
- `files/`
  - Static assets copied verbatim into the published site.
- `help/`
  - Help content copied verbatim into the published site.

## Build and deploy (GitHub Pages)

A push to `main` triggers `.github/workflows/make-wodin-site.yml`, which runs `mrc-ide/wodin-builder-action@main`.
That action:

- Builds the static Wodin runtime (`wodin.js`, `wodin.css`).
- Compiles all models under `stores/` to `stores/<storeType>/model.json`.
- Copies `index.html`, `files/`, and `help/` into the output.
- Deploys the resulting static site to the `gh-pages` branch.

## Authoring: regenerate `index.html` from `index.md`

The included generator implements the draft spec’s “Option A: Markdown + shortcodes”.

- Install dependencies:

```bash
npm install
```

- Generate `index.html`:

```bash
npm run docgen
```

The committed `index.html` is what the GitHub Pages build uses (the builder action does not run `docgen`).

## Local preview (build the full Wodin static site)

`npm run dev` builds the same output that the GitHub Action produces (including Wodin runtime assets and compiled models) and serves it locally.

```bash
npm run dev
```

This will start Wodin dependency services via Docker if needed (to provide `localhost:8001`). If you want to skip starting dependencies:

```bash
npm run build:wodin:local:nodocker
```
