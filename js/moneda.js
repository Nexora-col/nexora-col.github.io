// NEXORA · moneda de la tienda. En Colombia, pesos y Nequi. En otros países el pago es por PayPal en dólares,
// y los precios se muestran también en la moneda local (aproximados, con el cambio del día).
// Se elige sola por la zona horaria del visitante y se cambia con el selector de moneda (queda guardada en este navegador).
import config from '../supabase-config.js';

const KEY = 'nexora-moneda', FX_KEY = 'nexora-fx';
export const CURRENCIES = {
  COP: ['🇨🇴', '$', 'Pesos colombianos'], USD: ['🌎', 'US$', 'Dólares'], MXN: ['🇲🇽', 'MX$', 'Pesos mexicanos'], PEN: ['🇵🇪', 'S/', 'Soles'],
  CLP: ['🇨🇱', 'CLP$', 'Pesos chilenos'], ARS: ['🇦🇷', 'AR$', 'Pesos argentinos'], EUR: ['🇪🇺', '€', 'Euros'], GTQ: ['🇬🇹', 'Q', 'Quetzales'],
  CRC: ['🇨🇷', '₡', 'Colones'], DOP: ['🇩🇴', 'RD$', 'Pesos dominicanos'], BOB: ['🇧🇴', 'Bs', 'Bolivianos'], PYG: ['🇵🇾', '₲', 'Guaraníes'],
  UYU: ['🇺🇾', '$U', 'Pesos uruguayos'], HNL: ['🇭🇳', 'L', 'Lempiras'],
};
// zona horaria → moneda (Venezuela, Ecuador, Panamá y El Salvador usan dólares)
const TZ = [[/Bogota/, 'COP'], [/Mexico|Cancun|Merida|Monterrey|Chihuahua|Tijuana|Hermosillo|Mazatlan|Matamoros|Ojinaga|Bahia_Banderas/, 'MXN'],
  [/Lima/, 'PEN'], [/Santiago|Punta_Arenas/, 'CLP'], [/Argentina|Buenos_Aires/, 'ARS'], [/Madrid|Canary|Ceuta/, 'EUR'], [/Guatemala/, 'GTQ'],
  [/Costa_Rica/, 'CRC'], [/Santo_Domingo/, 'DOP'], [/La_Paz/, 'BOB'], [/Asuncion/, 'PYG'], [/Montevideo/, 'UYU'], [/Tegucigalpa/, 'HNL']];
const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } })();
const byTz = !tz ? 'COP' : (TZ.find(([re]) => re.test(tz)) || [0, 'USD'])[1];
const saved = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
const asked = (new URLSearchParams(location.search).get('moneda') || '').toUpperCase();
export let cur = CURRENCIES[asked] ? asked : CURRENCIES[saved] ? saved : byTz;
export const intl = cur !== 'COP';   // fuera de Colombia: pago por PayPal en dólares
// país del visitante (para ofrecer Global66 donde funciona): por la zona horaria o, si eligió moneda, por la moneda
const C_TZ = [[/Mexico|Cancun|Merida|Monterrey|Chihuahua|Tijuana|Hermosillo|Mazatlan|Matamoros|Ojinaga|Bahia_Banderas/, 'MX'], [/Lima/, 'PE'],
  [/Santiago|Punta_Arenas/, 'CL'], [/Argentina|Buenos_Aires/, 'AR'], [/Guayaquil|Galapagos/, 'EC'], [/Bogota/, 'CO']];
const C_CUR = { MXN: 'MX', PEN: 'PE', CLP: 'CL', ARS: 'AR', COP: 'CO' };
export const country = C_CUR[cur] || (C_TZ.find(([re]) => re.test(tz)) || [0, ''])[1];

let R = { tasa: 3100, recargo: 7, paypal: '', solo_colombia: ['netflix'], global66: '', global66_paises: [] }, FX = null;
// tasas de NEXORA (pesos por dólar) + cambio del dólar a la moneda local (se guarda 12 horas)
export const rates = (async () => {
  const jobs = [];
  if (config) jobs.push(Promise.race([
    fetch(`${config.url}/rest/v1/rpc/public_rates`, { method: 'POST', headers: { apikey: config.key, 'Content-Type': 'application/json' }, body: '{}' })
      .then(r => r.ok ? r.json() : null).then(j => { if (j) R = { ...R, ...j }; }),
    new Promise(ok => setTimeout(ok, 3000))]).catch(() => {}));
  if (intl && cur !== 'USD') jobs.push((async () => {
    try { const c = JSON.parse(localStorage.getItem(FX_KEY) || 'null'); if (c && Date.now() - c.at < 12 * 36e5 && c.rates?.[cur]) { FX = c.rates; return; } } catch {}
    try {
      const r = await Promise.race([fetch('https://open.er-api.com/v6/latest/USD'), new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), 3500))]);
      const j = await r.json();
      if (j?.rates?.[cur]) { FX = j.rates; try { localStorage.setItem(FX_KEY, JSON.stringify({ at: Date.now(), rates: j.rates })); } catch {} }
    } catch (e) { console.warn('Sin cambio local, se muestran dólares:', e.message); }
  })());
  await Promise.all(jobs);
  if (intl && cur !== 'USD' && !FX?.[cur]) cur = 'USD';   // sin cambio del día: dólares
  return R;
})();

export const fmtCOP = n => '$' + Math.round(n).toLocaleString('es-CO');
export const toUSD = n => n / (+R.tasa || 3100) * (1 + (+R.recargo || 0) / 100);
export const fmtUSD = n => 'US$' + toUSD(n).toFixed(2);
function fmtLocal(n) {
  const v = toUSD(n) * FX[cur], big = v >= 100;
  return '≈ ' + CURRENCIES[cur][1] + v.toLocaleString('es-CO', { minimumFractionDigits: big ? 0 : 2, maximumFractionDigits: big ? 0 : 2 });
}
export const fmt = n => !intl ? fmtCOP(n) : cur === 'USD' ? fmtUSD(n) : fmtLocal(n);
// total para mensajes: en moneda local se agrega lo que se paga de verdad en dólares
export const fmtPay = n => !intl || cur === 'USD' ? fmt(n) : `${fmtLocal(n)} (pagas ${fmtUSD(n)})`;
export const paypal = () => R.paypal || '';
// Global66: solo si está configurado y el visitante es de un país donde funciona
export const g66 = () => intl && R.global66 && (R.global66_paises || []).includes(country) ? R.global66 : '';
export const payLine = nequiTx => !intl ? `Pago por Nequi al ${nequiTx}.`
  : g66() ? `Pago por Global66 desde mi banco (a ${g66()}) o por PayPal${paypal() ? ` (${paypal().includes('@') ? 'al correo ' : ''}${paypal()})` : ''}, en dólares.`
  : `Pago por PayPal${paypal() ? ` (${paypal().includes('@') ? 'al correo ' : ''}${paypal()})` : ''}, en dólares.`;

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
    ['Pago por Nequi', 'Pago por PayPal'], ['Pagas por Nequi', 'Pagas por PayPal'], ['paga por Nequi', 'paga por PayPal'], ...extra];
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { let t = n.nodeValue; for (const [a, b] of pairs) t = t.split(a).join(b); if (t !== n.nodeValue) n.nodeValue = t; }
}

// Selector de moneda (flotante, o dentro de la página si se le da un elemento)
export function mountToggle(after = null) {
  const st = document.createElement('style');
  st.textContent = `.cur-tg{position:fixed;left:16px;bottom:16px;z-index:60;display:grid;gap:2px;padding:6px 10px;border-radius:16px;background:rgb(10 12 18/.88);border:1px solid rgb(255 255 255/.14);backdrop-filter:blur(12px);font:600 13px "Plus Jakarta Sans",system-ui,sans-serif;color:#c9d0db;max-width:calc(100vw - 110px)}
  .cur-tg select{all:unset;cursor:pointer;color:#f2f4f8;font-weight:800;font-size:14px;padding-right:14px;background:linear-gradient(45deg,transparent 50%,#c9d0db 50%) right 2px center/5px 5px no-repeat,linear-gradient(135deg,#c9d0db 50%,transparent 50%) right -3px center/5px 5px no-repeat}
  .cur-tg select option{background:#11131b;color:#f2f4f8}.cur-tg small{font-size:11px;font-weight:500;opacity:.8}.cur-tg:focus-within{outline:2px solid #35d0ff}`;
  document.head.append(st);
  const d = document.createElement('label');
  d.className = 'cur-tg';
  if (after) d.style.cssText = 'position:static;width:max-content;margin:12px auto 0;text-align:center';
  d.innerHTML = `<select aria-label="Moneda de los precios">${Object.entries(CURRENCIES).map(([k, [f, , name]]) =>
    `<option value="${k}"${k === cur ? ' selected' : ''}>${f} ${k} · ${name}</option>`).join('')}</select>
    ${intl ? `<small>${cur === 'USD' ? '' : 'Precio aproximado · '}pagas en dólares por ${g66() ? 'Global66 o PayPal' : 'PayPal'}</small>` : ''}`;
  d.querySelector('select').addEventListener('change', e => {
    try { localStorage.setItem(KEY, e.target.value); } catch {}
    const u = new URL(location.href); u.searchParams.delete('moneda'); location.href = u.href;
  });
  if (after) after.after(d); else document.body.append(d);
}
