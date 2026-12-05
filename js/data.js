// Catálogo de NEXORA: precios y planes. Para cambiar un precio, edita el número del plan.
export const SERVICES = [
  { id: 'netflix', name: 'Netflix', cat: 'streaming', icon: 'netflix', brand: '#e50914', note: 'Series, películas, documentales y anime.', plans: [ ['Pantalla genérica', '1 mes (30 días)', 7500], ['Pantalla original', '27 días', 11500], ['Pantalla original renovable', '1 mes (30 días)', 12500], ['Pantalla original', '33 días', 14000], ['Pantalla internacional', '1 mes (30 días)', 11500], ['Cuenta completa', '1 mes (30 días)', 53000] ] },
  { id: 'prime', name: 'Prime Video', cat: 'streaming', icon: 'prime', brand: '#1f9fe0', note: 'Películas, series originales y deportes de Amazon.', plans: [ ['Pantalla', '1 mes (30 días)', 3500], ['Cuenta completa', '1 mes (30 días)', 10500] ] },
  { id: 'disney', name: 'Disney+', cat: 'streaming', brand: '#2a5bd7', note: 'Disney, Pixar, Marvel, Star Wars y National Geographic.', plans: [ ['Estándar genérica', '1 mes (30 días)', 4000], ['Estándar original', '1 mes (30 días)', 5000], ['Premium genérica', '1 mes (30 días)', 5500], ['Premium original', '1 mes (30 días)', 10000], ['Completa estándar', '1 mes (30 días)', 19500], ['Completa premium', '1 mes (30 días)', 36000] ] },
  { id: 'hbo', name: 'HBO Max', cat: 'streaming', icon: 'hbo', brand: '#3b6cf0', note: 'Series de HBO, Warner Bros. y DC.', plans: [ ['Pantalla estándar', '1 mes (30 días)', 3500], ['Pantalla platino', '1 mes (30 días)', 4500], ['Completa estándar', '1 mes (30 días)', 8500], ['Completa platino', '1 mes (30 días)', 12000] ] },
  { id: 'paramount', name: 'Paramount+', cat: 'streaming', icon: 'paramount', brand: '#0064ff', note: 'Series y películas de Paramount, CBS y Nickelodeon.', plans: [ ['Pantalla', '1 mes (30 días)', 3500], ['Cuenta completa', '1 mes (30 días)', 9500] ] },
  { id: 'vix', short: 'ViX', name: 'ViX', cat: 'streaming', brand: '#ff5a00', note: 'Novelas, series y fútbol en español.', plans: [ ['Pantalla', '1 mes (30 días)', 3000], ['Cuenta completa', '1 mes (30 días)', 8000] ] },
  { id: 'crunchyroll', name: 'Crunchyroll', cat: 'streaming', icon: 'crunchyroll', brand: '#ff5e00', note: 'Anime con episodios nuevos cada semana.', plans: [ ['Pantalla', '1 mes (30 días)', 3000], ['Cuenta completa', '1 mes (30 días)', 9500] ] },
  { id: 'appletv', name: 'Apple TV+', cat: 'streaming', icon: 'appletv', brand: '#9aa3b2', note: 'Series y películas originales de Apple.', plans: [ ['Pantalla', '1 mes (30 días)', 5000], ['Pantalla', '3 meses (90 días)', 13000], ['Cuenta completa', '1 mes (30 días)', 12000] ] },
  { id: 'plex', name: 'Plex', cat: 'streaming', icon: 'plex', brand: '#ebaf00', note: 'Biblioteca de películas y series para ver en cualquier equipo.', plans: [ ['Pantalla', '1 mes (30 días)', 3000], ['Cuenta completa', '1 mes (30 días)', 8500] ] },
  { id: 'jellyfin', name: 'Jellyfin', cat: 'streaming', icon: 'jellyfin', brand: '#00a4dc', note: 'Servidor de películas y series con acceso por pantalla.', plans: [ ['Pantalla', '1 mes (30 días)', 7500] ] },
  { id: 'universal', name: 'Universal+', cat: 'streaming', brand: '#2f8cff', note: 'Series y canales de NBCUniversal.', plans: [ ['Pantalla', '1 mes (30 días)', 6500] ] },
  { id: 'mubi', name: 'Mubi', cat: 'streaming', icon: 'mubi', brand: '#c9ced8', note: 'Cine de autor elegido a mano.', plans: [ ['Pantalla', '1 mes (30 días)', 6500] ] },

  { id: 'win', short: 'WIN+', name: 'Win Sports+', cat: 'tv', brand: '#e3262f', note: 'La Liga BetPlay y el fútbol colombiano en vivo.', plans: [ ['Pantalla', '1 mes (30 días)', 21000] ] },
  { id: 'claro', short: 'Claro', name: 'Claro Video + Win', cat: 'tv', brand: '#ef3829', note: 'Claro Video con el paquete de Win Sports+.', plans: [ ['Pantalla', '1 mes (30 días)', 22500] ] },
  { id: 'directv', short: 'DIRECTV', name: 'DirecTV Go', cat: 'tv', brand: '#16a4e3', note: 'Canales en vivo, con o sin Win Sports+.', plans: [ ['Sin Win', '1 mes (30 días)', 19500], ['Con Win', '1 mes (30 días)', 30000] ] },
  { id: 'telelatino', name: 'Telelatino', cat: 'tv', brand: '#e11d48', note: 'Canales de televisión en vivo.', plans: [ ['Pantalla', '1 mes (30 días)', 8000], ['Cuenta completa', '1 mes (30 días)', 19500] ] },
  { id: 'iptv', name: 'IPTV', cat: 'tv', brand: '#22c7e6', note: 'Canales en vivo en el televisor o el celular.', plans: [ ['Pantalla', '1 mes (30 días)', 5000], ['Pantalla', '3 meses (90 días)', 12000], ['Pantalla', '6 meses (180 días)', 19500], ['Pantalla', '1 año (12 meses)', 30000], ['Cuenta completa', '1 mes (30 días)', 9500] ] },
  { id: 'flujo', short: 'FLUJO', name: 'Flujo TV', cat: 'tv', brand: '#f97316', note: 'Canales en vivo y películas (Magis TV).', plans: [ ['Pantalla', '1 mes (30 días)', 8000], ['Cuenta completa', '1 mes (30 días)', 19500] ] },

  { id: 'spotify', name: 'Spotify Premium', cat: 'musica', icon: 'spotify', brand: '#1ed760', note: 'Música sin anuncios y descargas sin conexión.', plans: [ ['Premium', '1 mes (30 días)', 8000], ['Premium', '2 meses (60 días)', 14500], ['Premium', '3 meses (90 días)', 19500] ] },
  { id: 'youtube', name: 'YouTube Premium', cat: 'musica', icon: 'youtube', brand: '#ff2020', note: 'YouTube sin anuncios y YouTube Music.', plans: [ ['En tu correo', '1 mes (30 días)', 8000], ['Cuenta asignada', '1 mes (30 días)', 10500], ['Cuenta asignada', '2 meses (60 días)', 17000] ] },
  { id: 'deezer', name: 'Deezer', cat: 'musica', icon: 'deezer', brand: '#a238ff', note: 'Música y podcasts sin anuncios.', plans: [ ['Premium', '1 mes (30 días)', 4500] ] },
  { id: 'tidal', name: 'Tidal', cat: 'musica', icon: 'tidal', brand: '#c9ced8', note: 'Música en alta fidelidad.', plans: [ ['Premium', '1 mes (30 días)', 4500] ] },

  { id: 'canva', name: 'Canva Pro', cat: 'trabajo', icon: 'canva', brand: '#00c4cc', note: 'Plantillas, fotos y quitar fondos, en tu propio correo.', plans: [ ['En tu correo', '1 mes (30 días)', 4500], ['En tu correo', '6 meses (180 días)', 10500], ['En tu correo', '1 año (12 meses)', 14500] ] },
  { id: 'capcut', short: 'CapCut', name: 'CapCut Pro', cat: 'trabajo', brand: '#d7dbe2', note: 'Edición de video con efectos y sin marca de agua.', plans: [ ['Pro', '1 mes (30 días)', 14000] ] },
  { id: 'office', name: 'Microsoft 365', cat: 'trabajo', icon: 'office', brand: '#2b88d8', note: 'Word, Excel, PowerPoint y 1 TB en OneDrive.', plans: [ ['En tu correo', '1 año (12 meses)', 22500], ['Cuenta completa', '1 año (12 meses)', 42000] ] },

  { id: 'chatgpt', name: 'ChatGPT Plus', cat: 'aprende', icon: 'chatgpt', brand: '#10a37f', note: 'Los modelos más nuevos de OpenAI, con más mensajes.', plans: [ ['Plus', '1 mes (30 días)', 16000] ] },
  { id: 'duolingo', name: 'Duolingo Super', cat: 'aprende', icon: 'duolingo', brand: '#58cc02', note: 'Idiomas sin anuncios y con vidas ilimitadas.', plans: [ ['Super', '1 mes (30 días)', 5500] ] },

  { id: 'gamepass', name: 'Xbox Game Pass', cat: 'juegos', icon: 'gamepass', brand: '#1f9d2f', note: 'Cientos de juegos para Xbox y PC.', plans: [ ['Premium', '1 mes (30 días)', 44000], ['Ultimate', '1 mes (30 días)', 56000] ] },
];

// Cómo se ve cada logo en su cuadro: [fondo, modo (m = logo tal cual, w = logo en blanco, f = ocupa todo el cuadro), tamaño]
export const TILES = {netflix:['#000','m',.6],prime:['linear-gradient(160deg,#0b2236,#00050d)','m',.8],disney:['linear-gradient(160deg,#0a3a8a,#061450 55%,#03092c)','m',.82],
hbo:['linear-gradient(160deg,#2b2bff,#0a0a6b)','w',.66],paramount:['linear-gradient(160deg,#1a73ff,#0040c8)','w',.62],vix:['linear-gradient(160deg,#ff7a1a,#ff3d00)','w',.72],
crunchyroll:['linear-gradient(160deg,#ff8a3d,#f45d00)','w',.62],appletv:['linear-gradient(160deg,#2a2a2e,#000)','w',.62],plex:['#1f1f1f','f',1],jellyfin:['linear-gradient(160deg,#1b1640,#0b0b1e)','m',.62],
universal:['linear-gradient(160deg,#1747c9,#081a4d)','m',.82],mubi:['linear-gradient(160deg,#1a1a1a,#000)','w',.56],win:['linear-gradient(160deg,#1c1c1c,#050505)','m',.82],claro:['#fff','m',.74],
directv:['linear-gradient(160deg,#21b5ff,#0046be)','w',.58],telelatino:['linear-gradient(160deg,#ff3b6b,#8a1a8f)','m',.64],iptv:['linear-gradient(160deg,#8b5cf6,#2563eb)','m',.62],flujo:['linear-gradient(160deg,#22d3ee,#0e7490)','m',.6],
spotify:['linear-gradient(160deg,#1e1e1e,#000)','m',.64],youtube:['#fff','m',.66],deezer:['linear-gradient(160deg,#1a1524,#000)','m',.62],tidal:['linear-gradient(160deg,#1c1c1c,#000)','w',.56],
canva:['linear-gradient(160deg,#00c4cc,#7d2ae8)','m',.8],capcut:['linear-gradient(160deg,#1a1a1a,#000)','w',.6],office:['#fff','m',.66],chatgpt:['#74aa9c','f',1],duolingo:['#58cc02','f',1],gamepass:['#107c10','f',1],
whatsapp:['#fff','m',.8],nequi:['#200020','m',.7]};

// Combos: items = [plataforma, número del plan (0 = el primero)]
export const COMBOS = [
  { id: 'pelis-musica', name: 'Pelis + Música', note: 'Lo que más se pide, junto.', price: 18500, glow: '#e50914', items: [['netflix', 2], ['spotify', 0]] },
  { id: 'familiar', name: 'Pack familiar', note: 'Series y películas para toda la casa.', price: 20000, glow: '#ff3d9a', best: true, items: [['netflix', 2], ['disney', 1], ['hbo', 1]] },
  { id: 'estudio', name: 'Estudio y trabajo', note: 'Para clases, diseño y oficina.', price: 18500, glow: '#10a37f', items: [['chatgpt', 0], ['canva', 0]] },
];
// La más vendida (sale con la etiqueta "Más pedido")
export const TOP = 'netflix';
