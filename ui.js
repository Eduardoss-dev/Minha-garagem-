/* ui.js: peças visuais reutilizáveis (tanque, odômetro, gráficos, painéis, avisos). */
(function (root) {
"use strict";
const K = root.Core, { esc, num, dec, reais, clamp } = K;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const G = root.G = root.G || {};
G.$ = $; G.$$ = $$;
G.U = { aba: "inicio", hist: "tudo", manut: "todas", mostrar: 30, calc: { g: "", e: "" }, aberto: {}, visto: {} };
const U = G.U;

/* ---------- ícones ---------- */
const ic = d => '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + d + "</svg>";
G.ico = {
  inicio: ic('<path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="M12 15.5 16 9.5"/><circle cx="12" cy="15.5" r="1.3"/>'),
  bomba: ic('<path d="M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M3 20h13M5 10h9M14 12h2a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 0 3 0V9l-3-3"/>'),
  chave: ic('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L3.5 17.2a2 2 0 0 0 2.8 2.8l5.8-5.8a4 4 0 0 0 5.1-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'),
  relogio: ic('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  mais: ic('<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>'),
  mais2: ic('<path d="M12 5v14M5 12h14"/>'),
  fechar: ic('<path d="M6 6l12 12M18 6 6 18"/>'),
  alerta: ic('<path d="M12 4 3 19.5h18z"/><path d="M12 10v4.5M12 17.2v.1"/>'),
  ok: ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  lapis: ic('<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/>'),
  lixo: ic('<path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7"/>'),
  camera: ic('<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/>'),
  gota: ic('<path d="M12 3.5s6 6.2 6 10.5a6 6 0 0 1-12 0c0-4.300 6-10.500 6-10.500z"/>'),
  seta: ic('<path d="M9 5l7 7-7 7"/>'),
  moto: ic('<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l3.500-7h5l3.500 7M9 9 7.500 6.500H5M14.500 9l1-3h2.500"/>')
};

/* ---------- datas em linguagem comum ---------- */
G.rotuloData = s => {
  const h = K.hojeISO(), d = K.diasEntre(s, h);
  return d === 0 ? "hoje" : d === 1 ? "ontem" : d > 1 && d < 30 ? "há " + d + " dias" : K.dataBR(s);
};
G.mesExtenso = chave => { const [a, m] = chave.split("-").map(Number); return new Date(a, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); };

/* ---------- tanque ---------- */
const FORMA = "M24 150C16 110 38 70 84 56C116 47 152 44 192 44C240 44 290 52 324 70C340 80 340 104 322 116C302 128 276 126 256 134C236 142 220 158 190 164C152 172 92 172 52 166C34 163 26 158 24 150Z";
const BRILHO = "M44 118C48 94 66 76 94 66C122 58 160 55 196 56C236 57 274 64 300 78";
const T_TOPO = 44, T_FUNDO = 170, T_ALTO = T_FUNDO - T_TOPO;
const ONDA = (() => { let d = "M0 0q21.25-6 42.5 0"; for (let i = 0; i < 15; i++) d += "t42.5 0"; return d + "V260H0Z"; })();
const yNivel = p => T_FUNDO - T_ALTO * clamp(p, 0, 1);
let svgN = 0;
const lit = n => (Math.abs(n - Math.round(n)) < 0.05 ? num(n) : dec(n, 1));

/* o: {pct, antes, reserva (0-1), comb, chave, mini, capacidade, rotulo}
   - antes < pct desenha o trecho abastecido mais claro por cima do que já tinha */
G.tanqueSVG = function (o) {
  const id = "t" + (++svgN), c = K.combOk(o.comb), mini = !!o.mini;
  const depois = clamp(o.pct, 0, 1), antes = o.antes == null ? depois : clamp(o.antes, 0, 1);
  const yD = yNivel(depois), yA = yNivel(antes);
  let iniD = yD, iniA = yA, anim = "";
  if (!mini && o.chave) {
    const v = U.visto[o.chave];
    iniD = v == null ? T_FUNDO + 8 : yNivel(v.depois); iniA = v == null ? T_FUNDO + 8 : yNivel(v.antes);
    anim = ' data-chave="' + esc(o.chave) + '" data-yd="' + yD + '" data-ya="' + yA + '" data-pd="' + depois + '" data-pa="' + antes + '"';
  }
  const camada = (cls, y, op, fill) => mini
    ? '<rect x="0" y="' + y + '" width="372" height="' + (230 - y) + '" fill="' + fill + '" opacity="' + op + '"/>'
    : '<g class="liq ' + cls + '" style="transform:translateY(' + y + 'px)"><g class="onda' + (cls === "liq-b" ? " onda-b" : "") + '"><path d="' + ONDA + '" fill="' + fill + '" opacity="' + op + '"/></g></g>';
  const yRes = o.reserva > 0 ? yNivel(o.reserva) : null;
  const niveisEscala = mini || !o.capacidade ? [] : [0, 0.25, 0.5, 0.75, 1];
  const quartos = niveisEscala.map(q => { const y = yNivel(q); return '<line class="tk-grade" x1="0" x2="372" y1="' + y + '" y2="' + y + '"/>'; }).join("");
  const escala = niveisEscala.map(q => '<text class="tk-esc" x="370" y="' + (yNivel(q) + 3.5) + '" text-anchor="end">' + lit(o.capacidade * q) + "</text>").join("");
  const bolhas = mini ? "" : [[70, 0], [140, 1.1], [210, .5], [260, 1.7], [110, 2.3]].map(([x, d]) => '<circle class="bolha" cx="' + x + '" cy="' + (T_FUNDO - 8) + '" r="' + (2 + d % 2) + '" style="animation-delay:' + d + 's"/>').join("");
  return '<svg class="tank' + (mini ? " tank-mini" : "") + '" viewBox="' + (mini ? "12 36 328 142" : "0 0 372 200") + '" role="img" aria-label="' + esc(o.rotulo || "Tanque") + '"' + anim + ">" +
    '<defs><clipPath id="c' + id + '"><path d="' + FORMA + '"/></clipPath>' +
    '<linearGradient id="g' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--' + c + '-hi)"/><stop offset="1" style="stop-color:var(--' + c + ')"/></linearGradient>' +
    '<pattern id="h' + id + '" width="' + (mini ? 22 : 10) + '" height="' + (mini ? 22 : 10) + '" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="' + (mini ? 22 : 10) + '" height="' + (mini ? 22 : 10) + '" style="fill:var(--' + c + '-hi)" opacity=".5"/><rect width="' + (mini ? 14 : 6) + '" height="' + (mini ? 22 : 10) + '" style="fill:var(--' + c + '-hi)" opacity=".95"/></pattern></defs>' +
    (mini ? "" : '<rect class="tk-tampa" x="98" y="33" width="38" height="15" rx="5"/><rect class="tk-tampa-2" x="106" y="28" width="22" height="8" rx="3"/>') +
    '<path class="tk-corpo" d="' + FORMA + '"/>' +
    '<g clip-path="url(#c' + id + ')">' +
    (yRes != null ? '<rect class="tk-reserva" x="0" y="' + yRes + '" width="372" height="' + (T_FUNDO + 20 - yRes) + '"/>' : "") +
    (antes < depois - 0.004 ? camada("liq-b", iniD, 1, "url(#h" + id + ")") : "") + camada("liq-a", iniA, 1, "url(#g" + id + ")") + quartos +
    (yRes != null ? '<line class="tk-linha-reserva" x1="0" x2="372" y1="' + yRes + '" y2="' + yRes + '"/>' : "") + bolhas +
    (mini ? "" : '<path class="tk-brilho" d="' + BRILHO + '"/>') + "</g>" +
    '<path class="tk-borda" d="' + FORMA + '"/>' + escala +
    (!mini && yRes != null ? '<rect class="tk-pilula" x="30" y="' + (yRes + 5) + '" width="86" height="17" rx="8.5"/><text class="tk-rot-reserva" x="73" y="' + (yRes + 17) + '" text-anchor="middle">reserva ' + lit(o.reserva * o.capacidade) + " L</text>" : "") +
    "</svg>";
};
/* depois de desenhar: leva o líquido do nível anterior ao novo (a única animação "de entrada") */
G.animarTanques = function (raiz = document) {
  const lista = $$("svg.tank[data-chave]", raiz);
  if (!lista.length) return;
  const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
  requestAnimationFrame(() => requestAnimationFrame(() => lista.forEach(s => {
    const a = s.querySelector(".liq-a"), b = s.querySelector(".liq-b"), mudou = U.visto[s.dataset.chave];
    if (reduz) { a.style.transition = "none"; if (b) b.style.transition = "none"; }
    if (b) b.style.transform = "translateY(" + s.dataset.yd + "px)";
    a.style.transform = "translateY(" + (b ? s.dataset.ya : s.dataset.yd) + "px)";
    const subiu = !mudou || Number(s.dataset.pd) > mudou.depois + 0.01;
    if (subiu && !reduz) { s.classList.add("enchendo"); setTimeout(() => s.classList.remove("enchendo"), 2600); }
    U.visto[s.dataset.chave] = { depois: Number(s.dataset.pd), antes: Number(s.dataset.pa) };
  })));
};

/* ---------- odômetro de tambores ---------- */
G.odometro = km => {
  const t = String(Math.max(0, Math.round(km))).padStart(6, "0"), z = t.length - String(Math.round(km)).length;
  return '<div class="odo" role="img" aria-label="' + num(km) + ' quilômetros">' +
    t.split("").map((d, i) => '<span class="d' + (i < z && km >= 0 ? " z" : "") + (i === t.length - 1 ? " u" : "") + '">' + d + "</span>").join("") + "<small>km</small></div>";
};

/* ---------- gráficos (SVG simples, com leitura por toque e tabela) ---------- */
const nice = x => { if (x <= 0) return 1; const p = 10 ** Math.floor(Math.log10(x)), f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
const topoArredondado = (x, y, w, h, r) => { r = Math.min(r, w / 2, h); return "M" + x + " " + (y + h) + "V" + (y + r) + "a" + r + " " + r + " 0 0 1 " + r + " -" + r + "h" + (w - 2 * r) + "a" + r + " " + r + " 0 0 1 " + r + " " + r + "V" + (y + h) + "Z"; };
const eixo = (W, H, L, R, T, B, max, fmt) => [0, 0.5, 1].map(q => {
  const y = H - B - (H - T - B) * q;
  return '<line class="gf-grade" x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '"/><text class="gf-tx" x="' + (L - 6) + '" y="' + (y + 3.5) + '" text-anchor="end">' + fmt(max * q) + "</text>";
}).join("");
const legenda = it => '<div class="legenda">' + it.map(([cls, nome]) => '<span><i class="sw ' + cls + '"></i>' + esc(nome) + "</span>").join("") + "</div>";
const tabela = (cab, linhas) => '<details class="tabela"><summary>Ver como tabela</summary><table><thead><tr>' + cab.map(c => "<th>" + esc(c) + "</th>").join("") + "</tr></thead><tbody>" +
  linhas.map(l => "<tr>" + l.map(c => "<td>" + esc(c) + "</td>").join("") + "</tr>").join("") + "</tbody></table></details>";

G.graficoKml = function (tr) {
  const v = tr.filter(x => !x.suspeito).slice(-12);
  if (v.length < 2) return "";
  const W = 340, H = 150, L = 30, R = 6, T = 18, B = 24, max = nice(Math.max(...v.map(x => x.kml)) * 1.08), slot = (W - L - R) / v.length, bw = Math.min(24, slot * 0.62);
  const barras = v.map((x, i) => {
    const h = x.kml / max * (H - T - B), bx = L + slot * i + (slot - bw) / 2, y = H - B - h;
    const info = K.dataBR(x.data) + ": " + dec(x.kml, 1) + " km/l com " + K.COMB[x.comb].nome.toLowerCase() + " (" + num(x.km) + " km, " + dec(x.litros, 1) + " l)";
    return '<g class="barra" tabindex="0" role="button" aria-label="' + esc(info) + '" data-info="' + esc(info) + '">' +
      '<rect class="hit" x="' + (L + slot * i) + '" y="' + T + '" width="' + slot + '" height="' + (H - T - B) + '"/><path class="b-' + x.comb + '" d="' + topoArredondado(bx, y, bw, h, 4) + '"/>' +
      (i === v.length - 1 ? '<text class="gf-val" x="' + (bx + bw / 2) + '" y="' + (y - 5) + '" text-anchor="middle">' + dec(x.kml, 1) + "</text>" : "") +
      (v.length <= 8 || (v.length - 1 - i) % 2 === 0 ? '<text class="gf-tx" x="' + (bx + bw / 2) + '" y="' + (H - 7) + '" text-anchor="middle">' + K.dataCurta(x.data) + "</text>" : "") + "</g>";
  }).join("");
  const comb = [...new Set(v.map(x => x.comb))].map(c => ["b-" + c, K.COMB[c].nome]);
  return '<figure class="grafico"><figcaption>Consumo em km/l, tanque cheio a tanque cheio</figcaption><svg viewBox="0 0 ' + W + " " + H + '" role="group" aria-label="Gráfico de consumo por abastecimento">' +
    eixo(W, H, L, R, T, B, max, x => num(x)) + '<line class="gf-base" x1="' + L + '" x2="' + (W - R) + '" y1="' + (H - B) + '" y2="' + (H - B) + '"/>' + barras + "</svg>" +
    '<p class="leitura muted" aria-live="polite">Toque numa barra para ver os detalhes.</p>' + (comb.length > 1 ? legenda(comb) : "") +
    tabela(["Data", "Combustível", "Km", "Litros", "Km/l"], v.map(x => [K.dataBR(x.data), K.COMB[x.comb].nome, num(x.km), dec(x.litros, 1), dec(x.kml, 1)])) + "</figure>";
};

G.graficoGastos = function (meses) {
  if (!meses.some(m => m.combustivel + m.servicos > 0)) return "";
  const W = 340, H = 160, L = 50, R = 6, T = 14, B = 24, tot = m => m.combustivel + m.servicos, max = nice(Math.max(...meses.map(tot)) * 1.05), slot = (W - L - R) / meses.length, bw = Math.min(24, slot * 0.5), ah = H - T - B;
  const barras = meses.map((m, i) => {
    const bx = L + slot * i + (slot - bw) / 2, hs = m.servicos / max * ah, hc = m.combustivel / max * ah, yb = H - B;
    const info = G.mesExtenso(m.chave) + ": " + reais(tot(m)) + " (combustível " + reais(m.combustivel) + ", serviços " + reais(m.servicos) + ")";
    let seg = "";
    if (hc > 0) seg += '<path class="b-gasolina" d="' + (hs > 0 ? "M" + bx + " " + yb + "V" + (yb - hc + 2) + "h" + bw + "V" + yb + "Z" : topoArredondado(bx, yb - hc, bw, hc, 4)) + '"/>';
    if (hs > 0) seg += '<path class="b-servico" d="' + topoArredondado(bx, yb - hc - hs - (hc > 0 ? 2 : 0), bw, hs, 4) + '"/>';
    return '<g class="barra" tabindex="0" role="button" aria-label="' + esc(info) + '" data-info="' + esc(info) + '"><rect class="hit" x="' + (L + slot * i) + '" y="' + T + '" width="' + slot + '" height="' + ah + '"/>' + seg +
      '<text class="gf-tx" x="' + (bx + bw / 2) + '" y="' + (H - 7) + '" text-anchor="middle">' + m.mes + "</text></g>";
  }).join("");
  return '<figure class="grafico"><figcaption>Gastos por mês</figcaption><svg viewBox="0 0 ' + W + " " + H + '" role="group" aria-label="Gráfico de gastos por mês">' +
    eixo(W, H, L, R, T, B, max, x => "R$ " + num(x)) + '<line class="gf-base" x1="' + L + '" x2="' + (W - R) + '" y1="' + (H - B) + '" y2="' + (H - B) + '"/>' + barras + "</svg>" +
    '<p class="leitura muted" aria-live="polite">Toque numa barra para ver os detalhes.</p>' + legenda([["b-gasolina", "Combustível"], ["b-servico", "Serviços"]]) +
    tabela(["Mês", "Combustível", "Serviços", "Total"], meses.map(m => [G.mesExtenso(m.chave), reais(m.combustivel), reais(m.servicos), reais(tot(m))])) + "</figure>";
};
document.addEventListener("click", e => {
  const b = e.target.closest(".barra"); if (!b) return;
  const l = b.closest("figure").querySelector(".leitura"); if (l) l.textContent = b.dataset.info;
});
document.addEventListener("focusin", e => {
  const b = e.target.closest && e.target.closest(".barra"); if (!b) return;
  const l = b.closest("figure").querySelector(".leitura"); if (l) l.textContent = b.dataset.info;
});

/* ---------- painel de baixo (formulários e detalhes) ---------- */
let abertoFolha = false, foco = null, voltando = 0;
G.folha = function (html, opt = {}) {
  const sh = $("#sheet");
  if (!abertoFolha) { foco = document.activeElement; try { history.pushState({ folha: 1 }, ""); } catch (e) {} }
  abertoFolha = true;
  sh.innerHTML = '<div class="folha ' + (opt.classe || "") + '" role="dialog" aria-modal="true" aria-label="' + esc(opt.rotulo || "Painel") + '" tabindex="-1">' + html + "</div>";
  sh.hidden = false; document.body.classList.add("travado");
  const f = sh.firstElementChild; f.scrollTop = 0;
  const primeiro = opt.foco === false ? null : f.querySelector("input:not([type=hidden]):not([type=file]):not([type=radio]),select,textarea");
  setTimeout(() => (primeiro && !/Android|iPhone|iPad/i.test(navigator.userAgent) ? primeiro : f).focus({ preventScroll: true }), 30);
  return f;
};
G.fechar = function (viaPop) {
  const sh = $("#sheet");
  if (!abertoFolha) return;
  abertoFolha = false; sh.hidden = true; sh.innerHTML = ""; document.body.classList.remove("travado");
  if (!viaPop && history.state && history.state.folha) { voltando++; history.back(); }
  if (foco && document.contains(foco)) try { foco.focus({ preventScroll: true }); } catch (e) {}
};
window.addEventListener("popstate", () => { if (voltando > 0) { voltando--; return; } G.fechar(true); });
document.addEventListener("keydown", e => { if (e.key === "Escape") G.fechar(); });
document.addEventListener("click", e => { if (e.target.id === "sheet") G.fechar(); });

/* ---------- aviso rápido com desfazer ---------- */
let tToast = null;
G.toast = function (msg, acao, ms = 5500) {
  const t = $("#toast");
  t.innerHTML = "<span>" + esc(msg) + "</span>" + (acao ? '<button type="button">' + esc(acao.rotulo) + "</button>" : "");
  t.hidden = false; t.classList.add("on");
  if (acao) t.querySelector("button").onclick = () => { acao.fn(); t.classList.remove("on"); t.hidden = true; };
  clearTimeout(tToast); tToast = setTimeout(() => { t.classList.remove("on"); t.hidden = true; }, ms);
};

/* ---------- campos de formulário ---------- */
G.campo = (id, rotulo, o = {}) => '<label class="campo" for="f-' + id + '"><span class="rot">' + esc(rotulo) + "</span>" +
  '<span class="entrada"><input id="f-' + id + '" name="' + id + '" type="' + (o.tipo || "text") + '" value="' + esc(o.valor ?? "") + '" inputmode="' + (o.modo || "text") + '" autocomplete="off"' +
  (o.ph ? ' placeholder="' + esc(o.ph) + '"' : "") + (o.max ? ' max="' + o.max + '"' : "") + (o.min != null ? ' min="' + o.min + '"' : "") + ' maxlength="' + (o.len || 80) + '"' + (o.req ? " required" : "") + ">" +
  (o.sufixo ? "<em>" + esc(o.sufixo) + "</em>" : "") + "</span>" + (o.ajuda ? '<small class="ajuda">' + o.ajuda + "</small>" : "") + "</label>";
G.segmento = (nome, rotulo, opcoes, atual) => '<fieldset class="seg"><legend>' + esc(rotulo) + "</legend>" +
  opcoes.map(([v, n]) => '<label><input type="radio" name="' + nome + '" value="' + v + '"' + (v === atual ? " checked" : "") + "><span>" + esc(n) + "</span></label>").join("") + "</fieldset>";
G.chave = (id, texto, marcado, ajuda) => '<label class="chave"><input type="checkbox" id="f-' + id + '"' + (marcado ? " checked" : "") + '><span class="trilho" aria-hidden="true"></span><span><b>' + esc(texto) + "</b>" + (ajuda ? "<small>" + esc(ajuda) + "</small>" : "") + "</span></label>";
G.erro = msg => { const e = $("#f-erro"); if (e) { e.textContent = msg || ""; e.hidden = !msg; if (msg) e.scrollIntoView({ block: "nearest" }); } return msg; };
G.cabecalho = (titulo, sub) => '<header class="folha-topo"><div><h2>' + esc(titulo) + "</h2>" + (sub ? '<p class="muted">' + esc(sub) + "</p>" : "") + '</div><button type="button" class="icone" data-act="fechar" aria-label="Fechar">' + G.ico.fechar + "</button></header>";
})(window);
