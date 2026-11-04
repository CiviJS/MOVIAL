'use strict';

/**
 * Regenera los archivos .min que carga el sitio. Ejecutar desde la raíz:
 *   node scripts/minificar.js
 * Edite siempre los originales (estilos.css, sitio.js, catalogo.js), nunca los .min.
 * esbuild se descarga con npx: no agrega dependencias ni carpetas al proyecto.
 * Cada .min guarda el hash de su original; tests/validate.js falla si quedó desactualizado.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const ARCHIVOS = ['public/css/estilos.css', 'public/js/sitio.js', 'public/js/catalogo.js'];

for (const rel of ARCHIVOS) {
  const origen = path.join(ROOT, rel);
  const destino = origen.replace(/\.(css|js)$/, '.min.$1');
  const objetivo = rel.endsWith('.css') ? 'chrome90,safari14,firefox90' : 'es2015';
  execSync(`npx --yes esbuild@0.28.2 "${origen}" --minify --charset=utf8 --target=${objetivo} --outfile="${destino}" --log-level=warning`, { cwd: ROOT, stdio: 'inherit' });
  const texto = fs.readFileSync(origen, 'utf8').replace(/\r\n/g, '\n');
  const hash = crypto.createHash('sha1').update(texto).digest('hex');
  const salida = fs.readFileSync(destino, 'utf8').replace(/\r\n/g, '\n');
  fs.writeFileSync(destino, `/* generado de ${path.basename(rel)} sha1:${hash} */\n${salida}`, 'utf8');
  console.log(`${path.relative(ROOT, destino)}: ${Buffer.byteLength(salida)} bytes`);
}
