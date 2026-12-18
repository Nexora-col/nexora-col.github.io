// Genera una página por plataforma en plataformas/<id>/index.html, más sitemap.xml y robots.txt.
// Sirve para que Google muestre NEXORA cuando alguien busca «Netflix barato Colombia» y parecidas.
// Uso: node scripts-generar-plataformas.mjs   (volver a correrlo al agregar o quitar plataformas en js/data.js)
// Los precios de la página se actualizan solos desde la base de datos; los de data.js son solo el texto inicial.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';

const SITE = 'https://nexora-col.github.io';
const WA = '573154686292';
// No se publican páginas de TV por IPTV ni Flujo TV (mismo criterio que en los anuncios).
const EXCLUIR = new Set(['iptv', 'flujo']);
// Precio oficial mensual verificado (igual que OFFICIAL en js/app.js).
const OFFICIAL = { netflix: [18900, 'plan Básico'] };
const CATS = { streaming: 'Películas y series', tv: 'TV y fútbol', musica: 'Música', trabajo: 'Diseño y oficina', aprende: 'IA e idiomas', juegos: 'Juegos' };

const src = readFileSync(new URL('./js/data.js', import.meta.url), 'utf8');
const { SERVICES: LOCAL, TILES } = await import('data:text/javascript,' + encodeURIComponent(src));
// Precios y planes de hoy desde la base de datos (lo que Google lee); si no responde, los de data.js.
let SERVICES = LOCAL;
try {
  const cfgSrc = readFileSync(new URL('./supabase-config.js', import.meta.url), 'utf8');
  const { default: cfg } = await import('data:text/javascript,' + encodeURIComponent(cfgSrc));
  const r = await fetch(`${cfg.url}/rest/v1/products?select=id,name,cat,brand,note,plans(idx,name,duration,price,active)&active=eq.true&order=sort&plans.order=idx`, { headers: { apikey: cfg.key } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const local = new Map(LOCAL.map(s => [s.id, s]));
  SERVICES = (await r.json()).map(p => ({ ...(local.get(p.id) || {}), id: p.id, name: p.name, cat: p.cat, brand: p.brand, note: p.note,
    plans: p.plans.filter(x => x.active).map(x => [x.name, x.duration, x.price]) })).filter(s => s.plans.length);
  console.log('Precios tomados de la base de datos');
} catch (e) { console.warn('Base de datos no disponible, uso js/data.js:', e.message); }
const fmt = n => '$' + Math.round(n).toLocaleString('es-CO');
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const wa = t => `https://wa.me/${WA}?text=${encodeURIComponent(t)}`;
const list = SERVICES.filter(s => !EXCLUIR.has(s.id));

function ico(s, size = 96) {
  const [bg, m, k] = TILES[s.id] || ['#222', 'm', .6];
  return `<span class="ico ${m === 'w' ? 'white' : m === 'f' ? 'full' : ''}" style="--tile:${bg};--k:${k};--glow:${s.brand};--s:${size}px"><img src="../../assets/logos/${s.id}.svg?v=2" alt="${esc(s.name)}" width="${size}" height="${size}"></span>`;
}

function page(s) {
  const min = Math.min(...s.plans.map(p => p[2]));
  const off = OFFICIAL[s.id];
  const title = `${s.name} barato en Colombia desde ${fmt(min)} · NEXORA`;
  const desc = `${s.name} desde ${fmt(min)}. ${s.note} Pide por WhatsApp, paga por Nequi después de que confirmamos y recibe tu acceso en unos 15 minutos.`;
  const url = `${SITE}/plataformas/${s.id}/`;
  const otras = list.filter(x => x.id !== s.id && x.cat === s.cat).concat(list.filter(x => x.id !== s.id && x.cat !== s.cat)).slice(0, 8);
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: `${s.name} · NEXORA`, description: s.note, url,
    offers: { '@type': 'AggregateOffer', priceCurrency: 'COP', lowPrice: min, highPrice: Math.max(...s.plans.map(p => p[2])), offerCount: s.plans.length, availability: 'https://schema.org/InStock' } };
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/compartir.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../../assets/marca/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#05060a">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../../css/nexora.css?v=3">
<link rel="stylesheet" href="../../css/plataforma.css?v=1">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<div class="bg" aria-hidden="true"><i></i><i></i><i></i></div>
<header class="nav"><div class="wrap">
  <a class="logo" href="../../"><img src="../../assets/marca/nexora-icono.svg" alt="" aria-hidden="true" width="46" height="46">NEXORA</a>
  <nav class="links" aria-label="Principal"><a href="../../#catalogo">Catálogo</a><a href="../../#combos">Combos</a><a href="../../#preguntas">Preguntas</a></nav>
  <div class="navr"><a class="btn btn--p" href="${wa(`Hola NEXORA, quiero ${s.name}.`)}" target="_blank" rel="noopener">Pedir por WhatsApp</a></div>
</div></header>

<main class="wrap pf" style="--glow:${s.brand}">
  <nav class="crumbs" aria-label="Ruta"><a href="../../">Inicio</a> › <a href="../../#catalogo">${CATS[s.cat]}</a> › <span>${esc(s.name)}</span></nav>
  <section class="pf-hero">
    ${ico(s)}
    <div>
      <h1>${esc(s.name)} barato en Colombia</h1>
      <p class="lead">${esc(s.note)} Desde <b data-desde>${fmt(min)}</b>, con pago por Nequi y entrega por WhatsApp en unos 15 minutos.</p>
      ${off ? `<p class="cmp" data-cmp>${esc(s.name)} oficial, ${off[1]}: <s>${fmt(off[0])}</s> al mes · con NEXORA, desde <b>${fmt(min)}</b> (ahorras ${Math.round((1 - min / off[0]) * 100)} %)</p>` : ''}
      <div class="row"><a class="btn btn--p" href="${wa(`Hola NEXORA, quiero ${s.name}.`)}" target="_blank" rel="noopener">Pedir ${esc(s.name)} por WhatsApp</a><a class="btn btn--g" href="../../?p=${s.id}#catalogo">Armar mi pedido</a></div>
    </div>
  </section>

  <section class="panel">
    <h2 class="h2">Planes y precios de ${esc(s.name)}</h2>
    <table class="planes"><thead><tr><th>Plan</th><th>Duración</th><th>Precio</th></tr></thead>
    <tbody data-planes>${s.plans.map(p => `<tr><td>${esc(p[0])}</td><td>${esc(p[1])}</td><td><b>${fmt(p[2])}</b></td></tr>`).join('')}</tbody></table>
    <p class="hint">Precios en pesos colombianos. Los planes se explican en las preguntas de abajo.</p>
  </section>

  <section class="two">
    <div class="panel"><h2 class="h2">Cómo comprar</h2>
      <ol class="pasos"><li><b>Elige tu plan</b> y escríbenos por WhatsApp, o ármalo en la tienda.</li><li><b>Confirmamos tu pedido</b> en el chat.</li><li><b>Pagas por Nequi</b> después de la confirmación.</li><li><b>Recibes tu acceso</b> en el mismo chat, en unos 15 minutos (de 8 a.m. a 10 p.m.).</li></ol></div>
    <div class="panel"><h2 class="h2">Garantía durante todo tu plan</h2>
      <ul class="checks"><li>Si tu acceso deja de funcionar, te lo reponemos gratis dentro del plazo.</li><li>Te avisamos antes de que venza para que renueves.</li><li>Si no podemos entregarte, te devolvemos el dinero.</li></ul>
      <p class="hint">Condiciones completas en los <a href="../../terminos/">términos</a>.</p></div>
  </section>

  <section class="panel faq">
    <h2 class="h2">Preguntas sobre ${esc(s.name)}</h2>
    <details><summary>¿Cuánto cuesta ${esc(s.name)} con NEXORA?</summary><p>Desde <span data-desde>${fmt(min)}</span>. El precio depende del plan y la duración; arriba está la lista completa.</p></details>
    <details><summary>¿Qué diferencia hay entre pantalla y cuenta completa?</summary><p>Una pantalla es un perfil para ti dentro de una cuenta compartida. La cuenta completa es solo tuya y usas todos sus perfiles.</p></details>
    <details><summary>¿Qué significa genérica y original?</summary><p>Original es un perfil en una cuenta que se renueva cada mes. Genérica es la opción más económica: los datos de acceso pueden cambiar durante el plazo y te enviamos los nuevos.</p></details>
    <details><summary>¿Cuándo pago?</summary><p>Después de que confirmamos tu pedido en el chat, por Nequi.</p></details>
    <details><summary>¿NEXORA es parte de ${esc(s.name)}?</summary><p>No. NEXORA es una tienda independiente y no está afiliada a ${esc(s.name)}. El nombre y el logo son marcas de su dueño.</p></details>
  </section>

  <section class="otras">
    <h2 class="h2">Otras plataformas</h2>
    <div class="otras__grid">${otras.map(o => `<a href="../${o.id}/">${ico(o, 56)}<span>${esc(o.name)}</span></a>`).join('')}</div>
  </section>
</main>

<footer class="foot"><div class="wrap">
  <p class="legal">© 2026 NEXORA · <a href="../../terminos/">Términos y privacidad</a> · <a href="https://wa.me/${WA}" target="_blank" rel="noopener">WhatsApp 315 468 6292</a>. Los nombres y logos de cada plataforma son marcas de sus dueños; NEXORA no está afiliada a ellas.</p>
</div></footer>

<script type="module">
// precios de hoy desde la base de datos
import { catalog } from '../../js/catalog.js';
const fmt = n => '$' + Math.round(n).toLocaleString('es-CO');
const { SERVICES } = await catalog;
const s = SERVICES.find(x => x.id === '${s.id}');
if (s) {
  const min = Math.min(...s.plans.map(p => p[2]));
  document.querySelector('[data-planes]').innerHTML = s.plans.map(p => '<tr><td>' + p[0] + '</td><td>' + p[1] + '</td><td><b>' + fmt(p[2]) + '</b></td></tr>').join('');
  document.querySelectorAll('[data-desde]').forEach(e => { e.textContent = fmt(min); });
  const c = document.querySelector('[data-cmp]');${off ? `
  if (c) { if (min < ${off[0]}) { c.querySelector('b').textContent = fmt(min); c.lastChild.textContent = ' (ahorras ' + Math.round((1 - min / ${off[0]}) * 100) + ' %)'; } else c.remove(); }` : ''}
}
</script>
</body>
</html>
`;
}

if (existsSync('plataformas')) rmSync('plataformas', { recursive: true });
for (const s of list) {
  mkdirSync(`plataformas/${s.id}`, { recursive: true });
  writeFileSync(`plataformas/${s.id}/index.html`, page(s));
}
const urls = ['/', '/terminos/', ...list.map(s => `/plataformas/${s.id}/`)];
writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync('robots.txt', `User-agent: *\nDisallow: /admin/\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`${list.length} páginas generadas en plataformas/, más sitemap.xml y robots.txt`);
