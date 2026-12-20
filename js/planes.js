// NEXORA · ventana que explica qué incluye cada plan (perfil, cuenta completa, calidad…).
// Se arma por palabras del nombre del plan, así sirve para planes nuevos sin tocar el código.
const OFF = 'nexora-planinfo-off';
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function explain(product, plan) {
  const p = plan.toLowerCase(), n = product.toLowerCase(), out = [];
  // tipo de acceso
  if (/completa/.test(p)) out.push(['👑', 'Cuenta completa', 'La cuenta entera es solo tuya: todos los perfiles son tuyos, les puedes cambiar el nombre y compartirla con tu familia en tu casa.']);
  else if (/gen[eé]rica/.test(p)) out.push(['👥', 'Genérica (compartida)', 'Un perfil en una cuenta compartida. Es la opción más económica. Los datos de acceso pueden cambiar durante el mes; si cambian, te avisamos y te pasamos los nuevos.']);
  else if (/original/.test(p)) out.push(['👤', 'Original (perfil propio)', 'Tu propio perfil en una cuenta que se renueva cada mes. Es más estable: nadie más usa tu perfil.']);
  else if (/internacional/.test(p)) out.push(['🌎', 'Internacional', 'Un perfil en una cuenta de otro país. Funciona fuera de Colombia; el catálogo puede variar un poco según el país.']);
  else if (/en tu correo/.test(p)) out.push(['📧', 'En tu correo', 'Se activa en tu propio correo o cuenta: tú tienes el control y no compartes tus datos con nadie.']);
  else if (/asignada/.test(p)) out.push(['🔑', 'Cuenta asignada', 'Te entregamos una cuenta lista para usar, con correo y clave que te damos nosotros.']);
  else if (/pantalla/.test(p)) out.push(['👤', 'Pantalla (un perfil)', 'Un perfil para ti dentro de una cuenta compartida. Cada perfil es para una persona.']);
  if (/internacional/.test(p) && !/^pantalla internacional$/.test(p)) out.push(['🌎', 'Internacional', 'Cuenta de otro país: funciona fuera de Colombia.']);
  if (/renovable/.test(p)) out.push(['🔄', 'Renovable', 'El plan se renueva automáticamente, para que no pierdas tu perfil al terminar el mes.']);
  // calidad
  if (/est[aá]ndar/.test(p)) out.push(['📺', 'Calidad estándar', 'Full HD (1080p). Se ve perfecto en el celular, la tablet o una tele normal.']);
  if (/premium/.test(p) && /disney/.test(n)) out.push(['🎬', 'Calidad premium', 'Hasta 4K con HDR y sonido Dolby Atmos. Solo se nota si tienes una tele 4K y buen internet.']);
  if (/platino/.test(p)) out.push(['🎬', 'Calidad platino', 'Hasta 4K y mejor sonido. Solo se nota si tienes una tele 4K y buen internet.']);
  // planes de una sola opción (música, apps, juegos)
  if (/^(premium|plus|pro|super)$/.test(p) && !/disney/.test(n)) out.push(['⭐', `${product}`, 'El plan pago de la app: todas sus funciones, sin anuncios.']);
  if (/^ultimate$/.test(p)) out.push(['🎮', 'Ultimate', 'El plan más completo de Game Pass, con más juegos y beneficios que el Premium.']);
  if (/con win/.test(p)) out.push(['⚽', 'Con Win', 'Incluye Win Sports+, con los partidos del fútbol colombiano.']);
  if (/sin win/.test(p)) out.push(['📡', 'Sin Win', 'Los canales de DirecTV Go sin Win Sports+.']);
  if (!out.length) out.push(['ℹ️', plan, 'Escríbenos por WhatsApp y te contamos todo lo que incluye este plan.']);
  return out;
}

// muestra la ventana; auto = true cuando sale sola al elegir (respeta "no volver a mostrar")
export function showPlanInfo(product, plan, duration = '', auto = false) {
  if (auto) { try { if (localStorage.getItem(OFF)) return; } catch {} }
  document.getElementById('plan-info')?.remove();
  const d = document.createElement('dialog');
  d.className = 'welcome'; d.id = 'plan-info'; d.setAttribute('aria-labelledby', 'plan-info-h');
  d.innerHTML = `<div class="wl-in" style="text-align:left;gap:12px">
    <h2 id="plan-info-h" style="text-align:center">${esc(product)} · ${esc(plan)}</h2>
    ${duration ? `<p class="hint" style="text-align:center;margin:-6px 0 0">Duración: ${esc(duration)}</p>` : ''}
    <div style="display:grid;gap:10px">${explain(product, plan).map(([i, t, x]) => `<div style="display:grid;grid-template-columns:28px 1fr;gap:10px;align-items:start">
      <span aria-hidden="true" style="font-size:22px;line-height:1.2">${i}</span><div><b>${esc(t)}</b><p style="margin:2px 0 0;color:#c9d0db;font-size:14.5px">${esc(x)}</p></div></div>`).join('')}</div>
    <p class="hint" style="margin:0">🛡️ Garantía durante todo el plan: si deja de funcionar, te lo reponemos.</p>
    <button class="btn btn--p" type="button" data-ok>Entendido</button>
    ${auto ? '<label class="hint" style="display:flex;gap:8px;align-items:center;justify-content:center"><input type="checkbox" data-off> No mostrar esto al elegir un plan</label>' : ''}
  </div>`;
  document.body.append(d);
  d.querySelector('[data-ok]').addEventListener('click', () => d.close());
  d.querySelector('[data-off]')?.addEventListener('change', e => { try { e.target.checked ? localStorage.setItem(OFF, '1') : localStorage.removeItem(OFF); } catch {} });
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  d.showModal();
}
