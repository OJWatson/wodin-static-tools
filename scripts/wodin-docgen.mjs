import fs from 'node:fs/promises';
import path from 'node:path';
import yaml from 'js-yaml';
import MarkdownIt from 'markdown-it';
import minimist from 'minimist';

function slugify(value) {
  const digitMap = {
    '₀': '0',
    '₁': '1',
    '₂': '2',
    '₃': '3',
    '₄': '4',
    '₅': '5',
    '₆': '6',
    '₇': '7',
    '₈': '8',
    '₉': '9',
    '⁰': '0',
    '¹': '1',
    '²': '2',
    '³': '3',
    '⁴': '4',
    '⁵': '5',
    '⁶': '6',
    '⁷': '7',
    '⁸': '8',
    '⁹': '9'
  };

  return String(value)
    .replace(/[₀-₉⁰-⁹]/g, (ch) => digitMap[ch] ?? '')
    .toLowerCase()
    .trim()
    .replace(/['"`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function escapeHtmlAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function stripPandocSizeAttrs(markdown) {
  return markdown.replace(/\{[^}]*\}\s*$/gm, '');
}

function parseCsv(value) {
  if (!value) return [];
  return String(value)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

async function pathExists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

function parseShortcodeAttrs(raw) {
  const attrs = {};
  const str = raw.trim();
  if (!str) return attrs;

  const re = /([A-Za-z_][A-Za-z0-9_]*)\s*=\s*"([^"]*)"|([A-Za-z_][A-Za-z0-9_]*)\s*=\s*'([^']*)'|([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([^\s]+)|\b([A-Za-z_][A-Za-z0-9_]*)\b/g;
  let m;
  while ((m = re.exec(str))) {
    const key = m[1] || m[3] || m[5] || m[7];
    const value = m[2] ?? m[4] ?? m[6];
    if (value === undefined) {
      attrs[key] = true;
    } else if (value === 'true') {
      attrs[key] = true;
    } else if (value === 'false') {
      attrs[key] = false;
    } else if (/^-?\d+(\.\d+)?(e[-+]?\d+)?$/i.test(value)) {
      attrs[key] = Number(value);
    } else {
      attrs[key] = value;
    }
  }

  return attrs;
}

async function loadStoreModelMeta({ repoRoot, storeType }) {
  const modelPath = path.join(repoRoot, 'stores', storeType, 'model.R');
  const exists = await pathExists(modelPath);
  if (!exists) {
    return { modelPath, parameters: new Map(), vars: new Set() };
  }

  const text = await fs.readFile(modelPath, 'utf8');

  const parameters = new Map();
  const userRe = /^(\s*)([A-Za-z_][A-Za-z0-9_]*)\s*<-\s*user\(([^)]*)\)/gm;
  let m;
  while ((m = userRe.exec(text))) {
    const name = m[2];
    const args = m[3];
    const min = args.match(/min\s*=\s*([-+0-9.eE]+)/)?.[1];
    const max = args.match(/max\s*=\s*([-+0-9.eE]+)/)?.[1];
    parameters.set(name, {
      min: min !== undefined ? Number(min) : undefined,
      max: max !== undefined ? Number(max) : undefined
    });
  }

  const vars = new Set();
  for (const re of [/deriv\(([^)]+)\)/g, /initial\(([^)]+)\)/g, /output\(([^)]+)\)/g]) {
    let mm;
    while ((mm = re.exec(text))) {
      const v = String(mm[1]).trim();
      if (v) vars.add(v);
    }
  }

  return { modelPath, parameters, vars };
}

function storeTypeFromStoreInstance(store) {
  return String(store).split(':')[0];
}

function buildAttr(key, value) {
  if (value === undefined || value === null || value === false) return '';
  if (value === true) return ` ${key}`;
  return ` ${key}="${escapeHtmlAttr(value)}"`;
}

function widgetDiv({ className, store, attrs = {} }) {
  let out = `<div class="${className}" data-w-store="${escapeHtmlAttr(store)}"`;
  for (const [k, v] of Object.entries(attrs)) {
    out += buildAttr(k, v);
  }
  out += `></div>`;
  return out;
}

function mapRunAttrs(attrs) {
  const out = {};
  if (attrs.vars) out['w-visible-vars'] = String(attrs.vars);
  if (attrs.visibleVars) out['w-visible-vars'] = String(attrs.visibleVars);
  if (attrs.hideRunButton) out['w-hide-run-button'] = true;
  if (attrs.hideDownloadButton) out['w-hide-download-button'] = true;
  return out;
}

function mapSensAttrs(attrs) {
  const out = {};
  if (attrs.vars) out['w-visible-vars'] = String(attrs.vars);
  if (attrs.visibleVars) out['w-visible-vars'] = String(attrs.visibleVars);
  if (attrs.hideSensitivityButton) out['w-hide-sensitivity-button'] = true;
  if (attrs.hideDownloadButton) out['w-hide-download-button'] = true;
  return out;
}

function mapParAttrs(attrs, inferred) {
  const out = {
    'w-par': attrs.par,
    'w-title': attrs.title,
    'w-desc': attrs.desc
  };

  const min = attrs.min ?? inferred?.min;
  const max = attrs.max ?? inferred?.max;
  const step = attrs.step;

  if (min !== undefined) out['w-min'] = min;
  if (max !== undefined) out['w-max'] = max;
  if (step !== undefined) out['w-step'] = step;
  return out;
}

function buildFromYamlWidget(widget) {
  if (!widget || typeof widget !== 'object') {
    throw new Error('Invalid YAML widget');
  }

  const { type, store } = widget;
  if (!type || !store) throw new Error('YAML widget must have type and store');

  if (type === 'run') {
    return widgetDiv({
      className: 'w-run-graph',
      store,
      attrs: mapRunAttrs({ vars: widget.vars?.join(','), ...(widget.options || {}) })
    });
  }

  if (type === 'sens') {
    return widgetDiv({
      className: 'w-sens-graph',
      store,
      attrs: mapSensAttrs({ vars: widget.vars?.join(','), ...(widget.options || {}) })
    });
  }

  if (type === 'par') {
    return widgetDiv({
      className: 'w-par',
      store,
      attrs: mapParAttrs(
        {
          par: widget.par,
          title: widget.title,
          desc: widget.desc,
          min: widget.range?.min,
          max: widget.range?.max,
          step: widget.range?.step
        },
        null
      )
    });
  }

  if (type === 'parGroup') {
    const items = widget.params || [];
    const inner = items
      .map((p) =>
        widgetDiv({
          className: 'w-par',
          store,
          attrs: mapParAttrs(
            {
              par: p.par,
              title: p.title,
              desc: p.desc,
              min: p.range?.min,
              max: p.range?.max,
              step: p.range?.step
            },
            null
          )
        })
      )
      .join('');
    return `<div class="w-par-group">${inner}</div>`;
  }

  throw new Error(`Unknown YAML widget type: ${type}`);
}

async function renderWidgetsFromMarkdown({ repoRoot, markdown, pageSpec }) {
  const widgets = [];
  const shortcodeRe = /\{\{<\s*([^\s>]+)([^>]*)>\}\}/g;

  let out = '';
  let last = 0;
  let m;
  while ((m = shortcodeRe.exec(markdown))) {
    out += markdown.slice(last, m.index);
    last = m.index + m[0].length;

    const name = m[1];
    const attrs = parseShortcodeAttrs(m[2] || '');

    if (name === 'wodin-run') {
      if (!attrs.store) throw new Error('wodin-run requires store');
      const html = widgetDiv({
        className: 'w-run-graph',
        store: attrs.store,
        attrs: mapRunAttrs(attrs)
      });
      widgets.push({ store: attrs.store, html, kind: 'run', attrs });
      continue;
    }

    if (name === 'wodin-sens') {
      if (!attrs.store) throw new Error('wodin-sens requires store');
      const html = widgetDiv({
        className: 'w-sens-graph',
        store: attrs.store,
        attrs: mapSensAttrs(attrs)
      });
      widgets.push({ store: attrs.store, html, kind: 'sens', attrs });
      continue;
    }

    if (name === 'wodin-par') {
      if (!attrs.store) throw new Error('wodin-par requires store');
      if (!attrs.par) throw new Error('wodin-par requires par');
      const storeType = storeTypeFromStoreInstance(attrs.store);
      const meta = await loadStoreModelMeta({ repoRoot, storeType });
      const inferred = meta.parameters.get(String(attrs.par));
      const html = widgetDiv({
        className: 'w-par',
        store: attrs.store,
        attrs: mapParAttrs(attrs, inferred)
      });
      widgets.push({ store: attrs.store, html, kind: 'par', attrs });
      continue;
    }

    if (name === 'wodin-par-group') {
      if (!attrs.store) throw new Error('wodin-par-group requires store');
      const pars = parseCsv(attrs.pars || attrs.params || attrs.par);
      if (pars.length === 0) throw new Error('wodin-par-group requires pars');
      const storeType = storeTypeFromStoreInstance(attrs.store);
      const meta = await loadStoreModelMeta({ repoRoot, storeType });
      const inner = pars
        .map((par) => {
          const inferred = meta.parameters.get(String(par));
          return widgetDiv({
            className: 'w-par',
            store: attrs.store,
            attrs: mapParAttrs({ par, title: undefined, desc: undefined }, inferred)
          });
        })
        .join('');
      const html = `<div class="w-par-group">${inner}</div>`;
      widgets.push({ store: attrs.store, html, kind: 'parGroup', attrs });
      continue;
    }

    if (name === 'wodin-widget') {
      if (!pageSpec) throw new Error('wodin-widget requires wodin.page.yml');
      if (!attrs.id) throw new Error('wodin-widget requires id');
      const widget = pageSpec.widgets?.[attrs.id];
      if (!widget) throw new Error(`Unknown widget id in YAML: ${attrs.id}`);
      const html = buildFromYamlWidget(widget);
      widgets.push({ store: widget.store, html, kind: 'yaml', attrs });
      continue;
    }

    out += m[0];
  }

  out += markdown.slice(last);
  return { markdownWithoutWidgets: out, widgets };
}

async function validateWidgets({ repoRoot, widgets }) {
  for (const w of widgets) {
    const store = w.store;
    const storeType = storeTypeFromStoreInstance(store);
    const storeDir = path.join(repoRoot, 'stores', storeType);
    if (!(await pathExists(storeDir))) {
      throw new Error(`Store type not found: ${storeType} (expected ${storeDir})`);
    }

    const meta = await loadStoreModelMeta({ repoRoot, storeType });
    if (w.kind === 'par') {
      const par = String(w.attrs.par);
      if (!meta.parameters.has(par)) {
        throw new Error(`Unknown parameter ${par} for store ${storeType} (from ${meta.modelPath})`);
      }
    }

    if (w.kind === 'run' || w.kind === 'sens') {
      const vars = parseCsv(w.attrs.vars || w.attrs.visibleVars);
      for (const v of vars) {
        if (!meta.vars.has(v)) {
          // Best-effort validation only.
          // Some graphs may show derived vars that aren't detected by simple regex.
        }
      }
    }
  }
}

function splitMarkdownIntoSections(markdown) {
  const cleaned = stripPandocSizeAttrs(markdown);
  const lines = cleaned.split(/\r?\n/);

  let title = 'Wodin Scrolly';
  const sections = [];

  let current = null;

  function pushCurrent() {
    if (!current) return;
    sections.push(current);
  }

  for (const line of lines) {
    const h1 = line.match(/^#\s+(.+)/);
    if (h1) {
      title = h1[1].trim();
      continue;
    }

    const h2 = line.match(/^##\s+(.+)/);
    if (h2) {
      pushCurrent();
      current = { heading: h2[1].trim(), body: '' };
      continue;
    }

    if (!current) {
      if (line.trim().length === 0) {
        continue;
      }
      current = { heading: 'Overview', body: '' };
    }

    current.body += line + '\n';
  }

  pushCurrent();

  return { title, sections: sections.filter((s) => s.body.trim().length > 0 || s.heading) };
}

function buildHtml({ title, sections, navItems, sectionsHtml }) {
  const navLinks = navItems
    .map((s) => `<a data-scrolly-nav-link href="#${escapeHtmlAttr(s.id)}">${escapeHtmlAttr(s.title)}</a>`)
    .join('\n');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtmlAttr(title)}</title>
    <link rel="stylesheet" href="./wodin.css" />
    <link rel="stylesheet" href="./files/scrolly/scrolly.css" />
  </head>
  <body>
    <div class="scrolly-app" id="top">
      <div class="scrolly-shell">
        <nav class="scrolly-nav" aria-label="Sections">
          <div class="scrolly-title">${escapeHtmlAttr(title)}</div>
          ${navLinks}
        </nav>
        <main class="scrolly-main" tabindex="0">
          ${sectionsHtml.join('\n')}
        </main>
      </div>
      <a class="scrolly-top" href="#top">Back to top</a>
    </div>
    <script type="module" src="./files/scrolly/scrolly.js"></script>
    <script type="module" src="./wodin.js"></script>
  </body>
</html>
`;
}

async function render({ repoRoot, inputPath, outputPath, pagePath }) {
  const mdRaw = await fs.readFile(inputPath, 'utf8');
  const { title, sections } = splitMarkdownIntoSections(mdRaw);

  let pageSpec = null;
  if (pagePath && (await pathExists(pagePath))) {
    const y = await fs.readFile(pagePath, 'utf8');
    pageSpec = yaml.load(y);
  }

  const md = new MarkdownIt({ html: true, linkify: true, typographer: true });

  const navItems = [];
  const sectionsHtml = [];

  for (const section of sections) {
    const id = slugify(section.heading) || `section-${navItems.length + 1}`;
    navItems.push({ id, title: section.heading });

    const { markdownWithoutWidgets, widgets } = await renderWidgetsFromMarkdown({
      repoRoot,
      markdown: section.body,
      pageSpec
    });

    await validateWidgets({ repoRoot, widgets });

    const narrativeHtml = md.render(
      markdownWithoutWidgets.replace(/\!\[([^\]]*)\]\(media\//g, '![$1](./files/media/')
    );

    const graphWidgets = widgets.filter((w) => w.kind !== 'par' && w.kind !== 'parGroup');
    const parWidgets = widgets.filter((w) => w.kind === 'par' || w.kind === 'parGroup');

    const panels = [];
    for (const w of graphWidgets) {
      panels.push(`<div class="scrolly-panel">${w.html}</div>`);
    }
    if (parWidgets.length > 0) {
      panels.push(
        `<div class="scrolly-panel"><div class="w-par-group">${parWidgets
          .map((w) => w.html)
          .join('')}</div></div>`
      );
    }

    const panelHtml = panels.join('');

    const sectionHtml = `<section class="scrolly-section" id="${escapeHtmlAttr(id)}" data-scrolly-section>
  <div class="scrolly-section-inner">
    <div class="scrolly-text">${narrativeHtml}</div>
    <div class="scrolly-viz">${panelHtml}</div>
  </div>
</section>`;

    sectionsHtml.push(sectionHtml);
  }

  const html = buildHtml({ title, sections, navItems, sectionsHtml });
  return html;
}

async function main() {
  const args = minimist(process.argv.slice(2), {
    string: ['input', 'output', 'page'],
    boolean: ['check'],
    default: {
      input: 'index.md',
      output: 'index.html',
      page: 'wodin.page.yml',
      check: false
    }
  });

  const repoRoot = process.cwd();
  const inputPath = path.resolve(repoRoot, args.input);
  const outputPath = path.resolve(repoRoot, args.output);
  const pagePath = args.page ? path.resolve(repoRoot, args.page) : null;

  const html = await render({ repoRoot, inputPath, outputPath, pagePath });

  if (args.check) {
    const existing = (await pathExists(outputPath)) ? await fs.readFile(outputPath, 'utf8') : null;
    if (existing === null) {
      console.error(`Missing ${args.output}. Run: npm run docgen`);
      process.exit(1);
    }
    if (existing !== html) {
      console.error(`${args.output} is out of date. Run: npm run docgen`);
      process.exit(1);
    }
    return;
  }

  await fs.writeFile(outputPath, html, 'utf8');
}

main().catch((err) => {
  console.error(err?.stack || String(err));
  process.exit(1);
});
