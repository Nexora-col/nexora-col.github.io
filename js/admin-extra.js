// NEXORA · panel del administrador: resumen, comisiones y reglas (etapa 5), retiros (etapa 6) y catálogo (etapa 7)
import { esc, fmt, fecha, pill, METHOD, why } from './panel.js';

const $v = () => document.getElementById('view');
const fail = (el, e) => { const m = el.querySelector('[data-msg]') || el; m.className = 'acc-msg is-error'; m.textContent = why(e); };
const ok = (el, t) => { const m = el.querySelector('[data-msg]'); if (m) { m.className = 'acc-msg is-ok'; m.textContent = t; } };
const lock = (el, on) => el.querySelectorAll('button,input,select').forEach(x => { x.disabled = on; });
const sellerName = s => s ? `${s.code} · ${s.full_name}` : '—';

// saldo de cada vendedor, igual que en el servidor: disponibles/pagadas − retiros solicitados/aprobados/pagados
function balances(coms, pays) {
  const b = {};
  for (const c of coms) if (c.status === 'disponible' || c.status === 'pagada') b[c.seller_id] = (b[c.seller_id] || 0) + c.amount;
  for (const p of pays) if (['solicitado', 'aprobado', 'pagado'].includes(p.status)) b[p.seller_id] = (b[p.seller_id] || 0) - p.amount;
  return b;
}

// ================================================================ resumen
export async function summary(db) {
  const v = $v(); v.innerHTML = '<p class="pn-sub">Cargando…</p>';
  const since = new Date(); since.setDate(1); since.setHours(0, 0, 0, 0);
  const [o, c, p] = await Promise.all([
    db.from('orders').select('status,total,created_at,confirmed_at,order_costs(cost)'),
    db.from('commissions').select('seller_id,amount,status'),
    db.from('payout_requests').select('seller_id,amount,status'),
  ]);
  const e = o.error || c.error || p.error; if (e) { v.innerHTML = `<p class="empty2">${esc(why(e))}</p>`; return; }
  const month = o.data.filter(x => x.status === 'confirmado' && new Date(x.confirmed_at) >= since);
  const sales = month.reduce((a, x) => a + x.total, 0), cost = month.reduce((a, x) => a + (x.order_costs?.cost || 0), 0);
  const comMonth = c.data.filter(x => x.status !== 'cancelada').reduce((a, x) => a + x.amount, 0);
  const owed = Object.values(balances(c.data, p.data)).reduce((a, x) => a + Math.max(0, x), 0);
  const asked = p.data.filter(x => ['solicitado', 'aprobado'].includes(x.status));
  v.innerHTML = `<section class="card2"><h2>Este mes</h2><div class="stats">
      <div class="stat"><small>Ventas confirmadas</small><b>${fmt(sales)}</b><small>${month.length} pedidos</small></div>
      <div class="stat"><small>Costo de proveedores</small><b>${fmt(cost)}</b></div>
      <div class="stat"><small>Pedidos sin confirmar</small><b>${o.data.filter(x => x.status === 'pendiente').length}</b></div>
      <div class="stat"><small>Retiros por pagar</small><b>${fmt(asked.reduce((a, x) => a + x.amount, 0))}</b><small>${asked.length} solicitudes</small></div>
    </div><p class="hint">Ganancia del mes antes de comisiones: <b>${fmt(sales - cost)}</b>. Comisiones netas de todos los tiempos (ventas menos reembolsos): ${fmt(comMonth)}. Saldo que les debes hoy a los vendedores: ${fmt(owed)}.</p></section>
    <section class="card2"><h2>Tus cuentas en Excel</h2>
      <p class="pn-sub">Descarga todos los pedidos con venta, costo, comisión y estado. Ábrelo y pega las filas en la hoja «Ventas» de tu libro NEXORA-cuentas (desde la celda A3). La hoja «Renovaciones» te dice a quién se le vence el plan.</p>
      <div class="act"><button class="btn btn--ok" type="button" data-xls>Descargar ventas para Excel</button></div>
      <p class="acc-msg" data-msg role="status"></p></section>`;
  const sec = v.querySelector('[data-xls]').closest('section');
  v.querySelector('[data-xls]').addEventListener('click', async e => {
    const b = e.currentTarget; lock(sec, true); b.textContent = 'Preparando…';
    try { const n = await downloadSales(db); ok(sec, `Listo: ${n} pedidos descargados.`); }
    catch (err) { console.error(err); fail(sec, err); }
    finally { lock(sec, false); b.textContent = 'Descargar ventas para Excel'; }
  });
}

// ---- exportar pedidos a CSV para Excel (separador ; y BOM, como lo abre Excel en Colombia)
const ymd = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const cell = t => { const s = String(t ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
// días que dura un plan según su texto: «1 mes (30 días)», «27 días», «3 meses», «1 año»; si no se entiende, 30
export function planDays(t) {
  const s = String(t || '').toLowerCase(), n = re => { const m = s.match(re); return m ? +m[1] : 0; };
  return n(/(\d+)\s*d[ií]as?/) || 365 * n(/(\d+)\s*años?/) || 30 * n(/(\d+)\s*mes/) || 30;
}
export function salesCsv(orders) {
  const head = ['Fecha', 'Pedido', 'Estado', 'Cliente', 'Teléfono', 'Productos', 'Venta', 'Costo', 'Comisión', 'Días del plan'];
  const rows = orders.map(o => {
    const com = (o.commissions || []).filter(c => c.status !== 'cancelada').reduce((a, c) => a + c.amount, 0);
    const items = (o.order_items || []).map(i => `${i.qty} × ${i.name} (${i.plan})`).join(' + ');
    const ds = (o.order_items || []).map(i => planDays(i.plan)), days = ds.length ? Math.min(...ds) : 0;   // el primero que vence
    return [ymd(o.confirmed_at || o.created_at), o.code, o.status, o.customer_name || '', o.customer_phone || '', items, o.total, o.order_costs?.cost ?? '', com, days || ''];
  });
  return '\ufeff' + [head, ...rows].map(r => r.map(cell).join(';')).join('\r\n');
}
export async function downloadSales(db) {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('orders')
      .select('code,status,total,customer_name,customer_phone,created_at,confirmed_at,order_items(qty,name,plan),commissions(kind,amount,status),order_costs(cost)')
      .order('created_at').range(from, from + 999);
    if (error) throw error;
    all.push(...data); if (data.length < 1000) break;
  }
  const url = URL.createObjectURL(new Blob([salesCsv(all)], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `nexora-ventas-${ymd(Date.now())}.csv` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  return all.length;
}

// ================================================================ comisiones y reglas
let cfilter = 'aprobada';
export async function commissions(db) {
  const v = $v(); v.innerHTML = '<p class="pn-sub">Cargando…</p>';
  const [rules, sellers, prods, coms, sets] = await Promise.all([
    db.from('commission_rules').select('*').order('id'),
    db.from('sellers').select('id,code,full_name,status').order('full_name'),
    db.from('products').select('id,name').order('sort'),
    db.from('commissions').select('id,kind,amount,status,note,created_at,approved_at,available_at,paid_at,detail,orders(code,total),sellers(code,full_name)').order('id', { ascending: false }).limit(300),
    db.from('settings').select('key,value'),
  ]);
  const e = rules.error || sellers.error || prods.error || coms.error || sets.error; if (e) { v.innerHTML = `<p class="empty2">${esc(why(e))}</p>`; return; }
  const S = new Map(sellers.data.map(s => [s.id, s])), P = new Map(prods.data.map(p => [p.id, p]));
  const set = Object.fromEntries(sets.data.map(x => [x.key, x.value]));
  const rows = coms.data.filter(c => cfilter === 'todas' || c.status === cfilter);
  const n = st => coms.data.filter(c => st === 'todas' || c.status === st).length;
  const ruleTxt = r => r.kind === 'porcentaje' ? `${+r.value} %` : fmt(+r.value) + ' por unidad';
  v.innerHTML = `
  <section class="card2" id="rules"><h2>Reglas de comisión</h2>
    <p class="hint">Si hay varias, gana la más específica: vendedor + producto → vendedor → producto → general. Los cambios solo afectan pedidos nuevos.</p>
    <div class="list">${rules.data.map(r => `<div class="item" data-rule="${r.id}"><div class="hd"><b>${r.seller_id ? esc(sellerName(S.get(r.seller_id))) : 'Todos los vendedores'} · ${r.product_id ? esc(P.get(r.product_id)?.name || r.product_id) : 'todos los productos'}</b>
        <span class="status ${r.active ? 'st-activo' : 'st-suspendido'}">${r.active ? 'Activa' : 'Apagada'}</span></div>
        <div class="row2"><b style="font-size:20px">${ruleTxt(r)}</b></div>
        <div class="act"><button class="btn btn--g" type="button" data-rt="${r.active ? 0 : 1}">${r.active ? 'Apagar' : 'Encender'}</button><button class="btn btn--no" type="button" data-rd>Borrar</button></div>
        <p class="acc-msg" data-msg role="status"></p></div>`).join('') || '<p class="empty2">No hay reglas: ninguna venta genera comisión.</p>'}</div>
    <form class="item" id="newrule" novalidate><b>Agregar o cambiar una regla</b>
      <div class="grid2">
        <div class="field"><label for="r-s">Vendedor</label><select id="r-s" name="s"><option value="">Todos los vendedores</option>${sellers.data.map(s => `<option value="${s.id}">${esc(sellerName(s))}</option>`).join('')}</select></div>
        <div class="field"><label for="r-p">Producto</label><select id="r-p" name="p"><option value="">Todos los productos</option>${prods.data.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="r-k">Tipo</label><select id="r-k" name="k"><option value="porcentaje">Porcentaje del valor</option><option value="fija">Monto fijo por unidad</option></select></div>
        <div class="field"><label for="r-v">Valor</label><input id="r-v" name="val" inputmode="decimal" placeholder="8"></div>
      </div>
      <p class="hint">Si ya existe una regla para ese mismo vendedor y producto, se reemplaza.</p>
      <p class="acc-msg" data-msg role="status"></p><button class="btn btn--p" type="submit">Guardar regla</button></form>
  </section>
  <form class="card2" id="sets" novalidate><h2>Ajustes</h2><div class="grid2">
      <div class="field"><label for="s-d">Días de espera antes de poder cobrar</label><input id="s-d" name="d" inputmode="numeric" value="${esc(set.dias_retencion ?? 3)}"></div>
      <div class="field"><label for="s-m">Retiro mínimo ($)</label><input id="s-m" name="m" inputmode="numeric" value="${esc(set.retiro_minimo ?? 0)}"></div></div>
    <p class="acc-msg" data-msg role="status"></p><button class="btn btn--g" type="submit">Guardar ajustes</button></form>
  <section class="card2"><div class="row2" style="justify-content:space-between"><h2>Comisiones</h2><button class="btn btn--g" type="button" id="rel">Liberar las que cumplieron la espera</button></div>
    <p class="acc-msg" id="relmsg" role="status"></p>
    <div class="chips">${['pendiente', 'aprobada', 'disponible', 'pagada', 'cancelada', 'todas'].map(st => `<button type="button" data-cf="${st}" aria-pressed="${st === cfilter}">${st === 'todas' ? 'Todas' : pill(st).replace(/<[^>]+>/g, '')}<span>${n(st)}</span></button>`).join('')}</div>
    <div class="list">${rows.map(c => `<article class="item" data-com="${c.id}">
        <div class="hd"><b>${fmt(c.amount)} · ${esc(c.orders?.code || '')}</b>${pill(c.status)}</div>
        <dl><dt>Vendedor</dt><dd>${esc(sellerName(c.sellers))}</dd><dt>Tipo</dt><dd>${c.kind === 'ajuste' ? 'Ajuste por cancelación' : 'Venta de ' + fmt(c.orders?.total)}</dd>
          <dt>Fechas</dt><dd>creada ${fecha(c.created_at)}${c.approved_at ? ' · aprobada ' + fecha(c.approved_at) : ''}${c.available_at ? ' · disponible ' + fecha(c.available_at) : ''}${c.paid_at ? ' · pagada ' + fecha(c.paid_at) : ''}</dd>
          ${c.note ? `<dt>Nota</dt><dd>${esc(c.note)}</dd>` : ''}
          ${c.kind === 'venta' ? `<dt>Cálculo</dt><dd>${(c.detail || []).map(d => `${esc(d.item)}: ${d.rule ? (d.kind === 'porcentaje' ? +d.value + ' %' : fmt(+d.value) + ' c/u') : 'sin regla'} → ${fmt(d.amount)}`).join('<br>')}</dd>` : ''}</dl>
        ${c.kind === 'venta' && ['pendiente', 'aprobada'].includes(c.status) ? `<div class="grid2"><div class="field"><label class="hint" for="ca-${c.id}">Nuevo monto</label><input id="ca-${c.id}" inputmode="numeric" value="${c.amount}"></div>
          <div class="field"><label class="hint" for="cn-${c.id}">Motivo del ajuste</label><input id="cn-${c.id}" maxlength="200"></div></div>` : ''}
        <div class="act">${c.status === 'aprobada' ? '<button class="btn btn--ok" type="button" data-cr>Liberar ya</button>' : ''}
          ${c.kind === 'venta' && ['pendiente', 'aprobada'].includes(c.status) ? '<button class="btn btn--g" type="button" data-ca>Guardar monto</button>' : ''}</div>
        <p class="acc-msg" data-msg role="status"></p></article>`).join('') || '<p class="empty2">No hay comisiones aquí.</p>'}</div></section>`;

  v.querySelectorAll('[data-cf]').forEach(b => b.addEventListener('click', () => { cfilter = b.dataset.cf; commissions(db); }));
  v.querySelectorAll('[data-rule]').forEach(el => {
    const r = rules.data.find(x => x.id === +el.dataset.rule);
    el.querySelector('[data-rt]').addEventListener('click', async () => { lock(el, true);
      const { error } = await db.rpc('set_commission_rule', { p_seller: r.seller_id, p_product: r.product_id || '', p_kind: r.kind, p_value: +r.value, p_active: !r.active });
      error ? (lock(el, false), fail(el, error)) : commissions(db); });
    el.querySelector('[data-rd]').addEventListener('click', async () => { if (!confirm('¿Borrar esta regla?')) return; lock(el, true);
      const { error } = await db.rpc('delete_commission_rule', { p_id: r.id }); error ? (lock(el, false), fail(el, error)) : commissions(db); });
  });
  const nf = v.querySelector('#newrule');
  nf.addEventListener('submit', async e => { e.preventDefault();
    const val = +String(nf.val.value).replace(',', '.');
    if (!(val >= 0) || (nf.k.value === 'porcentaje' && val > 100)) return fail(nf, new Error(nf.k.value === 'porcentaje' ? 'El porcentaje va de 0 a 100.' : 'Escribe un monto válido.'));
    lock(nf, true);
    const { error } = await db.rpc('set_commission_rule', { p_seller: nf.s.value || null, p_product: nf.p.value, p_kind: nf.k.value, p_value: val, p_active: true });
    error ? (lock(nf, false), fail(nf, error)) : commissions(db); });
  const sf = v.querySelector('#sets');
  sf.addEventListener('submit', async e => { e.preventDefault();
    const d = parseInt(sf.d.value, 10), m = parseInt(sf.m.value, 10);
    if (!(d >= 0 && d <= 90) || !(m >= 0)) return fail(sf, new Error('Revisa los números (días de 0 a 90).'));
    const r = await Promise.all([db.from('settings').update({ value: d }).eq('key', 'dias_retencion'), db.from('settings').update({ value: m }).eq('key', 'retiro_minimo')]);
    const er = r.find(x => x.error)?.error; er ? fail(sf, er) : ok(sf, 'Guardado ✓'); });
  v.querySelector('#rel').addEventListener('click', async () => {
    const { data, error } = await db.rpc('release_commissions', {});
    const m = v.querySelector('#relmsg'); m.className = 'acc-msg ' + (error ? 'is-error' : 'is-ok');
    m.textContent = error ? why(error) : `${data} comisión(es) pasaron a disponibles.`; if (!error && data) setTimeout(() => commissions(db), 900); });
  v.querySelectorAll('[data-com]').forEach(el => {
    const id = +el.dataset.com;
    el.querySelector('[data-cr]')?.addEventListener('click', async () => { lock(el, true);
      const { error } = await db.rpc('release_commissions', { p_id: id }); error ? (lock(el, false), fail(el, error)) : commissions(db); });
    el.querySelector('[data-ca]')?.addEventListener('click', async () => {
      const amt = parseInt(el.querySelector(`#ca-${id}`).value, 10), note = el.querySelector(`#cn-${id}`).value.trim();
      if (!(amt >= 0)) return fail(el, new Error('Escribe un monto válido.'));
      if (!note) return fail(el, new Error('Escribe el motivo del ajuste.'));
      lock(el, true); const { error } = await db.rpc('adjust_commission', { p_id: id, p_amount: amt, p_note: note });
      error ? (lock(el, false), fail(el, error)) : commissions(db); });
  });
}

// ================================================================ retiros
export async function payouts(db) {
  const v = $v(); v.innerHTML = '<p class="pn-sub">Cargando…</p>';
  const [p, c, s] = await Promise.all([
    db.from('payout_requests').select('*').order('id', { ascending: false }),
    db.from('commissions').select('seller_id,amount,status'),
    db.from('sellers').select('id,code,full_name,phone'),
  ]);
  const e = p.error || c.error || s.error; if (e) { v.innerHTML = `<p class="empty2">${esc(why(e))}</p>`; return; }
  const S = new Map(s.data.map(x => [x.id, x])), bal = balances(c.data, p.data);
  const open = x => ['solicitado', 'aprobado'].includes(x.status);
  const list = p.data.filter(x => pfilter === 'todos' || (pfilter === 'abiertos' ? open(x) : x.status === pfilter));
  const n = f => p.data.filter(x => f === 'todos' || (f === 'abiertos' ? open(x) : x.status === f)).length;
  v.innerHTML = `<section class="card2"><h2>Retiros</h2>
    <p class="hint">Los pagos los haces tú por fuera (Nequi, Daviplata o banco). Aquí solo registras que ya pagaste, con la referencia del comprobante.</p>
    <div class="chips">${[['abiertos', 'Por resolver'], ['pagado', 'Pagados'], ['rechazado', 'Rechazados'], ['todos', 'Todos']].map(([k, l]) => `<button type="button" data-pf="${k}" aria-pressed="${k === pfilter}">${l}<span>${n(k)}</span></button>`).join('')}</div>
    <div class="list">${list.map(r => { const sl = S.get(r.seller_id); return `<article class="item" data-pay="${r.id}">
      <div class="hd"><b>${fmt(r.amount)} · ${esc(sellerName(sl))}</b>${pill(r.status)}</div>
      <dl><dt>Pagar a</dt><dd><b>${esc(METHOD[r.method])} · ${esc(r.account)}</b></dd><dt>Solicitado</dt><dd>${fecha(r.created_at)}</dd>
        <dt>Saldo del vendedor</dt><dd>${fmt((bal[r.seller_id] || 0))}${open(r) ? ' <span class="pn-sub">(ya descontado este retiro)</span>' : ''}</dd>
        ${r.reference ? `<dt>Referencia</dt><dd>${esc(r.reference)}</dd>` : ''}${r.paid_at ? `<dt>Pagado</dt><dd>${fecha(r.paid_at)}</dd>` : ''}
        ${r.admin_note ? `<dt>Nota</dt><dd>${esc(r.admin_note)}</dd>` : ''}</dl>
      ${open(r) ? `<div class="grid2"><div class="field"><label class="hint" for="pr-${r.id}">Referencia del comprobante (para marcar pagado)</label><input id="pr-${r.id}" maxlength="80"></div>
        <div class="field"><label class="hint" for="pn-${r.id}">Nota (opcional)</label><input id="pn-${r.id}" maxlength="200"></div></div>
        <div class="act">${r.status === 'solicitado' ? '<button class="btn btn--g" type="button" data-pa="aprobar">Aprobar</button>' : ''}
          <button class="btn btn--ok" type="button" data-pa="pagar">Marcar pagado</button><button class="btn btn--no" type="button" data-pa="rechazar">Rechazar</button></div>` : ''}
      <p class="acc-msg" data-msg role="status"></p></article>`; }).join('') || '<p class="empty2">No hay solicitudes aquí.</p>'}</div></section>`;
  v.querySelectorAll('[data-pf]').forEach(b => b.addEventListener('click', () => { pfilter = b.dataset.pf; payouts(db); }));
  v.querySelectorAll('[data-pay]').forEach(el => el.querySelectorAll('[data-pa]').forEach(b => b.addEventListener('click', async () => {
    const id = +el.dataset.pay, a = b.dataset.pa, ref = el.querySelector(`#pr-${id}`).value.trim(), note = el.querySelector(`#pn-${id}`).value.trim();
    if (a === 'pagar' && ref.length < 3) return fail(el, new Error('Escribe la referencia del comprobante.'));
    if (a !== 'aprobar' && !confirm(a === 'pagar' ? '¿Confirmas que ya hiciste este pago?' : '¿Rechazar esta solicitud? El dinero vuelve al saldo del vendedor.')) return;
    lock(el, true);
    const { error } = await db.rpc('resolve_payout', { p_id: id, p_action: a, p_reference: ref, p_note: note });
    error ? (lock(el, false), fail(el, error)) : payouts(db);
  })));
}

// ================================================================ catálogo
let openProd = null;
export async function catalogAdmin(db) {
  const v = $v(); v.innerHTML = '<p class="pn-sub">Cargando…</p>';
  const [pr, pl, co] = await Promise.all([
    db.from('products').select('*').order('sort'),
    db.from('plans').select('id,product_id,idx,name,duration,days,price,active,plan_costs(cost)').order('idx'),
    db.from('combos').select('*,combo_items(product_id,plan_idx)').order('sort'),
  ]);
  const e = pr.error || pl.error || co.error; if (e) { v.innerHTML = `<p class="empty2">${esc(why(e))}</p>`; return; }
  const plansOf = id => pl.data.filter(x => x.product_id === id);
  const planName = (id, ix) => { const x = pl.data.find(y => y.product_id === id && y.idx === ix); return `${pr.data.find(p => p.id === id)?.name} ${x ? x.name.toLowerCase() : '?'}`; };
  const margin = x => { const c = x.plan_costs?.cost; return c == null ? '' : `ganas ${fmt(x.price - c)} (${Math.round((x.price - c) / x.price * 100)} %)`; };
  v.innerHTML = `<section class="card2"><h2>Precios y planes</h2>
    <p class="hint">Lo que guardes aquí se ve en la tienda al instante. El costo solo lo ves tú. Apagar un plan lo oculta sin borrar el historial de pedidos.</p>
    <div class="list">${pr.data.map(p => `<details class="item" data-prod="${p.id}"${openProd === p.id ? ' open' : ''}><summary class="hd" style="cursor:pointer"><b>${esc(p.name)}</b>
      <span class="status ${p.active ? 'st-activo' : 'st-suspendido'}">${p.active ? 'Visible' : 'Oculto'} · ${plansOf(p.id).filter(x => x.active).length} planes</span></summary>
      ${plansOf(p.id).map(x => `<form class="item" data-plan="${x.id}" novalidate style="background:rgb(255 255 255/.03)">
        <div class="grid2"><div class="field"><label class="hint">Plan</label><input name="name" maxlength="60" value="${esc(x.name)}"></div>
          <div class="field"><label class="hint">Duración (texto)</label><input name="duration" maxlength="40" value="${esc(x.duration)}"></div>
          <div class="field"><label class="hint">Días</label><input name="days" inputmode="numeric" value="${x.days}"></div>
          <div class="field"><label class="hint">Precio de venta ($)</label><input name="price" inputmode="numeric" value="${x.price}"></div>
          <div class="field"><label class="hint">Costo del proveedor ($, solo tú lo ves)</label><input name="cost" inputmode="numeric" value="${x.plan_costs?.cost ?? ''}"></div>
          <div class="field"><label class="hint">Margen</label><p style="margin:12px 0 0">${margin(x) || '—'}</p></div></div>
        <label class="hint" style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="active"${x.active ? ' checked' : ''}> Visible en la tienda</label>
        <p class="acc-msg" data-msg role="status"></p><button class="btn btn--g" type="submit">Guardar plan</button></form>`).join('')}
      <form class="item" data-newplan="${p.id}" novalidate><b>Agregar plan a ${esc(p.name)}</b><div class="grid2">
        <div class="field"><label class="hint">Plan</label><input name="name" maxlength="60" placeholder="Pantalla"></div>
        <div class="field"><label class="hint">Duración (texto)</label><input name="duration" maxlength="40" placeholder="1 mes (30 días)"></div>
        <div class="field"><label class="hint">Días</label><input name="days" inputmode="numeric" placeholder="30"></div>
        <div class="field"><label class="hint">Precio de venta ($)</label><input name="price" inputmode="numeric"></div>
        <div class="field"><label class="hint">Costo ($, opcional)</label><input name="cost" inputmode="numeric"></div></div>
        <p class="acc-msg" data-msg role="status"></p><button class="btn btn--g" type="submit">Agregar plan</button></form>
      <div class="act"><button class="btn ${p.active ? 'btn--no' : 'btn--ok'}" type="button" data-pv="${p.active ? 0 : 1}">${p.active ? 'Ocultar plataforma' : 'Mostrar plataforma'}</button></div>
      </details>`).join('')}</div></section>
  <section class="card2"><h2>Combos</h2><div class="list">${co.data.map(c => `<form class="item" data-combo="${c.id}" novalidate>
      <div class="hd"><b>${esc(c.name)}</b><span class="status ${c.active ? 'st-activo' : 'st-suspendido'}">${c.active ? 'Visible' : 'Oculto'}</span></div>
      <p class="hint">${c.combo_items.map(i => esc(planName(i.product_id, i.plan_idx))).join(' + ')} · por separado ${fmt(c.combo_items.reduce((a, i) => a + (pl.data.find(y => y.product_id === i.product_id && y.idx === i.plan_idx)?.price || 0), 0))}</p>
      <div class="grid2"><div class="field"><label class="hint">Precio del combo ($)</label><input name="price" inputmode="numeric" value="${c.price}"></div>
        <label class="hint" style="display:flex;gap:8px;align-items:center;margin-top:22px"><input type="checkbox" name="active"${c.active ? ' checked' : ''}> Visible en la tienda</label></div>
      <p class="acc-msg" data-msg role="status"></p><button class="btn btn--g" type="submit">Guardar combo</button></form>`).join('')}</div></section>`;

  const int = (f, k, min = 1) => { const n = parseInt(String(f[k].value).replace(/\D/g, ''), 10); return n >= min ? n : null; };
  v.querySelectorAll('details[data-prod]').forEach(d => d.addEventListener('toggle', () => { if (d.open) openProd = d.dataset.prod; }));
  v.querySelectorAll('[data-plan]').forEach(f => f.addEventListener('submit', async e => { e.preventDefault();
    const price = int(f, 'price'), days = int(f, 'days'), costRaw = f.cost.value.trim(), cost = costRaw === '' ? null : int(f, 'cost', 0);
    if (!price || !days || !f.name.value.trim() || !f.duration.value.trim()) return fail(f, new Error('Completa plan, duración, días y precio.'));
    if (costRaw !== '' && cost == null) return fail(f, new Error('El costo debe ser un número.'));
    if (cost != null && cost >= price && !confirm('El costo es igual o mayor que el precio: perderías dinero. ¿Guardar igual?')) return;
    lock(f, true); const id = +f.dataset.plan;
    const r1 = await db.from('plans').update({ name: f.name.value.trim(), duration: f.duration.value.trim(), days, price, active: f.active.checked }).eq('id', id);
    const r2 = cost == null ? await db.from('plan_costs').delete().eq('plan_id', id) : await db.from('plan_costs').upsert({ plan_id: id, cost });
    lock(f, false); const er = r1.error || r2.error; er ? fail(f, er) : (ok(f, 'Guardado ✓'), setTimeout(() => catalogAdmin(db), 700)); }));
  v.querySelectorAll('[data-newplan]').forEach(f => f.addEventListener('submit', async e => { e.preventDefault();
    const pid = f.dataset.newplan, price = int(f, 'price'), days = int(f, 'days'), costRaw = f.cost.value.trim(), cost = costRaw === '' ? null : int(f, 'cost', 0);
    if (!price || !days || !f.name.value.trim() || !f.duration.value.trim()) return fail(f, new Error('Completa plan, duración, días y precio.'));
    lock(f, true);
    const idx = Math.max(-1, ...plansOf(pid).map(x => x.idx)) + 1;
    const { data, error } = await db.from('plans').insert({ product_id: pid, idx, name: f.name.value.trim(), duration: f.duration.value.trim(), days, price }).select('id').single();
    if (!error && cost != null) { const r = await db.from('plan_costs').upsert({ plan_id: data.id, cost }); if (r.error) { lock(f, false); return fail(f, r.error); } }
    lock(f, false); error ? fail(f, error) : catalogAdmin(db); }));
  v.querySelectorAll('[data-pv]').forEach(b => b.addEventListener('click', async () => {
    const el = b.closest('[data-prod]'); lock(el, true);
    const { error } = await db.from('products').update({ active: b.dataset.pv === '1' }).eq('id', el.dataset.prod);
    error ? (lock(el, false), fail(el, error)) : catalogAdmin(db); }));
  v.querySelectorAll('[data-combo]').forEach(f => f.addEventListener('submit', async e => { e.preventDefault();
    const price = int(f, 'price'); if (!price) return fail(f, new Error('Escribe un precio válido.'));
    lock(f, true); const { error } = await db.from('combos').update({ price, active: f.active.checked }).eq('id', f.dataset.combo);
    lock(f, false); error ? fail(f, error) : (ok(f, 'Guardado ✓'), setTimeout(() => catalogAdmin(db), 700)); }));
}


// Suscripciones: una tarjeta por cada cuenta vendida y confirmada (plataforma + plan),
// con los días reales que le quedan, calculados desde que se confirmó el pago y
// actualizados solos cada 30s mientras esta vista está abierta.
let susFilter = 'todas', susQ = '', susTimer = null;
// verde: más de 15 días · amarillo: 6 a 15 · rojo: 5 o menos · rojo fuerte: vencida
const SUS_CLASS = { vencido: 'st-cancelado', urgente: 'st-cancelado', pronto: 'st-pendiente', vigente: 'st-activo' };
const susEstado = left => left < 0 ? 'vencido' : left <= 5 ? 'urgente' : left <= 15 ? 'pronto' : 'vigente';
const susLabel = left => left < 0 ? `Venció hace ${-left} día${-left === 1 ? '' : 's'}`
  : left === 0 ? 'Vence hoy' : `Quedan ${left} día${left === 1 ? '' : 's'}`;
const susPct = (left, total) => Math.max(0, Math.min(100, Math.round(left / total * 100)));
function susPaint(el, left) {
  const st = susEstado(left), span = el.querySelector('[data-countdown]'), bar = el.querySelector('.sus-bar i');
  el.className = `item sus sus-${st}`;
  span.className = `status ${SUS_CLASS[st]}`; span.textContent = susLabel(left);
  if (bar) bar.style.width = susPct(left, +el.dataset.total) + '%';
}

export async function suscripciones(db) {
  const v = $v(); v.innerHTML = '<p class="pn-sub">Cargando…</p>';
  if (susTimer) { clearInterval(susTimer); susTimer = null; }
  const { data: orders, error } = await db.from('orders')
    .select('code,customer_name,customer_phone,confirmed_at,created_at,order_items(qty,name,plan)')
    .eq('status', 'confirmado').order('created_at', { ascending: false });
  if (error) { v.innerHTML = `<p class="empty2">${esc(why(error))}</p>`; return; }

  const now = Date.now();
  const rows = [];
  orders.forEach(o => {
    const start = new Date(o.confirmed_at || o.created_at);
    const customer = o.customer_name || (o.customer_phone ? 'Tel. ' + o.customer_phone.slice(-4) : '—');
    (o.order_items || []).forEach((it, idx) => {
      const totalDays = planDays(it.plan);
      const end = new Date(start.getTime() + totalDays * 86400000);
      const left = Math.ceil((end - now) / 86400000);
      rows.push({ code: o.code, customer, platform: it.name || '—', plan: it.plan || '—', qty: it.qty, start, end, left, totalDays });
    });
  });
  rows.sort((a, b) => a.left - b.left);   // lo más urgente primero

  const counts = { vencido: 0, urgente: 0, pronto: 0, vigente: 0 };
  rows.forEach(r => counts[susEstado(r.left)]++);
  const q = susQ.toLowerCase();
  const list = rows.filter(r => (susFilter === 'todas' || susEstado(r.left) === susFilter)
    && (!q || `${r.code} ${r.customer} ${r.platform} ${r.plan}`.toLowerCase().includes(q)));

  const chip = (k, l, n) => `<button type="button" data-sf="${k}" aria-pressed="${k === susFilter}">${l}<span>${n}</span></button>`;
  v.innerHTML = `<section class="card2"><h2>Suscripciones activas</h2>
    <p class="hint">Cada cuenta vendida con pedido confirmado: plataforma, plan y días reales que le quedan, contados desde que se confirmó el pago.</p>
    <div class="chips" role="group" aria-label="Filtrar">${chip('vencido', 'Vencidas', counts.vencido)}${chip('urgente', 'Urgentes (≤5 días)', counts.urgente)}${chip('pronto', 'Por vencer (6–15 días)', counts.pronto)}${chip('vigente', 'Vigentes', counts.vigente)}${chip('todas', 'Todas', rows.length)}</div>
    <div class="field"><label class="sr" for="susq">Buscar</label><input id="susq" type="search" placeholder="Buscar por pedido, cliente o plataforma" value="${esc(susQ)}" autocomplete="off"></div>
    <div class="list">${list.length ? list.map(r => `<article class="item sus sus-${susEstado(r.left)}" data-end="${r.end.toISOString()}" data-total="${r.totalDays}">
        <div class="hd"><b>${esc(r.platform)}</b><span class="status ${SUS_CLASS[susEstado(r.left)]}" data-countdown>${esc(susLabel(r.left))}</span></div>
        <div class="sus-bar" aria-hidden="true"><i style="width:${susPct(r.left, r.totalDays)}%"></i></div>
        <dl><dt>Plan</dt><dd>${esc(r.plan)}${r.qty > 1 ? ` · ${r.qty} unidades` : ''}</dd>
          <dt>Pedido</dt><dd>${esc(r.code)}</dd>
          <dt>Cliente</dt><dd>${esc(r.customer)}</dd>
          <dt>Activada</dt><dd>${fecha(r.start)}</dd>
          <dt>Vence</dt><dd>${fecha(r.end)}</dd></dl></article>`).join('')
      : `<p class="empty2">No hay cuentas ${susFilter === 'todas' ? 'confirmadas todavía' : 'en este estado'}.</p>`}</div></section>`;

  v.querySelectorAll('[data-sf]').forEach(b => b.addEventListener('click', () => { susFilter = b.dataset.sf; suscripciones(db); }));
  const inp = v.querySelector('#susq'); let tm;
  inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => {
    susQ = inp.value.trim(); suscripciones(db).then(() => { const i = $v().querySelector('#susq'); i?.focus(); i?.setSelectionRange(99, 99); });
  }, 300); });

  // vuelve a calcular los días cada 30s, sin recargar, mientras siga en esta pestaña
  susTimer = setInterval(() => {
    if (!v.querySelector('[data-countdown]')) { clearInterval(susTimer); susTimer = null; return; }
    const t = Date.now();
    v.querySelectorAll('[data-end]').forEach(el => susPaint(el, Math.ceil((new Date(el.dataset.end).getTime() - t) / 86400000)));
  }, 30000);
}

// ================================================================ avisos de renovación
// Al abrir el panel (y cada 30 min si sigue abierto) muestra las cuentas a las que les quedan
// 2 días o menos, para preguntarle al cliente si va a renovar. Con permiso, también manda una
// notificación al celular. «Ya pregunté» la oculta en este dispositivo.
const AVISO_DIAS = 2, SEEN = 'nexora-avisos-vistos', NOTIF = 'nexora-aviso-notif';
const readLS = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const cuando = left => left === 0 ? 'hoy' : left === 1 ? 'mañana' : `en ${left} días`;

async function showNotif(title, body) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.register('../sw.js'); await navigator.serviceWorker.ready;
      return reg.showNotification(title, { body, icon: '../assets/marca/icono-180.png', badge: '../assets/marca/icono-180.png', tag: 'nexora-renovar' });
    }
    new Notification(title, { body, icon: '../assets/marca/icono-180.png' });
  } catch (e) { console.warn(e); }
}

export async function renewalAlerts(db, box) {
  if (!box) return;
  const { data, error } = await db.from('orders').select('code,customer_name,customer_phone,confirmed_at,created_at,order_items(name,plan)').eq('status', 'confirmado');
  if (error) return;
  const now = Date.now(), seen = readLS(SEEN, {}), due = [];
  for (const o of data) {
    const start = new Date(o.confirmed_at || o.created_at).getTime();
    (o.order_items || []).forEach((it, i) => {
      const end = start + planDays(it.plan) * 864e5, left = Math.ceil((end - now) / 864e5);
      const key = `${o.code}-${i}-${new Date(end).toISOString().slice(0, 10)}`;
      if (left >= 0 && left <= AVISO_DIAS && !seen[key])
        due.push({ key, left, code: o.code, platform: it.name || '—', plan: it.plan || '', customer: o.customer_name || '', phone: (o.customer_phone || '').replace(/\D/g, '') });
    });
  }
  due.sort((a, b) => a.left - b.left);
  if (!due.length) { box.innerHTML = ''; return; }

  const canAsk = 'Notification' in window && Notification.permission === 'default';
  const wa = d => { const n = d.phone.length === 10 ? '57' + d.phone : d.phone;
    const t = `Hola${d.customer ? ' ' + d.customer : ''}, te escribimos de NEXORA: tu ${d.platform} (${d.plan.split(' · ')[0]}) vence ${cuando(d.left)}. ¿Quieres renovarlo?`;
    return `https://wa.me/${n}?text=${encodeURIComponent(t)}`; };
  box.innerHTML = `<section class="card2" style="border-color:rgb(255 90 120/.6)">
    <div class="row2" style="justify-content:space-between"><h2>🔔 Pregunta si van a renovar</h2>
      ${canAsk ? '<button class="btn btn--g" type="button" data-notif>Activar notificaciones</button>' : ''}</div>
    <p class="pn-sub">${due.length} cuenta${due.length === 1 ? '' : 's'} vence${due.length === 1 ? '' : 'n'} en ${AVISO_DIAS} días o menos.</p>
    <div class="list">${due.map(d => `<article class="item sus sus-urgente" data-key="${esc(d.key)}">
      <div class="hd"><b>${esc(d.platform)}</b><span class="status st-cancelado">${d.left === 0 ? 'Vence hoy' : `Quedan ${d.left} día${d.left === 1 ? '' : 's'}`}</span></div>
      <dl><dt>Plan</dt><dd>${esc(d.plan)}</dd><dt>Pedido</dt><dd>${esc(d.code)}</dd><dt>Cliente</dt><dd>${esc(d.customer || '—')}</dd></dl>
      <div class="act">${d.phone ? `<a class="btn btn--ok" href="${wa(d)}" target="_blank" rel="noopener">Escribirle por WhatsApp</a>` : ''}
        <button class="btn btn--g" type="button" data-seen>Ya pregunté</button></div></article>`).join('')}</div></section>`;

  box.querySelectorAll('[data-seen]').forEach(b => b.addEventListener('click', () => {
    const el = b.closest('[data-key]'), s = readLS(SEEN, {}); s[el.dataset.key] = Date.now(); writeLS(SEEN, s);
    el.remove(); if (!box.querySelector('[data-key]')) box.innerHTML = '';
  }));
  box.querySelector('[data-notif]')?.addEventListener('click', async e => {
    const r = await Notification.requestPermission(); e.currentTarget.remove();
    if (r === 'granted') showNotif('NEXORA · avisos activados', 'Te avisaremos cuando a una cuenta le queden 2 días.');
  });

  // una notificación por día con la lista del momento
  const today = new Date().toISOString().slice(0, 10), last = readLS(NOTIF, {});
  if (last.day !== today || last.n !== due.length) {
    writeLS(NOTIF, { day: today, n: due.length });
    showNotif(`NEXORA · ${due.length} por renovar`, due.map(d => `${d.platform} (${d.code}) vence ${cuando(d.left)}`).join(' · '));
  }
}

// ================================================================ distribuidores (saldo y recargas)
let dfilter = 'activo';
export async function distributors(db) {
  const v = $v(); v.innerHTML = '<p class="pn-sub">Cargando…</p>';
  const [s, w, st] = await Promise.all([
    db.from('sellers').select('id,code,status,full_name,phone,city,country,admin_note,created_at,approved_at,profiles(email)').order('created_at', { ascending: false }),
    db.from('wallet_moves').select('seller_id,amount,kind,reference,note,created_at').order('created_at', { ascending: false }),
    db.from('settings').select('key,value').in('key', ['descuento_distribuidor', 'tasa_usd', 'recargo_paypal', 'paypal_link', 'bono_pct', 'bono_min_cop', 'bono_min_usd', 'global66']),
  ]);
  const rq = await db.from('recharge_requests').select('id,currency,exact,credit,status,created_at,expires_at,sellers(code,full_name,phone,country)').eq('status', 'pendiente').order('created_at');
  const reqs = (rq.data || []).filter(q => new Date(q.expires_at) > new Date());
  const ra = await db.from('recharge_requests').select('id,currency,exact,credit,reference,resolved_at,sellers(full_name)').eq('status', 'aprobada')
    .gt('resolved_at', new Date(Date.now() - 14 * 864e5).toISOString()).order('resolved_at', { ascending: false });
  const cfg = Object.fromEntries((st.data || []).map(x => [x.key, x.value]));
  const tasa = +cfg.tasa_usd || 3100, rec = +cfg.recargo_paypal || 0;
  const usd = cop => 'US$' + (cop / tasa * (1 + rec / 100)).toFixed(2);
  const usdToCop = u => Math.round(u * tasa / (1 + rec / 100));
  const PAIS = { CO: 'Colombia', MX: 'México', PE: 'Perú', EC: 'Ecuador', CL: 'Chile', AR: 'Argentina', VE: 'Venezuela', PA: 'Panamá', CR: 'Costa Rica', GT: 'Guatemala',
    HN: 'Honduras', SV: 'El Salvador', DO: 'República Dominicana', BO: 'Bolivia', PY: 'Paraguay', UY: 'Uruguay', US: 'Estados Unidos', ES: 'España' };
  const e = s.error || w.error; if (e) { v.innerHTML = `<p class="empty2">${esc(why(e))}</p>`; return; }
  const bal = {}, moves = {};
  for (const m of w.data) { bal[m.seller_id] = (bal[m.seller_id] || 0) + m.amount; (moves[m.seller_id] ||= []).push(m); }
  const n = f => s.data.filter(x => f === 'todos' || x.status === f).length;
  const list = s.data.filter(x => dfilter === 'todos' || x.status === dfilter);
  const totalBal = Object.values(bal).reduce((a, x) => a + x, 0);
  const acts = { pendiente: [['activo', 'Aprobar', 'btn--ok'], ['rechazado', 'Rechazar', 'btn--no']], activo: [['suspendido', 'Suspender', 'btn--no']],
    suspendido: [['activo', 'Reactivar', 'btn--ok'], ['rechazado', 'Dar de baja', 'btn--no']], rechazado: [['activo', 'Aprobar de todas formas', 'btn--g']] };
  const KIND = { recarga: 'Recarga', compra: 'Compra', reembolso: 'Devolución', ajuste: 'Ajuste', bono: 'Bono', retiro: 'Retiro' };
  const exactTxt = q => q.currency === 'USD' ? 'US$' + (+q.exact).toFixed(2) : fmt(+q.exact);
  v.innerHTML = `<section class="card2" style="${reqs.length ? 'border-color:rgb(255 207 107/.6)' : ''}"><h2>Recargas por aprobar${reqs.length ? ` (${reqs.length})` : ''}</h2>
      <p class="hint">Apruébala <b>solo si ves en tu ${'Nequi o PayPal'} un ingreso de exactamente ese monto</b>, recibido después de la hora de la solicitud. No te fíes de capturas: revisa tu propia app. Cada referencia solo sirve una vez.</p>
      <div class="list">${reqs.map(q => `<article class="item sus sus-pronto" data-rq="${q.id}">
        <div class="hd"><b>${exactTxt(q)} · ${esc(q.sellers?.full_name || '—')}</b><span class="status st-pendiente">#${q.id}</span></div>
        <dl><dt>Busca en</dt><dd><b>${q.currency === 'USD' ? (cfg.global66 && ['MX', 'PE', 'CL', 'AR', 'EC'].includes(q.sellers?.country) ? 'PayPal o Global66' : 'PayPal') : 'Nequi'}</b>: ingreso de <b>exactamente ${exactTxt(q)}</b> desde ${fecha(q.created_at)}</dd>
          <dt>Se carga</dt><dd>${fmt(q.credit)} de saldo${q.currency === 'USD' ? ` (US$ × ${tasa} − ${rec} %)` : ''}</dd><dt>Vence</dt><dd>${fecha(q.expires_at)}</dd></dl>
        <div class="grid2"><div class="field"><label class="hint" for="rqr-${q.id}">Referencia del ingreso (de tu app)</label><input id="rqr-${q.id}" data-rqref maxlength="80"></div>
          <div class="field"><label class="hint" for="rqn-${q.id}">Nota (opcional)</label><input id="rqn-${q.id}" data-rqnote maxlength="200"></div></div>
        <div class="act"><button class="btn btn--ok" type="button" data-rqa="aprobar">Lo vi en mi app: aprobar</button><button class="btn btn--no" type="button" data-rqa="rechazar">Rechazar</button></div>
        <p class="acc-msg" data-msg role="status"></p></article>`).join('') || '<p class="empty2">No hay recargas pendientes. Los distribuidores las piden desde su panel.</p>'}</div>
      ${(ra.data || []).length ? `<details><summary class="hint" style="cursor:pointer">Aprobadas en los últimos 14 días (${ra.data.length}) · revertir si te equivocaste</summary><div class="list" style="margin-top:10px">
        ${ra.data.map(q => `<div class="item" data-rv="${q.id}" style="gap:6px"><div class="hd"><b style="font-size:15px">${exactTxt(q)} · ${esc(q.sellers?.full_name || '—')}</b><span class="pn-sub">${fecha(q.resolved_at)}</span></div>
          <small class="pn-sub">Ref. ${esc(q.reference)} · cargó ${fmt(q.credit)}</small>
          <div class="act"><button class="btn btn--no" type="button" data-revert>Revertir recarga</button></div><p class="acc-msg" data-msg role="status"></p></div>`).join('')}</div></details>` : ''}
    </section>
    <form class="card2" id="dset" novalidate><h2>Distribuidores</h2>
      <p class="hint">Saldo total que tienen cargado (plata que ya recibiste y aún no han gastado): <b>${fmt(totalBal)}</b>.</p>
      <div class="grid2"><div class="field"><label for="d-disc">Descuento sobre el precio de tienda ($)</label><input id="d-disc" name="disc" inputmode="numeric" value="${esc(cfg.descuento_distribuidor ?? 1000)}"></div>
        <div class="field"><label for="d-pp">Tu PayPal: correo o link (para clientes y distribuidores de otros países)</label><input id="d-pp" name="pp" maxlength="200" placeholder="tucorreo@gmail.com o https://paypal.me/tuusuario" value="${esc(cfg.paypal_link || '')}"></div>
        <div class="field"><label for="d-g66">Tu cuenta Global66 (correo o usuario; para México, Perú, Chile, Argentina y Ecuador)</label><input id="d-g66" name="g66" maxlength="120" placeholder="tucorreo@gmail.com" value="${esc(cfg.global66 || '')}"></div>
        <div class="field"><label for="d-tasa">Pesos por dólar que te llegan (tasa)</label><input id="d-tasa" name="tasa" inputmode="numeric" value="${tasa}"></div>
        <div class="field"><label for="d-rec">Recargo por comisión de PayPal (%)</label><input id="d-rec" name="rec" inputmode="decimal" value="${rec}"></div>
        <div class="field"><label for="d-bp">Bono por recarga grande (%, 0 = sin bono)</label><input id="d-bp" name="bp" inputmode="decimal" value="${cfg.bono_pct ?? 5}"></div>
        <div class="field"><label for="d-bm">Recarga mínima para el bono: Colombia ($) / afuera (US$)</label>
          <div class="row2"><input id="d-bm" name="bm" inputmode="numeric" value="${cfg.bono_min_cop ?? 100000}" style="flex:1;min-width:0"><input name="bu" aria-label="Mínimo en dólares" inputmode="decimal" value="${cfg.bono_min_usd ?? 50}" style="width:90px"></div></div></div>
      <p class="hint">El precio de distribuidor nunca baja del costo que pusiste en Catálogo. Fuera de Colombia los precios se muestran en dólares: precio ÷ tasa + recargo. Ej: una Netflix de ${fmt(6500)} se ve como ${usd(6500)}. Pon la tasa un poco por debajo del dólar del día para cubrirte de la conversión de PayPal.</p>
      <p class="acc-msg" data-msg role="status"></p><button class="btn btn--g" type="submit">Guardar ajustes</button></form>
    <div class="chips" role="group" aria-label="Filtrar">${['pendiente', 'activo', 'suspendido', 'rechazado', 'todos'].map(f => `<button type="button" data-df="${f}" aria-pressed="${f === dfilter}">${f === 'todos' ? 'Todos' : pill(f).replace(/<[^>]+>/g, '')}<span>${n(f)}</span></button>`).join('')}</div>
    <div class="list">${list.map(x => { const wa = x.phone.replace(/\D/g, ''); return `<article class="item" data-sid="${x.id}">
      <div class="hd"><b>${esc(x.full_name)}</b>${pill(x.status)}</div>
      <dl><dt>Código</dt><dd><b>${esc(x.code)}</b></dd><dt>País</dt><dd>${esc(PAIS[x.country] || x.country)}</dd>
        <dt>Saldo</dt><dd><b style="font-size:18px">${fmt(bal[x.id] || 0)}</b>${x.country !== 'CO' ? ` <span class="pn-sub">(${usd(bal[x.id] || 0)})</span>` : ''}</dd>
        <dt>WhatsApp</dt><dd><a href="https://wa.me/${wa.length === 10 && x.country === 'CO' ? '57' + wa : wa}" target="_blank" rel="noopener">${esc(x.phone)}</a></dd>
        <dt>Correo</dt><dd>${esc(x.profiles?.email || '—')}</dd><dt>Ciudad</dt><dd>${esc(x.city || '—')}</dd>
        <dt>Solicitud</dt><dd>${fecha(x.created_at)}${x.approved_at ? ' · aprobado ' + fecha(x.approved_at) : ''}</dd>
        ${x.admin_note ? `<dt>Nota</dt><dd>${esc(x.admin_note)}</dd>` : ''}</dl>
      ${x.status === 'activo' ? `<div class="grid2"><div class="field"><label class="hint" for="ra-${x.id}">${x.country !== 'CO' ? 'Dólares a descontar (US$)' : 'Monto a descontar'}</label><input id="ra-${x.id}" data-amt data-usd="${x.country !== 'CO' ? 1 : ''}" inputmode="decimal" placeholder="${x.country !== 'CO' ? '20' : '20000'}">
          ${x.country !== 'CO' ? '<p class="hint" data-conv></p>' : ''}</div>
        <div class="field"><label class="hint" for="rr-${x.id}">Motivo (opcional)</label><input id="rr-${x.id}" data-ref maxlength="80"></div></div>
        <div class="act"><button class="btn btn--g" type="button" data-w="ajuste">Descontar saldo</button></div>
        <p class="hint" style="margin:0">Las recargas se aprueban arriba, en "Recargas por aprobar".</p>` : ''}
      <div class="field"><label class="hint" for="sn-${x.id}">Nota (opcional; la ve si lo rechazas o suspendes)</label><input id="sn-${x.id}" data-note maxlength="200"></div>
      <div class="act">${(acts[x.status] || []).map(([st2, l, c]) => `<button class="btn ${c}" type="button" data-st="${st2}">${l}</button>`).join('')}</div>
      ${moves[x.id]?.length ? `<details><summary class="hint" style="cursor:pointer">Movimientos (${moves[x.id].length})</summary><table class="table"><tbody>
        ${moves[x.id].slice(0, 30).map(m => `<tr><td>${fecha(m.created_at)}</td><td>${KIND[m.kind]}${m.reference || m.note ? `<br><small class="pn-sub">${esc(m.reference || m.note)}</small>` : ''}</td>
          <td style="color:${m.amount > 0 ? '#5be39a' : '#ff8a9e'};font-weight:700">${m.amount > 0 ? '+' : ''}${fmt(m.amount)}</td></tr>`).join('')}</tbody></table></details>` : ''}
      <p class="acc-msg" data-msg role="status"></p></article>`; }).join('') || `<p class="empty2">No hay distribuidores ${dfilter === 'todos' ? 'todavía' : 'en este estado'}.</p>`}</div>`;

  v.querySelectorAll('[data-df]').forEach(b => b.addEventListener('click', () => { dfilter = b.dataset.df; distributors(db); }));
  v.querySelectorAll('[data-rv]').forEach(el => el.querySelector('[data-revert]').addEventListener('click', async () => {
    if (!confirm('¿Revertir esta recarga? Se le quita el saldo (y el bono, si tuvo). Úsalo si la aprobaste y la plata no llegó.')) return;
    lock(el, true);
    const { error } = await db.rpc('admin_revert_recharge', { p_id: +el.dataset.rv, p_note: 'La plata no llegó' });
    error ? (lock(el, false), fail(el, error)) : distributors(db);
  }));
  v.querySelectorAll('[data-rq]').forEach(el => el.querySelectorAll('[data-rqa]').forEach(b => b.addEventListener('click', async () => {
    const a = b.dataset.rqa, ref = el.querySelector('[data-rqref]').value.trim(), note = el.querySelector('[data-rqnote]').value.trim();
    if (a === 'aprobar' && ref.replace(/[^A-Za-z0-9]/g, '').length < 4) return fail(el, new Error('Escribe la referencia del ingreso tal como aparece en tu app.'));
    if (!confirm(a === 'aprobar' ? `¿Viste en tu app un ingreso de EXACTAMENTE ${el.querySelector('.hd b').textContent.split(' · ')[0]}, recibido después de la solicitud?` : '¿Rechazar esta recarga?')) return;
    lock(el, true);
    const { error } = await db.rpc('admin_recharge', { p_id: +el.dataset.rq, p_action: a, p_reference: ref, p_note: note });
    error ? (lock(el, false), fail(el, error)) : distributors(db);
  })));
  const ds = v.querySelector('#dset');
  ds.addEventListener('submit', async e => { e.preventDefault();
    const d = parseInt(String(ds.disc.value).replace(/\D/g, ''), 10), t = parseInt(String(ds.tasa.value).replace(/\D/g, ''), 10);
    const r = parseFloat(String(ds.rec.value).replace(',', '.')), pp = ds.pp.value.trim();
    const bp = parseFloat(String(ds.bp.value).replace(',', '.')), bm = parseInt(String(ds.bm.value).replace(/\D/g, ''), 10), bu = parseFloat(String(ds.bu.value).replace(',', '.'));
    if (!(bp >= 0 && bp <= 30) || !(bm >= 0) || !(bu >= 0)) return fail(ds, new Error('Revisa el bono (0 a 30 %) y los mínimos.'));
    if (!(d >= 0) || !(t >= 1000) || !(r >= 0 && r <= 30)) return fail(ds, new Error('Revisa los números (tasa en pesos, recargo de 0 a 30 %).'));
    if (pp && !/^https:\/\/(www\.)?paypal\.(me|com)\//i.test(pp) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pp)) return fail(ds, new Error('Escribe tu correo de PayPal o un link que empiece por https://paypal.me/'));
    const { error } = await db.from('settings').upsert([{ key: 'descuento_distribuidor', value: d }, { key: 'tasa_usd', value: t }, { key: 'recargo_paypal', value: r }, { key: 'paypal_link', value: pp }, { key: 'bono_pct', value: bp }, { key: 'bono_min_cop', value: bm }, { key: 'bono_min_usd', value: bu }, { key: 'global66', value: ds.g66.value.trim() }]);
    error ? fail(ds, error) : (ok(ds, 'Guardado ✓'), setTimeout(() => distributors(db), 700)); });
  v.querySelectorAll('[data-sid]').forEach(el => {
    const id = el.dataset.sid;
    el.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', async () => {
      if (b.dataset.st !== 'activo' && !confirm(`¿Seguro que quieres ${b.textContent.toLowerCase()} a este distribuidor?`)) return;
      lock(el, true);
      const { error } = await db.rpc('set_seller_status', { p_seller: id, p_status: b.dataset.st, p_note: el.querySelector('[data-note]').value.trim() });
      error ? (lock(el, false), fail(el, error)) : distributors(db); }));
    const ai = el.querySelector('[data-amt]'), isUsd = !!ai?.dataset.usd;
    const readAmt = () => isUsd ? usdToCop(parseFloat(String(ai.value).replace(',', '.')) || 0) : parseInt(String(ai.value).replace(/\D/g, ''), 10);
    if (isUsd) ai.addEventListener('input', () => { const c = readAmt(); el.querySelector('[data-conv]').textContent = c ? `Se cargan ${fmt(c)} pesos de saldo (US$ × ${tasa} − ${rec} % de PayPal).` : ''; });
    el.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', async () => {
      const amt = ai ? readAmt() : 0, ref = el.querySelector('[data-ref]').value.trim();
      if (!(amt > 0)) return fail(el, new Error('Escribe el monto.'));
      const kind = b.dataset.w, name = el.querySelector('.hd b').textContent;

      const shown = isUsd ? `US$${ai.value} (${fmt(amt)})` : fmt(amt);
      const bp = +cfg.bono_pct || 0, bmin = isUsd ? usdToCop(+cfg.bono_min_usd || 50) : +cfg.bono_min_cop || 100000;
      const bonoTxt = kind === 'recarga' && bp && amt >= bmin - 1 ? ` Se le suma el bono del ${bp}% (${fmt(Math.round(amt * bp / 100))}).` : '';
      if (!confirm(kind === 'recarga' ? `¿Cargar ${shown} al saldo de ${name}?${bonoTxt} Hazlo solo si ya viste esa plata llegar HOY a tu ${isUsd ? 'PayPal' : 'Nequi'}, con esa misma referencia.` : `¿Descontar ${shown} del saldo de ${name}?`)) return;
      lock(el, true);
      const { error } = await db.rpc('admin_wallet', { p_seller: id, p_amount: kind === 'recarga' ? amt : -amt, p_kind: kind, p_reference: ref, p_note: ref || 'Descuento manual' });
      error ? (lock(el, false), fail(el, error)) : distributors(db); }));
  });
}

// ================================================================ entregas a distribuidores
let efilter = 'pendiente';
export async function deliveries(db) {
  const v = $v(); v.innerHTML = '<p class="pn-sub">Cargando…</p>';
  const { data, error } = await db.from('dist_purchases')
    .select('id,code,product_name,plan_name,duration,days,qty,unit_price,total,client_note,status,delivery,admin_note,created_at,delivered_at,refunded_at,paid_ref,paid_at,sellers(code,full_name,phone)')
    .order('created_at', { ascending: false }).limit(300);
  if (error) { v.innerHTML = `<p class="empty2">${esc(why(error))}</p>`; return; }
  const n = f => data.filter(x => f === 'todas' || x.status === f).length;
  const list = data.filter(x => efilter === 'todas' || x.status === efilter);
  if (efilter === 'pendiente' || efilter === 'por_pagar') list.reverse();   // la más antigua primero
  v.innerHTML = `<section class="card2"><h2>Entregas a distribuidores</h2>
    <p class="hint">Cuando un distribuidor compra, el saldo ya se le descontó. Escribe aquí los datos de la cuenta (correo, clave, perfil, PIN…) y le aparecen en su panel.</p>
    <div class="chips" role="group" aria-label="Filtrar">${[['pendiente', 'Por entregar'], ['por_pagar', 'Por pagar'], ['entregado', 'Entregadas'], ['reembolsado', 'Reembolsadas'], ['cancelado', 'Canceladas'], ['todas', 'Todas']]
      .map(([k, l]) => `<button type="button" data-ef="${k}" aria-pressed="${k === efilter}">${l}<span>${n(k)}</span></button>`).join('')}</div>
    <div class="list">${list.map(p => { const wa = (p.sellers?.phone || '').replace(/\D/g, ''); return `<article class="item${p.status === 'pendiente' ? ' sus sus-pronto' : ''}" data-pid="${p.id}">
      <div class="hd"><b>${esc(p.product_name)} · ${esc(p.plan_name)}</b>${pill(p.status)}</div>
      <dl><dt>Compra</dt><dd>${esc(p.code)} · ${fecha(p.created_at)}</dd>
        <dt>Distribuidor</dt><dd>${esc(p.sellers?.full_name || '—')} (${esc(p.sellers?.code || '')})${wa ? ` · <a href="https://wa.me/${wa.length === 10 ? '57' + wa : wa}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</dd>
        <dt>Plan</dt><dd>${esc(p.duration)}${p.qty > 1 ? ` · <b>${p.qty} unidades</b>` : ''} · pagó ${fmt(p.total)}</dd>
        ${p.client_note ? `<dt>Para</dt><dd>${esc(p.client_note)}</dd>` : ''}
        ${p.paid_at ? `<dt>Pagó aparte</dt><dd>${fecha(p.paid_at)} · ref. ${esc(p.paid_ref)}</dd>` : ''}
        ${p.delivered_at ? `<dt>Entregada</dt><dd>${fecha(p.delivered_at)}</dd>` : ''}${p.refunded_at ? `<dt>Reembolsada</dt><dd>${fecha(p.refunded_at)}</dd>` : ''}</dl>
      ${p.status === 'por_pagar' ? `<p class="hint">Pedido <b>sin saldo</b>: entrégalo solo cuando veas el pago de ${fmt(p.total)} en tu Nequi o PayPal.</p>
        <div class="field"><label class="hint" for="pr-${p.id}">Referencia del pago</label><input id="pr-${p.id}" data-pref maxlength="80"></div>
        <div class="act"><button class="btn btn--ok" type="button" data-paid>Confirmar pago</button><button class="btn btn--no" type="button" data-refund>Cancelar pedido</button></div>`
      : !['reembolsado', 'cancelado'].includes(p.status) ? `<div class="field"><label class="hint" for="dl-${p.id}">Datos de la cuenta${p.qty > 1 ? ` (las ${p.qty})` : ''}</label>
          <textarea id="dl-${p.id}" data-dl maxlength="2000" placeholder="Correo: …&#10;Clave: …&#10;Perfil: …  PIN: …">${esc(p.delivery)}</textarea></div>
        <div class="field"><label class="hint" for="dn-${p.id}">Nota para el distribuidor (opcional)</label><input id="dn-${p.id}" data-dn maxlength="200" value="${esc(p.admin_note)}"></div>
        <div class="act"><button class="btn btn--ok" type="button" data-deliver>${p.status === 'entregado' ? 'Guardar cambios' : 'Entregar'}</button>
          <button class="btn btn--no" type="button" data-refund>Reembolsar al saldo</button></div>` : (p.admin_note ? `<p class="hint">${esc(p.admin_note)}</p>` : '')}
      <p class="acc-msg" data-msg role="status"></p></article>`; }).join('') || '<p class="empty2">No hay compras aquí.</p>'}</div></section>`;
  v.querySelectorAll('[data-ef]').forEach(b => b.addEventListener('click', () => { efilter = b.dataset.ef; deliveries(db); }));
  v.querySelectorAll('[data-pid]').forEach(el => {
    const id = +el.dataset.pid;
    el.querySelector('[data-deliver]')?.addEventListener('click', async () => {
      const t = el.querySelector('[data-dl]').value.trim();
      if (t.length < 3) return fail(el, new Error('Escribe los datos de la cuenta.'));
      lock(el, true);
      const { error } = await db.rpc('admin_deliver', { p_id: id, p_delivery: t, p_note: el.querySelector('[data-dn]').value.trim() });
      error ? (lock(el, false), fail(el, error)) : deliveries(db); });
    el.querySelector('[data-paid]')?.addEventListener('click', async () => {
      const ref = el.querySelector('[data-pref]').value.trim();
      if (ref.length < 3) return fail(el, new Error('Escribe la referencia del pago.'));
      if (!confirm('¿Confirmas que ya recibiste el pago de este pedido?')) return;
      lock(el, true);
      const { error } = await db.rpc('admin_mark_paid', { p_id: id, p_reference: ref });
      error ? (lock(el, false), fail(el, error)) : (efilter = 'pendiente', deliveries(db)); });
    el.querySelector('[data-refund]')?.addEventListener('click', async () => {
      const unpaid = !!el.querySelector('[data-paid]');
      if (!confirm(unpaid ? '¿Cancelar este pedido sin pagar?' : '¿Reembolsar esta compra? El valor vuelve al saldo del distribuidor.')) return;
      lock(el, true);
      const { error } = await db.rpc('admin_refund_purchase', { p_id: id, p_note: el.querySelector('[data-dn]')?.value.trim() || '' });
      error ? (lock(el, false), fail(el, error)) : deliveries(db); });
  });
}

// ================================================================ retiros de saldo de distribuidores
let wfilter = 'abiertos';
export async function withdrawals(db) {
  const v = $v(); v.innerHTML = '<p class="pn-sub">Cargando…</p>';
  const [w, st] = await Promise.all([
    db.from('payout_requests').select('id,amount,method,account,status,reference,admin_note,created_at,paid_at,sellers(code,full_name,phone,country)').order('id', { ascending: false }).limit(300),
    db.from('settings').select('key,value').in('key', ['tasa_usd']),
  ]);
  if (w.error) { v.innerHTML = `<p class="empty2">${esc(why(w.error))}</p>`; return; }
  const tasa = +(st.data || []).find(x => x.key === 'tasa_usd')?.value || 3100;
  const PAYM = { nequi: 'Nequi', daviplata: 'Daviplata', transferencia: 'Transferencia', paypal: 'PayPal', binance: 'Binance (USDT)', zinli: 'Zinli' };
  const open = x => ['solicitado', 'aprobado'].includes(x.status);
  const n = f => w.data.filter(x => f === 'todos' || (f === 'abiertos' ? open(x) : x.status === f)).length;
  const list = w.data.filter(x => wfilter === 'todos' || (wfilter === 'abiertos' ? open(x) : x.status === wfilter));
  v.innerHTML = `<section class="card2"><h2>Retiros de saldo</h2>
    <p class="hint">El saldo ya se le apartó al distribuidor. Envíale el dinero por fuera y marca el retiro como pagado con la referencia. Si lo rechazas, el saldo le vuelve.</p>
    <div class="chips">${[['abiertos', 'Por pagar'], ['pagado', 'Pagados'], ['rechazado', 'Rechazados'], ['todos', 'Todos']].map(([k, l]) => `<button type="button" data-wf="${k}" aria-pressed="${k === wfilter}">${l}<span>${n(k)}</span></button>`).join('')}</div>
    <div class="list">${list.map(r => `<article class="item${open(r) ? ' sus sus-pronto' : ''}" data-wid="${r.id}">
      <div class="hd"><b>${fmt(r.amount)} · ${esc(r.sellers?.full_name || '—')}</b>${pill(r.status)}</div>
      <dl><dt>Enviar a</dt><dd><b>${esc(PAYM[r.method] || r.method)} · ${esc(r.account)}</b>${r.sellers?.country && r.sellers.country !== 'CO' ? ` <span class="pn-sub">(≈ US$${(r.amount / tasa).toFixed(2)})</span>` : ''}</dd>
        <dt>Distribuidor</dt><dd>${esc(r.sellers?.code || '')} · ${esc(r.sellers?.phone || '')}</dd><dt>Pedido</dt><dd>${fecha(r.created_at)}</dd>
        ${r.reference ? `<dt>Referencia</dt><dd>${esc(r.reference)}</dd>` : ''}${r.paid_at ? `<dt>Pagado</dt><dd>${fecha(r.paid_at)}</dd>` : ''}${r.admin_note ? `<dt>Nota</dt><dd>${esc(r.admin_note)}</dd>` : ''}</dl>
      ${open(r) ? `<div class="grid2"><div class="field"><label class="hint" for="wr-${r.id}">Referencia del comprobante</label><input id="wr-${r.id}" data-ref maxlength="80"></div>
        <div class="field"><label class="hint" for="wn-${r.id}">Nota (opcional)</label><input id="wn-${r.id}" data-note maxlength="200"></div></div>
        <div class="act"><button class="btn btn--ok" type="button" data-wa="pagar">Marcar pagado</button><button class="btn btn--no" type="button" data-wa="rechazar">Rechazar</button></div>` : ''}
      <p class="acc-msg" data-msg role="status"></p></article>`).join('') || '<p class="empty2">No hay retiros aquí.</p>'}</div></section>`;
  v.querySelectorAll('[data-wf]').forEach(b => b.addEventListener('click', () => { wfilter = b.dataset.wf; withdrawals(db); }));
  v.querySelectorAll('[data-wid]').forEach(el => el.querySelectorAll('[data-wa]').forEach(b => b.addEventListener('click', async () => {
    const a = b.dataset.wa, ref = el.querySelector('[data-ref]').value.trim(), note = el.querySelector('[data-note]').value.trim();
    if (a === 'pagar' && ref.length < 3) return fail(el, new Error('Escribe la referencia del comprobante.'));
    if (!confirm(a === 'pagar' ? '¿Confirmas que ya le enviaste este dinero?' : '¿Rechazar este retiro? El saldo le vuelve al distribuidor.')) return;
    lock(el, true);
    const { error } = await db.rpc('admin_withdrawal', { p_id: +el.dataset.wid, p_action: a, p_reference: ref, p_note: note });
    error ? (lock(el, false), fail(el, error)) : withdrawals(db);
  })));
}
