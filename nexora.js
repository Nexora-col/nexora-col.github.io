// NEXORA: catálogo con selector de plataforma animado, pedido y envío por WhatsApp.
const WA_NUMBER = '573154686292';
const fmt = n => '$' + Math.round(n).toLocaleString('es-CO');
const ICON = id => `assets/icons/brands/${id}.svg`;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

// brand: the platform's own colour, used only for its tile ring and the panel's light
const SERVICES = [
  { id: 'netflix', name: 'Netflix', cat: 'streaming', icon: 'netflix', brand: '#e50914', note: 'Series, películas, documentales y anime.', plans: [
    ['Pantalla genérica', '30 días', 7500], ['Pantalla original', '30 días', 12500],
    ['Pantalla internacional', '30 días', 11500], ['Cuenta completa', '30 días', 55000] ] },
  { id: 'prime', name: 'Prime Video', cat: 'streaming', icon: 'prime', brand: '#1f9fe0', note: 'Películas, series originales y deportes de Amazon.', plans: [
    ['Pantalla', '30 días', 3000], ['Cuenta completa', '30 días', 11000] ] },
  { id: 'disney', name: 'Disney+', cat: 'streaming', brand: '#2a5bd7', note: 'Disney, Pixar, Marvel, Star Wars y National Geographic.', plans: [
    ['Estándar genérica', '30 días', 3500], ['Estándar original', '30 días', 5000],
    ['Premium genérica', '30 días', 5500], ['Premium original', '30 días', 8500],
    ['Completa estándar', '30 días', 20000], ['Completa premium', '30 días', 40000] ] },
  { id: 'hbo', name: 'HBO Max', cat: 'streaming', icon: 'hbo', brand: '#3b6cf0', note: 'Series de HBO, Warner Bros. y DC.', plans: [
    ['Pantalla estándar', '30 días', 3000], ['Pantalla platino', '30 días', 4500],
    ['Completa estándar', '30 días', 9000], ['Completa platino', '30 días', 12500] ] },
  { id: 'paramount', name: 'Paramount+', cat: 'streaming', icon: 'paramount', brand: '#0064ff', note: 'Series y películas de Paramount, CBS y Nickelodeon.', plans: [
    ['Pantalla', '30 días', 3000], ['Cuenta completa', '30 días', 10000] ] },
  { id: 'vix', short: 'ViX', name: 'ViX', cat: 'streaming', brand: '#ff5a00', note: 'Novelas, series y fútbol en español.', plans: [
    ['Pantalla', '30 días', 2500], ['Cuenta completa', '30 días', 8500] ] },
  { id: 'crunchyroll', name: 'Crunchyroll', cat: 'streaming', icon: 'crunchyroll', brand: '#ff5e00', note: 'Anime con episodios nuevos cada semana.', plans: [
    ['Pantalla', '30 días', 2500], ['Cuenta completa', '30 días', 10000] ] },
  { id: 'appletv', name: 'Apple TV+', cat: 'streaming', icon: 'appletv', brand: '#9aa3b2', note: 'Series y películas originales de Apple.', plans: [
    ['Pantalla', '30 días', 5000], ['Pantalla', '3 meses', 13500], ['Cuenta completa', '30 días', 13000] ] },
  { id: 'plex', name: 'Plex', cat: 'streaming', icon: 'plex', brand: '#ebaf00', note: 'Biblioteca de películas y series para ver en cualquier equipo.', plans: [
    ['Pantalla', '30 días', 2500], ['Cuenta completa', '30 días', 9000] ] },
  { id: 'jellyfin', name: 'Jellyfin', cat: 'streaming', icon: 'jellyfin', brand: '#00a4dc', note: 'Servidor de películas y series con acceso por pantalla.', plans: [ ['Pantalla', '30 días', 7500] ] },
  { id: 'universal', name: 'Universal+', cat: 'streaming', brand: '#2f8cff', note: 'Series y canales de NBCUniversal.', plans: [ ['Pantalla', '30 días', 7000] ] },
  { id: 'mubi', name: 'Mubi', cat: 'streaming', icon: 'mubi', brand: '#c9ced8', note: 'Cine de autor elegido a mano.', plans: [ ['Pantalla', '30 días', 7000] ] },

  { id: 'win', short: 'WIN+', name: 'Win Sports+', cat: 'tv', brand: '#e3262f', note: 'La Liga BetPlay y el fútbol colombiano en vivo.', plans: [ ['Pantalla', '30 días', 21000] ] },
  { id: 'claro', short: 'Claro', name: 'Claro Video + Win', cat: 'tv', brand: '#ef3829', note: 'Claro Video con el paquete de Win Sports+.', plans: [ ['Pantalla', '30 días', 22000] ] },
  { id: 'directv', short: 'DIRECTV', name: 'DirecTV Go', cat: 'tv', brand: '#16a4e3', note: 'Canales en vivo, con o sin Win Sports+.', plans: [ ['Sin Win', '30 días', 20000], ['Con Win', '30 días', 32000] ] },
  { id: 'telelatino', name: 'Telelatino', cat: 'tv', brand: '#e11d48', note: 'Canales de televisión en vivo.', plans: [ ['Pantalla', '30 días', 8500], ['Con Win', '30 días', 9000] ] },
  { id: 'iptv', name: 'IPTV', cat: 'tv', brand: '#22c7e6', note: 'Canales en vivo en el televisor o el celular.', plans: [
    ['Pantalla', '30 días', 6000], ['Pantalla', '90 días', 13000], ['Pantalla', '180 días', 21000], ['Pantalla', '365 días', 35000] ] },
  { id: 'flujo', short: 'FLUJO', name: 'Flujo TV', cat: 'tv', brand: '#f97316', note: 'Canales en vivo y películas (Magis TV).', plans: [ ['Pantalla', '30 días', 8500] ] },

  { id: 'spotify', name: 'Spotify Premium', cat: 'musica', icon: 'spotify', brand: '#1ed760', note: 'Música sin anuncios y descargas sin conexión.', plans: [
    ['Premium', '1 mes', 8000], ['Premium', '2 meses', 14500], ['Premium', '3 meses', 19000] ] },
  { id: 'youtube', name: 'YouTube Premium', cat: 'musica', icon: 'youtube', brand: '#ff2020', note: 'YouTube sin anuncios y YouTube Music.', plans: [
    ['En tu correo', '1 mes', 8000], ['Cuenta asignada', '1 mes', 10500], ['Cuenta asignada', '2 meses', 17000] ] },
  { id: 'deezer', name: 'Deezer', cat: 'musica', icon: 'deezer', brand: '#a238ff', note: 'Música y podcasts sin anuncios.', plans: [ ['Premium', '30 días', 4500] ] },
  { id: 'tidal', name: 'Tidal', cat: 'musica', icon: 'tidal', brand: '#c9ced8', note: 'Música en alta fidelidad.', plans: [ ['Premium', '30 días', 4500] ] },

  { id: 'canva', name: 'Canva Pro', cat: 'trabajo', icon: 'canva', brand: '#00c4cc', note: 'Plantillas, fotos y quitar fondos, en tu propio correo.', plans: [
    ['En tu correo', '30 días', 5000], ['En tu correo', '180 días', 13000], ['En tu correo', '365 días', 18000] ] },
  { id: 'capcut', short: 'CapCut', name: 'CapCut Pro', cat: 'trabajo', brand: '#d7dbe2', note: 'Edición de video con efectos y sin marca de agua.', plans: [ ['Pro', '30 días', 14000] ] },
  { id: 'office', name: 'Microsoft 365', cat: 'trabajo', icon: 'office', brand: '#2b88d8', note: 'Word, Excel, PowerPoint y 1 TB en OneDrive.', plans: [ ['Personal', '1 año', 35000] ] },

  { id: 'chatgpt', name: 'ChatGPT Plus', cat: 'aprende', icon: 'chatgpt', brand: '#10a37f', note: 'Los modelos más nuevos de OpenAI, con más mensajes.', plans: [ ['Plus', '30 días', 17000] ] },
  { id: 'duolingo', name: 'Duolingo Super', cat: 'aprende', icon: 'duolingo', brand: '#58cc02', note: 'Idiomas sin anuncios y con vidas ilimitadas.', plans: [ ['Super', '30 días', 6000] ] },

  { id: 'gamepass', name: 'Xbox Game Pass', cat: 'juegos', icon: 'gamepass', brand: '#1f9d2f', note: 'Cientos de juegos para Xbox y PC.', plans: [ ['Premium', '1 mes', 44000], ['Ultimate', '1 mes', 55000] ] },
];
const CATS = { streaming: 'Películas y series', tv: 'TV en vivo y fútbol', musica: 'Música',
  trabajo: 'Diseño y oficina', aprende: 'IA e idiomas', juegos: 'Videojuegos' };
const minPrice = s => Math.min(...s.plans.map(p => p[2]));
const norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// ---------------------------------------------------------------- selector
const list = document.querySelector('[data-list]');
const detail = document.querySelector('[data-detail]');
const empty = document.querySelector('[data-catalog-empty]');
const search = document.querySelector('#buscar');
const tabs = [...document.querySelectorAll('[data-cat]')];
const shop = document.querySelector('.shop');
let cat = 'streaming', current = null, planIx = 0, shownPrice = 0;

const mark = (s, size) => s.icon
  ? `<img class="logo" src="${ICON(s.icon)}" alt="" width="${size}" height="${size}">`
  : `<span class="logo logo--type" aria-hidden="true">${s.short || s.name.split(' ')[0]}</span>`;

function renderList() {
  const q = norm(search.value.trim());
  const items = q ? SERVICES.filter(s => norm(s.name + ' ' + CATS[s.cat]).includes(q)) : SERVICES.filter(s => s.cat === cat);
  list.innerHTML = items.map((s, i) => `
    <button class="pick tilt" type="button" role="option" data-id="${s.id}" style="--brand:${s.brand};--i:${i}" aria-selected="false">
      <span class="pick__mark">${mark(s, 32)}</span>
      <span class="pick__name">${s.name}</span>
      <span class="pick__from">desde <b>${fmt(minPrice(s))}</b></span>
    </button>`).join('');
  list.classList.remove('is-in'); void list.offsetWidth; list.classList.add('is-in');
  empty.hidden = items.length > 0;
  shop.hidden = items.length === 0;
  tabs.forEach(t => t.setAttribute('aria-pressed', String(!q && t.dataset.cat === cat)));
  if (items.length) select(items.find(s => s === current) || items[0], false);
}

function select(s, user = true) {
  const changed = current !== s;
  current = s;
  list.querySelectorAll('.pick').forEach(b => b.setAttribute('aria-selected', String(b.dataset.id === s.id)));
  if (!changed && detail.dataset.id === s.id) return;
  planIx = 0;
  detail.dataset.id = s.id;
  detail.style.setProperty('--brand', s.brand);
  const plans = s.plans.map(([a, b, p], k) => `
    <label class="opt" style="--j:${k}">
      <input type="radio" name="plan" value="${k}" ${k === 0 ? 'checked' : ''}>
      <span class="opt__name">${a}</span><span class="opt__time">${b}</span><span class="opt__price">${fmt(p)}</span>
    </label>`).join('');
  const body = `
    <div class="det__in">
      <header class="det__head">
        <span class="det__mark">${mark(s, 44)}</span>
        <div><p class="det__cat">${CATS[s.cat]}</p><h3 class="det__name">${s.name}</h3></div>
      </header>
      <p class="det__note">${s.note}</p>
      <fieldset class="det__opts"><legend class="sr-only">Plan de ${s.name}</legend>${plans}</fieldset>
      <div class="det__buy">
        <div><p class="det__label">Total</p><p class="det__price" data-price>${fmt(s.plans[0][2])}</p></div>
        <button class="btn btn--secondary det__add" type="button" data-add>Agregar al pedido</button>
      </div>
    </div>`;
  const old = detail.querySelector('.det__in');
  if (old && !REDUCED) {
    old.classList.add('is-out');
    setTimeout(() => { detail.innerHTML = body; countTo(s.plans[0][2], shownPrice); }, 140);
  } else { detail.innerHTML = body; shownPrice = s.plans[0][2]; }
  if (user && matchMedia('(max-width: 1023px)').matches) {
    detail.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
  }
}

function countTo(to, from = shownPrice) {
  const el = detail.querySelector('[data-price]'); if (!el) return;
  shownPrice = to;
  if (REDUCED || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), d = 420;
  el.classList.remove('is-bump'); void el.offsetWidth; el.classList.add('is-bump');
  const step = now => {
    const k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(Math.round((from + (to - from) * e) / 100) * 100);
    if (k < 1) requestAnimationFrame(step); else el.textContent = fmt(to);
  };
  requestAnimationFrame(step);
}

list.addEventListener('click', e => {
  const b = e.target.closest('.pick'); if (!b) return;
  select(SERVICES.find(s => s.id === b.dataset.id));
});
list.addEventListener('keydown', e => {
  if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
  const all = [...list.querySelectorAll('.pick')], i = all.indexOf(document.activeElement); if (i < 0) return;
  const n = all[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length];
  n.focus(); e.preventDefault();
});
detail.addEventListener('change', e => {
  const r = e.target.closest('input[name=plan]'); if (!r) return;
  planIx = +r.value; countTo(current.plans[planIx][2]);
});
detail.addEventListener('click', e => {
  const b = e.target.closest('[data-add]'); if (!b) return;
  add(current, planIx);
  fly(detail.querySelector('.det__mark'));
  b.classList.add('is-done'); b.textContent = 'Agregado ✓';
  setTimeout(() => { b.classList.remove('is-done'); b.textContent = 'Agregar al pedido'; }, 1500);
});
tabs.forEach(t => t.addEventListener('click', () => { cat = t.dataset.cat; search.value = ''; current = null; renderList(); }));
search.addEventListener('input', () => { current = null; renderList(); });

// the platform's mark flies to the cart in the bar
function fly(from) {
  const to = [...document.querySelectorAll('[data-open-cart]')].find(el => el.offsetParent);
  if (!from || !to || REDUCED) return bump();
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const ghost = from.cloneNode(true); ghost.className = 'det__mark fly';
  Object.assign(ghost.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
  document.body.appendChild(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = ghost.animate([
    { transform: 'translate(0,0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * .55}px, ${dy * .55 - 80}px) scale(.7)`, opacity: 1, offset: .55 },
    { transform: `translate(${dx}px, ${dy}px) scale(.25)`, opacity: .2 } ], { duration: 650, easing: 'cubic-bezier(.3,.6,.3,1)' });
  anim.onfinish = () => { ghost.remove(); bump(); };
}
function bump() { document.querySelectorAll('[data-count]').forEach(c => { c.classList.remove('is-bump'); void c.offsetWidth; c.classList.add('is-bump'); }); }

// ---------------------------------------------------------------- pedido
const KEY = 'nexora-pedido';
let cart = [];
try { cart = JSON.parse(localStorage.getItem(KEY)) || []; } catch { cart = []; }
const drawer = document.querySelector('#pedido');
const lines = drawer.querySelector('[data-lines]');
const totalEl = drawer.querySelector('[data-total]');
const sendBtn = drawer.querySelector('[data-send]');

function add(s, k) {
  const [a, b, p] = s.plans[k], key = s.id + ':' + k;
  const row = cart.find(r => r.key === key);
  if (row) row.qty += 1; else cart.push({ key, name: s.name, plan: `${a} · ${b}`, price: p, qty: 1 });
  save();
}
function save() { localStorage.setItem(KEY, JSON.stringify(cart)); paint(); }
const total = () => cart.reduce((a, r) => a + r.price * r.qty, 0);
function message() {
  if (!cart.length) return 'Hola NEXORA, quiero hacer un pedido.';
  const rows = cart.map(r => `• ${r.qty} × ${r.name}, ${r.plan}: ${fmt(r.price * r.qty)}`).join('\n');
  const who = window.nexoraUser?.name ? `\nA nombre de: ${window.nexoraUser.name}` : '';
  return `Hola NEXORA, quiero hacer este pedido:\n${rows}\nTotal: ${fmt(total())}${who}\nPago por Nequi.`;
}
function paint() {
  const n = cart.reduce((a, r) => a + r.qty, 0);
  document.querySelectorAll('[data-count]').forEach(c => { c.textContent = n; c.classList.toggle('is-zero', !n); });
  lines.innerHTML = cart.length ? cart.map((r, i) => `
    <li class="line">
      <div class="line__what"><b>${r.name}</b><span>${r.plan}</span></div>
      <span class="line__price">${fmt(r.price * r.qty)}</span>
      <div class="qty" role="group" aria-label="Cantidad de ${r.name}">
        <button type="button" data-dec="${i}" aria-label="Quitar uno">−</button><output>${r.qty}</output><button type="button" data-inc="${i}" aria-label="Agregar uno">+</button>
      </div>
    </li>`).join('') : '<li class="line line--empty">Tu pedido está vacío. Elige una plataforma y pulsa Agregar al pedido.</li>';
  totalEl.textContent = fmt(total());
  sendBtn.toggleAttribute('aria-disabled', !cart.length);
  const href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message())}`;
  document.querySelectorAll('[data-wa]').forEach(a => { a.href = href; });
}
lines.addEventListener('click', e => {
  const inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]');
  if (inc) cart[+inc.dataset.inc].qty += 1;
  if (dec) { const i = +dec.dataset.dec; cart[i].qty -= 1; if (!cart[i].qty) cart.splice(i, 1); }
  if (inc || dec) save();
});
drawer.querySelector('[data-clear]').addEventListener('click', () => { cart = []; save(); });
sendBtn.addEventListener('click', e => {
  if (!cart.length) return e.preventDefault();
  document.dispatchEvent(new CustomEvent('nexora:order', { detail: { items: cart.map(r => ({ ...r })), total: total() } }));
});
document.addEventListener('nexora:user', paint);
document.querySelectorAll('[data-open-cart]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); drawer.showModal(); }));

// ---------------------------------------------------------------- profundidad 3D
const FINE = matchMedia('(pointer: fine)').matches;
function tiltOn(root, sel, max = 10) {
  if (REDUCED || !FINE) return;
  root.addEventListener('pointermove', e => {
    const el = e.target.closest(sel); if (!el) return;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.classList.add('is-tilting');
    el.style.setProperty('--ry', ((x - .5) * max).toFixed(2) + 'deg');
    el.style.setProperty('--rx', ((.5 - y) * max).toFixed(2) + 'deg');
    el.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
    el.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
  });
  root.addEventListener('pointerout', e => {
    const el = e.target.closest(sel); if (!el || el.contains(e.relatedTarget)) return;
    el.classList.remove('is-tilting'); el.style.removeProperty('--rx'); el.style.removeProperty('--ry');
  });
}
tiltOn(list, '.pick', 14);
const steps = document.querySelector('.steps'); if (steps) tiltOn(steps, '.card', 8);
const stage = document.querySelector('.stage3d'), win = document.querySelector('.hero__window');
if (stage && win && !REDUCED && FINE) {
  document.querySelector('.hero').addEventListener('pointermove', e => {
    const r = win.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    stage.style.setProperty('--ry', (x * 14).toFixed(2) + 'deg');
    stage.style.setProperty('--rx', (10 - y * 10).toFixed(2) + 'deg');
  });
}
drawer.querySelector('[data-close]').addEventListener('click', () => drawer.close());
drawer.addEventListener('click', e => { if (e.target === drawer) drawer.close(); });
document.querySelectorAll('[data-go-cat]').forEach(a => a.addEventListener('click', () => {
  document.querySelector(`[data-cat="${a.dataset.goCat}"]`)?.click();
}));

renderList();
paint();
