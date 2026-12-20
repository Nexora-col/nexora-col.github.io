// NEXORA · pedidos: vendedor del link (?v=CÓDIGO), registro del pedido en la base de datos y mensaje de WhatsApp
import config from '../supabase-config.js';
import { sb } from './sb.js';
import { fmt as money, fmtPay, payLine, intl, paypal, g66 } from './moneda.js';

export const WA_NUMBER = '573154686292';
export const NEQUI = '3028557124', NEQUI_TX = '302 855 7124';
const fmt = money;
const VKEY = 'nexora-vendedor', DAYS = 30;

// ---- vendedor del link: el servidor dice si el código existe y está activo; vale 30 días; gana el primer link
async function checkSeller(code) {
  const r = await fetch(`${config.url}/rest/v1/rpc/check_seller`, { method: 'POST',
    headers: { apikey: config.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_code: code }) });
  return r.ok && (await r.json()) === true;
}
export function seller() {
  try { const v = JSON.parse(localStorage.getItem(VKEY)); if (v && Date.now() - v.at < DAYS * 864e5) return v.code; } catch {}
  return null;
}
export const attribution = (async () => {
  const u = new URL(location.href), raw = (u.searchParams.get('v') || '').trim().toUpperCase();
  if (!raw) return seller();
  u.searchParams.delete('v'); history.replaceState(null, '', u.pathname + u.search + u.hash);   // el código no queda a la vista para editarlo
  if (seller() || !/^NX-[A-Z0-9]{4,8}$/.test(raw) || !config) return seller();
  try { if (await checkSeller(raw)) localStorage.setItem(VKEY, JSON.stringify({ code: raw, at: Date.now() })); } catch {}
  return seller();
})();

// ---- identificador del pedido: el mismo carrito reenviado no crea un pedido nuevo
const TKEY = 'nexora-token';
const sig = rows => JSON.stringify(rows.map(r => [r.it, r.qty]));
function token(rows) {
  try { const t = JSON.parse(localStorage.getItem(TKEY)); if (t && t.sig === sig(rows)) return t.id; } catch {}
  const id = crypto.randomUUID(); localStorage.setItem(TKEY, JSON.stringify({ sig: sig(rows), id })); return id;
}
export const forgetToken = () => localStorage.removeItem(TKEY);

// rows: [{ it: {p, i} | {c}, qty, name, plan, price }]
export async function placeOrder(rows, { name = '', ref = '' } = {}) {
  const db = await sb();
  const items = rows.map(r => ({ ...r.it, q: r.qty }));
  const { data, error } = await db.rpc('create_order', {
    p_items: items, p_token: token(rows), p_seller_code: seller(), p_name: name, p_phone: '', p_ref: ref || null });
  if (error) throw error;
  return data;   // { code, total, seller, repeated }
}

export function message(rows, { code, total, name, ref, vendor } = {}) {
  if (!rows.length) return 'Hola NEXORA, quiero hacer un pedido.';
  const lines = rows.map(r => `• ${r.qty} × ${r.name} (${r.plan}): ${fmt(r.price * r.qty)}`).join('\n');
  return `Hola NEXORA, quiero hacer este pedido:\n${code ? `Pedido: ${code}\n` : ''}${lines}\nTotal: ${fmtPay(total ?? rows.reduce((a, r) => a + r.price * r.qty, 0))}` +
    `${name ? `\nA nombre de: ${name}` : ''}${ref ? `\nCódigo de referido: ${ref}` : ''}${vendor ? `\nVendedor: ${vendor}` : ''}\n${payLine(NEQUI_TX)} Envío el comprobante cuando me confirmen.`;
}
export const waLink = text => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;

// ---- bienvenida al registrar el pedido: el cliente ve el Nequi antes de abrir WhatsApp
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function welcome({ code, total, text }) {
  document.getElementById('bienvenida')?.remove();
  const d = document.createElement('dialog');
  d.className = 'welcome'; d.id = 'bienvenida'; d.setAttribute('aria-labelledby', 'bienvenida-h');
  d.innerHTML = `<div class="wl-in">
    <span class="wl-ic" aria-hidden="true">👋</span>
    <h2 id="bienvenida-h">¡Bienvenid@ a NEXORA!</h2>
    <p>Recibimos tu pedido${code ? ` <b>${esc(code)}</b>` : ''} por <b>${fmtPay(total)}</b>. Cuando te confirmemos por WhatsApp, ${intl ? (g66() ? 'paga por Global66 o PayPal' : 'paga por PayPal') : 'paga a este Nequi'}:</p>
    ${intl ? `${g66() ? `<div class="wl-nq"><small>Global66 NEXORA · desde tu banco</small><b>${esc(g66())}</b><span>Envíalo desde tu app Global66</span></div>` : ''}
      <div class="wl-nq"><small>PayPal NEXORA · pago en dólares</small>${paypal().includes('@') ? `<b>${esc(paypal())}</b><span>En PayPal toca Enviar y pon este correo</span>`
        : paypal() ? `<b>Pago en dólares</b><a href="${esc(paypal())}" target="_blank" rel="noopener" style="color:inherit">Abrir PayPal</a>` : '<b>Pago en dólares</b><span>Te pasamos el PayPal por WhatsApp</span>'}</div>`
      : `<div class="wl-nq"><small>Nequi NEXORA</small><b>${NEQUI_TX}</b><button type="button" data-copy>Copiar número</button></div>`}
    <p class="hint">Envíanos la captura del pago en el chat y recibes tu acceso en 15 minutos.</p>
    <a class="btn btn--p" href="${waLink(text)}">Abrir WhatsApp</a>
  </div>`;
  document.body.append(d);
  const copy = d.querySelector('[data-copy]');
  copy?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(NEQUI); copy.textContent = 'Copiado ✓'; } catch { copy.textContent = NEQUI; }
  });
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  d.showModal();
}
