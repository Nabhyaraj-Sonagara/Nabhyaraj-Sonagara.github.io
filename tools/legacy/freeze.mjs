// Freezes the site as it was at one commit into legacy/<name>/, for the /legacy exhibition.
//   node tools/legacy/freeze.mjs <commit> <name>
// Copies the served files from that commit, points every link to the site's own pages at the frozen
// copy, and marks each page noindex so the old designs never compete with the live site in search.
// Links to /Iris/ and /Basalt/ stay pointed at those live sites, which are not part of any redesign.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [commit, name] = process.argv.slice(2);
if (!commit || !/^[a-z0-9-]+$/.test(name || "")) {
  console.error("Usage: node tools/legacy/freeze.mjs <commit> <name>   (name: lowercase letters, digits, dashes)");
  process.exit(1);
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SITE = "https://nabhyaraj-sonagara.github.io";
const BASE = `/legacy/${name}/`;
const OUT = join(ROOT, "legacy", name);

// Source, tooling and site-wide files are not part of a design, and only the root 404 is ever served.
const SKIP = /^(src|tools|legacy|Iris)\/|^(README\.md|sitemap\.xml|robots\.txt|CNAME|404\.html|\.gitignore|\.nojekyll)$/;
const TEXT = /\.(html|css|js|mjs|svg|json|txt|xml)$/;
const git = (...a) => execFileSync("git", a, { cwd: ROOT, maxBuffer: 1 << 28 });

const files = git("ls-tree", "-r", "--name-only", commit).toString().split("\n").filter((f) => f && !SKIP.test(f));
if (existsSync(OUT)) rmSync(OUT, { recursive: true });

// A root-relative path to the site's own pages moves under BASE; /Iris/, /Basalt/ and /legacy/ stay where they are.
const keep = (p) => /^(Iris\/|Basalt\/|legacy\/|\/)/.test(p);
const move = (p) => (keep(p) ? "/" + p : BASE + p);

function rewrite(text, file) {
  let t = text
    // Full URLs to this site, in links, canonical tags and social cards.
    .replace(new RegExp(SITE.replace(/[.]/g, "\\.") + "/([^\"'\\s<>)]*)", "g"), (_, p) => SITE + move(p))
    // Root-relative attributes, meta refresh targets, CSS url() and JSON href fields.
    .replace(/\b(href|src|action|poster)=(["'])\/(?!\/)/g, (_, a, q) => `${a}=${q}${BASE}`)
    .replace(/(url=)\/(?!\/)/g, `$1${BASE}`)
    .replace(/url\((["']?)\/(?!\/)/g, (_, q) => `url(${q}${BASE}`)
    .replace(/("href"\s*:\s*")\/(?!\/)/g, `$1${BASE}`);
  // Undo the move for the live Iris and Basalt sites and anything already under /legacy/.
  t = t.replace(new RegExp(BASE.replace(/\//g, "\\/") + "(Iris\\/|Basalt\\/|legacy\\/)", "g"), "/$1");
  // The Kinetic script decides the board transition by testing the path for /interests/.
  if (/site\.js$/.test(file)) t = t.replace("/^\\/interests\\/?$/", `/^\\/legacy\\/${name}\\/interests\\/?$/`);
  if (file.endsWith(".html")) {
    t = t.replace(/<meta name="robots"[^>]*>\s*/g, "");
    t = t.replace(/<meta charset="utf-8">/i, (m) => `${m}\n<meta name="robots" content="noindex">`);
  }
  return t;
}

for (const f of files) {
  const buf = git("show", `${commit}:${f}`);
  const dest = join(OUT, f);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, TEXT.test(f) ? rewrite(buf.toString("utf8"), f) : buf);
}
console.log(`Froze ${files.length} files from ${commit} into legacy/${name}/`);
