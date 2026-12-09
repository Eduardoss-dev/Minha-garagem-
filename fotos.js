/* fotos.js: a foto de cada modelo vem da Wikipédia e fica guardada no aparelho. */
(function (root) {
"use strict";
const G = root.G, S = root.Store, K = root.Core, { esc } = K;
const PREFIXO = "garagem:fotocat:", TENTAR_DEPOIS = 6 * 3600e3, MAX = 720, ESPERA = 9000;

const norm = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const slug = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const locais = {
  "honda-nxr-bros-150": "imagens/honda/bros150.webp",
  "honda-nxr-bros-160": "imagens/honda/bros160.webp",
  "honda-cg-125": "imagens/honda/cg125.jpg",
  "honda-cg-150": "imagens/honda/cg150.jpg",
  "honda-cg-160": "imagens/honda/cg160.jpg",
  "honda-sahara-300": "imagens/honda/sahara300.webp",
  "honda-xre-190": "imagens/honda/xre190.jpg",
  "honda-xre-300": "imagens/honda/xre300.jpg",
  "honda-cb-300f": "imagens/honda/cb300f.webp",
  "honda-cb-500x": "imagens/honda/cb500x.webp",
  "honda-nx-500": "imagens/honda/nx500.webp",
  "honda-cb-650r": "imagens/honda/cb650r.jpg",
  "honda-pcx": "imagens/honda/pcx.webp",
  "honda-biz-125": "imagens/honda/biz125.webp",
  "honda-tornado-300": "imagens/honda/tornado300.jpg",
  "yamaha-lander-250": "imagens/yamaha/lander250.webp",
  "yamaha-tenere-250": "imagens/yamaha/tenere250.webp",
  "yamaha-tenere-660": "imagens/yamaha/tenere660.webp",
  "yamaha-tenere-700": "imagens/yamaha/tenere700.webp",
  "yamaha-yzf-r3": "imagens/yamaha/r3.webp",
  "yamaha-r15": "imagens/yamaha/r15.webp",
  "yamaha-r6": "imagens/yamaha/r6.webp",
  "yamaha-r1": "imagens/yamaha/r1.webp",
  "yamaha-mt-03": "imagens/yamaha/mt03.webp",
  "yamaha-mt-07": "imagens/yamaha/mt07.jpg",
  "yamaha-mt-09": "imagens/yamaha/mt09.webp",
  "yamaha-fazer-250": "imagens/yamaha/fazer250.webp",
  "yamaha-fz25": "imagens/yamaha/fz25.webp",
  "yamaha-fz15": "imagens/yamaha/fz15.webp",
  "yamaha-factor-150": "imagens/yamaha/factor150.jpg",
  "yamaha-crosser-150": "imagens/yamaha/crosser150.webp",
  "yamaha-nmax": "imagens/yamaha/nmax.webp",
  "yamaha-xmax": "imagens/yamaha/xmax.webp"
};
const ler = k => { if (locais[k]) return {u: locais[k], remoto: false, local: true}; try { return JSON.parse(localStorage.getItem(PREFIXO + k)); } catch (e) { return null; } };
const gravar = (k, v) => { try { localStorage.setItem(PREFIXO + k, JSON.stringify(v)); return true; } catch (e) { return false; } };

/* uma página só vale se tiver o mesmo modelo: evita mostrar a CG 150 como se fosse a CG 160 */
function combina(modelo, pagina) {
  let resto = modelo;
  (G.marcas || []).forEach(b => { if (resto.startsWith(b + " ")) resto = resto.slice(b.length + 1); });
  const toks = resto.split(/\s+/).map(norm).filter(Boolean);
  const alvo = norm((pagina.title || "") + " " + String(pagina.extract || "").slice(0, 160));
  return toks.length > 0 && toks.every(t => alvo.includes(t));
}

async function pegar(url) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ESPERA);
  try { return await fetch(url, { signal: c.signal, mode: "cors" }); } finally { clearTimeout(t); }
}

async function procurar(lang, modelo, sufixo) {
  const q = new URLSearchParams({
    action: "query", format: "json", origin: "*", formatversion: "2", generator: "search", gsrsearch: modelo + " " + sufixo, gsrlimit: "6", gsrnamespace: "0",
    prop: "pageimages|extracts|info", piprop: "thumbnail", pithumbsize: String(MAX), exintro: "1", explaintext: "1", exchars: "240", exlimit: "max", inprop: "url"
  });
  const r = await pegar("https://" + lang + ".wikipedia.org/w/api.php?" + q);
  if (!r.ok) throw new Error("http " + r.status);
  const j = await r.json();
  const ps = ((j.query && j.query.pages) || []).slice().sort((a, b) => (a.index || 0) - (b.index || 0));
  return ps.find(p => p.thumbnail && p.thumbnail.source && combina(modelo, p)) || null;
}

/* baixa a imagem e guarda reduzida: assim ela abre sem internet depois */
async function baixarImagem(url) {
  try {
    const r = await pegar(url); if (!r.ok) return null;
    const ponte = URL.createObjectURL(await r.blob());
    try {
      const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = ponte; });
      const s = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(im.naturalWidth * s)); c.height = Math.max(1, Math.round(im.naturalHeight * s));
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.78);
    } finally { URL.revokeObjectURL(ponte); }
  } catch (e) { return null; }
}

const figura = e => e.local ? '<img src="' + esc(e.u) + '" alt="" loading="lazy"><figcaption>Foto fornecida pelo usuário</figcaption>' : '<img src="' + esc(e.u) + '" alt="" loading="lazy">' + '<figcaption>Foto: ' + (e.autor ?
  '<a href="' + esc(e.pg) + '" target="_blank" rel="noopener">' + esc(e.autor) + '</a>, <a href="' + esc(e.licencaUrl || e.pg) + '" target="_blank" rel="noopener">' + esc(e.licenca || "licença") + "</a>" :
  '<a href="' + esc(e.pg) + '" target="_blank" rel="noopener">Wikipédia</a>, veja autor e licença na página') + "</figcaption>";

/* coloca a foto nas telas que já estão abertas, sem redesenhar nada */
function aplicar(k) {
  const e = ler(k); if (!e || !e.u) return;
  document.querySelectorAll('[data-m="' + k + '"]').forEach(el => {
    if (el.classList.contains("avatar")) {
      let im = el.querySelector("img");
      if (!im) { im = new Image(); im.alt = ""; el.prepend(im); }
      im.onerror = () => im.remove(); im.src = e.u;
    } else if (el.classList.contains("foto-hero")) { el.innerHTML = figura(e); el.hidden = false; }
  });
}

const andando = {}, melhorados = {};
G.fotoModelo = {
  slug,
  registro: modelo => { const e = ler(slug(modelo)); return e && e.u ? e : null; },
  url: modelo => { const e = ler(slug(modelo)); return e && e.u ? e.u : null; },
  figura,
  buscar(modelo, forcar) {
    modelo = String(modelo || "").trim();
    if (modelo.length < 3) return Promise.resolve(null);
    const k = slug(modelo), e = ler(k);
    if (e && e.local) return Promise.resolve(e);
    if (e && e.u && !e.remoto && !forcar) return Promise.resolve(e);
    if (e && !e.u && !forcar && Date.now() - e.ts < TENTAR_DEPOIS) return Promise.resolve(null);
    if (e && e.u && e.remoto && !forcar && melhorados[k]) return Promise.resolve(e);
    if (andando[k]) return andando[k];
    if (navigator.onLine === false) return Promise.resolve(e && e.u ? e : null);
    return (andando[k] = (async () => {
      let achou = null, erroRede = false;
      try {
        if (e && e.u && e.remoto) achou = { src: e.u, pg: e.pg, t: e.t, autor: e.autor, licenca: e.licenca, licencaUrl: e.licencaUrl };
        const cat = (G.catalogo ? G.catalogo() : []).find(x => x.modelo === modelo), fc = cat && cat.fotoCatalogo;
        if (!achou && fc) achou = { src: fc.url, pg: fc.fonte, t: fc.autor, autor: fc.autor, licenca: fc.licenca, licencaUrl: fc.licencaUrl };
        if (!achou) {
          for (const [lang, suf] of [["en", "motorcycle"], ["pt", "motocicleta"]]) {
            try { const p = await procurar(lang, modelo, suf); if (p) { achou = { src: p.thumbnail.source, pg: p.fullurl, t: p.title }; break; } } catch (err) { erroRede = true; }
          }
        }
      } catch (err) { erroRede = true; }
      if (!achou) { if (!erroRede) gravar(k, { u: null, ts: Date.now() }); return e && e.u ? e : null; }
      melhorados[k] = true;
      let u = await baixarImagem(achou.src), remoto = false;
      if (!u) { u = achou.src; remoto = true; }
      const reg = { u, remoto, pg: achou.pg, t: achou.t, ts: Date.now() };
      if (achou.autor) { reg.autor = achou.autor; reg.licenca = achou.licenca; reg.licencaUrl = achou.licencaUrl; }
      if (!gravar(k, reg)) { reg.u = achou.src; reg.remoto = true; gravar(k, reg); }
      aplicar(k);
      return reg;
    })().finally(() => { delete andando[k]; }));
  }
};

/* busca a foto de cada moto da garagem que ainda não tem foto própria nem foto guardada */
G.fotosGaragem = async function () {
  if (!S.db) return;
  for (const m of S.db.motos.slice()) { if (!S.foto(m.id)) { try { await G.fotoModelo.buscar(m.modelo); } catch (e) {} } }
};
root.addEventListener("online", () => G.fotosGaragem());
})(window);
