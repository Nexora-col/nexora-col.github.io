// NEXORA · catálogo: precios y planes desde la base de datos (lo que cambies en el panel se ve aquí).
// Si la base de datos no responde a tiempo, se usa la copia de js/data.js para que la tienda nunca quede en blanco.
import { SERVICES as LOCAL, COMBOS as LOCAL_COMBOS } from './data.js';
import config from '../supabase-config.js';

const TIMEOUT = 3500;
async function get(path) {
  const r = await fetch(`${config.url}/rest/v1/${path}`, { headers: { apikey: config.key } });
  if (!r.ok) throw new Error('catálogo ' + r.status);
  return r.json();
}
async function fromDb() {
  const [prods, combos] = await Promise.all([
    get('products?select=id,name,cat,icon,brand,note,sort,plans(idx,name,duration,price,active)&active=eq.true&order=sort&plans.order=idx'),
    get('combos?select=id,name,note,price,glow,best,sort,combo_items(product_id,plan_idx)&active=eq.true&order=sort'),
  ]);
  const local = new Map(LOCAL.map(s => [s.id, s]));
  // cada plan es [nombre, duración, precio, idx]: el idx es su identidad en la base de datos
  const SERVICES = prods.map(p => ({ ...(local.get(p.id) || {}), id: p.id, name: p.name, cat: p.cat, icon: p.icon || undefined, brand: p.brand, note: p.note,
    plans: p.plans.filter(x => x.active).map(x => [x.name, x.duration, x.price, x.idx]) })).filter(s => s.plans.length);
  const byId = new Map(SERVICES.map(s => [s.id, s]));
  const localC = new Map(LOCAL_COMBOS.map(c => [c.id, c]));
  const COMBOS = combos.map(c => {
    const order = (localC.get(c.id)?.items || []).map(([id]) => id);
    const rank = id => (order.indexOf(id) + 1 || 99);
    const items = [...c.combo_items].sort((a, b) => rank(a.product_id) - rank(b.product_id))
      .map(i => [i.product_id, byId.get(i.product_id)?.plans.findIndex(p => p[3] === i.plan_idx) ?? -1]);
    return { id: c.id, name: c.name, note: c.note, price: c.price, glow: c.glow, best: c.best, items };
  }).filter(c => c.items.length && c.items.every(([id, k]) => k >= 0));   // combo con un plan apagado: no se ofrece
  return { SERVICES, COMBOS, source: 'db' };
}
const local = () => ({ SERVICES: LOCAL.map(s => ({ ...s, plans: s.plans.map((p, i) => [...p, i]) })), COMBOS: LOCAL_COMBOS, source: 'local' });

export const catalog = (config ? Promise.race([fromDb(), new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), TIMEOUT))]) : Promise.reject(new Error('sin-config')))
  .catch(e => { console.warn('Catálogo local (sin base de datos):', e.message); return local(); });
