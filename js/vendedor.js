// NEXORA · panel del distribuidor: registro, saldo prepagado, compra a precio mayorista y cuentas entregadas
import { gate, esc, fmt, fecha, pill, why, say } from './panel.js';
import { WA_NUMBER, NEQUI, NEQUI_TX } from './order.js';

const app = document.getElementById('app');
let timer = null;

export const COUNTRIES = [['CO', 'Colombia'], ['MX', 'México'], ['PE', 'Perú'], ['EC', 'Ecuador'], ['CL', 'Chile'], ['AR', 'Argentina'], ['VE', 'Venezuela'],
  ['PA', 'Panamá'], ['CR', 'Costa Rica'], ['GT', 'Guatemala'], ['HN', 'Honduras'], ['SV', 'El Salvador'], ['DO', 'República Dominicana'], ['BO', 'Bolivia'],
  ['PY', 'Paraguay'], ['UY', 'Uruguay'], ['US', 'Estados Unidos'], ['ES', 'España']];
// fuera de Colombia todo se muestra en dólares: pesos ÷ tasa, más el recargo de PayPal (el saldo se guarda en pesos)
let money = fmt, intl = false, usdCfg = { tasa: 3100, recargo: 7, paypal: '' };
function setMoney(d) {
  intl = !!d.seller.country && d.seller.country !== 'CO';
  usdCfg = { tasa: +d.usd?.tasa || 3100, recargo: +d.usd?.recargo || 0, paypal: d.usd?.paypal || '' };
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
      <span>Entiendo que compro con saldo que recargo por adelantado (Nequi en Colombia, PayPal en otros países), que el saldo se usa para comprar cuentas (no se devuelve en efectivo), y que yo atiendo y le cobro a mis propios clientes.</span></label>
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
    if (p.status === 'pendiente') return `<article class="item"><div class="hd"><b>${esc(p.product_name)}</b>${pill('pendiente')}</div>
      <dl><dt>Plan</dt><dd>${esc(p.plan_name)} · ${esc(p.duration)}${p.qty > 1 ? ` · ${p.qty} unidades` : ''}</dd><dt>Compra</dt><dd>${esc(p.code)} · ${fecha(p.created_at)}</dd>
        ${p.client_note ? `<dt>Cliente</dt><dd>${esc(p.client_note)}</dd>` : ''}</dl>
      <p class="hint">Estamos preparando tu cuenta. Aparece aquí en cuanto esté lista (normalmente en menos de 15 minutos).</p></article>`;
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
  const order = p => p.status === 'pendiente' ? -1e9 : p.status === 'reembolsado' ? 1e9 : left(p);
  return `<section class="card2"><h2>Tus cuentas</h2>
    ${ps.length ? `<div class="list">${[...ps].sort((a, b) => order(a) - order(b)).map(card).join('')}</div>` : '<p class="empty2">Aún no has comprado cuentas.</p>'}</section>`;
}

function wireCopy() {
  app.querySelectorAll('[data-copytxt]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copytxt); b.textContent = 'Copiado ✓'; } catch { b.textContent = 'Mantén pulsado el texto para copiar'; }
    setTimeout(() => { b.textContent = 'Copiar datos'; }, 1600);
  }));
}

const KIND = { recarga: 'Recarga', compra: 'Compra', reembolso: 'Devolución', ajuste: 'Ajuste', bono: 'Bono 🎁' };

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
  const recargaTxt = amt => `Hola NEXORA, soy ${s.full_name} (distribuidor ${s.code}). Te envié ${amt ? (intl ? 'US$' + amt : fmt(amt)) : 'una recarga'} por ${intl ? 'PayPal' : 'Nequi'} para mi saldo${bPct && amt >= bMin ? ` (con el bono del ${bPct}%)` : ''}. Adjunto el comprobante.`;

  app.innerHTML = `<div><h1 class="pn-h">Hola, ${esc(s.full_name.split(' ')[0])}</h1><p class="pn-sub">Distribuidor <b>${esc(s.code)}</b> · compra a precio mayorista y vende a tu precio.</p></div>

  <section class="card2"><div class="row2" style="justify-content:space-between"><h2>Tu saldo</h2>${pill(s.status)}</div>
    <div class="big-code">${money(d.balance)}</div>
    ${intl ? `<p class="hint">≈ ${fmt(d.balance)} pesos colombianos. Precios en dólares (US$), con la comisión de PayPal incluida.</p>` : ''}
    <details class="item" style="background:rgb(255 255 255/.03)"><summary style="cursor:pointer;font-weight:700">Recargar saldo</summary>
      ${intl ? `<ol class="pn-sub" style="margin:8px 0 0;padding-left:20px;display:grid;gap:6px">
          <li>Envía el monto que quieras en dólares (USD) por PayPal${usdCfg.paypal ? '' : ' (escríbenos y te pasamos el PayPal)'}.</li>
          <li>Mándanos el comprobante por WhatsApp. Te cargamos el saldo apenas lo veamos.</li></ol>
        ${quick}
        <div class="field"><label for="r-amt">¿Cuántos dólares vas a enviar?</label><input id="r-amt" inputmode="decimal" placeholder="20"></div>
        ${usdCfg.paypal ? `<a class="btn btn--p" data-paypal href="${esc(usdCfg.paypal)}" target="_blank" rel="noopener">Pagar por PayPal</a>` : ''}`
      : `<ol class="pn-sub" style="margin:8px 0 0;padding-left:20px;display:grid;gap:6px">
          <li>Envía el monto que quieras al Nequi de NEXORA: <b>${NEQUI_TX}</b> <button class="btn btn--g" type="button" data-nequi style="height:32px;padding:0 12px;font-size:13px">Copiar</button></li>
          <li>Mándanos la captura por WhatsApp. Te cargamos el saldo apenas la veamos.</li></ol>
        ${quick}
        <div class="field"><label for="r-amt">¿Cuánto recargaste?</label><input id="r-amt" inputmode="numeric" placeholder="20000"></div>`}
      <a class="btn btn--ok" data-recarga href="https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(recargaTxt(0))}" target="_blank" rel="noopener">Enviar comprobante por WhatsApp</a>
    </details>
  </section>

  <form class="card2" id="buy" novalidate><h2>Comprar</h2>
    <div class="field"><label for="b-plan">Plataforma y plan</label><select id="b-plan" name="plan"><option value="">Elige un plan…</option>${opts}</select></div>
    <div class="grid2">
      <div class="field"><label for="b-qty">Cantidad</label><input id="b-qty" name="qty" inputmode="numeric" value="1"></div>
      <div class="field"><label for="b-note">¿Para quién es? (opcional, solo lo ves tú)</label><input id="b-note" name="note" maxlength="120" placeholder="Ej: Juan, vecino"></div>
    </div>
    <p class="hint" data-total>Elige un plan para ver el total.</p>
    <p class="acc-msg" data-msg role="status"></p>
    <button class="btn btn--p" type="submit">Comprar con mi saldo</button>
  </form>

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

  <form class="card2" id="me" novalidate><h2>Tus datos</h2>
    <div class="grid2">
      <div class="field"><label for="p-ph">WhatsApp</label><input id="p-ph" name="phone" type="tel" inputmode="tel" maxlength="20" value="${esc(s.phone)}"></div>
      <div class="field"><label for="p-city">Ciudad</label><input id="p-city" name="city" maxlength="60" value="${esc(s.city)}"></div>
    </div>
    <p class="acc-msg" data-msg role="status"></p><button class="btn btn--g" type="submit">Guardar cambios</button>
  </form>`;

  wireCopy();
  app.querySelector('[data-nequi]')?.addEventListener('click', async e => {
    try { await navigator.clipboard.writeText(NEQUI); e.target.textContent = 'Copiado ✓'; } catch { e.target.textContent = NEQUI; }
  });
  const ra = app.querySelector('#r-amt'), rl = app.querySelector('[data-recarga]');
  app.querySelectorAll('[data-sug]').forEach(b => b.addEventListener('click', () => {
    app.querySelectorAll('[data-sug]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    ra.value = b.dataset.sug; ra.dispatchEvent(new Event('input'));
  }));
  ra.addEventListener('input', () => {
    const n = intl ? Math.round((parseFloat(ra.value.replace(',', '.')) || 0) * 100) / 100 : parseInt(ra.value.replace(/\D/g, ''), 10) || 0;
    rl.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(recargaTxt(n))}`;
    const pp = app.querySelector('[data-paypal]');   // paypal.me acepta el monto al final del link
    if (pp && /paypal\.me\//i.test(usdCfg.paypal)) pp.href = usdCfg.paypal.replace(/\/+$/, '') + (n ? `/${n}USD` : '');
  });

  const f = app.querySelector('#buy'), msg = f.querySelector('[data-msg]'), tot = f.querySelector('[data-total]');
  const pick = () => prices.find(x => String(x.plan_id) === f.plan.value);
  const qty = () => parseInt(String(f.qty.value).replace(/\D/g, ''), 10) || 0;
  const upd = () => {
    const x = pick(), q = qty();
    if (!x) { tot.textContent = 'Elige un plan para ver el total.'; return; }
    const t = x.price * q;
    tot.innerHTML = `Total: <b>${money(t)}</b>${q > 1 ? ` (${q} × ${money(x.price)})` : ''} · En la tienda cuesta ${money(x.retail * q)}.` +
      (t > d.balance ? ` <span style="color:#ff8a9e">Te faltan ${money(t - d.balance)} de saldo.</span>` : ` Te quedan ${money(d.balance - t)}.`);
  };
  f.plan.addEventListener('change', upd); f.qty.addEventListener('input', upd);
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const x = pick(), q = qty();
    if (!x) return say(msg, 'Elige un plan.');
    if (q < 1 || q > 20) return say(msg, 'La cantidad debe ser de 1 a 20.');
    if (x.price * q > d.balance) return say(msg, `Saldo insuficiente: te faltan ${money(x.price * q - d.balance)}. Recarga para continuar.`);
    if (!confirm(`¿Comprar ${q} × ${x.product} ${x.plan} por ${money(x.price * q)}? Se descuenta de tu saldo.`)) return;
    f.querySelector('[type=submit]').disabled = true;
    const { error } = await db.rpc('dist_buy', { p_plan: x.plan_id, p_qty: q, p_note: f.note.value.trim() });
    f.querySelector('[type=submit]').disabled = false;
    if (error) return say(msg, why(error));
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

  // si hay compras por entregar, revisa cada 30 s para mostrar la cuenta apenas esté lista
  if (d.purchases.some(p => p.status === 'pendiente')) timer = setInterval(async () => {
    if (document.activeElement && app.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) return;   // no interrumpir mientras escribe
    const { data } = await db.rpc('dist_dashboard');
    if (data && data.purchases.some(p => p.status !== 'pendiente' && d.purchases.find(q => q.code === p.code)?.status === 'pendiente')) render(db);
  }, 30000);
}
