// NEXORA · catálogo, combos, pedido por WhatsApp, 3D e instalación como app
import { SERVICES, TILES, COMBOS, TOP } from './data.js';

const WA_NUMBER = '573154686292';
const fmt = n => '$' + Math.round(n).toLocaleString('es-CO');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const $ = s => document.querySelector(s);
const byId = id => SERVICES.find(s => s.id === id);
const CATS = { streaming: 'Películas y series', tv: 'TV y fútbol', musica: 'Música', trabajo: 'Diseño y oficina', aprende: 'IA e idiomas', juegos: 'Juegos' };
const minPrice = s => Math.min(...s.plans.map(p => p[2]));
const norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// ---------------------------------------------------------------- logo en cuadro
export function ico(id, size) {
  const [bg, m, k] = TILES[id] || ['#222', 'm', .6];
  const glow = byId(id)?.brand || (id === 'whatsapp' ? '#25d366' : '#35d0ff');
  return `<span class="ico ${m === 'w' ? 'white' : m === 'f' ? 'full' : ''}${id === 'whatsapp' ? ' bare' : ''}" style="--tile:${bg};--k:${k};--glow:${glow}${size ? `;--s:${size}px` : ''}"><img src="assets/logos/${id}.svg" alt="" loading="lazy"></span>`;
}
window.nexoraIco = ico;
document.querySelectorAll('[data-ico]').forEach(el => {
  if (el.classList.contains('kicker')) el.insertAdjacentHTML('afterbegin', ico(el.dataset.ico, 26));
  else el.outerHTML = ico(el.dataset.ico, 40);
});

// ---------------------------------------------------------------- pared 3D
const WALL = ['netflix','disney','prime','hbo','spotify','youtube','paramount','vix','chatgpt','canva','crunchyroll','appletv','win','directv','capcut','duolingo','gamepass','deezer','office','universal','tidal','mubi','claro','plex','jellyfin'];
const HOT = [0, 1, 4, 8];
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
    <div><p class="cat">${CATS[s.cat]}</p><h3>${s.name}</h3></div><p>${s.note}</p>
    <fieldset style="border:0;margin:0;padding:0;display:grid;gap:10px"><legend class="sr">Plan de ${s.name}</legend>
    ${s.plans.map((p, j) => `<label class="opt${j ? '' : ' on'}"><input type="radio" name="plan" value="${j}" ${j ? '' : 'checked'}><i></i><div><b>${p[0]}</b><small>${p[1]}</small></div><span>${fmt(p[2])}</span></label>`).join('')}
    </fieldset>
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
});
det.addEventListener('click', e => {
  const b = e.target.closest('[data-add]'); if (!b) return;
  addPlan(current.id, planIx); fly(det.querySelector('.det__top .ico'));
  b.classList.add('is-done'); b.textContent = 'Agregado ✓';
  setTimeout(() => { b.classList.remove('is-done'); b.textContent = 'Agregar al pedido'; }, 1400);
});
tabs.forEach(t => t.addEventListener('click', () => { cat = t.dataset.cat; search.value = ''; current = null; renderGrid(); }));
search.addEventListener('input', () => { current = null; renderGrid(); });
renderGrid();

// ---------------------------------------------------------------- combos
$('#combo-list').innerHTML = COMBOS.map(c => {
  const normal = c.items.reduce((a, [id, k]) => a + byId(id).plans[k][2], 0);
  return `<div class="combo${c.best ? ' best' : ''}" style="--glow:${c.glow}"><span class="save">Ahorras ${fmt(normal - c.price)}</span>
    <div class="stack">${c.items.map(([id]) => ico(id)).join('')}</div><h3>${c.name}</h3><p>${c.note}</p>
    <ul>${c.items.map(([id, k]) => `<li>${byId(id).name} · ${byId(id).plans[k][0].toLowerCase()} · ${byId(id).plans[k][1]}</li>`).join('')}</ul>
    <div class="pr"><b>${fmt(c.price)}</b><s>${fmt(normal)}</s></div>
    <button class="btn ${c.best ? 'btn--p' : 'btn--g'}" type="button" data-combo="${c.id}">Agregar combo</button></div>`;
}).join('');
$('#combo-list').addEventListener('click', e => {
  const b = e.target.closest('[data-combo]'); if (!b) return;
  const c = COMBOS.find(x => x.id === b.dataset.combo);
  addRow({ key: 'combo:' + c.id, id: c.items[0][0], name: 'Combo ' + c.name,
    plan: c.items.map(([id, k]) => `${byId(id).name} ${byId(id).plans[k][0].toLowerCase()}`).join(' + '), price: c.price, days: 30,
    parts: c.items.map(([id, k]) => ({ id, name: byId(id).name, plan: byId(id).plans[k][0], days: days(byId(id).plans[k][1]) })) });
  fly(b.closest('.combo').querySelector('.ico'));
  b.textContent = 'Agregado ✓'; setTimeout(() => { b.textContent = 'Agregar combo'; }, 1400);
});

// ---------------------------------------------------------------- pedido
const KEY = 'nexora-pedido';
let cart = [];
try { cart = (JSON.parse(localStorage.getItem(KEY)) || []).filter(r => r.id); } catch { cart = []; }
const drawer = $('#pedido'), lines = drawer.querySelector('[data-lines]'), sendBtn = drawer.querySelector('[data-send]'), refIn = $('#ref-in');
export function days(t) { const n = parseInt(t) || 1; return /año/.test(t) ? 365 * n : /mes/.test(t) ? 30 * n : n; }
function addPlan(id, k) { const s = byId(id), [a, b, p] = s.plans[k]; addRow({ key: id + ':' + k, id, name: s.name, plan: `${a} · ${b}`, price: p, days: days(b) }); }
function addRow(row) { const r = cart.find(x => x.key === row.key); if (r) r.qty++; else cart.push({ ...row, qty: 1 }); save(); }
function save() { localStorage.setItem(KEY, JSON.stringify(cart)); paint(); }
const total = () => cart.reduce((a, r) => a + r.price * r.qty, 0);
function message() {
  if (!cart.length) return 'Hola NEXORA, quiero hacer un pedido.';
  const rows = cart.map(r => `• ${r.qty} × ${r.name} (${r.plan}): ${fmt(r.price * r.qty)}`).join('\n');
  const who = window.nexoraUser?.name ? `\nA nombre de: ${window.nexoraUser.name}` : '';
  const ref = refIn.value.trim() ? `\nCódigo de referido: ${refIn.value.trim().toUpperCase()}` : '';
  return `Hola NEXORA, quiero hacer este pedido:\n${rows}\nTotal: ${fmt(total())}${who}${ref}\nPago por Nequi.`;
}
function paint() {
  const n = cart.reduce((a, r) => a + r.qty, 0);
  document.querySelectorAll('[data-count]').forEach(c => { c.textContent = n; c.classList.toggle('is-zero', !n); });
  lines.innerHTML = cart.length ? cart.map((r, i) => `<li class="line">${ico(r.id, 46)}<div><b>${r.name}</b><small>${r.plan}</small></div><span class="lp">${fmt(r.price * r.qty)}</span>
    <div class="qty" role="group" aria-label="Cantidad de ${r.name}" style="grid-column:2"><button type="button" data-dec="${i}" aria-label="Quitar uno">−</button><output>${r.qty}</output><button type="button" data-inc="${i}" aria-label="Agregar uno">+</button></div></li>`).join('')
    : '<li class="line line--empty">Tu pedido está vacío. Elige una plataforma o un combo y pulsa Agregar.</li>';
  drawer.querySelector('[data-total]').textContent = fmt(total());
  sendBtn.toggleAttribute('aria-disabled', !cart.length);
  const href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message())}`;
  document.querySelectorAll('[data-wa]').forEach(a => { a.href = href; });
}
lines.addEventListener('click', e => {
  const inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]');
  if (inc) cart[+inc.dataset.inc].qty++;
  if (dec) { const i = +dec.dataset.dec; if (!--cart[i].qty) cart.splice(i, 1); }
  if (inc || dec) save();
});
refIn.addEventListener('input', paint);
drawer.querySelector('[data-clear]').addEventListener('click', () => { cart = []; save(); });
sendBtn.addEventListener('click', e => {
  if (!cart.length) return e.preventDefault();
  document.dispatchEvent(new CustomEvent('nexora:order', { detail: { items: cart.map(r => ({ ...r })), total: total() } }));
});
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
