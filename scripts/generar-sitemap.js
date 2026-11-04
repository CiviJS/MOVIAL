'use strict';

/**
 * Genera public/sitemap.xml (páginas + imágenes) a partir del código del sitio.
 * Ejecutar desde la raíz:  node scripts/generar-sitemap.js
 * Sin dependencias. tests/validate.js falla si el sitemap quedó desactualizado.
 *
 * - Páginas: todos los index.html de public/ con canonical propio, sin noindex
 *   ni redirección. Orden: inicio, servicios, cobertura.
 * - Imágenes: las <img> y el fondo del hero de cada página, más las del catálogo
 *   en la home (donde se muestran). Una imagen repetida va a una sola página:
 *   la home si aparece en más de la mitad del sitio (el logo); si no, la de
 *   servicio si aparece en alguna; si no la home; si no la primera.
 * - lastmod: fecha del último commit del archivo; si tiene cambios sin commit,
 *   la fecha de modificación en disco.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const DOMINIO = 'https://movial.com.co';
const MAX_IMAGENES = 1000;

const escXml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
/* Ñ y tildes en %XX; los paréntesis quedan literales (válidos en URL): Cloudflare
   redirige %28/%29 a ( ) con 307, y el sitemap debe llevar la URL final */
const codificar = ruta => ruta.split('/').map(seg => encodeURIComponent(decodeURIComponent(seg))).join('/');
const limpio = s => String(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function paginas() {
  const lista = [];
  (function recorrer(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) recorrer(p);
      else if (e.name === 'index.html') lista.push(p);
    }
  })(PUBLIC);
  const salida = [];
  for (const archivo of lista) {
    const html = fs.readFileSync(archivo, 'utf8');
    const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
    const robots = (html.match(/<meta name="robots" content="([^"]+)"/) || [])[1] || '';
    if (!canonical || /noindex/i.test(robots) || /http-equiv="refresh"/i.test(html)) continue;
    const rel = path.relative(PUBLIC, archivo).split(path.sep).join('/');
    const esperado = DOMINIO + '/' + rel.replace(/index\.html$/, '');
    if (canonical !== esperado) continue;
    salida.push({ archivo, rel, url: canonical, html });
  }
  const grupo = u => u === DOMINIO + '/' ? 0 : u.includes('/servicios/') ? 1 : u === DOMINIO + '/cobertura/' ? 2 : 3;
  return salida.sort((a, b) => grupo(a.url) - grupo(b.url) || a.url.localeCompare(b.url));
}

function fecha(archivo) {
  const rel = path.relative(ROOT, archivo);
  try {
    const sucio = execFileSync('git', ['status', '--porcelain', '--', rel], { cwd: ROOT }).toString().trim();
    const log = execFileSync('git', ['log', '-1', '--format=%cs', '--', rel], { cwd: ROOT }).toString().trim();
    if (!sucio && log) return log;
  } catch (e) { /* sin git: fecha del archivo */ }
  const d = fs.statSync(archivo).mtime;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* Fondos del hero definidos en el CSS (versión de escritorio) */
function fondosHero() {
  const css = fs.readFileSync(path.join(PUBLIC, 'css/estilos.css'), 'utf8').replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const mapa = {};
  for (const m of css.matchAll(/\.hero-foto(--[a-z0-9-]+)?\{[^}]*background-image:url\("\.\.\/([^"]+)"\)/g)) mapa[m[1] || ''] = m[2];
  return mapa;
}

/* Imágenes del catálogo: se leen los arreglos de catalogo.js sin ejecutar el resto */
function catalogo() {
  const js = fs.readFileSync(path.join(PUBLIC, 'js/catalogo.js'), 'utf8');
  const familias = [['CATALOGO', 'img', 'Señal reglamentaria'], ['CATALOGO_PREV', 'imagePath', 'Señal preventiva'], ['CATALOGO_INFO', 'imagePath', 'Señal informativa'], ['CATALOGO_DISP', 'imagePath', 'Dispositivo vial']];
  const items = [];
  for (const [nombre, campo, tipo] of familias) {
    const m = js.match(new RegExp('var ' + nombre + ' = (\\[[\\s\\S]*?\\]);'));
    if (!m) throw new Error('No se encontró ' + nombre + ' en catalogo.js');
    for (const p of vm.runInNewContext(m[1])) if (p[campo]) items.push({ src: p[campo], titulo: p.nombre, pie: `${tipo}: ${p.nombre}` });
  }
  return items;
}

function imagenesDe(pagina, hero) {
  const html = pagina.html.replace(/<noscript[\s\S]*?<\/noscript>/g, '');
  const base = path.posix.dirname(pagina.rel);
  const res = [];
  const h1 = limpio((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '');
  const clase = (html.match(/class="hero-foto( hero-foto(--[a-z0-9-]+))?"/) || []);
  if (clase.length) {
    const img = hero[clase[2] || ''];
    if (img) res.push({ ruta: img, titulo: h1, pie: `Imagen principal de la página: ${h1}` });
  }
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    const src = (tag.match(/\bsrc="([^"]+)"/) || [])[1];
    if (!src || /^(data:|https?:)/.test(src)) continue;
    const alt = (tag.match(/\balt="([^"]*)"/) || [])[1] || '';
    const antes = html.slice(Math.max(0, m.index - 1500), m.index);
    const pieTrabajo = (antes.match(/data-pie="([^"]*)"[^]*$/) || [])[1];
    const despues = html.slice(m.index, m.index + 600);
    const figcap = (despues.match(/^[\s\S]*?<figcaption>([\s\S]*?)<\/figcaption>/) || [])[1];
    res.push({ ruta: path.posix.normalize(path.posix.join(base, src)), titulo: alt, pie: limpio(figcap || pieTrabajo || alt) });
  }
  return res;
}

function generar() {
  const lista = paginas();
  const hero = fondosHero();
  const porImagen = new Map();
  lista.forEach((p, i) => {
    const imgs = imagenesDe(p, hero);
    if (p.url === DOMINIO + '/') for (const c of catalogo()) imgs.push({ ruta: c.src, titulo: c.titulo, pie: c.pie });
    for (const im of imgs) {
      const ruta = decodeURIComponent(im.ruta).replace(/^\/+/, '');
      if (!fs.existsSync(path.join(PUBLIC, ruta))) continue;
      if (!porImagen.has(ruta)) porImagen.set(ruta, []);
      porImagen.get(ruta).push({ indice: i, titulo: im.titulo, pie: im.pie });
    }
  });
  const asignadas = lista.map(() => []);
  for (const [ruta, usos] of porImagen) {
    const enServicio = usos.find(u => lista[u.indice].url.includes('/servicios/'));
    const enInicio = usos.find(u => lista[u.indice].url === DOMINIO + '/');
    /* Lo que aparece en más de la mitad de las páginas (el logo) es del sitio: va a la home */
    const comun = new Set(usos.map(u => u.indice)).size > lista.length / 2;
    const elegido = (comun && enInicio) || enServicio || enInicio || usos[0];
    const titulo = usos.find(u => u.indice === elegido.indice && u.titulo) || elegido;
    asignadas[elegido.indice].push({ ruta, titulo: titulo.titulo || path.basename(ruta, path.extname(ruta)), pie: titulo.pie || titulo.titulo });
  }
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n';
  const resumen = [];
  lista.forEach((p, i) => {
    const imgs = asignadas[i];
    if (imgs.length > MAX_IMAGENES) throw new Error(`${p.url} supera ${MAX_IMAGENES} imágenes`);
    xml += `  <url>\n    <loc>${escXml(p.url)}</loc>\n    <lastmod>${fecha(p.archivo)}</lastmod>\n`;
    for (const im of imgs) {
      xml += `    <image:image>\n      <image:loc>${escXml(DOMINIO + '/' + codificar(im.ruta))}</image:loc>\n      <image:title>${escXml(im.titulo)}</image:title>\n      <image:caption>${escXml(im.pie)}</image:caption>\n    </image:image>\n`;
    }
    xml += '  </url>\n';
    resumen.push([p.url.replace(DOMINIO, ''), imgs.length]);
  });
  xml += '</urlset>\n';
  return { xml, resumen };
}

module.exports = { generar };

if (require.main === module) {
  const { xml, resumen } = generar();
  fs.writeFileSync(path.join(PUBLIC, 'sitemap.xml'), xml, 'utf8');
  for (const [u, n] of resumen) console.log(`${String(n).padStart(4)}  ${u}`);
  console.log(`${resumen.length} páginas · ${resumen.reduce((a, r) => a + r[1], 0)} imágenes · ${(Buffer.byteLength(xml) / 1024).toFixed(1)} KB`);
}
