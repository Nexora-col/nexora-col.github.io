// NEXORA · utilidades comunes de los paneles: sesión, encabezado, mensajes y formato
import { sb } from './sb.js';

export const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = n => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n || 0)).toLocaleString('es-CO');
export const fecha = d => d ? new Date(d).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
export const STATUS = {
  pendiente: 'Pendiente', activo: 'Activo', suspendido: 'Suspendido', rechazado: 'Rechazado',
  confirmado: 'Confirmado', cancelado: 'Cancelado', reembolsado: 'Reembolsado',
  aprobada: 'Aprobada', disponible: 'Disponible para pago', pagada: 'Pagada', cancelada: 'Cancelada',
  solicitado: 'Solicitado', aprobado: 'Aprobado', pagado: 'Pagado', entregado: 'Entregado', por_pagar: 'Por pagar',
};
export const pill = s => `<span class="status st-${esc(s)}">${esc(STATUS[s] || s)}</span>`;
export const METHOD = { nequi: 'Nequi', daviplata: 'Daviplata', transferencia: 'Transferencia bancaria' };

// Traduce los errores del servidor a mensajes claros (los de nuestras funciones ya vienen en español)
export function why(e) {
  const m = e?.message || String(e || '');
  if (/invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
  if (/already registered|already exists/i.test(m)) return 'Ya existe una cuenta con ese correo. Inicia sesión.';
  if (/password should be|weak/i.test(m)) return 'La contraseña debe tener al menos 6 caracteres.';
  if (/rate limit|too many|security purposes/i.test(m)) return 'Demasiados intentos. Espera unos minutos.';
  if (/fetch|network/i.test(m)) return 'Sin conexión. Intenta de nuevo.';
  if (/permission denied|42501/i.test(m)) return 'No tienes permiso para hacer esto.';
  if (/violates check constraint/i.test(m)) return 'Revisa los datos: alguno no tiene el formato correcto.';
  return m.length < 160 ? m : 'Algo salió mal. Intenta de nuevo.';
}
export function say(el, text, ok) { el.textContent = text; el.className = 'acc-msg ' + (ok ? 'is-ok' : 'is-error'); }

// Encabezado con la cuenta y botón de salir
export function header(user, profile, db) {
  const who = document.querySelector('[data-who]');
  who.innerHTML = user ? `<span class="who"><b>${esc(profile?.name || user.email)}</b>${esc(user.email)}</span>
    <button class="btn btn--g out" type="button">Salir</button>` : '';
  who.querySelector('.out')?.addEventListener('click', async () => { await db.auth.signOut(); location.reload(); });
}

// Pide iniciar sesión (y opcionalmente crear cuenta). Resuelve con { db, user, profile } cuando hay sesión.
export async function gate(root, { signup = false, title = 'Inicia sesión', text = '' } = {}) {
  const db = await sb();
  const { data: { session } } = await db.auth.getSession();
  if (session) return withProfile(db, session.user);
  root.innerHTML = `<section class="card2 gate">
    <h2>${esc(title)}</h2>${text ? `<p class="pn-sub">${text}</p>` : ''}
    ${signup ? `<div class="acc-tabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-t="in">Iniciar sesión</button><button type="button" role="tab" aria-selected="false" data-t="up">Crear cuenta</button></div>` : ''}
    <form class="acc-form" data-f novalidate>
      <div class="field" data-up hidden><label for="g-name">Nombre completo</label><input id="g-name" name="name" autocomplete="name" maxlength="80"></div>
      <div class="field"><label for="g-mail">Correo</label><input id="g-mail" name="email" type="email" autocomplete="email" required></div>
      <div class="field"><label for="g-pass">Contraseña</label><input id="g-pass" name="password" type="password" autocomplete="current-password" minlength="6" required></div>
      <p class="acc-msg" data-msg role="status"></p>
      <button class="btn btn--p" type="submit">Entrar</button>
      <button class="linkish" type="button" data-reset>Olvidé mi contraseña</button>
    </form></section>`;
  const f = root.querySelector('[data-f]'), msg = f.querySelector('[data-msg]'), sub = f.querySelector('[type=submit]');
  let mode = 'in';
  root.querySelectorAll('[data-t]').forEach(t => t.addEventListener('click', () => {
    mode = t.dataset.t;
    root.querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-selected', String(x === t)));
    f.querySelector('[data-up]').hidden = mode !== 'up'; sub.textContent = mode === 'up' ? 'Crear cuenta' : 'Entrar';
    f.password.autocomplete = mode === 'up' ? 'new-password' : 'current-password'; say(msg, '');
  }));
  f.querySelector('[data-reset]').addEventListener('click', async () => {
    const mail = f.email.value.trim(); if (!mail) return say(msg, 'Escribe tu correo y vuelve a pulsar.');
    const { error } = await db.auth.resetPasswordForEmail(mail, { redirectTo: location.origin + '/' });
    say(msg, error ? why(error) : 'Si hay una cuenta con ese correo, te llegará un enlace para cambiar la contraseña.', !error);
  });
  return new Promise(resolve => {
    f.addEventListener('submit', async e => {
      e.preventDefault(); const email = f.email.value.trim(), password = f.password.value, name = f.name.value.trim();
      if (mode === 'up' && name.length < 2) return say(msg, 'Escribe tu nombre completo.');
      if (password.length < 6) return say(msg, 'La contraseña debe tener al menos 6 caracteres.');
      sub.disabled = true;
      const r = mode === 'up'
        ? await db.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: location.href } })
        : await db.auth.signInWithPassword({ email, password });
      sub.disabled = false;
      if (r.error) return say(msg, why(r.error));
      if (mode === 'up' && r.data.user && !r.data.user.identities?.length) return say(msg, 'Ya existe una cuenta con ese correo. Inicia sesión.');
      if (!r.data.session) return say(msg, 'Te enviamos un correo para activar tu cuenta. Ábrelo y luego inicia sesión.', true);
      resolve(withProfile(db, r.data.session.user));
    });
  });
}
async function withProfile(db, user) {
  const { data: profile } = await db.from('profiles').select('name,role,ref_code,phone').eq('id', user.id).maybeSingle();
  header(user, profile, db);
  return { db, user, profile };
}
