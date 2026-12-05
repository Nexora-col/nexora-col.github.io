// NEXORA — cuentas con Firebase Auth (correo y contraseña) y pedidos en Firestore: users/{uid}/orders
import config from './firebase-config.js';
const V = '10.12.2';
const dlg = document.querySelector('#cuenta');
const $ = s => dlg.querySelector(s);
const guest = $('[data-acc-guest]'), me = $('[data-acc-me]'), off = $('[data-acc-off]');
const tabs = [...dlg.querySelectorAll('[role=tab]')];
const forms = { in: $('[data-form=in]'), up: $('[data-form=up]') };
const fmt = n => '$' + n.toLocaleString('es-CO');
const initial = n => (n || '?').trim().charAt(0).toUpperCase();

document.querySelectorAll('[data-open-acc]').forEach(b => b.addEventListener('click', () => dlg.showModal()));
$('[data-close]').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
tabs.forEach(t => t.addEventListener('click', () => {
  tabs.forEach(x => x.setAttribute('aria-selected', String(x === t)));
  forms.in.hidden = t.id !== 'tab-in'; forms.up.hidden = t.id !== 'tab-up';
}));
const say = (f, text, ok) => { const m = f.querySelector('[data-msg]'); m.textContent = text; m.className = 'acc-msg ' + (ok ? 'is-ok' : 'is-error'); };

function showUser(u) {
  window.nexoraUser = u;
  guest.hidden = !!u; me.hidden = !u;
  document.querySelectorAll('[data-avatar]').forEach(a => { a.hidden = !u; a.textContent = u ? initial(u.name) : ''; });
  document.querySelectorAll('[data-acc-icon]').forEach(i => i.toggleAttribute('hidden', !!u));
  document.querySelectorAll('[data-acc-label]').forEach(l => l.textContent = u ? u.name.split(' ')[0] : 'Iniciar sesión');
  if (u) { $('[data-avatar-big]').textContent = initial(u.name); $('[data-me-name]').textContent = u.name; $('[data-me-mail]').textContent = u.email; }
  document.dispatchEvent(new CustomEvent('nexora:user'));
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
    const ul = $('[data-orders]');
    const q = F.query(F.collection(db, 'users', uid, 'orders'), F.orderBy('at', 'desc'), F.limit(20));
    const snap = await F.getDocs(q);
    if (snap.empty) return;
    ul.innerHTML = snap.docs.map(doc => {
      const o = doc.data(), when = o.at?.toDate?.().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) || '';
      const li = document.createElement('li');
      li.innerHTML = `<time></time><b></b><span></span>`;
      li.querySelector('time').textContent = when; li.querySelector('b').textContent = fmt(o.total);
      li.querySelector('span').textContent = o.items.map(i => `${i.qty} × ${i.name}`).join(', ');
      return li.outerHTML;
    }).join('');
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
