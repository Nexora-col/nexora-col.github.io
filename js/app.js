// NEXORA · catálogo, combos, pedido por WhatsApp, 3D e instalación como app
import { TILES, TOP } from './data.js';
import { catalog } from './catalog.js';
import { attribution, placeOrder, message as orderMessage, waLink, forgetToken, welcome } from './order.js';
import { fmt as money, rates, adapt, retext, mountToggle, intl } from './moneda.js';
import { showPlanInfo } from './planes.js';
const { SERVICES, COMBOS } = await catalog;   // precios de la base de datos (o la copia local si no responde)
await rates; adapt(SERVICES, COMBOS);          // fuera de Colombia: precios en dólares y solo lo que funciona allá
const fmt = money;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const $ = s => document.querySelector(s);
const byId = id => SERVICES.find(s => s.id === id);
const CATS = { streaming: 'Películas y series', tv: 'TV y fútbol', musica: 'Música', trabajo: 'Diseño y oficina', aprende: 'IA e idiomas', juegos: 'Juegos' };
const minPrice = s => Math.min(...s.plans.map(p => p[2]));
// Precio oficial mensual en Colombia, para mostrar el ahorro. Solo datos verificados; revisarlos cuando la plataforma suba precios.
// Netflix Básico $18.900 (página de precios de Netflix, citada por Valora Analitik y Selectra, abr. 2026).
const OFFICIAL = { netflix: [18900, 'plan Básico'] };
const norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const PLAN_HELP = {
  'Pantalla genérica': 'Acceso compartido, la opción más económica. Los datos pueden cambiar durante el plazo y te avisamos.',
  'Pantalla original': 'Perfil propio en una cuenta que se renueva cada mes.',
  'Pantalla original renovable': 'Igual a original, pero el plan se renueva automáticamente.',
  'Pantalla internacional': 'Perfil en una cuenta de otro país.',
  'Cuenta completa': 'La cuenta es solo tuya y usas todos sus perfiles.'
};

// ---------------------------------------------------------------- logo en cuadro
export function ico(id, size) {
  const [bg, m, k] = TILES[id] || ['#222', 'm', .6];
  const glow = byId(id)?.brand || (id === 'whatsapp' ? '#25d366' : '#35d0ff');
  return `<span class="ico ${m === 'w' ? 'white' : m === 'f' ? 'full' : ''}${id === 'whatsapp' ? ' bare' : ''}" style="--tile:${bg};--k:${k};--glow:${glow}${size ? `;--s:${size}px` : ''}"><img src="assets/logos/${id}.svg?v=2" alt="${id === 'whatsapp' ? 'WhatsApp' : id === 'nequi' ? 'Nequi' : byId(id)?.name || id}" loading="lazy"></span>`;
}
window.nexoraIco = ico;
document.querySelectorAll('[data-ico]').forEach(el => {
  if (el.classList.contains('kicker')) el.insertAdjacentHTML('afterbegin', ico(el.dataset.ico, 26));
  else el.outerHTML = ico(el.dataset.ico, 40);
});

// ---------------------------------------------------------------- pared 3D
const WALL = ['netflix','disney','prime','hbo','spotify','youtube','paramount','vix','chatgpt','canva','crunchyroll','appletv','win','directv','capcut','duolingo','gamepass','deezer','office','universal','tidal','mubi','claro','plex','jellyfin'];
const HOT = [0, 1, 4, 8];
const NAVIDAD = document.documentElement.classList.contains('navidad');
if (NAVIDAD) {
  // Cada letra del titular cambia de color con su propio ritmo.
  document.querySelectorAll('.letters').forEach(el => {
    const text = el.textContent;
    el.textContent = '';
    [...text].forEach((ch, i) => {
      const letter = document.createElement('i');
      letter.style.setProperty('--i', i);
      letter.textContent = ch === ' ' ? '\u00a0' : ch;
      el.appendChild(letter);
    });
  });
}
// Los logos se dejan limpios: la decoración va en guirnaldas y corona, no encima de cada icono.
$('#wall').innerHTML = WALL.map((id, n) => ico(id).replace('class="ico', `class="ico${HOT.includes(n) ? ' hot' : ''}`)
  .replace('style="', `style="--n:${n};--z:${HOT.includes(n) ? 60 : n * 37 % 50};`)).join('');
if (FINE && !REDUCED) {
  const w = $('.wall__in'), hero = $('.hero');
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    w.style.transform = `rotateX(${24 - y * 10}deg) rotateY(${-18 + x * 14}deg) rotateZ(6deg)`;
  });
  hero.addEventListener('pointerleave', () => { w.style.transform = ''; });
  $('.wall__in').style.transition = 'transform .6s cubic-bezier(.2,.8,.2,1)';
}

// ---------------------------------------------------------------- catálogo
const grid = $('#grid'), det = $('#det'), empty = $('#empty'), shop = $('#shop'), search = $('#buscar');
let cat = 'streaming', current = null, planIx = 0, shown = 0;
$('#tabs').innerHTML = Object.entries(CATS).map(([k, v]) =>
  `<button class="tab" type="button" data-cat="${k}" aria-pressed="false">${v} <span class="n">${SERVICES.filter(s => s.cat === k).length}</span></button>`).join('');
const tabs = [...document.querySelectorAll('[data-cat]')];

function renderGrid() {
  const q = norm(search.value.trim());
  const items = q ? SERVICES.filter(s => norm(s.name + ' ' + CATS[s.cat]).includes(q)) : SERVICES.filter(s => s.cat === cat);
  grid.innerHTML = items.map((s, i) => `<button class="card" type="button" role="option" aria-selected="false" data-id="${s.id}" style="--glow:${s.brand};--i:${i}">
    ${s.id === TOP ? '<span class="tag">Más pedido</span>' : ''}${ico(s.id)}<span class="nm">${s.name}</span><span class="fr">desde <b>${fmt(minPrice(s))}</b></span></button>`).join('');
  grid.classList.remove('is-in'); void grid.offsetWidth; grid.classList.add('is-in');
  empty.hidden = items.length > 0; shop.hidden = !items.length;
  tabs.forEach(t => { const on = !q && t.dataset.cat === cat; t.setAttribute('aria-pressed', on); t.classList.toggle('on', on); });
  if (items.length) select(items.includes(current) ? current : items[0], false);
}
function select(s, user = true) {
  current = s; planIx = 0;
  grid.querySelectorAll('.card').forEach(c => { const on = c.dataset.id === s.id; c.setAttribute('aria-selected', on); c.classList.toggle('on', on); });
  det.style.setProperty('--glow', s.brand);
  det.innerHTML = `<div class="det__top"><span class="halo"></span>${ico(s.id)}</div><div class="det__in">
    <div><p class="cat">${CATS[s.cat]}</p><h3>${s.name}</h3></div><p>${s.note}</p>${!intl && OFFICIAL[s.id] && OFFICIAL[s.id][0] > minPrice(s) ? `<p class="cmp">${s.name} oficial, ${OFFICIAL[s.id][1]}: <s>${fmt(OFFICIAL[s.id][0])}</s> al mes · aquí desde <b>${fmt(minPrice(s))}</b> (ahorras ${Math.round((1 - minPrice(s) / OFFICIAL[s.id][0]) * 100)} %)</p>` : ''}
    <fieldset style="border:0;margin:0;padding:0;display:grid;gap:10px"><legend class="sr">Plan de ${s.name}</legend>
    ${s.plans.map((p, j) => `<label class="opt${j ? '' : ' on'}" title="${PLAN_HELP[p[0]] || ''}"><input type="radio" name="plan" value="${j}" ${j ? '' : 'checked'}><i></i><div><b>${p[0]}</b><small>${p[1]}</small></div><span>${fmt(p[2])}</span></label>`).join('')}
    </fieldset>
    <button class="linkish" type="button" data-info style="justify-self:start">ⓘ ¿Qué incluye este plan?</button>
    <div class="buy"><div><div class="t">Total</div><div class="p" data-price>${fmt(s.plans[0][2])}</div></div><button class="btn btn--p" type="button" data-add>Agregar al pedido</button></div></div>`;
  shown = s.plans[0][2];
  if (user && matchMedia('(max-width: 1100px)').matches) det.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
}
function countTo(to) {
  const el = det.querySelector('[data-price]'), from = shown; shown = to;
  if (REDUCED) return void (el.textContent = fmt(to));
  el.classList.remove('is-bump'); void el.offsetWidth; el.classList.add('is-bump');
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / 400), e = 1 - (1 - k) ** 3;
    el.textContent = fmt(Math.round((from + (to - from) * e) / 100) * 100); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
grid.addEventListener('click', e => { const c = e.target.closest('.card'); if (c) select(byId(c.dataset.id)); });
det.addEventListener('change', e => {
  const r = e.target.closest('input[name=plan]'); if (!r) return;
  planIx = +r.value; det.querySelectorAll('.opt').forEach((o, j) => o.classList.toggle('on', j === planIx));
  countTo(current.plans[planIx][2]);
  showPlanInfo(current.name, current.plans[planIx][0], current.plans[planIx][1], true);
});
det.addEventListener('click', e => {
  if (e.target.closest('[data-info]')) return showPlanInfo(current.name, current.plans[planIx][0], current.plans[planIx][1]);
  const b = e.target.closest('[data-add]'); if (!b) return;
  addPlan(current.id, planIx); fly(det.querySelector('.det__top .ico'));
  b.classList.add('is-done'); b.textContent = 'Agregado ✓';
  setTimeout(() => { b.classList.remove('is-done'); b.textContent = 'Agregar al pedido'; }, 1400);
});
tabs.forEach(t => t.addEventListener('click', () => { cat = t.dataset.cat; search.value = ''; current = null; renderGrid(); }));
search.addEventListener('input', () => { current = null; renderGrid(); });
// enlace desde la página de una plataforma (?p=netflix): abre esa plataforma en el catálogo
{ const s0 = byId(new URLSearchParams(location.search).get('p')); if (s0) { cat = s0.cat; current = s0; } }
renderGrid();
// la comparación del inicio usa el precio de hoy de la base de datos
{ const nf = byId('netflix'), el = document.querySelector('.hero .cmp');
  if (el) { if (!intl && nf && minPrice(nf) < OFFICIAL.netflix[0]) el.querySelector('b').textContent = fmt(minPrice(nf)); else el.remove(); } }
// textos fijos en dólares / PayPal para visitantes de otros países, y el botón COP / US$
{ const nf = byId('netflix');
  retext(document.body, nf ? [['Netflix desde $7.500', 'Netflix desde ' + fmt(minPrice(nf))]] : []);
  if (intl) { const t = document.querySelector('.trust div:nth-child(2) b'); if (t && nf) t.textContent = fmt(minPrice(nf)).replace('≈ ', '');
    const b = document.querySelector('.nq-box'); if (b) { b.querySelector('b').textContent = 'PayPal (dólares)'; b.querySelector('span').textContent = 'Te pasamos el link de PayPal cuando confirmemos tu pedido.'; } }
  mountToggle(); }

// ---------------------------------------------------------------- combos
// Cajas de regalo: agrupan los combos por cuántas plataformas traen; al tocar una se abre y muestra los suyos.
const BOXES = { 2: ['Combo Dúo', '#e6283e'], 3: ['Combo Triple', '#1fae5b'] };
const boxOf = c => BOXES[c.items.length] ? c.items.length : 4;
const groups = [...new Set(COMBOS.map(boxOf))].sort();
$('#combo-boxes').innerHTML = groups.map(n => {
  const list = COMBOS.filter(c => boxOf(c) === n), [name, color] = BOXES[n] || ['Combo Max', '#d9a21b'];
  return `<button class="cbox" type="button" data-box="${n}" aria-expanded="false" aria-controls="combo-list" style="--box:${color}">
    <span class="cbox__gift" aria-hidden="true"><i class="cbox__lid"></i><i class="cbox__body"></i></span>
    <b>${name}</b><small>${n > 3 ? '4 o más' : n} plataformas · ${list.length} ${list.length === 1 ? 'combo' : 'combos'}</small>
    <span class="cbox__from">desde ${fmt(Math.min(...list.map(c => c.price)))}</span></button>`;
}).join('');
$('#combo-boxes').addEventListener('click', e => {
  const b = e.target.closest('[data-box]'); if (!b) return;
  const open = b.getAttribute('aria-expanded') !== 'true';
  document.querySelectorAll('#combo-boxes .cbox').forEach(x => x.setAttribute('aria-expanded', String(open && x === b)));
  const cl = $('#combo-list'); cl.hidden = !open;
  cl.querySelectorAll('.combo').forEach(c => { c.hidden = c.dataset.box !== b.dataset.box; });
  if (!open) return;
  cl.querySelectorAll('.combo:not([hidden])').forEach((c, i) => {
    c.classList.toggle('pop', false); void c.offsetWidth; c.style.animationDelay = i * 80 + 'ms'; c.classList.toggle('pop', true); });
  if (cl.getBoundingClientRect().top > innerHeight * .8) cl.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
$('#combo-list').innerHTML = COMBOS.map(c => {
  const normal = c.items.reduce((a, [id, k]) => a + byId(id).plans[k][2], 0);
  return `<div class="combo${c.best ? ' best' : ''}" data-box="${boxOf(c)}" style="--glow:${c.glow}"><span class="save">Ahorras ${fmt(normal - c.price)}</span>
    <div class="stack">${c.items.map(([id]) => ico(id)).join('')}</div><h3>${c.name}</h3><p>${c.note}</p>
    <ul>${c.items.map(([id, k]) => `<li>${byId(id).name} · ${byId(id).plans[k][0].toLowerCase()} · ${byId(id).plans[k][1]}</li>`).join('')}</ul>
    <div class="pr"><b>${fmt(c.price)}</b><s>${fmt(normal)}</s></div>
    <button class="btn ${c.best ? 'btn--p' : 'btn--g'}" type="button" data-combo="${c.id}">Agregar combo</button></div>`;
}).join('');
$('#combo-list').addEventListener('click', e => {
  const b = e.target.closest('[data-combo]'); if (!b) return;
  const c = COMBOS.find(x => x.id === b.dataset.combo);
  addRow({ key: 'combo:' + c.id, it: { c: c.id }, id: c.items[0][0], name: 'Combo ' + c.name,
    plan: c.items.map(([id, k]) => `${byId(id).name} ${byId(id).plans[k][0].toLowerCase()}`).join(' + '), price: c.price, days: 30,
    parts: c.items.map(([id, k]) => ({ id, name: byId(id).name, plan: byId(id).plans[k][0], days: days(byId(id).plans[k][1]) })) });
  fly(b.closest('.combo').querySelector('.ico'));
  b.textContent = 'Agregado ✓'; setTimeout(() => { b.textContent = 'Agregar combo'; }, 1400);
});

// ---------------------------------------------------------------- pedido
const KEY = 'nexora-pedido';
let cart = [];
try { cart = (JSON.parse(localStorage.getItem(KEY)) || []).filter(r => r.id); } catch { cart = []; }
// pedidos guardados antes de este cambio: se deduce qué plan es a partir de la clave
cart.forEach(r => { if (!r.it) { const [a, b] = r.key.split(':'); r.it = a === 'combo' ? { c: b } : { p: a, i: +b }; } });
// precio de hoy para lo que ya estaba en el carrito
cart = cart.filter(r => { if (r.it.c) { const c = COMBOS.find(x => x.id === r.it.c); if (c) r.price = c.price; return !!c; }
  const p = byId(r.it.p)?.plans.find(x => x[3] === r.it.i); if (p) r.price = p[2]; return !!p; });
const drawer = $('#pedido'), lines = drawer.querySelector('[data-lines]'), sendBtn = drawer.querySelector('[data-send]'), refIn = $('#ref-in');
export function days(t) { const n = parseInt(t) || 1; return /año/.test(t) ? 365 * n : /mes/.test(t) ? 30 * n : n; }
function addPlan(id, k) { const s = byId(id), [a, b, p, ix] = s.plans[k]; addRow({ key: id + ':' + ix, it: { p: id, i: ix }, id, name: s.name, plan: `${a} · ${b}`, price: p, days: days(b) }); }
function addRow(row) { const r = cart.find(x => x.key === row.key); if (r) r.qty++; else cart.push({ ...row, qty: 1 }); save(); }
function save() { localStorage.setItem(KEY, JSON.stringify(cart)); paint(); }
const total = () => cart.reduce((a, r) => a + r.price * r.qty, 0);
const who = () => window.nexoraUser?.name || '';
const refCode = () => refIn.value.trim().toUpperCase();
const message = extra => orderMessage(cart, { name: who(), ref: refCode(), ...extra });
function paint() {
  const n = cart.reduce((a, r) => a + r.qty, 0);
  document.querySelectorAll('[data-count]').forEach(c => { c.textContent = n; c.classList.toggle('is-zero', !n); });
  lines.innerHTML = cart.length ? cart.map((r, i) => `<li class="line">${ico(r.id, 46)}<div><b>${r.name}</b><small>${r.plan}</small></div><span class="lp">${fmt(r.price * r.qty)}</span>
    <div class="qty" role="group" aria-label="Cantidad de ${r.name}" style="grid-column:2"><button type="button" data-dec="${i}" aria-label="Quitar uno">−</button><output>${r.qty}</output><button type="button" data-inc="${i}" aria-label="Agregar uno">+</button></div></li>`).join('')
    : '<li class="line line--empty">Tu pedido está vacío. Elige una plataforma o un combo y pulsa Agregar.</li>';
  drawer.querySelector('[data-total]').textContent = fmt(total());
  sendBtn.toggleAttribute('aria-disabled', !cart.length);
  sendBtn.href = waLink(message());
  document.querySelectorAll('[data-wa]:not([data-send])').forEach(a => { a.href = waLink('Hola NEXORA, quiero hacer un pedido.'); });
  showLast();
}
lines.addEventListener('click', e => {
  const inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]');
  if (inc) cart[+inc.dataset.inc].qty++;
  if (dec) { const i = +dec.dataset.dec; if (!--cart[i].qty) cart.splice(i, 1); }
  if (inc || dec) save();
});
refIn.addEventListener('input', paint);
drawer.querySelector('[data-clear]').addEventListener('click', () => { cart = []; save(); });
// Enviar: primero se registra el pedido en la base de datos (el servidor pone los precios y el número de pedido), luego WhatsApp
const note = drawer.querySelector('[data-order-msg]');
let sending = false;
sendBtn.addEventListener('click', async e => {
  e.preventDefault();
  if (!cart.length || sending) return;
  sending = true; sendBtn.setAttribute('aria-busy', 'true'); sendBtn.textContent = 'Registrando tu pedido…';
  note.hidden = true;
  try {
    const r = await placeOrder(cart, { name: who(), ref: refCode() });
    if (r.total !== total()) {
      // un precio cambió mientras armabas el pedido: se actualiza y se pide confirmar (al reenviar es el mismo pedido)
      (r.items || []).forEach((x, i) => { if (cart[i]) cart[i].price = x.unit_price; });
      save();
      note.hidden = false; note.className = 'order-note is-error';
      note.textContent = `Un precio cambió hace poco. El total correcto es ${fmt(r.total)}. Revisa tu pedido y pulsa Enviar otra vez.`;
      return;
    }
    const text = message({ code: r.code, total: r.total, vendor: r.seller ? (await attribution) : null });
    sessionStorage.setItem('nexora-ultimo', JSON.stringify({ code: r.code, text }));
    cart = []; forgetToken(); refIn.value = ''; save();
    document.dispatchEvent(new CustomEvent('nexora:orders-changed'));
    drawer.close();
    welcome({ code: r.code, total: r.total, text });
  } catch (err) {
    console.error(err);
    note.hidden = false; note.className = 'order-note is-error';
    note.innerHTML = `No pudimos registrar el pedido (${String(err.message || err).slice(0, 90)}). Intenta de nuevo, o <a href="${waLink(message())}" target="_blank" rel="noopener">envíalo sin registrar</a> y lo anotamos a mano.`;
  } finally { sending = false; sendBtn.removeAttribute('aria-busy'); sendBtn.textContent = 'Enviar pedido por WhatsApp'; }
});
// después de enviar: el número de pedido queda a la vista por si WhatsApp no se abrió
function showLast() {
  let last; try { last = JSON.parse(sessionStorage.getItem('nexora-ultimo')); } catch {}
  if (!last || cart.length) { if (!note.classList.contains('is-error')) note.hidden = true; return; }
  note.hidden = false; note.className = 'order-note is-ok';
  note.innerHTML = `Pedido <b>${last.code}</b> registrado ✓ Termina de enviarlo en WhatsApp. <a href="${waLink(last.text)}" target="_blank" rel="noopener">Abrir WhatsApp otra vez</a>`;
}
// los otros botones "Pedir por WhatsApp": con productos en el carrito abren el pedido (para que quede registrado)
document.querySelectorAll('[data-wa]:not([data-send]):not(.wa-fab)').forEach(a => a.addEventListener('click', e => {
  if (cart.length) { e.preventDefault(); drawer.showModal(); }
}));
// vendedor del link: se muestra en el pedido, sin poder editarlo
attribution.then(v => { const el = drawer.querySelector('[data-vendor]'); if (v && el) { el.hidden = false; el.querySelector('b').textContent = v; } });
document.querySelectorAll('[data-open-cart]').forEach(b => b.addEventListener('click', () => drawer.showModal()));
document.querySelectorAll('dialog.drawer').forEach(d => {
  d.querySelector('[data-close]').addEventListener('click', () => d.close());
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
});
document.addEventListener('nexora:user', paint);
// renovar desde "Mis suscripciones"
document.addEventListener('nexora:renew', e => {
  for (const r of e.detail) addRow({ ...r, qty: undefined });
  $('#cuenta').close(); drawer.showModal();
});
paint();

// el logo vuela al botón del pedido
function fly(from) {
  const to = [...document.querySelectorAll('[data-open-cart]')].find(el => el.offsetParent);
  if (!from || !to || REDUCED) return bump();
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const g = from.cloneNode(true); g.classList.add('fly');
  Object.assign(g.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', '--s': a.width + 'px' });
  document.body.appendChild(g);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  g.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .55}px,${dy * .55 - 80}px) scale(.6) rotate(-8deg)`, offset: .55 },
    { transform: `translate(${dx}px,${dy}px) scale(.2)`, opacity: .2 }], { duration: 650, easing: 'cubic-bezier(.3,.6,.3,1)' }).onfinish = () => { g.remove(); bump(); };
}
function bump() { document.querySelectorAll('[data-count]').forEach(c => { c.classList.remove('is-bump'); void c.offsetWidth; c.classList.add('is-bump'); }); }

// ---------------------------------------------------------------- muestra de "Mis suscripciones"
$('#subs-demo').innerHTML = [['netflix', 'Pantalla original', 22], ['spotify', '1 mes', 9], ['disney', 'Estándar original', 2]].map(([id, p, d]) =>
  `<div class="subx${d < 4 ? ' warn' : ''}">${ico(id, 52)}<div><b>${byId(id).name}</b><small>${p} · ${d < 4 ? 'vence en ' + d + ' días' : 'le quedan ' + d + ' días'}</small><div class="bar2"><i style="width:${d / 30 * 100}%;--c:${d < 4 ? '#ffb020' : '#2bd47a'}"></i></div></div><span class="btn ${d < 4 ? 'btn--p' : 'btn--g'}">Renovar</span></div>`).join('');

// ---------------------------------------------------------------- instalar como app
let prompt = null;
const inst = $('#install'), tip = $('#install-tip');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
inst.addEventListener('click', async () => {
  if (prompt) { prompt.prompt(); const r = await prompt.userChoice; prompt = null; if (r.outcome === 'accepted') inst.textContent = 'Instalada ✓'; return; }
  tip.hidden = false;
  tip.textContent = /iphone|ipad/i.test(navigator.userAgent)
    ? 'En iPhone: toca el botón Compartir de Safari y elige "Agregar a inicio".'
    : matchMedia('(display-mode: standalone)').matches ? 'Ya la tienes instalada.'
    : 'Abre el menú ⋮ del navegador y elige "Instalar app" o "Agregar a la pantalla de inicio".';
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// ---------------------------------------------------------------- tarjetas 3D
if (FINE && !REDUCED) {
  grid.addEventListener('pointermove', e => {
    const c = e.target.closest('.card'); if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    c.style.transform = `rotateX(${-y * 14}deg) rotateY(${x * 14}deg) translateY(-4px)`;
  });
  grid.addEventListener('pointerout', e => { const c = e.target.closest('.card'); if (c && !c.contains(e.relatedTarget)) c.style.transform = ''; });
}
