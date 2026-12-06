// NEXORA · panel del vendedor: registro, estado de la solicitud, link de ventas y datos de pago
import { gate, esc, fmt, fecha, pill, METHOD, why, say } from './panel.js';

const app = document.getElementById('app');
const STORE = 'https://nexora-col.github.io/';

const intro = `<div><h1 class="pn-h">Vende con NEXORA <span class="gt">y gana</span></h1>
  <p class="pn-sub">Comparte tu link. Cada venta que llegue por él y se pague te deja una comisión, y la cobras por Nequi, Daviplata o transferencia.</p></div>`;

start().catch(e => { console.error(e); app.innerHTML = `<div class="card2"><h2>No pudimos cargar tu panel</h2><p class="pn-sub">${esc(why(e))}</p></div>`; });

async function start() {
  app.innerHTML = intro + '<div id="g"></div>';
  const { db } = await gate(app.querySelector('#g'), { signup: true, title: 'Entra o crea tu cuenta', text: 'Primero necesitas una cuenta de NEXORA. Es gratis.' });
  await render(db);
}

async function render(db) {
  const { data: d, error } = await db.rpc('seller_dashboard');
  if (error) throw error;
  if (!d) return applyForm(db);
  const s = d.seller;
  if (s.status === 'pendiente') {
    app.innerHTML = `<div><h1 class="pn-h">Tu solicitud está en revisión</h1><p class="pn-sub">Te avisamos por WhatsApp cuando quede aprobada. Normalmente toma menos de un día.</p></div>
      <section class="card2"><div class="row2">${pill(s.status)}<span class="pn-sub">Enviada ${fecha(s.created_at)}</span></div>${dataList(s)}</section>`;
    return;
  }
  if (s.status === 'rechazado') return applyForm(db, s);
  if (s.status === 'suspendido') {
    app.innerHTML = `<div><h1 class="pn-h">Tu cuenta de vendedor está suspendida</h1>
      <p class="pn-sub">Mientras esté suspendida, tu link no genera comisiones. Escríbenos por WhatsApp si crees que es un error.</p></div>
      <section class="card2">${pill(s.status)}${s.admin_note ? `<p>${esc(s.admin_note)}</p>` : ''}</section>`;
    return;
  }
  active(db, d);
}

function dataList(s) {
  return `<div class="item" style="border:0;padding:0;background:none"><dl>
    <dt>Nombre</dt><dd>${esc(s.full_name)}</dd><dt>WhatsApp</dt><dd>${esc(s.phone)}</dd><dt>Ciudad</dt><dd>${esc(s.city || '—')}</dd>
    <dt>Cobro</dt><dd>${esc(METHOD[s.payout_method])} · ${esc(s.payout_account || '—')}</dd></dl></div>`;
}

const methodOptions = sel => Object.entries(METHOD).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${v}</option>`).join('');

function applyForm(db, prev) {
  app.innerHTML = `${prev ? `<div><h1 class="pn-h">Tu solicitud no fue aprobada</h1><p class="pn-sub">${esc(prev.admin_note || 'Puedes corregir tus datos y enviarla de nuevo.')}</p></div>` : intro}
  <form class="card2" id="ap" novalidate>
    <h2>Solicitud para ser vendedor</h2>
    <div class="grid2">
      <div class="field"><label for="a-name">Nombre completo</label><input id="a-name" name="name" autocomplete="name" maxlength="80" required value="${esc(prev?.full_name || '')}"></div>
      <div class="field"><label for="a-phone">WhatsApp</label><input id="a-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="300 123 4567" maxlength="20" required value="${esc(prev?.phone || '')}"></div>
      <div class="field"><label for="a-city">Ciudad</label><input id="a-city" name="city" autocomplete="address-level2" maxlength="60" value="${esc(prev?.city || '')}"></div>
      <div class="field"><label for="a-m">¿Cómo quieres cobrar?</label><select id="a-m" name="method">${methodOptions(prev?.payout_method || 'nequi')}</select></div>
    </div>
    <div class="field"><label for="a-acc">Número de Nequi / Daviplata o cuenta bancaria</label><input id="a-acc" name="account" maxlength="80" placeholder="Ej: 300 123 4567, o Bancolombia ahorros 123-456789-00" value="${esc(prev?.payout_account || '')}">
      <p class="hint">Aquí te enviamos tus comisiones. Puedes cambiarlo después.</p></div>
    <label class="hint" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" name="ok" style="margin-top:3px">
      <span>Entiendo que la comisión solo se gana cuando la venta se paga, que los pagos de comisión los hace NEXORA a mano y que no puedo cambiar precios ni comisiones.</span></label>
    <p class="acc-msg" data-msg role="status"></p>
    <button class="btn btn--p" type="submit">Enviar solicitud</button>
  </form>`;
  const f = app.querySelector('#ap'), msg = f.querySelector('[data-msg]');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const name = f.name.value.trim(), phone = f.phone.value.trim();
    if (name.length < 2) return say(msg, 'Escribe tu nombre completo.');
    if (!/^[0-9 +]{7,20}$/.test(phone)) return say(msg, 'Escribe tu WhatsApp solo con números.');
    if (!f.ok.checked) return say(msg, 'Marca la casilla para continuar.');
    f.querySelector('[type=submit]').disabled = true;
    const { error } = await db.rpc('apply_seller', { p_name: name, p_phone: phone, p_city: f.city.value.trim(), p_method: f.method.value, p_account: f.account.value.trim() });
    f.querySelector('[type=submit]').disabled = false;
    if (error) return say(msg, why(error));
    render(db);
  });
}

function active(db, d) {
  const s = d.seller, link = STORE + '?v=' + s.code, t = d.totals || {};
  const sum = k => t[k]?.amount || 0;
  const share = `https://wa.me/?text=${encodeURIComponent('Netflix, Disney+, Spotify y más a precios bajos. Pide aquí: ' + link)}`;
  app.innerHTML = `<div><h1 class="pn-h">Hola, ${esc(s.full_name.split(' ')[0])}</h1><p class="pn-sub">Comparte tu link: las compras que lleguen por él quedan a tu nombre.</p></div>
  <section class="card2">
    <div class="row2" style="justify-content:space-between"><small class="pn-sub">Tu código de vendedor</small>${pill(s.status)}</div>
    <div class="big-code">${esc(s.code)}</div>
    <div class="linkbox"><span>${esc(link)}</span><button class="btn btn--g" type="button" data-copy>Copiar</button></div>
    <div class="row2"><a class="btn btn--p" href="${share}" target="_blank" rel="noopener">Compartir por WhatsApp</a>
      ${navigator.share ? '<button class="btn btn--g" type="button" data-share>Compartir…</button>' : ''}</div>
  </section>
  <section class="card2"><h2>Tus comisiones</h2>
    <div class="stats">
      <div class="stat"><small>Disponible para cobrar</small><b>${fmt(d.balance)}</b>${d.balance < 0 ? '<small>Se descuenta de tus próximas comisiones (hubo un reembolso).</small>' : ''}</div>
      <div class="stat"><small>Por confirmar pago</small><b>${fmt(sum('pendiente'))}</b></div>
      <div class="stat"><small>Aprobadas (en espera)</small><b>${fmt(sum('aprobada'))}</b></div>
      <div class="stat"><small>Ya pagadas</small><b>${fmt(sum('pagada'))}</b></div>
    </div>
    <p class="hint">Una comisión queda aprobada cuando confirmamos el pago del cliente, y se puede cobrar ${esc(d.settings?.dias_retencion ?? 3)} días después.</p>
    ${d.sales.length ? `<div style="overflow-x:auto"><table class="table"><thead><tr><th>Pedido</th><th>Fecha</th><th>Total</th><th>Comisión</th><th>Estado</th></tr></thead><tbody>
      ${d.sales.map(v => `<tr><td>${esc(v.code)}<br><small class="pn-sub">${esc(v.items || '')}</small></td><td>${fecha(v.created_at)}</td><td>${fmt(v.total)}</td>
        <td>${v.commission != null ? fmt(v.commission) : '—'}</td><td>${v.commission_status ? pill(v.commission_status) : pill(v.status)}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="empty2">Aún no tienes ventas. Comparte tu link para empezar.</p>'}
  </section>
  <form class="card2" id="wd" novalidate><h2>Cobrar mis comisiones</h2>
    <p class="pn-sub">Tienes <b>${fmt(d.balance)}</b> disponibles.${+(d.settings?.retiro_minimo || 0) ? ` El retiro mínimo es ${fmt(+d.settings.retiro_minimo)}.` : ''} Te pagamos a mano por ${esc(METHOD[s.payout_method])} al ${esc(s.payout_account || '—')} (puedes cambiarlo abajo).</p>
    ${d.balance > 0 ? `<div class="field"><label for="w-amt">¿Cuánto quieres cobrar?</label><input id="w-amt" name="amt" inputmode="numeric" value="${d.balance}"></div>
      <p class="acc-msg" data-msg role="status"></p><button class="btn btn--p" type="submit">Pedir el pago</button>` : '<p class="hint">Cuando tengas comisiones disponibles podrás pedir el pago aquí.</p>'}
    ${d.payouts.length ? `<div style="overflow-x:auto"><table class="table"><thead><tr><th>Fecha</th><th>Monto</th><th>Estado</th><th>Referencia</th></tr></thead><tbody>
      ${d.payouts.map(p => `<tr><td>${fecha(p.created_at)}</td><td>${fmt(p.amount)}</td><td>${pill(p.status)}${p.admin_note ? `<br><small class="pn-sub">${esc(p.admin_note)}</small>` : ''}</td><td>${esc(p.reference || '—')}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${d.adjustments.length ? `<p class="hint">Descuentos por pedidos reembolsados después de pagarte: ${d.adjustments.map(a => `${fmt(a.amount)} (${esc(a.note)})`).join(', ')}.</p>` : ''}
  </form>
  <form class="card2" id="pay" novalidate><h2>Tus datos de cobro</h2>
    <div class="grid2">
      <div class="field"><label for="p-m">Método</label><select id="p-m" name="method">${methodOptions(s.payout_method)}</select></div>
      <div class="field"><label for="p-acc">Número o cuenta</label><input id="p-acc" name="account" maxlength="80" value="${esc(s.payout_account)}"></div>
      <div class="field"><label for="p-ph">WhatsApp</label><input id="p-ph" name="phone" type="tel" inputmode="tel" maxlength="20" value="${esc(s.phone)}"></div>
      <div class="field"><label for="p-city">Ciudad</label><input id="p-city" name="city" maxlength="60" value="${esc(s.city)}"></div>
    </div>
    <p class="acc-msg" data-msg role="status"></p><button class="btn btn--g" type="submit">Guardar cambios</button>
  </form>`;
  app.querySelector('[data-copy]').addEventListener('click', async e => {
    try { await navigator.clipboard.writeText(link); e.target.textContent = 'Copiado ✓'; } catch { e.target.textContent = 'Mantén pulsado el link'; }
    setTimeout(() => { e.target.textContent = 'Copiar'; }, 1600);
  });
  app.querySelector('[data-share]')?.addEventListener('click', () => navigator.share({ title: 'NEXORA', text: 'Streaming a precios bajos', url: link }).catch(() => {}));
  const w = app.querySelector('#wd');
  w.addEventListener('submit', async e => {
    e.preventDefault(); const m = w.querySelector('[data-msg]'); if (!m) return;
    const amt = parseInt(String(w.amt.value).replace(/\D/g, ''), 10);
    if (!(amt > 0)) return say(m, 'Escribe un monto válido.');
    if (amt > d.balance) return say(m, `Puedes cobrar hasta ${fmt(d.balance)}.`);
    if (!s.payout_account) return say(m, 'Primero escribe tu número o cuenta en "Tus datos de cobro".');
    w.querySelector('[type=submit]').disabled = true;
    const { error } = await db.rpc('request_payout', { p_amount: amt, p_method: s.payout_method, p_account: s.payout_account });
    if (error) { w.querySelector('[type=submit]').disabled = false; return say(m, why(error)); }
    render(db);
  });
  const f = app.querySelector('#pay'), msg = f.querySelector('[data-msg]');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    if (!/^[0-9 +]{7,20}$/.test(f.phone.value.trim())) return say(msg, 'Escribe tu WhatsApp solo con números.');
    const { error } = await db.from('sellers').update({ payout_method: f.method.value, payout_account: f.account.value.trim(), phone: f.phone.value.trim(), city: f.city.value.trim() })
      .eq('code', s.code);
    if (error) return say(msg, why(error));
    say(msg, 'Guardado ✓', true); setTimeout(() => render(db), 700);
  });
}
