import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const ssrDir = path.join(rootDir, ".ssr-tmp");

const ROUTES = [
  { routeKey: "home", url: "/", outFile: "index.html" },
  { routeKey: "notes", url: "/notes", outFile: "notes.html" },
  { routeKey: "guide", url: "/guide", outFile: "guide.html" },
  { routeKey: "privacy", url: "/privacy", outFile: "privacy.html" },
  { routeKey: "notFound", url: "/404", outFile: "404.html" },
];

function escapeAttr(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtmlText(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function replaceOrInsertMeta(html, attrName, attrValue, content) {
  const regex = new RegExp(
    `<meta\\s+[^>]*${attrName}=["']${attrValue}["'][^>]*\\/?>`,
    "i"
  );
  if (!content) {
    return html.replace(regex, "");
  }
  const tag = `<meta ${attrName}="${attrValue}" content="${escapeAttr(content)}" />`;
  if (regex.test(html)) {
    return html.replace(regex, tag);
  }
  return html.replace("</head>", `    ${tag}\n  </head>`);
}

function replaceOrRemoveCanonical(html, canonical) {
  const regex = /<link\s+[^>]*rel=["']canonical["'][^>]*\/?>\s*/i;
  if (!canonical) {
    return html.replace(regex, "");
  }
  const tag = `<link rel="canonical" href="${escapeAttr(canonical)}" />`;
  if (regex.test(html)) {
    return html.replace(regex, `${tag}\n    `);
  }
  return html.replace("</head>", `    ${tag}\n  </head>`);
}

function injectJsonLd(html, graph) {
  const cleaned = html.replace(
    /<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi,
    ""
  );
  if (!graph) return cleaned;
  const json = JSON.stringify(graph).replace(/</g, "\\u003c");
  const scriptTag = `<script type="application/ld+json" data-seo-jsonld="true">${json}</script>`;
  return cleaned.replace("</head>", `    ${scriptTag}\n  </head>`);
}

function applySeoToHtml(template, config, appHtml, jsonLdGraph) {
  let html = template;

  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtmlText(config.title)}</title>`
  );
  html = replaceOrInsertMeta(html, "name", "description", config.description);
  html = replaceOrInsertMeta(html, "name", "robots", config.robots);
  html = replaceOrRemoveCanonical(html, config.canonical);

  html = replaceOrInsertMeta(html, "property", "og:title", config.title);
  html = replaceOrInsertMeta(html, "property", "og:description", config.description);
  html = replaceOrInsertMeta(html, "property", "og:type", config.ogType);
  html = replaceOrInsertMeta(html, "property", "og:url", config.canonical || "");
  html = replaceOrInsertMeta(html, "property", "og:image", config.ogImage);
  html = replaceOrInsertMeta(html, "property", "og:image:alt", config.ogImageAlt);

  html = replaceOrInsertMeta(html, "name", "twitter:title", config.title);
  html = replaceOrInsertMeta(html, "name", "twitter:description", config.description);
  html = replaceOrInsertMeta(html, "name", "twitter:image", config.ogImage);
  html = replaceOrInsertMeta(html, "name", "twitter:image:alt", config.ogImageAlt);

  html = injectJsonLd(html, jsonLdGraph);
  html = html.replace(
    '<div id="root"></div>',
    `<div id="root">${appHtml}</div>`
  );

  return html;
}

function updateServiceWorkerRevisions() {
  const swPath = path.join(distDir, "sw.js");
  if (!fs.existsSync(swPath)) return;

  let swContent = fs.readFileSync(swPath, "utf8");
  const indexHtmlPath = path.join(distDir, "index.html");
  if (fs.existsSync(indexHtmlPath)) {
    const hash = crypto
      .createHash("md5")
      .update(fs.readFileSync(indexHtmlPath))
      .digest("hex");
    swContent = swContent.replace(
      /(\{url:"index\.html",revision:")([a-f0-9]+)("\})/i,
      `$1${hash}$3`
    );
  }
  fs.writeFileSync(swPath, swContent, "utf8");
}

async function run() {
  const ssrEntryPath = path.join(ssrDir, "entry-prerender.js");
  if (!fs.existsSync(ssrEntryPath)) {
    throw new Error(`Missing SSR bundle at ${ssrEntryPath}`);
  }

  const templatePath = path.join(distDir, "index.html");
  const template = fs.readFileSync(templatePath, "utf8");

  const ssrModule = await import(pathToFileURL(ssrEntryPath).href);
  const { renderRoute, ROUTE_SEO, buildJsonLdGraph } = ssrModule;

  for (const route of ROUTES) {
    const config = ROUTE_SEO[route.routeKey];
    const appHtml = renderRoute(route.url);
    const jsonLdGraph = buildJsonLdGraph(config.schemas);
    const finalHtml = applySeoToHtml(template, config, appHtml, jsonLdGraph);

    const outPath = path.join(distDir, route.outFile);
    fs.writeFileSync(outPath, finalHtml, "utf8");
    console.log(`Prerendered ${route.url} -> dist/${route.outFile}`);
  }

  updateServiceWorkerRevisions();
  fs.rmSync(ssrDir, { recursive: true, force: true });
}

run().catch((err) => {
  console.error("Prerender failed:", err);
  fs.rmSync(ssrDir, { recursive: true, force: true });
  process.exit(1);
});
