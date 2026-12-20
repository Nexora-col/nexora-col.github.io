// NEXORA · panel del distribuidor: registro, saldo prepagado, compra a precio mayorista y cuentas entregadas
import { gate, esc, fmt, fecha, pill, why, say } from './panel.js';
import { WA_NUMBER, NEQUI, NEQUI_TX } from './order.js';
import { TILES } from './data.js';
import { showPlanInfo } from './planes.js';

const CATS = { streaming: 'Películas y series', tv: 'TV y fútbol', musica: 'Música', trabajo: 'Diseño y oficina', aprende: 'IA e idiomas', juegos: 'Juegos' };
const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// logo en cuadro, igual que en la tienda
function ico(id, brand, name, size) {
  const [bg, m, k] = TILES[id] || ['#222', 'm', .6];
  return `<span class="ico ${m === 'w' ? 'white' : m === 'f' ? 'full' : ''}" style="--tile:${bg};--k:${k};--glow:${brand || '#35d0ff'}${size ? `;--s:${size}px` : ''}"><img src="../assets/logos/${id}.svg?v=2" alt="${esc(name || id)}" loading="lazy"></span>`;
}
const waMsg = (s, p) => `Hola NEXORA, soy ${s.full_name} (distribuidor ${s.code}). Compré con mi saldo:\n` +
  `• ${p.qty} × ${p.product_name} (${p.plan_name} · ${p.duration})\nPedido: ${p.code}${p.client_note ? `\nPara: ${p.client_note}` : ''}\nQuedo atento a la cuenta. ¡Gracias!`;
const payHow = s => s.country === 'CO' ? `por Nequi al ${NEQUI_TX}` : 'por PayPal (o dime cómo puedo pagarte desde mi país)';
const waPay = (s, p) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Hola NEXORA, soy ${s.full_name} (distribuidor ${s.code}). Quiero pagar mi pedido ${p.code}:\n` +
  `• ${p.qty} × ${p.product_name} (${p.plan_name} · ${p.duration})\nTotal: ${money(p.total)}\nTe pago ${payHow(s)} y te mando el comprobante.`)}`;
const waBuy = (s, p) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(waMsg(s, p))}`;

const app = document.getElementById('app');
let timer = null, onVisible = null;
document.addEventListener('visibilitychange', () => onVisible?.());

export const COUNTRIES = [['CO', 'Colombia'], ['MX', 'México'], ['PE', 'Perú'], ['EC', 'Ecuador'], ['CL', 'Chile'], ['AR', 'Argentina'], ['VE', 'Venezuela'],
  ['PA', 'Panamá'], ['CR', 'Costa Rica'], ['GT', 'Guatemala'], ['HN', 'Honduras'], ['SV', 'El Salvador'], ['DO', 'República Dominicana'], ['BO', 'Bolivia'],
  ['PY', 'Paraguay'], ['UY', 'Uruguay'], ['US', 'Estados Unidos'], ['ES', 'España']];
// fuera de Colombia todo se muestra en dólares: pesos ÷ tasa, más el recargo de PayPal (el saldo se guarda en pesos)
let money = fmt, intl = false, usdCfg = { tasa: 3100, recargo: 7, paypal: '', g66: '' };
function setMoney(d) {
  intl = !!d.seller.country && d.seller.country !== 'CO';
  usdCfg = { tasa: +d.usd?.tasa || 3100, recargo: +d.usd?.recargo || 0, paypal: d.usd?.paypal || '',
    g66: d.usd?.global66 && (d.usd?.global66_paises || []).includes(d.seller.country) ? d.usd.global66 : '' };
  money = intl ? cop => (cop < 0 ? '−' : '') + 'US$' + (Math.abs(cop) / usdCfg.tasa * (1 + usdCfg.recargo / 100)).toFixed(2) : fmt;
}

const intro = `<div><h1 class="pn-h">Sé distribuidor <span class="gt">de NEXORA</span></h1>
  <p class="pn-sub">Compra cuentas de streaming a precio mayorista, véndelas al precio que tú quieras y quédate con la ganancia.
  Recargas saldo por Nequi y compras al instante desde aquí.</p></div>`;

start().catch(e => { console.error(e); app.innerHTML = `<div class="card2"><h2>No pudimos cargar tu panel</h2><p class="pn-sub">${esc(why(e))}</p></div>`; });

async function start() {
  app.innerHTML = intro + `<section class="card2"><h2>¿Cómo funciona?</h2><ol class="pn-sub" style="margin:0;padding-left:20px;display:grid;gap:6px">
      <li>Crea tu cuenta y envía tu solicitud. Te aprobamos por WhatsApp.</li>
      <li>Recarga saldo por Nequi (el monto que quieras).</li>
      <li>Compra las pantallas que necesites a precio de distribuidor: <b>$1.000 menos</b> que en la tienda.</li>
      <li>Te entregamos los datos de la cuenta aquí mismo. Tú se la entregas a tu cliente y le cobras tu precio.</li></ol></section>
    <div id="g"></div>`;
  const { db } = await gate(app.querySelector('#g'), { signup: true, title: 'Entra o crea tu cuenta', text: 'Primero necesitas una cuenta de NEXORA. Es gratis.' });
  await render(db);
}

async function render(db) {
  clearInterval(timer); timer = null;
  const { data: d, error } = await db.rpc('dist_dashboard');
  if (error) throw error;
  if (!d) return applyForm(db);
  setMoney(d);
  const s = d.seller;
  if (s.status === 'pendiente') {
    app.innerHTML = `<div><h1 class="pn-h">Tu solicitud está en revisión</h1><p class="pn-sub">Te avisamos por WhatsApp cuando quede aprobada. Normalmente toma menos de un día.</p></div>
      <section class="card2"><div class="row2">${pill(s.status)}<span class="pn-sub">Enviada ${fecha(s.created_at)}</span></div>
      <div class="item" style="border:0;padding:0;background:none"><dl><dt>Nombre</dt><dd>${esc(s.full_name)}</dd><dt>WhatsApp</dt><dd>${esc(s.phone)}</dd><dt>Ciudad</dt><dd>${esc(s.city || '—')}</dd></dl></div>
      <a class="btn btn--g" href="https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Hola NEXORA, soy ${s.full_name} y envié mi solicitud de distribuidor.`)}" target="_blank" rel="noopener">Avisar por WhatsApp</a></section>`;
    return;
  }
  if (s.status === 'rechazado') return applyForm(db, s);
  if (s.status === 'suspendido') {
    app.innerHTML = `<div><h1 class="pn-h">Tu cuenta de distribuidor está suspendida</h1>
      <p class="pn-sub">Mientras esté suspendida no puedes comprar. Tus cuentas ya entregadas siguen abajo. Escríbenos por WhatsApp si crees que es un error.</p></div>
      <section class="card2">${pill(s.status)}${s.admin_note ? `<p>${esc(s.admin_note)}</p>` : ''}</section>${accounts(d)}`;
    wireCopy();
    return;
  }
  const { data: prices, error: pe } = await db.rpc('dist_prices');
  if (pe) throw pe;
  active(db, d, prices);
}

function applyForm(db, prev) {
  app.innerHTML = `${prev ? `<div><h1 class="pn-h">Tu solicitud no fue aprobada</h1><p class="pn-sub">${esc(prev.admin_note || 'Puedes corregir tus datos y enviarla de nuevo.')}</p></div>` : intro}
  <form class="card2" id="ap" novalidate>
    <h2>Solicitud para ser distribuidor</h2>
    <div class="grid2">
      <div class="field"><label for="a-name">Nombre completo</label><input id="a-name" name="name" autocomplete="name" maxlength="80" required value="${esc(prev?.full_name || '')}"></div>
      <div class="field"><label for="a-country">País</label><select id="a-country" name="country">${COUNTRIES.map(([k, v]) => `<option value="${k}"${k === (prev?.country || 'CO') ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label for="a-phone">WhatsApp</label><input id="a-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="300 123 4567" maxlength="20" required value="${esc(prev?.phone || '')}">
        <p class="hint" data-phint hidden>Escríbelo con el código de tu país, por ejemplo +52 55 1234 5678.</p></div>
      <div class="field"><label for="a-city">Ciudad</label><input id="a-city" name="city" autocomplete="address-level2" maxlength="60" value="${esc(prev?.city || '')}"></div>
    </div>
    <label class="hint" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" name="ok" style="margin-top:3px">
      <span>Entiendo que compro con saldo que recargo por adelantado (Nequi en Colombia, PayPal en otros países), que puedo pedir el retiro del saldo que no use (los bonos solo sirven para comprar), y que yo atiendo y le cobro a mis propios clientes.</span></label>
    <p class="acc-msg" data-msg role="status"></p>
    <button class="btn btn--p" type="submit">Enviar solicitud</button>
  </form>`;
  const f = app.querySelector('#ap'), msg = f.querySelector('[data-msg]');
  const ph = () => { const co = f.country.value === 'CO'; f.querySelector('[data-phint]').hidden = co; f.phone.placeholder = co ? '300 123 4567' : '+52 55 1234 5678'; };
  f.country.addEventListener('change', ph); ph();
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const name = f.name.value.trim(), phone = f.phone.value.trim();
    if (f.country.value !== 'CO' && !phone.startsWith('+')) return say(msg, 'Escribe tu WhatsApp con el código de tu país, empezando por +.');
    if (name.length < 2) return say(msg, 'Escribe tu nombre completo.');
    if (!/^[0-9 +]{7,20}$/.test(phone)) return say(msg, 'Escribe tu WhatsApp solo con números.');
    if (!f.ok.checked) return say(msg, 'Marca la casilla para continuar.');
    f.querySelector('[type=submit]').disabled = true;
    const { error } = await db.rpc('apply_seller', { p_name: name, p_phone: phone, p_city: f.city.value.trim(), p_method: 'nequi', p_account: '', p_country: f.country.value });
    f.querySelector('[type=submit]').disabled = false;
    if (error) return say(msg, why(error));
    render(db);
  });
}

// ---- días que le quedan a una cuenta entregada (mismos colores que el panel del administrador)
const DAY = 864e5;
const left = p => Math.ceil((new Date(p.delivered_at).getTime() + p.days * DAY - Date.now()) / DAY);
const tone = n => n < 0 ? 'vencido' : n <= 5 ? 'urgente' : n <= 15 ? 'pronto' : 'vigente';
const TONE_PILL = { vencido: 'st-cancelado', urgente: 'st-cancelado', pronto: 'st-pendiente', vigente: 'st-activo' };
const leftTxt = n => n < 0 ? `Venció hace ${-n} día${n === -1 ? '' : 's'}` : n === 0 ? 'Vence hoy' : `Quedan ${n} día${n === 1 ? '' : 's'}`;

function accounts(d) {
  const ps = d.purchases;
  const card = p => {
    if (p.status === 'por_pagar') return `<article class="item sus sus-pronto"><div class="hd"><b>${esc(p.product_name)}</b>${pill('por_pagar')}</div>
      <dl><dt>Plan</dt><dd>${esc(p.plan_name)} · ${esc(p.duration)}${p.qty > 1 ? ` · ${p.qty} unidades` : ''}</dd><dt>Pedido</dt><dd>${esc(p.code)} · ${fecha(p.created_at)}</dd>
        ${p.client_note ? `<dt>Cliente</dt><dd>${esc(p.client_note)}</dd>` : ''}<dt>Por pagar</dt><dd><b>${money(p.total)}</b></dd></dl>
      <p class="hint">Cuando tu cliente te pague, envíanos el pago de este pedido y el comprobante por WhatsApp. Apenas lo confirmemos, te entregamos la cuenta.</p>
      <div class="act"><a class="btn btn--ok" href="${waPay(d.seller, p)}" target="_blank" rel="noopener">Enviar pago por WhatsApp</a>
        <button class="btn btn--no" type="button" data-cancel="${esc(p.code)}">Cancelar pedido</button></div></article>`;
    if (p.status === 'cancelado') return '';
    if (p.status === 'pendiente') return `<article class="item"><div class="hd"><b>${esc(p.product_name)}</b>${pill('pendiente')}</div>
      <dl><dt>Plan</dt><dd>${esc(p.plan_name)} · ${esc(p.duration)}${p.qty > 1 ? ` · ${p.qty} unidades` : ''}</dd><dt>Compra</dt><dd>${esc(p.code)} · ${fecha(p.created_at)}</dd>
        ${p.client_note ? `<dt>Cliente</dt><dd>${esc(p.client_note)}</dd>` : ''}</dl>
      <p class="hint">Estamos preparando tu cuenta. Aparece aquí en cuanto esté lista (normalmente en menos de 15 minutos).</p>
      <div class="act"><a class="btn btn--ok" href="${waBuy(d.seller, p)}" target="_blank" rel="noopener">Enviar pedido por WhatsApp</a></div></article>`;
    if (p.status === 'reembolsado') return `<article class="item" style="opacity:.7"><div class="hd"><b>${esc(p.product_name)}</b>${pill('reembolsado')}</div>
      <dl><dt>Plan</dt><dd>${esc(p.plan_name)} · ${esc(p.duration)}</dd><dt>Compra</dt><dd>${esc(p.code)}</dd><dt>Devuelto</dt><dd>${money(p.total)} a tu saldo</dd>
        ${p.admin_note ? `<dt>Nota</dt><dd>${esc(p.admin_note)}</dd>` : ''}</dl></article>`;
    const n = left(p), t = tone(n), end = new Date(new Date(p.delivered_at).getTime() + p.days * DAY);
    return `<article class="item sus sus-${t}"><div class="hd"><b>${esc(p.product_name)}</b><span class="status ${TONE_PILL[t]}">${leftTxt(n)}</span></div>
      <div class="sus-bar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, Math.round(n / p.days * 100)))}%"></i></div>
      <dl><dt>Plan</dt><dd>${esc(p.plan_name)} · ${esc(p.duration)}${p.qty > 1 ? ` · ${p.qty} unidades` : ''}</dd>
        ${p.client_note ? `<dt>Cliente</dt><dd>${esc(p.client_note)}</dd>` : ''}
        <dt>Compra</dt><dd>${esc(p.code)}</dd><dt>Entregada</dt><dd>${fecha(p.delivered_at)}</dd><dt>Vence</dt><dd>${fecha(end)}</dd>
        ${p.admin_note ? `<dt>Nota</dt><dd>${esc(p.admin_note)}</dd>` : ''}</dl>
      <div class="field"><label class="hint">Datos de la cuenta</label><pre class="acc-data" style="margin:0;white-space:pre-wrap;word-break:break-word;font:500 15px/1.5 'Plus Jakarta Sans',system-ui,sans-serif;padding:12px 14px;border-radius:14px;background:rgb(255 255 255/.06);border:1px solid var(--line2)">${esc(p.delivery)}</pre></div>
      <div class="act"><button class="btn btn--g" type="button" data-copytxt="${esc(p.delivery)}">Copiar datos</button></div></article>`;
  };
  const order = p => p.status === 'por_pagar' ? -2e9 : p.status === 'pendiente' ? -1e9 : p.status === 'reembolsado' ? 1e9 : left(p);
  return `<section class="card2"><h2>Tus cuentas</h2>
    ${ps.some(p => p.status !== 'cancelado') ? `<div class="list">${[...ps].sort((a, b) => order(a) - order(b)).map(card).join('')}</div>` : '<p class="empty2">Aún no has comprado cuentas.</p>'}</section>`;
}

function wireCancel(db) {
  app.querySelectorAll('[data-cancel]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('¿Cancelar este pedido sin pagar?')) return;
    b.disabled = true; const { error } = await db.rpc('dist_cancel', { p_code: b.dataset.cancel });
    if (error) { b.disabled = false; return alert(why(error)); }
    render(db);
  }));
}

function wireCopy() {
  app.querySelectorAll('[data-copytxt]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copytxt); b.textContent = 'Copiado ✓'; } catch { b.textContent = 'Mantén pulsado el texto para copiar'; }
    setTimeout(() => { b.textContent = 'Copiar datos'; }, 1600);
  }));
}

const KIND = { recarga: 'Recarga', compra: 'Compra', reembolso: 'Devolución', ajuste: 'Ajuste', bono: 'Bono 🎁', retiro: 'Retiro' };
const PAYM = { nequi: 'Nequi', daviplata: 'Daviplata', transferencia: 'Transferencia bancaria', paypal: 'PayPal', binance: 'Binance (USDT)', zinli: 'Zinli' };
const W_ST = { solicitado: 'En proceso', aprobado: 'En proceso', pagado: 'Pagado', rechazado: 'Rechazado' };

function active(db, d, prices) {
  const s = d.seller;
  const byProduct = prices.reduce((m, x) => ((m[x.product] ||= []).push(x), m), {});
  const opts = Object.entries(byProduct).map(([p, xs]) => `<optgroup label="${esc(p)}">${xs.map(x =>
    `<option value="${x.plan_id}">${esc(p)} · ${esc(x.plan)} · ${esc(x.duration)} — ${money(x.price)}</option>`).join('')}</optgroup>`).join('');
  const bono = d.bono || {}, bPct = +bono.pct || 0, bMin = intl ? +bono.min_usd || 50 : +bono.min_cop || 100000;
  const showAmt = n => intl ? 'US$' + n : fmt(n);
  const SUG = intl ? [10, 20, 50] : [20000, 50000, 100000];
  const quick = `<div class="chips" role="group" aria-label="Recargas sugeridas">${SUG.map(n => `<button type="button" data-sug="${n}">${showAmt(n)}${bPct && n >= bMin ? ` <span>+${bPct}%</span>` : ''}</button>`).join('')}</div>
    ${bPct ? `<p class="hint">🎁 Recarga ${showAmt(bMin)} o más y te regalamos <b>${bPct}% extra</b> de saldo.</p>` : ''}`;
  const exactTxt = q => q.currency === 'USD' ? 'US$' + (+q.exact).toFixed(2) : fmt(+q.exact);
  const recargaTxt = q => `Hola NEXORA, soy ${s.full_name} (distribuidor ${s.code}). Hice la recarga #${q.id}: envié exactamente ${exactTxt(q)} por ${q.currency === 'USD' ? (usdCfg.g66 ? 'Global66 / PayPal' : 'PayPal') : 'Nequi'}. Adjunto el comprobante.`;
  const openReq = (d.recharges || []).find(q => q.status === 'pendiente');

  app.innerHTML = `<div><h1 class="pn-h">Hola, ${esc(s.full_name.split(' ')[0])}</h1><p class="pn-sub">Distribuidor <b>${esc(s.code)}</b> · compra a precio mayorista y vende a tu precio.</p></div>

  <section class="card2"><div class="row2" style="justify-content:space-between"><h2>Tu saldo</h2>${pill(s.status)}</div>
    <div class="big-code">${money(d.balance)}</div>
    ${intl ? `<p class="hint">≈ ${fmt(d.balance)} pesos colombianos. Precios en dólares (US$), con la comisión de PayPal incluida.</p>` : ''}
    <details class="item" style="background:rgb(255 255 255/.03)"${openReq ? ' open' : ''}><summary style="cursor:pointer;font-weight:700">Recargar saldo</summary>
      ${openReq ? `<div style="display:grid;gap:10px;margin-top:8px">
          <p class="pn-sub" style="margin:0">Recarga #${openReq.id}. Envía <b>exactamente</b> este monto ${openReq.currency === 'USD' ? (usdCfg.g66 ? 'por Global66 o PayPal' : 'por PayPal') : `al Nequi de NEXORA <b>${NEQUI_TX}</b>`}:</p>
          <div class="big-code" style="font-size:40px">${exactTxt(openReq)}</div>
          <p class="hint" style="margin:0">⚠️ Los últimos dígitos identifican tu pago. Si envías otro monto no lo podremos reconocer. (vence ${fecha(openReq.expires_at)})
            Se te cargan <b>${money(openReq.credit)}</b> de saldo${bPct && (openReq.currency === 'USD' ? +openReq.exact >= bMin : openReq.credit >= bMin) ? ` + ${bPct}% de bono` : ''}.</p>
          <div class="act" style="display:flex;flex-wrap:wrap;gap:8px">
            <button class="btn btn--g" type="button" data-copyamt="${openReq.currency === 'USD' ? (+openReq.exact).toFixed(2) : Math.round(openReq.exact)}">Copiar monto</button>
            ${openReq.currency === 'COP' ? '<button class="btn btn--g" type="button" data-nequi>Copiar Nequi</button>'
              : usdCfg.paypal.includes('@') ? `<button class="btn btn--p" type="button" data-copypp="${esc(usdCfg.paypal)}">Copiar PayPal: ${esc(usdCfg.paypal)}</button>`
              : usdCfg.paypal ? `<a class="btn btn--p" href="${esc(/paypal\.me\//i.test(usdCfg.paypal) ? usdCfg.paypal.replace(/\/+$/, '') + '/' + (+openReq.exact).toFixed(2) + 'USD' : usdCfg.paypal)}" target="_blank" rel="noopener">Pagar por PayPal</a>` : ''}</div>
          ${openReq.currency === 'USD' && usdCfg.paypal.includes('@') ? `<p class="hint" style="margin:0">En tu PayPal toca <b>Enviar</b>, pon el correo <b>${esc(usdCfg.paypal)}</b> y el monto exacto en dólares.</p>` : ''}
          ${openReq.currency === 'USD' && usdCfg.g66 ? `<div class="item" style="background:rgb(255 255 255/.04);gap:6px"><b style="font-size:15px">Pagar desde tu banco con Global66</b>
            <p class="hint" style="margin:0">Recarga tu app Global66 con tu banco y envía <b>exactamente ${exactTxt(openReq)}</b> a <b>${esc(usdCfg.g66)}</b>. Si te deja escribir un mensaje, pon "Recarga #${openReq.id}".</p>
            <button class="btn btn--g" type="button" data-copyg66="${esc(usdCfg.g66)}">Copiar cuenta Global66</button></div>` : ''}
          <a class="btn btn--ok" href="https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(recargaTxt(openReq))}" target="_blank" rel="noopener">Ya pagué: enviar comprobante por WhatsApp</a>
          <button class="linkish" type="button" data-cancelreq="${openReq.id}">Cancelar esta recarga</button></div>`
      : `${quick}
        <div class="field"><label for="r-amt">¿Cuánto quieres recargar?${intl ? ' (US$)' : ''}</label><input id="r-amt" inputmode="decimal" placeholder="${intl ? '20' : '20000'}"></div>
        <p class="hint" style="margin:0">Te daremos un monto exacto para pagar, así reconocemos tu pago al instante.</p>
        <p class="acc-msg" data-rmsg role="status"></p>
        <button class="btn btn--ok" type="button" data-genreq>Generar recarga</button>`}
    </details>
  </section>

  <section class="card2" id="buy"><h2>Comprar</h2>
    <p class="pn-sub">Toca una plataforma, elige el plan y compra con tu saldo.</p>
    <div class="bar">
      <label class="search"><span aria-hidden="true">🔍</span><span class="sr">Buscar plataforma</span><input id="d-q" type="search" autocomplete="off" placeholder="Buscar plataforma…"></label>
      <div role="group" aria-label="Categorías" class="tabs" id="d-tabs"></div>
    </div>
    <div class="shop dshop"><div class="grid" id="d-grid" role="listbox" aria-label="Plataformas"></div><aside class="det" id="d-det" aria-live="polite"></aside></div>
    <p class="acc-msg" data-msg role="status"></p>
  </section>

  ${accounts(d)}

  <details class="card2"><summary style="cursor:pointer"><h2 style="display:inline">Lista de precios de distribuidor</h2></summary>
    <div style="overflow-x:auto"><table class="table"><thead><tr><th>Plan</th><th>Tu precio</th><th>Tienda</th></tr></thead><tbody>
      ${prices.map(x => `<tr><td><b>${esc(x.product)}</b><br><small class="pn-sub">${esc(x.plan)} · ${esc(x.duration)}</small></td><td><b>${money(x.price)}</b></td><td class="pn-sub">${money(x.retail)}</td></tr>`).join('')}
    </tbody></table></div></details>

  <details class="card2"><summary style="cursor:pointer"><h2 style="display:inline">Movimientos de saldo</h2></summary>
    ${d.moves.length ? `<div style="overflow-x:auto"><table class="table"><thead><tr><th>Fecha</th><th>Movimiento</th><th>Monto</th></tr></thead><tbody>
      ${d.moves.map(m => `<tr><td>${fecha(m.created_at)}</td><td>${KIND[m.kind] || m.kind}${m.note ? `<br><small class="pn-sub">${esc(m.note)}</small>` : ''}</td>
        <td style="color:${m.amount > 0 ? '#5be39a' : '#ff8a9e'};font-weight:700">${m.amount > 0 ? '+' : ''}${money(m.amount)}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="empty2">Aún no tienes movimientos.</p>'}</details>

  <form class="card2" id="wd" novalidate><h2>Retirar saldo</h2>
    <p class="pn-sub">Puedes retirar hasta <b>${money(d.withdrawable || 0)}</b>${(d.balance || 0) > (d.withdrawable || 0) ? ' (los bonos solo sirven para comprar, y lo que recargues se puede retirar 7 días después)' : ''}. Te enviamos el dinero a mano, normalmente el mismo día.</p>
    ${d.withdrawals.some(w => ['solicitado', 'aprobado'].includes(w.status)) ? '<p class="hint">Tienes un retiro en proceso. Cuando lo paguemos podrás pedir otro.</p>'
      : (d.withdrawable || 0) > 0 ? `<div class="grid2">
        <div class="field"><label for="w-amt">¿Cuánto quieres retirar?${intl ? ' (US$)' : ''}</label><input id="w-amt" name="amt" inputmode="decimal" placeholder="${intl ? '10' : '20000'}"></div>
        <div class="field"><label for="w-m">¿Por dónde?</label><select id="w-m" name="method">${Object.entries(PAYM).filter(([k]) => intl ? !['nequi', 'daviplata', 'transferencia'].includes(k) : k !== 'binance' && k !== 'zinli')
          .map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div></div>
        <div class="field"><label for="w-acc">Número, correo o cuenta</label><input id="w-acc" name="acc" maxlength="120" placeholder="${intl ? 'Correo de PayPal o ID de Binance' : '300 123 4567'}"></div>
        <p class="acc-msg" data-msg role="status"></p><button class="btn btn--p" type="submit">Pedir retiro</button>`
      : '<p class="hint">Cuando tengas saldo disponible podrás retirarlo aquí.</p>'}
    ${d.withdrawals.length ? `<div style="overflow-x:auto"><table class="table"><thead><tr><th>Fecha</th><th>Monto</th><th>Estado</th></tr></thead><tbody>
      ${d.withdrawals.map(w => `<tr><td>${fecha(w.created_at)}<br><small class="pn-sub">${esc(PAYM[w.method] || w.method)} · ${esc(w.account)}</small></td><td>${money(w.amount)}</td>
        <td>${esc(W_ST[w.status] || w.status)}${w.reference ? `<br><small class="pn-sub">Ref. ${esc(w.reference)}</small>` : ''}${w.admin_note ? `<br><small class="pn-sub">${esc(w.admin_note)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
  </form>

  <form class="card2" id="me" novalidate><h2>Tus datos</h2>
    <div class="grid2">
      <div class="field"><label for="p-ph">WhatsApp</label><input id="p-ph" name="phone" type="tel" inputmode="tel" maxlength="20" value="${esc(s.phone)}"></div>
      <div class="field"><label for="p-city">Ciudad</label><input id="p-city" name="city" maxlength="60" value="${esc(s.city)}"></div>
    </div>
    <p class="acc-msg" data-msg role="status"></p><button class="btn btn--g" type="submit">Guardar cambios</button>
  </form>`;

  wireCopy(); wireCancel(db);
  app.querySelector('[data-nequi]')?.addEventListener('click', async e => {
    try { await navigator.clipboard.writeText(NEQUI); e.target.textContent = 'Copiado ✓'; } catch { e.target.textContent = NEQUI; }
  });
  app.querySelector('[data-copypp]')?.addEventListener('click', async e => {
    try { await navigator.clipboard.writeText(e.target.dataset.copypp); e.target.textContent = 'Copiado ✓'; } catch { e.target.textContent = e.target.dataset.copypp; }
  });
  app.querySelector('[data-copyg66]')?.addEventListener('click', async e => {
    try { await navigator.clipboard.writeText(e.target.dataset.copyg66); e.target.textContent = 'Copiado ✓'; } catch { e.target.textContent = e.target.dataset.copyg66; }
  });
  app.querySelector('[data-copyamt]')?.addEventListener('click', async e => {
    try { await navigator.clipboard.writeText(e.target.dataset.copyamt); e.target.textContent = 'Copiado ✓'; } catch { e.target.textContent = e.target.dataset.copyamt; }
  });
  app.querySelector('[data-cancelreq]')?.addEventListener('click', async e => {
    if (!confirm('¿Cancelar esta recarga? Si ya enviaste el dinero, NO la canceles: mándanos el comprobante.')) return;
    await db.rpc('dist_cancel_recharge', { p_id: +e.target.dataset.cancelreq }); render(db);
  });
  const ra = app.querySelector('#r-amt');
  app.querySelectorAll('[data-sug]').forEach(b => b.addEventListener('click', () => {
    app.querySelectorAll('[data-sug]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); ra.value = b.dataset.sug;
  }));
  app.querySelector('[data-genreq]')?.addEventListener('click', async e => {
    const m = app.querySelector('[data-rmsg]');
    const n = intl ? parseFloat(String(ra.value).replace(',', '.')) || 0 : parseInt(String(ra.value).replace(/\D/g, ''), 10) || 0;
    if (intl ? n < 2 || n > 600 : n < 5000 || n > 2000000) return say(m, intl ? 'La recarga debe ser de US$2 a US$600.' : 'La recarga debe ser de $5.000 a $2.000.000.');
    e.target.disabled = true;
    const { error } = await db.rpc('dist_request_recharge', { p_amount: n });
    if (error) { e.target.disabled = false; return say(m, why(error)); }
    render(db);
  });

  // ---- catálogo con logos, como en la tienda
  const prods = []; for (const x of prices) { let pr = prods.find(p => p.id === x.product_id);
    if (!pr) prods.push(pr = { id: x.product_id, name: x.product, cat: x.cat, brand: x.brand, note: x.note, plans: [] }); pr.plans.push(x); }
  const cats = Object.keys(CATS).filter(k => prods.some(p => p.cat === k));
  let cat = cats[0], cur = null, ix = 0, qty = 1;
  const grid = app.querySelector('#d-grid'), det = app.querySelector('#d-det'), q = app.querySelector('#d-q'), msg = app.querySelector('#buy [data-msg]');
  app.querySelector('#d-tabs').innerHTML = cats.map(k => `<button class="tab" type="button" data-cat="${k}">${CATS[k]} <span class="n">${prods.filter(p => p.cat === k).length}</span></button>`).join('');
  const total = () => cur.plans[ix].price * qty;
  const paintTotal = () => {
    const t = total(), x = cur.plans[ix];
    det.querySelector('[data-price]').textContent = money(t);
    det.querySelector('[data-left]').innerHTML = t > d.balance ? `<span style="color:#ff8a9e">Te faltan ${money(t - d.balance)} de saldo</span>`
      : `Te quedan ${money(d.balance - t)} · en la tienda cuesta ${money(x.retail * qty)}`;
  };
  const pick = pr => {
    cur = pr; ix = 0; qty = 1;
    grid.querySelectorAll('.card').forEach(c => { const on = c.dataset.id === pr.id; c.classList.toggle('on', on); c.setAttribute('aria-selected', on); });
    det.style.setProperty('--glow', pr.brand);
    det.innerHTML = `<div class="det__top"><span class="halo"></span>${ico(pr.id, pr.brand, pr.name)}</div><div class="det__in">
      <div><p class="cat">${CATS[pr.cat] || ''}</p><h3>${esc(pr.name)}</h3></div>${pr.note ? `<p>${esc(pr.note)}</p>` : ''}
      <fieldset style="border:0;margin:0;padding:0;display:grid;gap:10px"><legend class="sr">Plan de ${esc(pr.name)}</legend>
      ${pr.plans.map((x, j) => `<label class="opt${j ? '' : ' on'}"><input type="radio" name="dplan" value="${j}" ${j ? '' : 'checked'}><i></i><div><b>${esc(x.plan)}</b><small>${esc(x.duration)} · tienda ${money(x.retail)}</small></div><span>${money(x.price)}</span></label>`).join('')}
      </fieldset>
      <button class="linkish" type="button" data-info style="justify-self:start">ⓘ ¿Qué incluye este plan?</button>
      <div class="field"><label for="d-qty">Cantidad</label><div class="dqty">
          <button class="btn btn--g" type="button" data-qty="-1" aria-label="Menos">−</button>
          <input id="d-qty" inputmode="numeric" value="1" aria-label="Cantidad">
          <button class="btn btn--g" type="button" data-qty="1" aria-label="Más">+</button></div></div>
      <div class="field"><label for="d-note">¿Para quién es? (opcional, solo lo ves tú)</label><input id="d-note" maxlength="120" placeholder="Ej: Juan, vecino"></div>
      <div class="buy"><div><div class="t">Total</div><div class="p" data-price></div></div>
        <button class="btn btn--p" type="button" data-buy>Comprar con mi saldo</button></div>
      <p class="hint" data-left style="margin:-6px 0 0"></p>
      <div class="item" style="background:rgb(255 255 255/.03);gap:8px"><b style="font-size:15px">¿No tienes saldo?</b>
        <p class="hint" style="margin:0">Pide ahora, véndela y paga este pedido cuando tu cliente te pague. Te entregamos la cuenta apenas recibamos el pago.</p>
        <button class="btn btn--g" type="button" data-order>Pedir y pagar después</button></div></div>`;
    paintTotal();
  };
  const renderGrid = () => {
    const t = norm(q.value.trim());
    const items = t ? prods.filter(p => norm(p.name + ' ' + (CATS[p.cat] || '')).includes(t)) : prods.filter(p => p.cat === cat);
    grid.innerHTML = items.map((p, i) => `<button class="card" type="button" role="option" aria-selected="false" data-id="${p.id}" style="--glow:${p.brand};--i:${i}">
      ${ico(p.id, p.brand, p.name)}<span class="nm">${esc(p.name)}</span><span class="fr">desde <b>${money(Math.min(...p.plans.map(x => x.price)))}</b></span></button>`).join('')
      || '<p class="empty">No encontramos esa plataforma.</p>';
    grid.classList.remove('is-in'); void grid.offsetWidth; grid.classList.add('is-in');
    app.querySelectorAll('#d-tabs [data-cat]').forEach(b => { const on = !t && b.dataset.cat === cat; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    if (items.length) pick(items.includes(cur) ? cur : items[0]); else det.innerHTML = '';
  };
  app.querySelectorAll('#d-tabs [data-cat]').forEach(b => b.addEventListener('click', () => { cat = b.dataset.cat; q.value = ''; renderGrid(); }));
  q.addEventListener('input', renderGrid);
  grid.addEventListener('click', e => { const c = e.target.closest('.card'); if (!c) return; pick(prods.find(p => p.id === c.dataset.id));
    if (matchMedia('(max-width:1100px)').matches) det.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  det.addEventListener('change', e => { if (e.target.name !== 'dplan') return; ix = +e.target.value;
    det.querySelectorAll('.opt').forEach((o, j) => o.classList.toggle('on', j === ix)); paintTotal();
    showPlanInfo(cur.name, cur.plans[ix].plan, cur.plans[ix].duration, true); });
  det.addEventListener('input', e => { if (e.target.id !== 'd-qty') return; qty = Math.max(1, Math.min(20, parseInt(e.target.value.replace(/\D/g, ''), 10) || 1)); paintTotal(); });
  det.addEventListener('click', async e => {
    if (e.target.closest('[data-info]')) return showPlanInfo(cur.name, cur.plans[ix].plan, cur.plans[ix].duration);
    const st = e.target.closest('[data-qty]');
    if (st) { qty = Math.max(1, Math.min(20, qty + +st.dataset.qty)); det.querySelector('#d-qty').value = qty; return paintTotal(); }
    const o = e.target.closest('[data-order]');
    if (o) {
      const x = cur.plans[ix];
      if (!confirm(`¿Pedir ${qty} × ${cur.name} ${x.plan} por ${money(total())} y pagarlo después? Te entregamos la cuenta cuando nos pagues.`)) return;
      o.disabled = true;
      const { data: p, error } = await db.rpc('dist_order', { p_plan: x.plan_id, p_qty: qty, p_note: det.querySelector('#d-note').value.trim() });
      o.disabled = false;
      if (error) return say(msg, why(error));
      return done(db, s, p, true);
    }
    const b = e.target.closest('[data-buy]'); if (!b) return;
    const x = cur.plans[ix], t = total();
    if (t > d.balance) return say(msg, `Saldo insuficiente: te faltan ${money(t - d.balance)}. Recarga para continuar.`);
    if (!confirm(`¿Comprar ${qty} × ${cur.name} ${x.plan} por ${money(t)}? Se descuenta de tu saldo.`)) return;
    b.disabled = true;
    const { data: p, error } = await db.rpc('dist_buy', { p_plan: x.plan_id, p_qty: qty, p_note: det.querySelector('#d-note').value.trim() });
    b.disabled = false;
    if (error) return say(msg, why(error));
    done(db, s, p);
  });
  renderGrid();

  const wd = app.querySelector('#wd');
  wd.addEventListener('submit', async e => {
    e.preventDefault(); const wm = wd.querySelector('[data-msg]'); if (!wm) return;
    const raw = parseFloat(String(wd.amt.value).replace(intl ? ',' : /\./g, intl ? '.' : '').replace(',', '.')) || 0;
    const cop = intl ? Math.floor(raw * usdCfg.tasa / (1 + usdCfg.recargo / 100)) : Math.round(raw);
    if (!(cop > 0)) return say(wm, 'Escribe un monto válido.');
    if (cop > (d.withdrawable || 0)) return say(wm, `Puedes retirar hasta ${money(d.withdrawable || 0)}.`);
    if (wd.acc.value.trim().length < 4) return say(wm, 'Escribe a dónde te enviamos el dinero.');
    if (!confirm(`¿Retirar ${money(cop)} por ${PAYM[wd.method.value]} a ${wd.acc.value.trim()}?`)) return;
    wd.querySelector('[type=submit]').disabled = true;
    const { error } = await db.rpc('dist_withdraw', { p_amount: cop, p_method: wd.method.value, p_account: wd.acc.value.trim() });
    if (error) { wd.querySelector('[type=submit]').disabled = false; return say(wm, why(error)); }
    render(db);
  });

  const me = app.querySelector('#me'), mm = me.querySelector('[data-msg]');
  me.addEventListener('submit', async e => {
    e.preventDefault();
    if (!/^[0-9 +]{7,20}$/.test(me.phone.value.trim())) return say(mm, 'Escribe tu WhatsApp solo con números.');
    const { error } = await db.from('sellers').update({ phone: me.phone.value.trim(), city: me.city.value.trim() }).eq('code', s.code);
    if (error) return say(mm, why(error));
    say(mm, 'Guardado ✓', true);
  });

  // se actualiza solo: cada 30 s si hay algo en proceso, y siempre al volver a la pestaña
  const sig = x => JSON.stringify([x.balance, x.purchases.map(p => p.code + p.status), x.withdrawals.map(w => w.id + w.status), (x.recharges || []).map(q => q.id + q.status)]);
  const busy = () => document.activeElement && app.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  const check = async () => { if (busy() || document.querySelector('dialog[open]')) return;
    const { data } = await db.rpc('dist_dashboard'); if (data && sig(data) !== sig(d)) render(db); };
  const pending = d.purchases.some(p => ['pendiente', 'por_pagar'].includes(p.status)) || d.withdrawals.some(w => ['solicitado', 'aprobado'].includes(w.status)) || !!openReq;
  if (pending) timer = setInterval(check, 30000);
  onVisible = () => { if (document.visibilityState === 'visible') check(); };
}

// compra hecha: el distribuidor manda el pedido por WhatsApp a NEXORA con un toque
function done(db, s, p, unpaid = false) {
  const dlg = document.createElement('dialog');
  dlg.className = 'welcome';
  dlg.innerHTML = `<div class="wl-in"><span class="wl-ic" aria-hidden="true">${unpaid ? '📝' : '✅'}</span>
    <h2>${unpaid ? 'Pedido registrado' : '¡Compra hecha!'}</h2>
    <p><b>${p.qty} × ${esc(p.product_name)}</b> (${esc(p.plan_name)}) por <b>${money(p.total)}</b>. Pedido <b>${esc(p.code)}</b>.</p>
    <p class="hint">${unpaid ? 'Cuando tengas el dinero, envíanos el pago y el comprobante por WhatsApp. Te entregamos la cuenta apenas lo confirmemos.'
      : 'Envíanos el pedido por WhatsApp y te pasamos la cuenta. También te aparece en "Tus cuentas" apenas esté lista.'}</p>
    <a class="btn btn--p" href="${unpaid ? waPay(s, p) : waBuy(s, p)}" target="_blank" rel="noopener" data-wa>${unpaid ? 'Enviar pago por WhatsApp' : 'Enviar pedido por WhatsApp'}</a>
    <button class="btn btn--g" type="button" data-close>${unpaid ? 'Pago después' : 'Ahora no'}</button></div>`;
  document.body.append(dlg);
  const close = () => { dlg.close(); };
  dlg.querySelector('[data-wa]').addEventListener('click', () => setTimeout(close, 300));
  dlg.querySelector('[data-close]').addEventListener('click', close);
  dlg.addEventListener('close', () => { dlg.remove(); render(db); });
  dlg.showModal();
}
