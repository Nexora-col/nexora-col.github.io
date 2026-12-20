// NEXORA · moneda de la tienda: pesos en Colombia y dólares (con la comisión de PayPal incluida) en otros países.
// Se elige sola por la zona horaria del visitante y se puede cambiar con el botón COP / US$ (queda guardada en este navegador).
import config from '../supabase-config.js';

const KEY = 'nexora-moneda';
const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } })();
const saved = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
const asked = (new URLSearchParams(location.search).get('moneda') || '').toUpperCase();
export const cur = ['COP', 'USD'].includes(asked) ? asked : ['COP', 'USD'].includes(saved) ? saved : tz === 'America/Bogota' || !tz ? 'COP' : 'USD';
export const intl = cur === 'USD';

let R = { tasa: 3100, recargo: 7, paypal: '', solo_colombia: ['netflix'] };
export const rates = (async () => {
  if (!config) return R;
  try {
    const r = await Promise.race([
      fetch(`${config.url}/rest/v1/rpc/public_rates`, { method: 'POST', headers: { apikey: config.key, 'Content-Type': 'application/json' }, body: '{}' }),
      new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), 3000))]);
    if (r.ok) R = { ...R, ...(await r.json()) };
  } catch (e) { console.warn('Tasas por defecto:', e.message); }
  return R;
})();

export const fmtCOP = n => '$' + Math.round(n).toLocaleString('es-CO');
export const fmtUSD = n => 'US$' + (n / (+R.tasa || 3100) * (1 + (+R.recargo || 0) / 100)).toFixed(2);
export const fmt = n => intl ? fmtUSD(n) : fmtCOP(n);
export const paypal = () => R.paypal || '';
// cómo se paga, para los mensajes de WhatsApp
export const payLine = nequiTx => intl ? `Pago por PayPal${paypal() ? ` (${paypal()})` : ''}, en dólares.` : `Pago por Nequi al ${nequiTx}.`;

// Fuera de Colombia, de las plataformas marcadas solo se ofrece la pantalla internacional (y se quitan los combos que no aplican)
export function adapt(SERVICES, COMBOS = []) {
  if (!intl) return;
  const ok = (id, plan) => !(R.solo_colombia || []).includes(id) || /internacional/i.test(plan);
  const byId = id => SERVICES.find(s => s.id === id);
  const keep = COMBOS.filter(c => c.items.every(([id, k]) => byId(id) && ok(id, byId(id).plans[k]?.[0] || '')));
  const refs = keep.map(c => c.items.map(([id, k]) => [id, byId(id).plans[k]]));
  SERVICES.forEach(s => { s.plans = s.plans.filter(p => ok(s.id, p[0])); });
  for (let i = SERVICES.length - 1; i >= 0; i--) if (!SERVICES[i].plans.length) SERVICES.splice(i, 1);
  keep.forEach((c, j) => { c.items = refs[j].map(([id, p]) => [id, byId(id).plans.indexOf(p)]); });
  COMBOS.splice(0, COMBOS.length, ...keep);
}

// Textos fijos de la página que hablan de Nequi o de pesos
export function retext(root = document.body, extra = []) {
  if (!intl) return;
  const pairs = [
    ['Al Nequi 302 855 7124, cuando confirmamos tu pedido en el chat.', 'Por PayPal en dólares, cuando confirmamos tu pedido en el chat.'],
    ['Por Nequi, al número 302 855 7124. Lo ves al enviar tu pedido y también va en tu mensaje de WhatsApp.', 'Por PayPal, en dólares. Te pasamos el link al confirmar tu pedido por WhatsApp.'],
    ['en Colombia, con pago por Nequi', 'en Colombia y otros países, con pago por Nequi o PayPal'],
    ['Pago por Nequi', 'Pago por PayPal'], ['Pagas por Nequi', 'Pagas por PayPal'], ['paga por Nequi', 'paga por PayPal'],
    ['Pago por Nequi ' + '302 855 7124', 'Pago por PayPal'], ...extra];
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { let t = n.nodeValue; for (const [a, b] of pairs) t = t.split(a).join(b); if (t !== n.nodeValue) n.nodeValue = t; }
}

// Botón flotante COP / US$
export function mountToggle(after = null) {
  const st = document.createElement('style');
  st.textContent = `.cur-tg{position:fixed;left:16px;bottom:16px;z-index:60;display:flex;padding:4px;gap:4px;border-radius:99px;background:rgb(10 12 18/.85);border:1px solid rgb(255 255 255/.14);backdrop-filter:blur(12px);font:700 13px "Plus Jakarta Sans",system-ui,sans-serif}
  .cur-tg button{all:unset;cursor:pointer;padding:8px 12px;border-radius:99px;color:#c9d0db}.cur-tg button[aria-pressed=true]{background:#f2f4f8;color:#05060a}
  .cur-tg button:focus-visible{outline:2px solid #35d0ff}`;
  document.head.append(st);
  const d = document.createElement('div');
  d.className = 'cur-tg'; if (after) d.style.cssText = 'position:static;width:max-content;margin:12px auto 0'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Moneda de los precios');
  d.innerHTML = `<button type="button" data-c="COP" aria-pressed="${!intl}">🇨🇴 COP</button><button type="button" data-c="USD" aria-pressed="${intl}">🌎 US$</button>`;
  d.addEventListener('click', e => {
    const b = e.target.closest('[data-c]'); if (!b || b.dataset.c === cur) return;
    try { localStorage.setItem(KEY, b.dataset.c); } catch {}
    const u = new URL(location.href); u.searchParams.delete('moneda'); location.href = u.href;
  });
  if (after) after.after(d); else document.body.append(d);
}
