// NEXORA · panel del administrador: resumen, vendedores, pedidos, comisiones, retiros y catálogo.
import { gate, esc, fmt, fecha, pill, METHOD, why } from './panel.js';
import { summary, catalogAdmin, suscripciones, renewalAlerts, distributors, deliveries, withdrawals } from './admin-extra.js?v=14';

const app = document.getElementById('app');
const TABS = [['resumen', 'Resumen'], ['entregas', 'Entregas'], ['distribuidores', 'Distribuidores'], ['retiros', 'Retiros'], ['pedidos', 'Pedidos'], ['suscripciones', 'Suscripciones'], ['catalogo', 'Catálogo']];

start().catch(e => { console.error(e); app.innerHTML = `<div class="card2"><h2>No pudimos cargar el panel</h2><p class="pn-sub">${esc(why(e))}</p></div>`; });

async function start() {
  app.innerHTML = '<div id="g"></div>';
  const { db, profile } = await gate(app.querySelector('#g'), { title: 'Administración de NEXORA', text: 'Entra con tu cuenta de administrador.' });
  if (profile?.role !== 'admin') {
    app.innerHTML = '<section class="card2 gate"><h2>Sin acceso</h2><p class="pn-sub">Esta cuenta no es de administrador.</p></section>';
    return;
  }
  app.innerHTML = `<div><h1 class="pn-h">Administración</h1></div>
    <div id="alerts"></div>
    <div class="pn-tabs" role="tablist">${TABS.map(([k, v], i) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${i === 0}">${v}</button>`).join('')}</div>
    <div id="view"></div>`;
  const views = { resumen: summary, entregas: deliveries, distribuidores: distributors, retiros: withdrawals, pedidos: orders, catalogo: catalogAdmin, suscripciones: suscripciones };
  app.querySelectorAll('[data-tab]').forEach(t => t.addEventListener('click', () => {
    app.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', String(x === t)));
    views[t.dataset.tab](db);
  }));
  summary(db);
  const alerts = () => renewalAlerts(db, app.querySelector('#alerts'));
  alerts(); setInterval(alerts, 30 * 60 * 1000);
  const badge = async () => {
    const { count } = await db.from('dist_purchases').select('id', { count: 'exact', head: true }).in('status', ['pendiente', 'por_pagar']);
    const t = app.querySelector('[data-tab=entregas]'); if (t) t.textContent = count ? `Entregas (${count})` : 'Entregas';
    const { count: wc } = await db.from('payout_requests').select('id', { count: 'exact', head: true }).in('status', ['solicitado', 'aprobado']);
    const r = app.querySelector('[data-tab=retiros]'); if (r) r.textContent = wc ? `Retiros (${wc})` : 'Retiros';
    const { count: rc } = await db.from('recharge_requests').select('id', { count: 'exact', head: true }).eq('status', 'pendiente').gt('expires_at', new Date().toISOString());
    const ds = app.querySelector('[data-tab=distribuidores]'); if (ds) ds.textContent = rc ? `Distribuidores (${rc})` : 'Distribuidores';
  };
  badge(); setInterval(badge, 60 * 1000);
  app.querySelectorAll('[data-tab]').forEach(t => t.addEventListener('click', badge));
}

// ---------------------------------------------------------------- pedidos
let ofilter = 'pendiente', oq = '';
async function orders(db) {
  const view = app.querySelector('#view');
  view.innerHTML = '<p class="pn-sub">Cargando pedidos…</p>';
  let q = db.from('orders').select('id,code,status,total,customer_name,customer_phone,seller_code,ref_code,ref_valid,created_at,confirmed_at,cancelled_at,admin_note,' +
    'sellers(code,full_name),order_items(qty,name,plan,line_total),commissions(kind,amount,status),order_costs(cost,complete)')
    .order('created_at', { ascending: false }).limit(100);
  if (ofilter !== 'todos') q = q.eq('status', ofilter);
  if (oq) q = q.ilike('code', '%' + oq + '%');
  const [{ data, error }, counts] = await Promise.all([q, db.from('orders').select('status')]);
  if (error) { view.innerHTML = `<p class="empty2">${esc(why(error))}</p>`; return; }
  const n = st => (counts.data || []).filter(o => st === 'todos' || o.status === st).length;
  view.innerHTML = `<div class="chips" role="group" aria-label="Filtrar">${['pendiente', 'confirmado', 'cancelado', 'rechazado', 'reembolsado', 'todos']
      .map(st => `<button type="button" data-of="${st}" aria-pressed="${st === ofilter}">${st === 'todos' ? 'Todos' : pill(st).replace(/<[^>]+>/g, '')}<span>${n(st)}</span></button>`).join('')}</div>
    <div class="field"><label class="sr" for="oq">Buscar pedido</label><input id="oq" type="search" placeholder="Buscar por número: NX-2612-0001" value="${esc(oq)}" autocomplete="off"></div>
    <div class="list">${data.length ? data.map(orderCard).join('') : '<p class="empty2">No hay pedidos aquí.</p>'}</div>`;
  view.querySelectorAll('[data-of]').forEach(b => b.addEventListener('click', () => { ofilter = b.dataset.of; orders(db); }));
  const inp = view.querySelector('#oq'); let tm;
  inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { oq = inp.value.trim().toUpperCase(); orders(db).then(() => { const i = app.querySelector('#oq'); i.focus(); i.setSelectionRange(99, 99); }); }, 350); });
  view.querySelectorAll('[data-oact]').forEach(b => b.addEventListener('click', () => orderAct(db, b)));
}

function orderCard(o) {
  const com = (o.commissions || []).find(c => c.kind === 'venta'), adj = (o.commissions || []).find(c => c.kind === 'ajuste');
  const cost = o.order_costs?.cost, profit = cost != null && o.status === 'confirmado' ? o.total - cost - (com && com.status !== 'cancelada' ? com.amount : 0) : null;
  const acts = { pendiente: [['confirmar', 'Confirmar pago', 'btn--ok'], ['rechazado', 'Rechazar', 'btn--no'], ['cancelado', 'Cancelar', 'btn--no']],
    confirmado: [['reembolsado', 'Reembolsar', 'btn--no'], ['cancelado', 'Cancelar', 'btn--no']] }[o.status] || [];
  return `<article class="item" data-code="${esc(o.code)}">
    <div class="hd"><b>${esc(o.code)}</b>${pill(o.status)}</div>
    <ul style="margin:0;padding-left:18px;font-size:14px">${o.order_items.map(i => `<li>${i.qty} × ${esc(i.name)} (${esc(i.plan)}) · ${fmt(i.line_total)}</li>`).join('')}</ul>
    <dl><dt>Total</dt><dd><b>${fmt(o.total)}</b></dd>
      <dt>Fecha</dt><dd>${fecha(o.created_at)}${o.confirmed_at ? ' · pagado ' + fecha(o.confirmed_at) : ''}${o.cancelled_at ? ' · cerrado ' + fecha(o.cancelled_at) : ''}</dd>
      ${o.customer_name ? `<dt>Cliente</dt><dd>${esc(o.customer_name)}</dd>` : ''}
      <dt>Vendedor</dt><dd>${o.sellers ? `${esc(o.sellers.code)} · ${esc(o.sellers.full_name)}` : o.seller_code ? `<span class="pn-sub">${esc(o.seller_code)} (no válido, sin comisión)</span>` : '—'}</dd>
      ${com ? `<dt>Comisión</dt><dd>${fmt(com.amount)} ${pill(com.status)}${adj ? ` · ajuste ${fmt(adj.amount)}` : ''}</dd>` : ''}
      ${o.ref_code ? `<dt>Referido</dt><dd>${esc(o.ref_code)} ${o.ref_valid ? '✓ existe' : '(no existe)'}</dd>` : ''}
      ${profit != null ? `<dt>Ganancia</dt><dd>${fmt(profit)} <span class="pn-sub">(costo ${fmt(cost)}${o.order_costs.complete ? '' : ', incompleto'})</span></dd>` : ''}
      ${o.admin_note ? `<dt>Nota</dt><dd>${esc(o.admin_note)}</dd>` : ''}</dl>
    ${acts.length ? `<div class="field"><label class="hint" for="on-${esc(o.code)}">Motivo (si cancelas, rechazas o reembolsas)</label><input id="on-${esc(o.code)}" maxlength="200"></div>
    <div class="act">${acts.map(([a, l, c]) => `<button class="btn ${c}" type="button" data-oact="${a}">${l}</button>`).join('')}</div>` : ''}
    <p class="acc-msg" data-msg role="status"></p></article>`;
}

async function orderAct(db, b) {
  const item = b.closest('.item'), code = item.dataset.code, a = b.dataset.oact, msg = item.querySelector('[data-msg]');
  const verb = a === 'confirmar' ? `confirmar que recibiste el pago de ${code}` : `${b.textContent.toLowerCase()} el pedido ${code}`;
  if (!confirm(`¿Seguro que quieres ${verb}?`)) return;
  item.querySelectorAll('button').forEach(x => x.disabled = true);
  const { error } = a === 'confirmar' ? await db.rpc('confirm_order', { p_code: code })
    : await db.rpc('cancel_order', { p_code: code, p_status: a, p_reason: item.querySelector('input')?.value.trim() || '' });
  if (error) { item.querySelectorAll('button').forEach(x => x.disabled = false); msg.className = 'acc-msg is-error'; msg.textContent = why(error); return; }
  orders(db);
}

let filter = 'pendiente';
async function sellers(db) {
  const view = app.querySelector('#view');
  const { data, error } = await db.from('sellers')
    .select('id,code,status,full_name,phone,city,payout_method,payout_account,admin_note,created_at,approved_at,profiles(email)')
    .order('created_at', { ascending: false });
  if (error) { view.innerHTML = `<p class="empty2">${esc(why(error))}</p>`; return; }
  const count = st => data.filter(s => st === 'todos' || s.status === st).length;
  const list = data.filter(s => filter === 'todos' || s.status === filter);
  view.innerHTML = `<div class="chips" role="group" aria-label="Filtrar">${['pendiente', 'activo', 'suspendido', 'rechazado', 'todos']
      .map(st => `<button type="button" data-f="${st}" aria-pressed="${st === filter}">${st === 'todos' ? 'Todos' : pill(st).replace(/<[^>]+>/g, '')}<span>${count(st)}</span></button>`).join('')}</div>
    <div class="list">${list.length ? list.map(card).join('') : `<p class="empty2">No hay vendedores ${filter === 'todos' ? 'todavía' : 'en este estado'}.</p>`}</div>`;
  view.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => { filter = b.dataset.f; sellers(db); }));
  view.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => act(db, b)));
}

function card(s) {
  const wa = s.phone.replace(/\D/g, '');
  const acts = {
    pendiente: [['activo', 'Aprobar', 'btn--ok'], ['rechazado', 'Rechazar', 'btn--no']],
    activo: [['suspendido', 'Suspender', 'btn--no']],
    suspendido: [['activo', 'Reactivar', 'btn--ok'], ['rechazado', 'Dar de baja', 'btn--no']],
    rechazado: [['activo', 'Aprobar de todas formas', 'btn--g']],
  }[s.status] || [];
  return `<article class="item" data-id="${s.id}">
    <div class="hd"><b>${esc(s.full_name)}</b>${pill(s.status)}</div>
    <dl><dt>Código</dt><dd><b>${esc(s.code)}</b></dd>
      <dt>WhatsApp</dt><dd><a href="https://wa.me/${wa.length === 10 ? '57' + wa : wa}" target="_blank" rel="noopener">${esc(s.phone)}</a></dd>
      <dt>Correo</dt><dd>${esc(s.profiles?.email || '—')}</dd><dt>Ciudad</dt><dd>${esc(s.city || '—')}</dd>
      <dt>Cobro</dt><dd>${esc(METHOD[s.payout_method])} · ${esc(s.payout_account || '—')}</dd>
      <dt>Solicitud</dt><dd>${fecha(s.created_at)}${s.approved_at ? ' · aprobado ' + fecha(s.approved_at) : ''}</dd>
      ${s.admin_note ? `<dt>Nota</dt><dd>${esc(s.admin_note)}</dd>` : ''}</dl>
    <div class="note-in"><div class="field"><label for="n-${s.id}" class="hint">Nota (opcional; el vendedor la ve si lo rechazas o suspendes)</label><input id="n-${s.id}" maxlength="200"></div></div>
    <div class="act">${acts.map(([st, label, cls]) => `<button class="btn ${cls}" type="button" data-act="${st}">${label}</button>`).join('')}</div>
    <p class="acc-msg" data-msg role="status"></p></article>`;
}

async function act(db, b) {
  const item = b.closest('.item'), msg = item.querySelector('[data-msg]'), st = b.dataset.act;
  if (st !== 'activo' && !confirm(`¿Seguro que quieres ${b.textContent.toLowerCase()} a este vendedor?`)) return;
  item.querySelectorAll('button').forEach(x => x.disabled = true);
  const { error } = await db.rpc('set_seller_status', { p_seller: item.dataset.id, p_status: st, p_note: item.querySelector('input').value.trim() });
  if (error) { item.querySelectorAll('button').forEach(x => x.disabled = false); msg.className = 'acc-msg is-error'; msg.textContent = why(error); return; }
  sellers(db);
}
