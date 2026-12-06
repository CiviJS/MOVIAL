'use strict';

/**
 * Validación estática del sitio Movial (HTML/CSS/JS puro).
 * Ejecutar con Node:  node tests/validate.js
 * No requiere dependencias. Devuelve exit code 1 si algo falla.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');

let failures = 0;
let passes = 0;

function check(name, condition, detail = '') {
  const ok = Boolean(condition);
  if (ok) passes++;
  else failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}${detail ? ' :: ' + detail : ''}`);
}

function read(rel) {
  try {
    return fs.readFileSync(path.join(ROOT, rel), 'utf8');
  } catch (e) {
    return null;
  }
}

function fileExists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

// ---------------------------------------------------------------------------
// 1. Archivos esenciales existen
// ---------------------------------------------------------------------------
check('existe public/index.html', fileExists('public/index.html'));
check('existe public/js/sitio.js', fileExists('public/js/sitio.js'));
check('existe public/js/catalogo.js', fileExists('public/js/catalogo.js'));
check('existe public/css/estilos.css', fileExists('public/css/estilos.css'));
check('existe wrangler.json', fileExists('wrangler.json'));

const indexHtml = read('public/index.html');
const catalogoJs = read('public/js/catalogo.js');
check('catalogo.js: trato de usted, sin tuteo', !/\b(tu cotización|has agregado|Elige los|necesites|asesorarte|requieres)\b/i.test(catalogoJs || ''));
const sitioJs = read('public/js/sitio.js');
check('sitio.js: GA4 activo con G-NZRRMM7NSE, cargado tras la página', (sitioJs || '').includes("var GA_ID = 'G-NZRRMM7NSE';") && /addEventListener\('load'/.test(sitioJs || ''));
check('sitio.js: clic_whatsapp en cualquier enlace wa.me (delegado en document)', /closest\('a\[href\*="wa\.me\/"\]'\)[\s\S]{0,400}movialEvento\('clic_whatsapp'/.test(sitioJs || ''));
check('sitio.js: video_play al tocar una tarjeta (con el nombre) y video_portada_sonido en "Ver con sonido"', /movialEvento\('video_play', \{ video: /.test(sitioJs || '') && /closest\('\.hero-video-sonido'\)\) window\.movialEvento\('video_portada_sonido'/.test(sitioJs || '') && !/'ver_video'/.test(sitioJs || ''));
check('catalogo.js: cotizacion_enviada con el número de productos', /movialEvento\('cotizacion_enviada', \{[^}]*productos: carrito\.length/.test(catalogoJs || '') && !(catalogoJs || '').includes("'envio_cotizacion'"));
check('index.html: la política de datos menciona Google Analytics', /<div id="politica-datos"[\s\S]*?Google Analytics para medir las visitas de forma agregada[\s\S]*?<\/div>\s*<\/div>/.test(read('public/index.html') || ''));

// ---------------------------------------------------------------------------
// 2. IDs que el JS referencia deben existir en el HTML
// ---------------------------------------------------------------------------
const idsEsperados = [
  'abrirMenu', 'menu', 'catGrid', 'catBuscar', 'catCarritoBtn',
  'cotCab', 'cotCuerpo', 'cotSecVaciar', 'cotSecEnviar', 'lightbox',
  'lbImg', 'lbBadge', 'lbTxt', 'irCatalogo', 'catAbrir', 'catCuerpo',
  'catMas', 'catVacio', 'catTotal', 'catRuta', 'catTabTodos'
];
for (const id of idsEsperados) {
  check(`index.html tiene id="${id}"`, indexHtml && indexHtml.includes(`id="${id}"`));
}

// ---------------------------------------------------------------------------
// 3. Clases que el JS/CSS seleccionan (sin el punto)
// ---------------------------------------------------------------------------
const clasesEsperadas = [
  'servicio-bloque', 'trabajo-item', 'trabajo-img', 'trabajo-ver',
  'menu-toggle', 'hamburguesa', 'seccion', 'rejilla'
];
for (const cls of clasesEsperadas) {
  check(`index.html tiene clase "${cls}"`, indexHtml && indexHtml.includes(`class="${cls}`));
}

// ---------------------------------------------------------------------------
// 4. WhatsApp: teléfono correcto en enlaces wa.me
// ---------------------------------------------------------------------------
check('index.html enlaza WhatsApp +573138595695',
  indexHtml && indexHtml.includes('wa.me/573138595695'));

// ---------------------------------------------------------------------------
// 5. Sub-páginas de servicios existen
// ---------------------------------------------------------------------------
const servicios = [
  'servicios/demarcacion-vial/index.html',
  'servicios/estudios-transito-barranquilla/index.html',
  'servicios/planes-manejo-transito/index.html',
  'servicios/senalizacion-vial/index.html',
  'servicios/pesv-barranquilla/index.html'
];
for (const s of servicios) {
  check(`existe public/${s}`, fileExists('public/' + s));
}

// ---------------------------------------------------------------------------
// 5b. Páginas públicas: SEO básico y rutas locales
// ---------------------------------------------------------------------------
const sitemapXml = read('public/sitemap.xml') || '';
{
  // Sitemap único, generado por scripts/generar-sitemap.js (lastmod se compara aparte: depende de git)
  const sinFechas = s => s.replace(/\r\n/g, '\n').replace(/<lastmod>[^<]*<\/lastmod>/g, '');
  let esperado = '';
  try { esperado = require('../scripts/generar-sitemap.js').generar().xml; } catch (e) { console.log('  generar-sitemap:', e.message); }
  check('sitemap.xml al día (node scripts/generar-sitemap.js)', esperado !== '' && sinFechas(esperado) === sinFechas(sitemapXml));
  check('sitemap.xml: lastmod en formato AAAA-MM-DD en cada URL', (sitemapXml.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g) || []).length === (sitemapXml.match(/<url>/g) || []).length);
  check('sitemap.xml: sin changefreq ni priority', !/<(changefreq|priority)>/.test(sitemapXml));
  const robots = read('public/robots.txt') || '';
  check('robots.txt declara solo https://movial.com.co/sitemap.xml', /^Sitemap: https:\/\/movial\.com\.co\/sitemap\.xml$/m.test(robots) && (robots.match(/^Sitemap:/gm) || []).length === 1);
  check('no queda un segundo sitemap (MySites.xml)', !fs.existsSync(path.join(ROOT, 'public/MySites.xml')));
}
const territorios = ["atlantico","bolivar","cesar","cordoba","la-guajira","magdalena","sucre","cartagena","santa-marta"];
const paginasTerritorio = territorios.map(t => `cobertura/${t}/index.html`);
const paginasCiudad = ['senalizacion-vial-barranquilla/index.html', 'proyectos-en-colombia/index.html'];
const todasLasPaginas = ['index.html', ...servicios, 'cobertura/index.html', ...paginasTerritorio, ...paginasCiudad];
for (const rel of todasLasPaginas) {
  const html = read('public/' + rel);
  check(`existe public/${rel}`, html !== null);
  if (!html) continue;
  const dir = path.posix.dirname(rel);
  const url = 'https://movial.com.co/' + (dir === '.' ? '' : dir + '/');
  check(`${rel}: canonical correcto`, html.includes(`<link rel="canonical" href="${url}">`));
  check(`${rel}: está en sitemap.xml`, sitemapXml.includes(`<loc>${url}</loc>`));
  check(`${rel}: un solo h1`, (html.match(/<h1[\s>]/g) || []).length === 1);
  check(`${rel}: tiene id="anio"`, html.includes('id="anio"'));
  check(`${rel}: ningún [PENDIENTE] o [VERIFICAR] visible`, !/\[(PENDIENTE|VERIFICAR)/.test(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<section[^>]*\shidden[^>]*>[\s\S]*?<\/section>/g, '').replace(/<dl class="trabajo-meta" hidden>[\s\S]*?<\/dl>/g, '')));
  check(`${rel}: trato de usted, sin tuteo`, !/\b(tu cotización|tu solicitud|tu proyecto|tu vía|necesitas|Elige |Escríbenos|Cuéntanos|puedes |te cotizamos|has agregado|Ábrelo|asesorarte|requieres)\b/i.test(html.replace(/<script[\s\S]*?<\/script>/g, '')));
  check(`${rel}: enlaces internos sin index.html`, !/href="(?!https?:)[^"]*index\.html/.test(html));
  check(`${rel}: sin afirmar fabricación o venta propia`, !/fabric|fábrica|producimos|comprar señales|venta e instalación/i.test(html));
  check(`${rel}: sin mencionar certificaciones (pedido del cliente: MOVIAL no está certificada)`, !/certific|acreditad|cumplimiento normativo|según norma|criterios de calidad/i.test(html));
  const navegacion = (html.match(/<nav class="menu"[\s\S]*?<\/nav>/) || [''])[0];
  check(`${rel}: Cobertura aparece una vez en el menú`, (navegacion.match(/>Cobertura<\/a>/g) || []).length === 1);
  check(`${rel}: atributos data-label bien formados`, !/data-label="[^"]*</.test(html));
  check(`${rel}: sin afirmar presencia nacional`, !/presencia nacional/i.test(html));
  const bloques = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  let jsonOk = bloques.length > 0;
  for (const b of bloques) { try { JSON.parse(b[1]); } catch (e) { jsonOk = false; } }
  check(`${rel}: JSON-LD válido`, jsonOk);
  const faqSchema = bloques.map(b => JSON.parse(b[1])).find(j => j['@type'] === 'FAQPage');
  if (faqSchema) {
    const visibles = [...html.matchAll(/<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)]
      .map(m => [m[1].trim(), m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()]);
    const distintas = faqSchema.mainEntity.filter(q => !visibles.some(([p, r]) => p === q.name && r === q.acceptedAnswer.text.replace(/\s+/g, ' ').trim()));
    check(`${rel}: FAQ visible igual al schema`, distintas.length === 0, distintas.map(q => q.name).join(' | '));
  }
  check(`${rel}: sin afirmaciones comerciales pendientes`, !/acompaña la radicación|personal propio|cuadrilla especializada|lista para radicar|Elaboramos y acompañamos/i.test(html));
  const srcsetRotos = [];
  for (const m of html.matchAll(/srcset="([^"]+)"/g)) {
    for (const c of m[1].split(',')) {
      const ref = c.trim().split(/\s+/)[0];
      if (!fileExists('public/' + decodeURI(path.posix.join(dir, ref)))) srcsetRotos.push(ref);
    }
  }
  check(`${rel}: srcset existe en disco`, srcsetRotos.length === 0, srcsetRotos.join(', '));
  check(`${rel}: sin depender de Google Fonts`, !/fonts\.(googleapis|gstatic)\.com/.test(html));
  check(`${rel}: carga sitio.min.js para la vista previa local`, html.includes('js/sitio.min.js'));
  check(`${rel}: carga estilos.min.css`, html.includes('css/estilos.min.css'));
  check(`${rel}: sin precargar fuentes`, !html.includes('as="font"'));
  const rotas = [];
  for (const m of html.matchAll(/(?:href|src)="([^"#?]+)[^"]*"/g)) {
    const ref = m[1];
    if (/^(?:[a-z]+:|\/\/)/i.test(ref)) continue;
    const abs = ref.startsWith('/') ? ref.slice(1) : path.posix.join(dir, ref);
    const destino = abs === '.' || abs.endsWith('/') || ref.endsWith('/') ? path.posix.join(abs, 'index.html') : abs;
    if (!fileExists('public/' + decodeURI(destino))) rotas.push(ref);
  }
  check(`${rel}: rutas locales existen`, rotas.length === 0, rotas.join(', '));
}

// ---------------------------------------------------------------------------
// 5b2. Páginas territoriales: estructura comercial y URLs de Barranquilla intactas
// ---------------------------------------------------------------------------
const titulos = new Set(), descripciones = new Set(), h1s = new Set();
for (const rel of paginasTerritorio) {
  const html = read('public/' + rel) || '';
  titulos.add((html.match(/<title>([^<]*)/) || [])[1]);
  descripciones.add((html.match(/name="description" content="([^"]*)/) || [])[1]);
  h1s.add((html.match(/<h1>([^<]*)/) || [])[1]);
  for (const id of ['senalizacion', 'demarcacion', 'estudios', 'pmt', 'municipios', 'condiciones', 'preguntas']) {
    check(`${rel}: sección #${id}`, html.includes(`id="${id}"`));
  }
  for (const s of ['senalizacion-vial', 'demarcacion-vial', 'estudios-transito-barranquilla', 'planes-manejo-transito']) {
    check(`${rel}: enlaza a ${s}`, html.includes(`../../servicios/${s}/`));
  }
  check(`${rel}: CTA a WhatsApp`, html.includes('wa.me/573138595695'));
  check(`${rel}: aclara condiciones de cobertura`, html.includes('no implica sedes, oficinas ni personal permanente'));
  check(`${rel}: sin dirección en schema`, !html.includes('streetAddress'));
  check(`${rel}: no condiciona los servicios confirmados`, !/la disponibilidad(,| se | y la logística)/i.test(html));
  check(`public/cobertura/index.html enlaza a ${rel}`, (read('public/cobertura/index.html') || '').includes(`href="${rel.split('/')[1]}/"`));
}
check('territorios: titles únicos', titulos.size === paginasTerritorio.length);
check('territorios: descriptions únicas', descripciones.size === paginasTerritorio.length);
check('territorios: H1 únicos', h1s.size === paginasTerritorio.length);
const barranquilla = {
  'servicios/demarcacion-vial/index.html': 'Demarcación Vial en Barranquilla | Pintura y Tachas | Movial SVA',
  'servicios/estudios-transito-barranquilla/index.html': 'Estudios de Tránsito en Barranquilla | Aforos y Movilidad | Movial SVA',
  'servicios/planes-manejo-transito/index.html': 'Planes de Manejo de Tránsito y PESV en Barranquilla | Movial SVA',
  'servicios/senalizacion-vial/index.html': 'Señalización Vial para Proyectos en Barranquilla | Movial SVA'
};
for (const [rel, titulo] of Object.entries(barranquilla)) {
  check(`${rel}: title de Barranquilla intacto`, (read('public/' + rel) || '').includes(`<title>${titulo}</title>`));
}

// ---------------------------------------------------------------------------
// 5b1c. Galería "Nuestro trabajo en campo" (encargo 2026-12-02-galeria-trabajos)
// ---------------------------------------------------------------------------
{
  const sec = ((indexHtml || '').match(/<section[^>]*id="proyectos"[\s\S]*?<\/section>/) || [''])[0];
  const items = [...sec.matchAll(/<article class="trabajo-item[^"]*"[\s\S]*?<\/article>/g)].map(m => m[0]);
  const titulo = a => (a.match(/<h3 class="trabajo-titulo">([^<]*)<\/h3>/) || [])[1] || '';
  const cat = a => (a.match(/<p class="trabajo-cat">([^<]*)<\/p>/) || [])[1] || '';
  const imgs = [...sec.matchAll(/<img [^>]*class="trabajo-img"[^>]*>/g)].map(m => m[0]);
  check(`galería: 14 tarjetas, una por trabajo (${items.length})`, items.length === 14);
  check(`galería: todas las fotos siguen en el HTML (${imgs.length} de 24)`, imgs.length === 24);
  check('galería: cada foto con alt, width y height', imgs.every(i => /\salt="[^"]{8,}"/.test(i) && /\swidth="\d+"/.test(i) && /\sheight="\d+"/.test(i)));
  check('galería: loading="lazy" en todas menos la primera', !/loading=/.test(imgs[0] || 'loading=') && imgs.slice(1).every(i => i.includes('loading="lazy"')));
  check('galería: fotos en disco', imgs.every(i => fileExists('public/' + (i.match(/src="([^"]+)"/) || [])[1])));
  check('galería: sin fotos achurado-* (marcadas NO USAR)', !/achurado/i.test(sec));
  check('galería: categoría y H3 en cada tarjeta', items.every(a => cat(a) && titulo(a)));
  // Regla: "Antes / Después" solo si la segunda foto se ve claramente terminada. Hoy ningún par lo cumple.
  const ad = items.filter(a => a.includes('data-par="antes-despues"') || /data-etiqueta="(Antes|Después)"/.test(a)).map(titulo);
  check(`galería: ninguna tarjeta dice "Antes / Después" (ningún par muestra la obra terminada) (${ad.join(', ') || 'ninguna'})`, ad.length === 0);
  check('galería: cuadrilla de reductores y andenes 1 y 2 con "1 de 2" y categoría "Obra en curso"', ['Cuadrilla instalando reductores', 'Andenes de acceso 1 y 2'].every(t => { const a = items.find(x => titulo(x) === t) || ''; return a.includes('data-par="fotos"') && a.includes('trabajo-cambiar-txt">1 de 2') && cat(a) === 'Obra en curso'; }));
  check('galería: ninguna foto en obra dice "terminado" en el alt (andenes 1 y 2)', !/alt="[^"]*terminad/i.test(items.find(x => titulo(x) === 'Andenes de acceso 1 y 2') || 'alt="terminad'));
  const pares = items.filter(a => (a.match(/class="trabajo-img"/g) || []).length === 2);
  check('galería: las tarjetas de dos fotos tienen etiqueta y botón para cambiar', pares.every(a => a.includes('class="trabajo-cambiar"') && (a.includes('data-etiqueta="Después"') ? a.includes('data-etiqueta="Antes"') : a.includes('data-etiqueta="1 de 2"') && a.includes('data-etiqueta="2 de 2"'))));
  const bq = items.filter(a => a.includes('<span class="trabajo-lugar">Barranquilla</span>'));
  check('galería: 2 tarjetas del parqueadero de Barranquilla, categoría Demarcación', bq.length === 2 && bq.every(a => cat(a) === 'Demarcación') && ['sendero-peatonal-barranquilla', 'celda-discapacidad-cebra-barranquilla'].every(f => bq.some(a => a.includes(`images/trabajos/${f}.webp`))));
  const noct = items.map(cat).map(c => c === 'Nocturno');
  check('galería: las nocturnas van al final', noct.indexOf(true) >= 0 && noct.slice(noct.indexOf(true)).every(Boolean));
  check('galería: empieza por la cuadrilla instalando reductores', titulo(items[0] || '') === 'Cuadrilla instalando reductores');
  check('galería: contador del carrusel y botón "Ver más trabajos"', /<p class="trabajos-contador"[^>]*><span class="trabajos-actual">1<\/span> \/ 14<\/p>/.test(sec) && /<button class="btn btn-linea trabajos-mas"[^>]*>Ver más trabajos<\/button>/.test(sec));
  check('galería: "Cotizar un proyecto similar" al final de la sección', sec.lastIndexOf('Cotizar un proyecto similar') > sec.lastIndexOf('</article>') && sec.lastIndexOf('Cotizar un proyecto similar') > sec.indexOf('trabajos-mas'));
  const css = read('public/css/estilos.css') || '';
  const hoverNone = [...css.matchAll(/@media\(hover:none\)\{[\s\S]*?\n\}/g)].map(m => m[0]).filter(b => b.includes('.trabajo-ver')).join('\n');
  check('galería: en pantallas táctiles la flecha no queda blanca sin ícono al tocar', hoverNone.length > 0 && !/\.trabajo-ver\{[^}]*background:var\(--blanco\)/.test(hoverNone) && /\.trabajo-item:hover \.trabajo-ver\{[^}]*color:#fff/.test(hoverNone));
  check('galería: carrusel con scroll-snap al 85 % en celular y 3 columnas en computador', /@media\(max-width:767px\)\{[^}]*\.trabajos-red\{display:flex;[^}]*scroll-snap-type:x mandatory/.test(css) && css.includes('.trabajo-item{flex:0 0 85vw;scroll-snap-align:start}') && css.includes('@media(min-width:1024px){.trabajos-red{grid-template-columns:repeat(3,1fr)}}'));
}

// ---------------------------------------------------------------------------
// 5b2b. Marca "Movial SVA", pie con cobertura, páginas de ciudad y videos
// ---------------------------------------------------------------------------
for (const rel of todasLasPaginas) {
  const html = read('public/' + rel) || '';
  const pie = (html.match(/<footer>[\s\S]*?<\/footer>/) || [''])[0];
  check(`${rel}: title con la marca "Movial SVA"`, /<title>(Movial SVA \||[^<]*\| Movial SVA<\/title>)/.test(html));
  check(`${rel}: description sin "Movial" suelto`, !/name="description" content="[^"]*\bMovial\b(?! SVA)/.test(html));
  check(`${rel}: schema sin NIT ni razón social`, !/"(legalName|taxID)"/.test(html));
  check(`${rel}: schema sin name "Movial" suelto`, !/"name":\s*"Movial( SVA SAS)?"/.test(html));
  check(`${rel}: pie con "© Movial SVA" y sin NIT ni razón social`, pie.includes('2026</span> Movial SVA</span>') && !/NIT|Sva Sas/.test(pie));
  check(`${rel}: pie enlaza Barranquilla, Costa Caribe y Todo Colombia`, pie.includes('senalizacion-vial-barranquilla/">Barranquilla</a>') && pie.includes('cobertura/">Costa Caribe</a>') && pie.includes('proyectos-en-colombia/">Todo Colombia</a>'));
  // Videos: no se publica una tarjeta que no reproduce; ya no hay bloque #videos ni "Videos" en el menú
  const tarjetas = [...html.matchAll(/<div class="video"([^>]*)>/g)].map(m => m[1]);
  const visibles = tarjetas.filter(a => !/\shidden\b/.test(a));
  check(`${rel}: toda tarjeta de video visible tiene data-ig o data-yt`, visibles.every(a => /data-(ig|yt)="[^"\s]+"/.test(a)));
  check(`${rel}: posters de las tarjetas de video existen`, [...html.matchAll(/src="((?:\.\.\/)*)(images\/videos\/[^"]+)"/g)].every(m => fileExists('public/' + m[2])));
  check(`${rel}: sin bloque #videos ni "Videos" en el menú`, !html.includes('id="videos"') && !/#videos"/.test(html));
  check(`${rel}: el único MP4 es el de la portada del inicio`, rel === 'index.html' ? (html.match(/\.mp4\b/gi) || []).length === 1 : !/\.mp4\b/i.test(html));
  check(`${rel}: los reproductores de YouTube no vienen en el HTML`, !/<iframe/i.test(html));
  check(`${rel}: pie con "Ver todos en YouTube"`, pie.includes('<a href="https://www.youtube.com/@MovialSVA" target="_blank" rel="noopener">Ver todos en YouTube</a>'));
}
check('index.html: línea de cobertura bajo el encabezado', (indexHtml || '').includes('Base en <a href="senalizacion-vial-barranquilla/">Barranquilla</a>. Atendemos proyectos en la Costa Caribe y en el <a href="proyectos-en-colombia/">resto del país</a>.'));
// Videos dentro de la sección que explican (pedido 2026-12-02)
{
  const h = indexHtml || '';
  const seccionDe = id => (h.match(new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`)) || [''])[0];
  const hero = seccionDe('inicio');
  const video = (hero.match(/<video[^>]*>/) || [''])[0];
  check('portada: <video> autoplay muted loop playsinline preload="metadata" con poster', ['autoplay', 'muted', 'loop', 'playsinline', 'preload="metadata"', 'poster="images/videos/hero-cotizador.webp"'].every(a => video.includes(a)) && fileExists('public/images/videos/hero-cotizador.webp'));
  check('portada: MP4 propio, no YouTube', hero.includes('<source src="images/videos/hero-cotizador.mp4" type="video/mp4">') && !/data-yt=|youtube-nocookie/.test(hero));
  const mp4 = path.join(ROOT, 'public/images/videos/hero-cotizador.mp4');
  const pesoMp4 = fs.existsSync(mp4) ? fs.statSync(mp4).size : Infinity;
  check(`portada: video de menos de 2 MB (${(pesoMp4 / 1048576).toFixed(2)} MB)`, pesoMp4 < 2 * 1048576);
  check('portada: "Ver con sonido" abre el Short en YouTube y enlace a "Cotizar en el catálogo"', hero.includes('href="https://www.youtube.com/shorts/MP0ghVsOIZU" target="_blank" rel="noopener">Ver con sonido</a>') && hero.includes('href="#catBloque">Cotizar en el catálogo</a>'));
  check('portada: H1 y línea de cobertura sin cambios', hero.includes('<h1>Soluciones viales y señalización en Barranquilla</h1>') && hero.includes('class="hero-cobertura"'));
  const sjs = read('public/js/sitio.js') || '';
  check('sitio.js: el video de portada no arranca solo con prefers-reduced-motion', sjs.includes("v.removeAttribute('autoplay')") && sjs.includes('(prefers-reduced-motion: reduce)'));
  // Cada video junto a su servicio
  const productos = seccionDe('productos');
  const filas = [...productos.matchAll(/<div class="sv-fila">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/g)].map(m => m[0]);
  const fila = t => filas.find(f => f.includes(`<h3>${t}</h3>`)) || '';
  check('productos: parqueadero caos y silla de ruedas en demarcación de parqueaderos', ['mJAoyoBu6zM', 'e42zT4A7nJI'].every(id => fila('Demarcación de parqueaderos').includes(`data-yt="${id}"`)));
  check('productos: carros pasan volando en reductores', fila('Reductores de velocidad y dispositivos').includes('data-yt="62m-QbRTMz8"'));
  check('productos: niños de vacaciones junto a reductores, oculto hasta tener enlace', /<div class="video" data-yt="" hidden>\s*<button[^>]*>\s*<img src="images\/videos\/gancho-ninos-vacaciones\.webp"/.test(fila('Reductores de velocidad y dispositivos')));
  const faq = seccionDe('preguntas');
  const det = (faq.match(/<details[^>]*>\s*<summary>¿Por qué no hacer un reductor por nuestra cuenta\?<\/summary>[\s\S]*?<\/details>/) || [''])[0];
  check('FAQ: reductor por nuestra cuenta, con el video de los vecinos', det.includes('data-yt="Ff22J2m8BjA"') && det.includes('según el Manual de Señalización Vial'));
  check('FAQ: la pregunta nueva también está en el schema', h.includes('"name": "¿Por qué no hacer un reductor por nuestra cuenta?"'));
  check('inicio: tarjetas de YouTube solo en su sección (ninguna en servicios ni portada)', !seccionDe('servicios').includes('class="video"') && !hero.includes('class="video"'));
}
check('index.html: contacto y FAQ con la cobertura nueva', !/cobertura comercial en la Costa Atlántica|servicios en la Costa Atlántica:/.test(indexHtml || '') && (indexHtml || '').includes('Base en Barranquilla. Atendemos proyectos en la Costa Caribe y en el resto del país. Cuéntenos'));
check('index.html: areaServed incluye Colombia', /"Country", "name": "Colombia"/.test(indexHtml || ''));
check('ninguna página nombra Santander (pedido de Jaime)', todasLasPaginas.every(rel => !/santander/i.test(read('public/' + rel) || '')) && !/santander/i.test(sitemapXml));
check('_redirects: /senalizacion-vial-santander/ va a /proyectos-en-colombia/ con 301', (read('public/_redirects') || '').split(/\r?\n/).includes('/senalizacion-vial-santander/ /proyectos-en-colombia/ 301'));
// Videos de YouTube: sin Referer el reproductor muestra "Error 153"
check('_headers: Referrer-Policy strict-origin-when-cross-origin en todo el sitio', /^\/\*\s*\r?\n\s+Referrer-Policy: strict-origin-when-cross-origin\s*$/m.test(read('public/_headers') || ''));
check('ninguna página restringe el Referer (meta referrer)', todasLasPaginas.every(rel => !/<meta[^>]+name="referrer"[^>]+content="(no-referrer|same-origin|origin|unsafe-url)"/i.test(read('public/' + rel) || '')));
{
  const sjs = read('public/js/sitio.js') || '';
  check('sitio.js: iframe de YouTube con referrerpolicy y /embed/ de youtube-nocookie', sjs.includes("'strict-origin-when-cross-origin'") && sjs.includes('https://www.youtube-nocookie.com/embed/') && sjs.includes('autoplay=1') && sjs.includes("'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'") && sjs.includes("setAttribute('allowfullscreen'"));
  check('sitio.js: si la página se abre como archivo, el video se abre en YouTube', sjs.includes("location.protocol === 'file:'") && sjs.includes("'https://www.youtube.com/shorts/'"));
}
check('no queda la página de Santander', !fileExists('public/senalizacion-vial-santander/index.html'));
check('cobertura/index.html enlaza Barranquilla y Colombia', ['../senalizacion-vial-barranquilla/', '../proyectos-en-colombia/'].every(u => (read('public/cobertura/index.html') || '').includes(`href="${u}"`)));
{
  const bq = read('public/senalizacion-vial-barranquilla/index.html') || '';
  const col = read('public/proyectos-en-colombia/index.html') || '';
  check('Barranquilla: title pedido', bq.includes('<title>Señalización vial y demarcación en Barranquilla | Movial SVA</title>'));
  check('Colombia: title pedido', col.includes('<title>Señalización vial y demarcación en toda Colombia | Movial SVA</title>'));
  check('Colombia: H1 pedido', col.includes('<h1>Señalización vial y demarcación en toda Colombia</h1>'));
  {
    const lo = (bq.match(/<section[^>]*id="servicios"[\s\S]*?<\/section>/) || [''])[0];
    check('Barranquilla: parqueadero caos y silla de ruedas dentro de "Lo que hacemos en Barranquilla"', lo.includes('<h2>Lo que hacemos en Barranquilla</h2>') && ['mJAoyoBu6zM', 'e42zT4A7nJI'].every(id => lo.includes(`data-yt="${id}"`)));
  }
  check('Barranquilla: foto real con alt', /<img[^>]+trabajos\/demarcacion-celdas-motos-barranquilla\.webp[^>]+alt="Demarcación de parqueadero en Barranquilla - Movial SVA"/.test(bq));
  check('Barranquilla: CTA de WhatsApp con mensaje propio', bq.includes('wa.me/573138595695?text=Hola%2C%20vi%20su%20p%C3%A1gina%20de%20Barranquilla%20y%20quiero%20cotizar'));
  check('Colombia: CTA de WhatsApp con mensaje propio', col.includes('wa.me/573138595695?text=Hola%2C%20vi%20su%20p%C3%A1gina%20de%20proyectos%20en%20Colombia%20y%20quiero%20cotizar'));
  check('Colombia: sin fotos de obra (no parecer tomadas en otra ciudad)', !/images\/trabajos\//.test(col));
  check('Colombia: aclara en las preguntas que no hay sedes', col.includes('<summary>¿Tienen sedes fuera de Barranquilla?</summary>') && col.includes('cualquier ciudad del país') && col.includes('No. Nuestra base está en Barranquilla'));
  for (const [n, h] of [['Barranquilla', bq], ['Colombia', col]]) check(`${n}: atiende desde la base de Barranquilla`, h.includes('Atendemos desde nuestra base en Barranquilla y llevamos el equipo hasta su obra.'));
  for (const [n, h] of [['Barranquilla', bq], ['Colombia', col]]) {
    check(`${n}: CTA "Cotice su proyecto hoy"`, h.includes('Cotice su proyecto hoy'));
    check(`${n}: sin palabras prohibidas`, !/certific|cumplimiento normativo|huecos/i.test(h));
    check(`${n}: schema con name "Movial SVA" sin dirección exacta ni NIT`, h.includes('"name":"Movial SVA"') && !/streetAddress|taxID|legalName/.test(h));
  }
}

// ---------------------------------------------------------------------------
// 5b3. Archivos .min al día y regla del hero en orden
// ---------------------------------------------------------------------------
for (const rel of ['public/css/estilos.css', 'public/js/sitio.js', 'public/js/catalogo.js']) {
  const original = (read(rel) || '').replace(/\r\n/g, '\n');
  const min = read(rel.replace(/\.(css|js)$/, '.min.$1')) || '';
  const hash = require('crypto').createHash('sha1').update(original).digest('hex');
  check(`${rel}: .min actualizado (node scripts/minificar.js)`, min.includes('sha1:' + hash));
}
const cssFuente = read('public/css/estilos.css') || '';
check('estilos.css: fondo móvil genérico antes de los fondos por página', cssFuente.indexOf('hero-bg-mobile.webp') > -1 && cssFuente.indexOf('hero-bg-mobile.webp') < cssFuente.indexOf('.hero-foto--senales{'));

// ---------------------------------------------------------------------------
// 5c. Cobertura comercial coherente
// ---------------------------------------------------------------------------
for (const rel of ['index.html', ...servicios]) {
  const html = read('public/' + rel) || '';
  for (const depto of ['Atlántico', 'Bolívar', 'Magdalena', 'Cesar', 'La Guajira', 'Sucre', 'Córdoba']) {
    check(`${rel}: areaServed incluye ${depto}`, new RegExp(`"AdministrativeArea",\\s*"name":\\s*"${depto}"`).test(html));
  }
  if (rel === 'index.html') {
    // FAQ del inicio (HTML y schema): frase pedida en vez de la aclaración de sedes
    const frase = 'Atendemos desde nuestra base en Barranquilla y llevamos el equipo hasta su obra.';
    check(`${rel}: FAQ de cobertura con "llevamos el equipo hasta su obra" (HTML y schema)`, html.split(frase).length - 1 === 2 && !html.includes('no implica sedes'));
    check(`${rel}: FAQ de cobertura menciona la base una sola vez`, !html.includes('Nuestra base está en Barranquilla y atendemos') && html.split('Sí, en la Costa Caribe (Atlántico, Bolívar, Magdalena, Cesar, La Guajira, Sucre y Córdoba) y en el resto del país. ' + frase).length - 1 === 2);
  } else {
    check(`${rel}: aclara que la cobertura no implica sedes`, html.includes('no implica sedes, oficinas ni personal permanente'));
  }
}
for (const rel of ['cobertura/index.html', ...paginasTerritorio]) {
  check(`${rel}: sin afirmar que el DATT interviene`, !/DATT/.test(read('public/' + rel) || ''));
}

// ---------------------------------------------------------------------------
// 6. catalogo.js: validar cada familia con sus campos esperados
//    Estructura real:
//      CATALOGO       (60 reglamentarias)   id, img, nombre, categoria, subtipo
//      CATALOGO_PREV  (87 preventivas)      id, imagePath, nombre
//      CATALOGO_INFO  (55 informativas)     id, imagePath, nombre
//      CATALOGO_DISP  (22 dispositivos)     id, imagePath, nombre
//      CATALOGO_DEM   (4 demarcación)       id, nombre           (sin imagen)
// ---------------------------------------------------------------------------
const esperados = {
  CATALOGO: { count: 60, imgField: 'img', campos: ['id', 'img', 'nombre'] },
  CATALOGO_PREV: { count: 87, imgField: 'imagePath', campos: ['id', 'imagePath', 'nombre'] },
  CATALOGO_INFO: { count: 55, imgField: 'imagePath', campos: ['id', 'imagePath', 'nombre'] },
  CATALOGO_DISP: { count: 22, imgField: 'imagePath', campos: ['id', 'imagePath', 'nombre'] },
  CATALOGO_DEM: { count: 4, imgField: null, campos: ['id', 'nombre'] }
};

let totalItems = 0;
let imagenesFaltantes = 0;

if (!catalogoJs) {
  check('catalogo.js legible', false, 'no se pudo leer');
} else {
  check('catalogo.js declara las 5 familias', Object.keys(esperados).every(k => catalogoJs.includes(`var ${k} = [`)));

  for (const [nombre, cfg] of Object.entries(esperados)) {
    // Extraer el texto del array, acotado entre su apertura y su cierre '];'
    const inicio = catalogoJs.indexOf(`var ${nombre} = [`);
    if (inicio === -1) {
      check(`${nombre} declarado`, false);
      continue;
    }
    const fin = catalogoJs.indexOf('];', inicio);
    if (fin === -1) {
      check(`${nombre} declarado`, false, `no se encontró cierre ']';`);
      continue;
    }
    check(`${nombre} declarado`, true);

    const textoFamilia = catalogoJs.slice(inicio, fin + 2);

    // Contar ítems por ocurrencia de {id:'...'
    const idMatches = textoFamilia.match(/{id:'([^']+)'/g) || [];
    const items = idMatches.length;
    totalItems += items;
    check(`${nombre}: ${items} ítems (esperados ${cfg.count})`, items === cfg.count);

    // Verificar campos requeridos en cada ítem
    for (const campo of cfg.campos) {
      const regex = new RegExp(`${campo}:'([^']*)'`, 'g');
      const valores = textoFamilia.match(regex) || [];
      check(`${nombre}: todos los ítems tienen ${campo}`, valores.length === items);
    }

    // IDs únicos dentro de la familia
    const ids = idMatches.map(m => m.match(/'([^']+)'$/)[1]);
    const unicos = new Set(ids);
    check(`${nombre}: IDs únicos`, ids.length === unicos.size, `${ids.length} ids, ${unicos.size} únicos`);

    // Imágenes en disco (solo familias que tienen campo de imagen)
    if (cfg.imgField) {
      const imgRegex = new RegExp(`${cfg.imgField}:'([^']+\\.webp)'`, 'g');
      let m;
      while ((m = imgRegex.exec(textoFamilia)) !== null) {
        const rutaEncoded = m[1];
        const ruta = decodeURIComponent(rutaEncoded); // %28 → (, %29 → )
        if (!fs.existsSync(path.join(PUBLIC, ruta))) {
          imagenesFaltantes++;
          check(`imagen existe: ${ruta}`, false, `${nombre}`);
        }
      }
    }
  }

  check(`total ítems catálogo: ${totalItems} (esperados 228)`, totalItems === 228);
  const indexCat = read('public/index.html') || '';
  const cuentas = { prev: esperados.CATALOGO_PREV.count, reg: esperados.CATALOGO.count, info: esperados.CATALOGO_INFO.count, disp: esperados.CATALOGO_DISP.count, dem: esperados.CATALOGO_DEM.count };
  for (const [k, n] of Object.entries(cuentas)) check(`contador HTML de respaldo "${k}" = ${n}`, indexCat.includes(`data-cuenta="${k}">${n}<`));
  check(`total HTML de respaldo = ${totalItems}`, indexCat.includes(`<b id="catTotal">${totalItems}</b>`));
  check('catálogo sin nombres duplicados por familia', !Object.keys(esperados).some(n => { const m = catalogoJs.match(new RegExp('var ' + n + ' = (\\[[\\s\\S]*?\\]);')); if (!m) return false; const nombres = [...m[1].matchAll(/nombre:'([^']+)'/g)].map(x => x[1]); const repetidos = nombres.filter((x, i) => nombres.indexOf(x) !== i && x !== 'Taller'); return repetidos.length > 0; }));
  check(`todas las imágenes del catálogo existen en disco`, imagenesFaltantes === 0, `${imagenesFaltantes} faltantes`);
}

// ---------------------------------------------------------------------------
// 7. Imágenes lazy de index.html existen en disco
// ---------------------------------------------------------------------------
if (indexHtml) {
  const rutasLazy = indexHtml.match(/src="([^"]+\.webp)"[^>]*loading="lazy"/g) || [];
  let faltantesLazy = 0;
  for (const m of rutasLazy) {
    const ruta = m.match(/src="([^"]+\.webp)"/)[1];
    if (!fs.existsSync(path.join(PUBLIC, ruta))) {
      faltantesLazy++;
      check(`imagen lazy existe: ${ruta}`, false);
    }
  }
  check(`todas las ${rutasLazy.length} imágenes lazy existen en disco`, faltantesLazy === 0);
}

// ---------------------------------------------------------------------------
// 8. sitio.js: todas las IDs que lee por getElementById existen en el HTML
// ---------------------------------------------------------------------------
if (sitioJs && indexHtml) {
  const brutos = sitioJs.match(/getElementById\('([^']+)'\)/g) || [];
  const idsSitio = brutos
    .map(m => {
      const g = m.match(/'([^']+)'/);
      return g ? g[1] : null;
    })
    .filter(Boolean);
  let faltantes = 0;
  for (const id of idsSitio) {
    if (!indexHtml.includes(`id="${id}"`)) {
      faltantes++;
      check(`sitio.js referencia id="${id}" existente en HTML`, false);
    }
  }
  check(`sitio.js: ${idsSitio.length - faltantes}/${idsSitio.length} IDs resueltos en HTML`, faltantes === 0);
}

// ---------------------------------------------------------------------------
// Resumen
// ---------------------------------------------------------------------------
console.log(`\n${passes} pasó, ${failures} falló`);
process.exit(failures > 0 ? 1 : 0);
