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

// Width and height of a WebP, read from its header, so a photo keeps its proportions before it loads.
export function webpSize(src) {
  const b = readFileSync(join(ROOT, src.replace(/^\//, "")));
  const t = b.toString("ascii", 12, 16);
  if (t === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (t === "VP8L") { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
  if (t === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  throw new Error("Not a WebP: " + src);
}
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
// `behind` is one word set huge in Cormorant on the layer behind the photo; with no `title` it is the page's heading.
export function hero({ top = [], title, photo, line, copy, actions = "", cell, ground = "radial", behind = "" }) {
  const [left = "", right = ""] = top;
  return `<section class="mc-hero${behind ? " mc-hero--behind" : ""}${behind.length > 8 ? " mc-hero--behind-long" : ""}" data-ink="${photo.ink || "auto"}" data-ground="${ground}"${cell ? ` data-cell="${cell}"` : ""} aria-labelledby="hero-title">
  ${left || right ? `<div class="mc-hero__top"><span class="eyebrow">${esc(left)}</span><span class="eyebrow mc-muted">${esc(right)}</span></div>` : ""}
  ${title ? `<h1 class="display-xl mc-hero__head" id="hero-title">${esc(title)}</h1>` : ""}
  <div class="mc-hero__stage">
    <canvas class="mc-hero__ground" aria-hidden="true"></canvas>
    ${behind ? (title ? `<span class="mc-hero__behind" aria-hidden="true">${esc(behind)}</span>` : `<h1 class="mc-hero__behind" id="hero-title">${esc(behind)}</h1>`) + `<span class="mc-hero__knock" aria-hidden="true" style="--knock:url(${photo.src})"></span>` : ""}
    <canvas class="mc-hero__photo" role="img" aria-label="${esc(photo.alt)}"></canvas>
    <img data-hero src="${photo.src}" alt="${esc(photo.alt)}">
  </div>
  ${line ? `<p class="ad-xl mc-hero__line">${esc(line)}</p>` : ""}
  ${copy ? `<p class="mc-hero__copy">${esc(copy)}</p>` : ""}
  ${actions ? `<div class="mc-hero__actions">${actions}</div>` : ""}
</section>`;
}

// A hero that is entirely one picture, edge to edge, printed in its own colours as halftone dots,
// with the headline and the ad line on top of it. `focus` is the point of the picture kept in view;
// `cell` is the dot pitch in px (4.5 to 5 for a detailed picture, as the design system says).
export function coverHero({ title, photo, line, focus = "50% 50%", cell = 4.5 }) {
  return `<section class="mc-cover" aria-labelledby="hero-title">
  <canvas class="mc-cover__print" data-print="${photo.src}" data-focus="${focus}" data-cell="${cell}" role="img" aria-label="${esc(photo.alt)}"></canvas>
  <div class="mc-cover__text">
    <h1 class="display-xl mc-cover__head" id="hero-title">${esc(title)}</h1>
    ${line ? `<p class="ad-xl mc-cover__line">${esc(line)}</p>` : ""}
  </div>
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

// Projects as a magazine spread: no boxes, each halftone printed straight on the paper,
// alternating sides and sizes so they read as a page, not a grid of cards.
export function spread(list, headingLevel = "h3") {
  return `<div class="mc-spread">${list.map((p, i) => {
    const photo = p.photo || heroes[p.slug]; /* an item can bring its own picture and link */
    const [w, h] = photo ? webpSize(photo.src) : [4, 3];
    // A wide picture gets more width, so it keeps about the same area as a square one.
    const wide = w / h > 1.5 ? ` max-width:${Math.round(400 * Math.sqrt(w / h))}px` : "";
    return `<a class="mc-spread__item mc-spread__item--${i % 2 ? "right" : "left"}${wide ? " mc-spread__item--wide" : ""}" href="${p.href || `/work/${p.slug}/`}">
  <span class="mc-spread__art" style="aspect-ratio:${w} / ${h};${wide}"><canvas data-photo="${photo ? photo.src : ""}"${photo && photo.cardInk ? ` data-ink="${photo.cardInk}"` : ""}${photo && photo.levels === false ? ' data-levels="off"' : ""} role="img" aria-label="${esc(photo ? photo.alt : p.title)}"></canvas></span>
  <span class="mc-spread__text">
    <${headingLevel} class="mc-spread__title">${esc(p.title)}</${headingLevel}>
    <span class="mc-spread__meta">${esc(p.summary)}</span>
  </span>
</a>`;
  }).join("")}</div>`;
}

// Rows: a serif title with one line of text under it.
export function rows(list) {
  return `<div class="mc-rows">${list.map((r) => {
    const inner = `<span class="mc-row__title">${esc(r.title)}</span><span class="mc-row__text">${esc(r.text)}</span>`;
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

function foot() {
  return `<footer class="mc-wrap mc-foot">
  <div class="mc-foot__links">${link("GitHub", site.links.github)}${link("LinkedIn", site.links.linkedin)}${link("Substack", site.links.substack)}${link("Email", "mailto:" + site.email)}${link("Legacy", "/legacy/")}</div>
  <div class="mc-folio"><span>Built with love, by Nabhyaraj and Claude · Ahmedabad · Last updated ${site.updated}</span></div>
</footer>
<div class="mc-toast" id="toast" role="status" hidden></div>`;
}

export function page({ path, title, description = site.description, active, body, ink = "#00a0dc", jsonld = "", extraHead = "", scripts = [] }) {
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
${foot()}
<script src="${asset("mc/bundle.js")}" defer></script>
<script src="${asset("mc/site.js")}" defer></script>${scripts.map((n) => `\n<script src="${asset(n)}" defer></script>`).join("")}
</body>
</html>
`;
}

/* ---------- project poster ---------- */

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
// Relative luminance (WCAG), to choose ink or paper type on the poster colour.
const lum = (hex) => {
  const [r, g, b] = rgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// A project's first screen, after the ANALOG covers: the whole top in the project's colour, its
// picture printed as a duotone of a darker shade of that colour and black, the title large in
// the top left, the summary in Cormorant at the foot, and the facts in the bottom-right corner.
export function poster(p, photo) {
  const bg = photo.poster;
  const dark = lum(bg) < 0.18;
  // The colour plate is the poster colour pushed toward black; further on a dark poster, so it still shows.
  const light = photo.grain === "light";
  const mix = light ? 0.3 : dark ? 0.25 : 0.5;
  const shade = toHex(rgb(bg).map((v, i) => v * mix + rgb(light ? "#f6f3ec" : "#161514")[i] * (1 - mix)));
  const src = photo.posterSrc || photo.src;
  // A wide picture sits lower, under the title.
  const [w, h] = webpSize(src);
  return `<section class="mc-poster${dark ? " mc-poster--dark" : ""}${w / h > 1.6 ? " mc-poster--wide" : ""}" style="--poster:${bg}" aria-labelledby="hero-title">
  <canvas class="mc-poster__print" data-poster="${src}" data-shade="${shade}"${light ? ' data-key="#f6f3ec"' : ""} data-fx="drift"${photo.levels === false ? ' data-levels="off"' : ""} role="img" aria-label="${esc(photo.alt)}"></canvas>
  <h1 class="mc-poster__head" id="hero-title">${esc(p.title)}</h1>
  <p class="mc-poster__line">${esc(p.summary)}</p>
  <dl class="mc-poster__facts">${p.sheet.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
</section>`;
}
