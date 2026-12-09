/* Service worker: o app abre sem internet. Com internet, busca a versão mais nova primeiro. */
const V = "minha-garagem-v63";
const ARQUIVOS = ["./", "index.html", "style.css?v=61", "core.js?v=61", "store.js?v=61", "ui.js?v=61", "fotos.js?v=61", "telas.js?v=61", "forms.js?v=61", "main.js?v=61",
  "motos.json", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png",
  "imagens/honda/bros150.webp",
  "imagens/honda/bros160.webp",
  "imagens/honda/cg125.jpg",
  "imagens/honda/cg150.jpg",
  "imagens/honda/cg160.jpg",
  "imagens/honda/sahara300.webp",
  "imagens/honda/xre190.jpg",
  "imagens/honda/xre300.jpg",
  "imagens/honda/cb300f.webp",
  "imagens/honda/cb500x.webp",
  "imagens/honda/nx500.webp",
  "imagens/honda/cb650r.jpg",
  "imagens/honda/pcx.webp",
  "imagens/honda/biz125.webp",
  "imagens/honda/tornado300.jpg",
  "imagens/yamaha/lander250.webp",
  "imagens/yamaha/tenere250.webp",
  "imagens/yamaha/tenere660.webp",
  "imagens/yamaha/tenere700.webp",
  "imagens/yamaha/r3.webp",
  "imagens/yamaha/r15.webp",
  "imagens/yamaha/r6.webp",
  "imagens/yamaha/r1.webp",
  "imagens/yamaha/mt03.webp",
  "imagens/yamaha/mt07.jpg",
  "imagens/yamaha/mt09.webp",
  "imagens/yamaha/fazer250.webp",
  "imagens/yamaha/fz25.webp",
  "imagens/yamaha/fz15.webp",
  "imagens/yamaha/factor150.jpg",
  "imagens/yamaha/crosser150.webp",
  "imagens/yamaha/nmax.webp",
  "imagens/yamaha/xmax.webp"];

self.addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("minha-garagem-") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return;
  e.respondWith(
    fetch(r).then(async res => { if (res.ok) { const c = await caches.open(V); c.put(r, res.clone()); } return res; })
      .catch(async () => (await caches.match(r, { ignoreSearch: false })) || (await caches.match(r, { ignoreSearch: true })) || (r.mode === "navigate" ? await caches.match("index.html") : Response.error()))
  );
});
