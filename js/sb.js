// Cliente único de Supabase para toda la página (cuentas, pedidos, paneles)
import config from '../supabase-config.js';
let client;
export function sb() {
  if (!config) return Promise.reject(new Error('sin-config'));
  return client ||= import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm')
    .then(({ createClient }) => createClient(config.url, config.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }));
}
export const hasBackend = !!config;
