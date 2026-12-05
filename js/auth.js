// NEXORA · cuentas (Firebase Auth), pedidos (Firestore users/{uid}/orders), código de referido y "Mis suscripciones"
import config from '../firebase-config.js';
const V = '10.12.2';
const dlg = document.querySelector('#cuenta');
const $ = s => dlg.querySelector(s);
const guest = $('[data-acc-guest]'), me = $('[data-acc-me]'), off = $('[data-acc-off]');
const tabs = [...dlg.querySelectorAll('[role=tab]')];
const forms = { in: $('[data-form=in]'), up: $('[data-form=up]') };
const initial = n => (n || '?').trim().charAt(0).toUpperCase();
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAY = 864e5;

document.querySelectorAll('[data-open-acc]').forEach(b => b.addEventListener('click', () => dlg.showModal()));
tabs.forEach(t => t.addEventListener('click', () => {
  tabs.forEach(x => x.setAttribute('aria-selected', String(x === t)));
  forms.in.hidden = t.id !== 'tab-in'; forms.up.hidden = t.id !== 'tab-up';
}));
const say = (f, text, ok) => { const m = f.querySelector('[data-msg]'); m.textContent = text; m.className = 'acc-msg ' + (ok ? 'is-ok' : 'is-error'); };

// Código de referido: NEXORA-NOMBRE + 3 caracteres del id de la cuenta
const refCode = u => 'NEXORA-' + (u.name.split(' ')[0] || 'AMIGO').normalize('NFD').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 10) + u.uid.slice(0, 3).toUpperCase();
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
    $('[data-my-code]').textContent = refCode(u);
    ref.textContent = 'Tu código: ' + refCode(u);
  } else ref.textContent = 'Crea tu cuenta para tener tu código';
  document.dispatchEvent(new CustomEvent('nexora:user'));
}

// Mis suscripciones: cada producto pedido, con los días que le quedan
function paintSubs(orders) {
  const box = $('[data-subs]'), ico = window.nexoraIco, latest = new Map();
  for (const o of orders) for (const it of o.items || []) {
    if (!it.id || !o.at) continue;
    const end = o.at.getTime() + (it.days || 30) * DAY, k = it.key || it.id;
    if (!latest.has(k) || latest.get(k).end < end) latest.set(k, { it, end });
  }
  const rows = [...latest.values()].map(r => ({ ...r, left: Math.ceil((r.end - Date.now()) / DAY) }))
    .filter(r => r.left > -15).sort((a, b) => a.left - b.left);
  if (!rows.length) return;
  box.innerHTML = rows.map(({ it, left }, i) => {
    const warn = left <= 3, total = it.days || 30;
    const txt = left < 0 ? `venció hace ${-left} día${left === -1 ? '' : 's'}` : left === 0 ? 'vence hoy' : warn ? `vence en ${left} día${left === 1 ? '' : 's'}` : `le quedan ${left} días`;
    return `<div class="subx${warn ? ' warn' : ''}">${ico ? ico(it.id, 52) : ''}<div><b>${esc(it.name)}</b><small>${esc(it.plan)} · ${txt}</small>
      <div class="bar2"><i style="width:${Math.max(0, Math.min(100, left / total * 100))}%;--c:${warn ? '#ffb020' : '#2bd47a'}"></i></div></div>
      <button class="btn ${warn ? 'btn--p' : 'btn--g'}" type="button" data-renew="${i}">Renovar</button></div>`;
  }).join('');
  box.onclick = e => {
    const b = e.target.closest('[data-renew]'); if (!b) return;
    const { it } = rows[+b.dataset.renew];
    document.dispatchEvent(new CustomEvent('nexora:renew', { detail: [{ key: it.key, id: it.id, name: it.name, plan: it.plan, price: it.price, days: it.days, parts: it.parts }] }));
  };
}

if (!config) {
  off.hidden = false;
  dlg.querySelectorAll('.acc-form input, .acc-form button').forEach(el => el.disabled = true);
} else {
  start().catch(err => { console.error(err); off.hidden = false; off.textContent = 'No pudimos conectar las cuentas ahora mismo. Puedes pedir sin cuenta por WhatsApp.'; });
}

async function start() {
  const base = `https://www.gstatic.com/firebasejs/${V}/`;
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]);
  const app = initializeApp(config);
  const auth = A.getAuth(app); auth.languageCode = 'es';
  const db = F.getFirestore(app);
  const ERR = { 'auth/invalid-credential': 'Correo o contraseña incorrectos.', 'auth/wrong-password': 'Correo o contraseña incorrectos.',
    'auth/user-not-found': 'No hay una cuenta con ese correo.', 'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Inicia sesión.',
    'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.', 'auth/invalid-email': 'Revisa el correo.',
    'auth/too-many-requests': 'Demasiados intentos. Espera un momento.', 'auth/network-request-failed': 'Sin conexión. Intenta de nuevo.' };
  const why = e => ERR[e.code] || 'Algo salió mal. Intenta de nuevo.';

  forms.in.addEventListener('submit', async e => {
    e.preventDefault(); const d = new FormData(forms.in);
    try { await A.signInWithEmailAndPassword(auth, d.get('email').trim(), d.get('password')); forms.in.reset(); say(forms.in, '', true); }
    catch (err) { say(forms.in, why(err)); }
  });
  forms.up.addEventListener('submit', async e => {
    e.preventDefault(); const d = new FormData(forms.up); const name = d.get('name').trim();
    if (!name) return say(forms.up, 'Escribe tu nombre.');
    try {
      const { user } = await A.createUserWithEmailAndPassword(auth, d.get('email').trim(), d.get('password'));
      await A.updateProfile(user, { displayName: name });
      await F.setDoc(F.doc(db, 'users', user.uid), { name, email: user.email, phone: d.get('phone').trim(), created: F.serverTimestamp() });
      forms.up.reset(); showUser({ uid: user.uid, name, email: user.email });
    } catch (err) { say(forms.up, why(err)); }
  });
  $('[data-reset]').addEventListener('click', async () => {
    const mail = forms.in.email.value.trim();
    if (!mail) return say(forms.in, 'Escribe tu correo y vuelve a pulsar.');
    try { await A.sendPasswordResetEmail(auth, mail); say(forms.in, 'Te enviamos un correo para cambiar la contraseña.', true); }
    catch (err) { say(forms.in, why(err)); }
  });
  $('[data-logout]').addEventListener('click', () => A.signOut(auth));

  async function loadOrders(uid) {
    const snap = await F.getDocs(F.query(F.collection(db, 'users', uid, 'orders'), F.orderBy('at', 'desc'), F.limit(50)));
    paintSubs(snap.docs.map(d => { const o = d.data(); return { ...o, at: o.at?.toDate?.() }; }));
  }
  A.onAuthStateChanged(auth, u => {
    if (!u) return showUser(null);
    showUser({ uid: u.uid, name: u.displayName || u.email.split('@')[0], email: u.email });
    loadOrders(u.uid).catch(console.error);
  });
  document.addEventListener('nexora:order', e => {
    const u = auth.currentUser; if (!u) return;
    F.addDoc(F.collection(db, 'users', u.uid, 'orders'), { ...e.detail, at: F.serverTimestamp() }).then(() => loadOrders(u.uid)).catch(console.error);
  });
}
