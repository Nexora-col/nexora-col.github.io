// NEXORA · cuentas (Supabase Auth), código de referido y "Mis suscripciones" (pedidos guardados en la base de datos)
import { sb, hasBackend } from './sb.js';
import { catalog } from './catalog.js';   // solo se espera al renovar, para no frenar el botón de cuenta
const dlg = document.querySelector('#cuenta');
const $ = s => dlg.querySelector(s);
const guest = $('[data-acc-guest]'), me = $('[data-acc-me]'), off = $('[data-acc-off]');
const tabs = [...dlg.querySelectorAll('[role=tab]')];
const forms = { in: $('[data-form=in]'), up: $('[data-form=up]') };
const initial = n => (n || '?').trim().charAt(0).toUpperCase();
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAY = 864e5;

document.querySelectorAll('[data-open-acc]').forEach(b => b.addEventListener('click', () => dlg.showModal()));
tabs.forEach(t => t.addEventListener('click', () => {
  tabs.forEach(x => x.setAttribute('aria-selected', String(x === t)));
  forms.in.hidden = t.id !== 'tab-in'; forms.up.hidden = t.id !== 'tab-up';
}));
const say = (f, text, ok) => { const m = f.querySelector('[data-msg]'); m.textContent = text; m.className = 'acc-msg ' + (ok ? 'is-ok' : 'is-error'); };
const busy = (f, on) => f.querySelectorAll('button, input').forEach(el => { el.disabled = on; });

$('[data-copy]').addEventListener('click', async e => {
  const code = $('[data-my-code]').textContent;
  try { await navigator.clipboard.writeText(code); e.target.textContent = 'Copiado ✓'; } catch { e.target.textContent = code; }
  setTimeout(() => { e.target.textContent = 'Copiar'; }, 1500);
});

function showUser(u) {
  window.nexoraUser = u;
  guest.hidden = !!u; me.hidden = !u;
  document.querySelectorAll('[data-avatar]').forEach(a => { a.hidden = !u; a.textContent = u ? initial(u.name) : ''; });
  document.querySelectorAll('[data-acc-icon]').forEach(i => i.toggleAttribute('hidden', !!u));
  document.querySelectorAll('[data-acc-label]').forEach(l => l.textContent = u ? u.name.split(' ')[0] : 'Iniciar sesión');
  const ref = document.querySelector('#ref-code');
  if (u) {
    $('[data-avatar-big]').textContent = initial(u.name); $('[data-me-name]').textContent = u.name; $('[data-me-mail]').textContent = u.email;
    $('[data-my-code]').textContent = u.ref || '…';
    ref.textContent = u.ref ? 'Tu código: ' + u.ref : 'Tu código se está creando…';
  } else ref.textContent = 'Crea tu cuenta para tener tu código';
  document.dispatchEvent(new CustomEvent('nexora:user'));
}

// Mis suscripciones: cada producto de los pedidos confirmados, con los días que le quedan.
// Los pedidos aún sin confirmar salen como "esperando pago".
function paintSubs(orders) {
  const box = $('[data-subs]'), ico = window.nexoraIco, latest = new Map(), waiting = [];
  for (const o of orders) for (const it of o.order_items || []) {
    const pid = it.product_id || it.parts?.[0]?.id, idx = it.plans?.idx;
    const key = it.combo_id ? 'combo:' + it.combo_id : pid + ':' + idx;
    const row = { key, id: pid, combo: it.combo_id, idx, name: it.name, plan: it.plan, days: it.days || 30, price: it.unit_price, parts: it.parts };
    if (o.status === 'pendiente') { waiting.push({ row, code: o.code }); continue; }
    if (o.status !== 'confirmado') continue;
    const end = new Date(o.confirmed_at).getTime() + row.days * DAY;
    if (!latest.has(key) || latest.get(key).end < end) latest.set(key, { it: row, end });
  }
  const rows = [...latest.values()].map(r => ({ ...r, left: Math.ceil((r.end - Date.now()) / DAY) }))
    .filter(r => r.left > -15).sort((a, b) => a.left - b.left);
  if (!rows.length && !waiting.length) {
    box.innerHTML = '<p class="hint">Aún no tienes suscripciones. Las que pidas con tu sesión abierta aparecen aquí cuando confirmemos tu pago.</p>';
    return;
  }
  box.innerHTML = waiting.map(({ row, code }) => `<div class="subx">${ico ? ico(row.id, 52) : ''}<div><b>${esc(row.name)}</b>
      <small>${esc(row.plan)} · pedido ${esc(code)} esperando pago</small></div></div>`).join('') +
    rows.map(({ it, left }, i) => {
      const warn = left <= 3, total = it.days;
      const txt = left < 0 ? `venció hace ${-left} día${left === -1 ? '' : 's'}` : left === 0 ? 'vence hoy' : warn ? `vence en ${left} día${left === 1 ? '' : 's'}` : `le quedan ${left} días`;
      return `<div class="subx${warn ? ' warn' : ''}">${ico ? ico(it.id, 52) : ''}<div><b>${esc(it.name)}</b><small>${esc(it.plan)} · ${txt}</small>
        <div class="bar2"><i style="width:${Math.max(0, Math.min(100, left / total * 100))}%;--c:${warn ? '#ffb020' : '#2bd47a'}"></i></div></div>
        <button class="btn ${warn ? 'btn--p' : 'btn--g'}" type="button" data-renew="${i}">Renovar</button></div>`;
    }).join('');
  box.onclick = async e => {
    const b = e.target.closest('[data-renew]'); if (!b) return;
    const { it } = rows[+b.dataset.renew];
    document.dispatchEvent(new CustomEvent('nexora:renew', { detail: [renewRow(it, await catalog)] }));
  };
}
// al renovar se usa el precio de hoy, no el de la compra anterior
function renewRow(it, { SERVICES, COMBOS }) {
  if (it.combo) {
    const c = COMBOS.find(x => x.id === it.combo);
    return { key: it.key, it: { c: it.combo }, id: it.id, name: it.name, plan: it.plan, price: c ? c.price : it.price, days: 30, parts: it.parts };
  }
  const p = SERVICES.find(s => s.id === it.id)?.plans.find(x => x[3] === it.idx);
  return { key: it.key, it: { p: it.id, i: it.idx }, id: it.id, name: it.name, plan: it.plan, price: p ? p[2] : it.price, days: it.days };
}

if (!hasBackend) {
  off.hidden = false;
  dlg.querySelectorAll('.acc-form input, .acc-form button').forEach(el => el.disabled = true);
} else {
  start().catch(err => {
    console.error(err); off.hidden = false;
    off.textContent = 'No pudimos conectar las cuentas ahora mismo. Puedes pedir sin cuenta por WhatsApp.';
  });
}

async function start() {
  const db = await sb();
  const ERR = [
    [/invalid login credentials/i, 'Correo o contraseña incorrectos.'],
    [/email not confirmed/i, 'Primero confirma tu correo: te enviamos un enlace al crear la cuenta.'],
    [/already registered|already exists/i, 'Ya existe una cuenta con ese correo. Inicia sesión.'],
    [/password should be|weak/i, 'La contraseña debe tener al menos 6 caracteres.'],
    [/invalid.*email|unable to validate email/i, 'Revisa el correo.'],
    [/rate limit|too many|security purposes/i, 'Demasiados intentos. Espera unos minutos e intenta de nuevo.'],
    [/fetch|network/i, 'Sin conexión. Intenta de nuevo.'],
  ];
  const why = e => (ERR.find(([r]) => r.test(e?.message || '')) || [0, 'Algo salió mal. Intenta de nuevo.'])[1];

  forms.in.addEventListener('submit', async e => {
    e.preventDefault(); const d = new FormData(forms.in);
    busy(forms.in, true);
    const { error } = await db.auth.signInWithPassword({ email: d.get('email').trim(), password: d.get('password') });
    busy(forms.in, false);
    if (error) return say(forms.in, why(error));
    forms.in.reset(); say(forms.in, '', true);
  });
  forms.up.addEventListener('submit', async e => {
    e.preventDefault(); const d = new FormData(forms.up); const name = d.get('name').trim();
    if (!name) return say(forms.up, 'Escribe tu nombre.');
    busy(forms.up, true);
    const { data, error } = await db.auth.signUp({
      email: d.get('email').trim(), password: d.get('password'),
      options: { data: { name, phone: d.get('phone').trim() }, emailRedirectTo: location.origin + location.pathname },
    });
    busy(forms.up, false);
    if (error) return say(forms.up, why(error));
    // Supabase responde sin error aunque el correo ya exista (para no revelar cuentas): identities vacío = ya registrada
    if (data.user && !data.user.identities?.length) return say(forms.up, 'Ya existe una cuenta con ese correo. Inicia sesión.');
    forms.up.reset();
    if (!data.session) say(forms.up, 'Listo. Te enviamos un correo: abre el enlace para activar tu cuenta y luego inicia sesión.', true);
  });
  $('[data-reset]').addEventListener('click', async () => {
    const mail = forms.in.email.value.trim();
    if (!mail) return say(forms.in, 'Escribe tu correo y vuelve a pulsar.');
    const { error } = await db.auth.resetPasswordForEmail(mail, { redirectTo: location.origin + location.pathname });
    say(forms.in, error ? why(error) : 'Si hay una cuenta con ese correo, te llegará un enlace para cambiar la contraseña.', !error);
  });
  $('[data-logout]').addEventListener('click', () => db.auth.signOut());

  async function loadOrders() {
    const { data, error } = await db.from('orders')
      .select('code,status,created_at,confirmed_at,order_items(product_id,combo_id,name,plan,days,unit_price,parts,plans(idx))')
      .order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    paintSubs(data);
  }
  let current = null;
  async function onUser(user) {
    if (!user) { current = null; return showUser(null); }
    if (current === user.id) return;
    current = user.id;
    const base = { uid: user.id, name: user.user_metadata?.name || user.email.split('@')[0], email: user.email };
    showUser(base);
    const { data: p } = await db.from('profiles').select('name,ref_code,role').eq('id', user.id).maybeSingle();
    if (p) showUser({ ...base, name: p.name || base.name, ref: p.ref_code, role: p.role });
    loadOrders().catch(console.error);
  }
  db.auth.onAuthStateChange((event, session) => {
    // el usuario volvió desde el correo de "cambiar contraseña"
    if (event === 'PASSWORD_RECOVERY') setTimeout(() => newPassword(db), 0);
    setTimeout(() => onUser(session?.user || null), 0);   // fuera del callback, como pide supabase-js
  });
  document.addEventListener('nexora:orders-changed', () => { if (current) loadOrders().catch(console.error); });
}

function newPassword(db) {
  dlg.showModal();
  const box = document.createElement('form');
  box.className = 'acc-form'; box.noValidate = true;
  box.innerHTML = `<div class="field"><label for="np">Escribe tu nueva contraseña</label><input id="np" name="password" type="password" autocomplete="new-password" minlength="6" required></div>
    <p class="acc-msg" data-msg role="status"></p><button class="btn btn--p" type="submit">Guardar contraseña</button>`;
  me.before(box); guest.hidden = true; me.hidden = true;
  box.addEventListener('submit', async e => {
    e.preventDefault();
    const pass = box.password.value;
    if (pass.length < 6) return say(box, 'Mínimo 6 caracteres.');
    const { error } = await db.auth.updateUser({ password: pass });
    if (error) return say(box, 'No se pudo cambiar. Pide un enlace nuevo.');
    say(box, 'Contraseña cambiada ✓', true);
    setTimeout(() => { box.remove(); showUser(window.nexoraUser); }, 1200);
  });
}
