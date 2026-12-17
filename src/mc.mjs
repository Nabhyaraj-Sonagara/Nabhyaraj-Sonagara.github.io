// Mission Control: the markup of the design system's components, and the page shell for the
// pages that have moved to it. The design system's own files are in assets/mc/ (tokens.css,
// bundle.css, bundle.js, fonts/); site.css and site.js beside them hold this site's layout and wiring.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { site, nav, heroes } from "./content.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const asset = (name) => `/assets/${name}?v=${createHash("sha1").update(readFileSync(join(ROOT, "assets", name))).digest("hex").slice(0, 10)}`;
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ext = (href) => /^https?:/.test(href);
const target = (href) => (ext(href) ? ' target="_blank" rel="noreferrer"' : "");

/* ---------- components ---------- */

export function btn(label, href, { variant = "default", arrow = false, attrs = "" } = {}) {
  const cls = `mc-btn${variant === "default" ? "" : " mc-btn--" + variant}`;
  const inner = `${esc(label)}${arrow ? '<span aria-hidden="true">→</span>' : ""}`;
  if (!href) return `<button type="button" class="${cls}" ${attrs}>${inner}</button>`;
  return `<a class="${cls}" href="${href}"${target(href)} ${attrs}>${inner}</a>`;
}

export function link(label, href) {
  return `<a class="mc-link" href="${href}"${target(href)}>${esc(label)}${ext(href) ? '<span aria-hidden="true"> ↗</span>' : ""}</a>`;
}

export const tag = (t, variant) => `<span class="mc-tag${variant ? " mc-tag--" + variant : ""}">${esc(t)}</span>`;

// The hero: one photo printed as two misregistered halftone plates over a dot ground.
export function hero({ top = [], title, photo, line, copy, actions = "", cell, ground = "radial" }) {
  const [left = "", right = ""] = top;
  return `<section class="mc-hero" data-ink="${photo.ink || "auto"}" data-ground="${ground}"${cell ? ` data-cell="${cell}"` : ""} aria-labelledby="hero-title">
  ${left || right ? `<div class="mc-hero__top"><span class="eyebrow">${esc(left)}</span><span class="eyebrow mc-muted">${esc(right)}</span></div>` : ""}
  <h1 class="display-xl mc-hero__head" id="hero-title">${esc(title)}</h1>
  <div class="mc-hero__stage">
    <canvas class="mc-hero__ground" aria-hidden="true"></canvas>
    <canvas class="mc-hero__photo" role="img" aria-label="${esc(photo.alt)}"></canvas>
    <img data-hero src="${photo.src}" alt="${esc(photo.alt)}">
  </div>
  ${line ? `<p class="ad-xl mc-hero__line">${esc(line)}</p>` : ""}
  ${copy ? `<p class="mc-hero__copy">${esc(copy)}</p>` : ""}
  ${actions ? `<div class="mc-hero__actions">${actions}</div>` : ""}
</section>`;
}

// The NASA-manual section opener: hairline, bold label on the left, text on the right.
export function section(label, bodyHtml, { one = false } = {}) {
  return `<div class="mc-section"><h2 class="mc-section__label">${esc(label)}</h2><div class="mc-section__body${one ? " mc-section__body--one" : ""}">${bodyHtml}</div></div>`;
}

// A big opener for a section without an intro: display-l over a hairline, with one link on the right.
export function opener(title, linkHtml = "", id = "") {
  return `<div class="mc-opener"><h2 class="display-l"${id ? ` id="${id}"` : ""}>${esc(title)}</h2>${linkHtml}</div>`;
}

export function card(p, number, headingLevel = "h3") {
  const photo = heroes[p.slug];
  return `<a class="mc-card" href="/work/${p.slug}/">
  <div class="mc-card__art"><canvas data-photo="${photo ? photo.src : ""}"${photo && photo.levels === false ? ' data-levels="off"' : ""} role="img" aria-label="${esc(photo ? photo.alt : p.title)}"></canvas></div>
  <div class="mc-card__body">
    <span class="mc-card__no">No. ${String(number).padStart(2, "0")} · ${esc(p.date)}</span>
    <${headingLevel} class="mc-card__title">${esc(p.title)}</${headingLevel}>
    <p class="mc-card__meta">${esc(p.summary)}</p>
    <div class="mc-card__tags">${p.badge ? tag(p.badge, "ink") : ""}${p.tags.map((t) => tag(t)).join("")}</div>
  </div>
</a>`;
}

// Rows on the NASA grid: when | title and text | kind.
export function rows(list) {
  return `<div class="mc-rows">${list.map((r) => {
    const inner = `<span class="mc-row__when label">${esc(r.when)}</span><span class="mc-row__main"><span class="mc-row__title">${esc(r.title)}</span><span class="mc-row__text">${esc(r.text)}</span></span><span class="mc-row__kind">${tag(r.kind)}</span>`;
    return r.href ? `<a class="mc-row" href="${r.href}"${target(r.href)}>${inner}</a>` : `<div class="mc-row">${inner}</div>`;
  }).join("")}</div>`;
}

/* ---------- page shell ---------- */

function navBar(active) {
  return `<a class="mc-btn mc-btn--ink mc-skip" href="#main">Skip to content</a>
<nav class="mc-nav" aria-label="Main">
  <a class="mc-nav__mark" href="/"><span class="mc-dot" aria-hidden="true"></span>${esc(site.short)}</a>
  <ul class="mc-nav__links">${nav.map((n) => `<li><a href="${n.href}"${n.href === active ? ' aria-current="page"' : ""}>${n.label}</a></li>`).join("")}</ul>
</nav>`;
}

function foot(folioNo) {
  return `<footer class="mc-wrap mc-foot">
  <div class="mc-foot__links">${link("GitHub", site.links.github)}${link("LinkedIn", site.links.linkedin)}${link("Substack", site.links.substack)}${link("Email", "mailto:" + site.email)}</div>
  <div class="mc-folio"><span>Built with love, by Nabhyaraj and Claude · Ahmedabad · Last updated ${site.updated}</span><span class="mc-folio__no">${folioNo}</span></div>
</footer>
<div class="mc-toast" id="toast" role="status" hidden></div>`;
}

export function page({ path, title, description = site.description, active, body, ink = "#00a0dc", folio = "", jsonld = "", extraHead = "" }) {
  const url = site.url + path;
  const full = path === "/" ? title : `${title} — ${site.name}`;
  return `<!doctype html>
<html lang="en" data-theme="paper" style="--page-ink:${ink}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
<meta name="author" content="${site.name}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#f6f3ec">
<meta property="og:type" content="${path === "/" ? "profile" : "website"}">
<meta property="og:site_name" content="${site.name}">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${site.url}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(full)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${site.url}/og.png">
${extraHead}<link rel="icon" href="${asset("favicon.svg")}" type="image/svg+xml">
<link rel="preload" href="/assets/mc/fonts/Cormorant-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset("mc/tokens.css")}">
<link rel="stylesheet" href="${asset("mc/bundle.css")}">
<link rel="stylesheet" href="${asset("mc/site.css")}">
${jsonld}</head>
<body class="mc-page">
${navBar(active)}
<main id="main">
${body}
</main>
${foot(folio)}
<script src="${asset("mc/bundle.js")}" defer></script>
<script src="${asset("mc/site.js")}" defer></script>
</body>
</html>
`;
}
