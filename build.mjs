// =====================================================================
//  Build de production — sans aucune dépendance (Node.js 18+ suffit)
//  Usage :  node build.mjs        → génère le dossier dist/ à déployer
//
//  Sources (à modifier)       Production (générée, ne pas modifier)
//  index.html                 dist/index.html  — HTML allégé
//  style.css                  dist/style.css   — CSS minifié
//  script.js                  dist/script.js   — commentaires retirés
//  assets/                    dist/assets/     — copie
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const kb = s => (Buffer.byteLength(s) / 1024).toFixed(1) + ' Ko';

/* ---------- Minification CSS (sûre : ne touche jamais l'intérieur des chaînes) ---------- */
function minifyCss(css) {
  let out = '', i = 0;
  while (i < css.length) {
    const ch = css[i];
    if (ch === '"' || ch === "'") {                       // chaîne : recopiée telle quelle
      let j = i + 1;
      while (j < css.length && css[j] !== ch) j += css[j] === '\\' ? 2 : 1;
      out += css.slice(i, j + 1); i = j + 1; continue;
    }
    if (ch === '/' && css[i + 1] === '*') {               // commentaire : supprimé
      const end = css.indexOf('*/', i + 2);
      i = end < 0 ? css.length : end + 2; continue;
    }
    if (/\s/.test(ch)) {                                  // espaces : réduits à un seul…
      while (i < css.length && /\s/.test(css[i])) i++;
      const prev = out[out.length - 1], next = css[i];
      // …et supprimés autour de la ponctuation qui n'en a pas besoin
      if (!prev || '{};,>'.includes(prev) || '{};,>!'.includes(next) || next === undefined) continue;
      if (next === ':' && !/[a-z)]/i.test(prev)) continue;
      out += ' '; continue;
    }
    out += ch; i++;
  }
  return out.replace(/;}/g, '}');
}

/* ---------- Allègement HTML (préserve <pre>, <script> et <textarea>) ---------- */
function minifyHtml(html) {
  const keep = [];
  html = html.replace(/<(pre|script|textarea)\b[\s\S]*?<\/\1>/gi, m => `\u0000${keep.push(m) - 1}\u0000`);
  html = html
    .replace(/<!--(?!\[if)[\s\S]*?-->/g, '')   // commentaires
    .replace(/\n\s*/g, '\n')                    // indentation
    .replace(/\n+/g, '\n');
  return html.replace(/\u0000(\d+)\u0000/g, (_, n) => keep[+n]);
}

/* ---------- JS : uniquement les commentaires de ligne/bloc en début de ligne (sans risque) ---------- */
function stripJsComments(js) {
  return js
    .replace(/^\s*\/\*[\s\S]*?\*\/\s*$/gm, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\n{2,}/g, '\n');
}

/* ---------- Build ---------- */
// dist/ n'est pas supprimé (sous Windows, OneDrive ou un serveur local peuvent le verrouiller) :
// syncDir() recopie seulement les fichiers modifiés et retire ceux qui n'existent plus dans la source.
function syncDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  const names = new Set(fs.readdirSync(src));
  for (const name of names) {
    const s = path.join(src, name), d = path.join(dst, name), st = fs.statSync(s);
    if (st.isDirectory()) { syncDir(s, d); continue; }
    let dt = null; try { dt = fs.statSync(d); } catch {}
    if (!dt || dt.size !== st.size || dt.mtimeMs < st.mtimeMs) fs.copyFileSync(s, d);
  }
  for (const name of fs.readdirSync(dst)) if (!names.has(name)) {
    try { fs.rmSync(path.join(dst, name), { recursive: true, force: true }); } catch {}
  }
}
fs.mkdirSync(dist, { recursive: true });

// CSS : minifié mais gardé dans un fichier séparé (mesuré : l'intégrer dans la page alourdit
// l'analyse du document et dégrade le temps de blocage sur mobile).
const css = minifyCss(read('style.css'));
fs.writeFileSync(path.join(dist, 'style.css'), css);
const html = minifyHtml(read('index.html'));
fs.writeFileSync(path.join(dist, 'index.html'), html);

const js = stripJsComments(read('script.js'));
fs.writeFileSync(path.join(dist, 'script.js'), js);

syncDir(path.join(root, 'assets'), path.join(dist, 'assets'));
for (const f of ['_headers', 'robots.txt', 'favicon.ico']) if (fs.existsSync(path.join(root, f))) fs.copyFileSync(path.join(root, f), path.join(dist, f));

console.log(`dist/index.html  ${kb(html)}  (source : ${kb(read('index.html'))})`);
console.log(`dist/style.css   ${kb(css)}  (source : ${kb(read('style.css'))})`);
console.log(`dist/script.js   ${kb(js)}  (source : ${kb(read('script.js'))})`);
console.log('dist/assets/     copié');
console.log('✔ Build terminé — déploie le contenu du dossier dist/');
