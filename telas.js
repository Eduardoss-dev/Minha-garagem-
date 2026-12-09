/* telas.js: as cinco telas do app. */
(function (root) {
"use strict";
const K = root.Core, S = root.Store, G = root.G, { esc, num, dec, reais, dataBR } = K, { $, $$, U, ico } = G;
const hoje = () => K.hojeISO();
let catalogo = [];
G.setCatalogo = c => { catalogo = Array.isArray(c) ? c : []; };
G.catalogo = () => catalogo;
G.marcas = ["Honda", "Yamaha", "Kawasaki", "BMW", "Royal Enfield", "Suzuki", "Triumph", "Bajaj", "Dafra", "KTM"];
const entrada = m => catalogo.find(x => x.modelo === m.modelo);
G.fichaDe = m => { const e = entrada(m); return e && (e.fichas || []).find(f => f.ano === Number(m.ano)); };
/* dados técnicos do modelo: a ficha do ano vale mais que a ficha geral do modelo */
G.reservaEstimada = t => Math.min(4, Math.max(1.5, Math.round(Number(t) * 0.2 * 2) / 2));
G.dadosModelo = m => {
  const e = entrada(m) || {}, b = e.ficha || {}, f = G.fichaDe(m) || {};
  const tanque = f.tanque || b.tanque || 0, reserva = f.reserva || b.reserva || 0;
  return { existe: !!(e.ficha || (e.fichas || []).length), categoria: b.categoria || "", tanque, reserva, reservaEst: !reserva || (!f.reserva && !!b.reservaEst),
    detalhes: { ...(b.detalhes || {}), ...(f.detalhes || {}) }, obs: b.obs || "", fonte: f.fonte || "" };
};
G.resumoModelo = d => [d.tanque ? "tanque de " + String(d.tanque).replace(".", ",") + " L" : "", d.detalhes["Motor"] ? String(d.detalhes["Motor"]).split(",").pop().trim() : "", d.detalhes["Potência"] || ""].filter(Boolean).join(", ");
G.silhueta = '<svg viewBox="0 0 160 90" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="30" cy="64" r="18"/><circle cx="130" cy="64" r="18"/><path d="M130 64 114 26M106 22h14M112 30c-4-9-12-10-18-9"/><path d="M30 64l30-6M44 38l6 20" /><path d="M58 36c6-8 22-12 38-8l-4 14H62z" fill="currentColor" fill-opacity=".25"/><path d="M40 36h22" stroke-width="5"/><rect x="62" y="44" width="30" height="18" rx="4"/><path d="M90 64c-14 8-32 6-52-4"/></svg>';
G.avatar = (m, classe = "") => {
  const f = S.foto(m.id), c = entrada(m) && entrada(m).fotoCatalogo, k = G.fotoModelo.slug(m.modelo);
  const img = f || G.fotoModelo.url(m.modelo) || (c && c.url);
  return '<span class="avatar ' + classe + '"' + (f ? "" : ' data-m="' + k + '"') + ">" + (img ? '<img src="' + esc(img) + '" alt="" loading="lazy" onerror="this.remove()">' : "") + G.silhueta + "</span>";
};
/* faixa grande com a foto: a própria do usuário ou a do modelo (que chega sozinha quando há internet) */
G.fotoHero = m => {
  const f = S.foto(m.id);
  if (f) return '<figure class="foto-hero"><img src="' + f + '" alt="Foto da moto"></figure>';
  const e = G.fotoModelo.registro(m.modelo);
  return '<figure class="foto-hero" data-m="' + G.fotoModelo.slug(m.modelo) + '"' + (e ? "" : " hidden") + ">" + (e ? G.fotoModelo.figura(e) : "") + "</figure>";
};

/* ---------- contexto calculado uma vez por desenho ---------- */
G.calc = function () {
  const m = S.moto(), d = S.dados(), h = hoje();
  const tank = K.simularTanque({ abast: d.abast, niveis: d.niveis, km: d.km, moto: m });
  const tr = tank ? tank.trechos : K.trechos(d.abast);
  const ritmo = K.kmPorDia({ leituras: d.leituras, abast: d.abast, serv: d.serv, km: d.km, hoje: h });
  const itens = K.planoPara(m, G.fichaDe(m)).map(it => ({ it, s: K.situacao(it, { serv: d.serv, ajustes: d.ajustes, km: d.km, hoje: h, ritmo }) }))
    .sort((a, b) => a.s.ordem - b.s.ordem || b.s.uso - a.s.uso);
  const docs = d.docs.map(x => ({ ...x, s: K.statusDoc(x.data, h) })).sort((a, b) => a.s.dias - b.s.dias);
  return { m, d, h, tank, tr, ritmo, itens, docs };
};

/* ---------- peças pequenas ---------- */
const chip = (nivel, texto) => '<span class="chip ' + nivel + '">' + (nivel === "ok" ? ico.ok : nivel === "vencido" || nivel === "atencao" ? ico.alerta : "") + esc(texto) + "</span>";
const NIVEL = { vencido: "vencido", atencao: "atencao", ok: "ok", sem: "sem" };
const linha = o => '<button type="button" class="linha ' + (o.cls || "") + '" ' + (o.attrs || "") + ">" + (o.esq || "") +
  '<span class="meio"><b>' + o.t + "</b>" + (o.s ? "<small>" + o.s + "</small>" : "") + (o.s2 ? "<small>" + o.s2 + "</small>" : "") + '</span><span class="dir">' + (o.dir || "") + "</span></button>";
G.mesTitulo = k => { const t = G.mesExtenso(k); return t.charAt(0).toUpperCase() + t.slice(1); };
const grupar = (itens, titulo, linhaFn) => {
  let out = "", mes = "", aberto = false;
  itens.forEach(x => { const k = x.data.slice(0, 7); if (k !== mes) { if (aberto) out += "</div>"; mes = k; out += titulo(k) + '<div class="lista">'; aberto = true; } out += linhaFn(x); });
  return '<div class="grupos">' + out + (aberto ? "</div>" : "") + "</div>";
};
const marca = m => (G.marcas.find(b => m.modelo.startsWith(b + " ")) || "");
const semMarca = m => (marca(m) ? m.modelo.slice(marca(m).length + 1) : m.modelo);
const secao = (titulo, corpo, extra = "") => '<section class="secao"><div class="secao-topo"><h2>' + esc(titulo) + "</h2>" + extra + "</div>" + corpo + "</section>";
const vazio = (txt, botao) => '<div class="vazio"><p>' + txt + "</p>" + (botao || "") + "</div>";
const kmlGeral = tr => { const v = tr.filter(x => !x.suspeito).slice(-6); return v.length ? K.mediaGeral(v) : null; };
const custoKm = tr => { const v = tr.filter(x => !x.suspeito).slice(-6), km = v.reduce((s, x) => s + x.km, 0); return km ? v.reduce((s, x) => s + x.valor, 0) / km : null; };
const gastoMes = (d, h) => { const m = h.slice(0, 7), f = l => l.filter(x => String(x.data).startsWith(m)).reduce((s, x) => s + (Number(x.valor) || 0), 0); return { comb: f(d.abast), serv: f(d.serv) }; };

/* ---------- nível do tanque em texto ---------- */
function chipTanque(t) {
  const map = { vazio: ["vencido", "Vazio"], reserva: ["vencido", "Na reserva"], baixo: ["atencao", "Baixo"], cheio: ["ok", "Cheio"], ok: ["ok", num(t.pct * 100) + "%"] };
  const [n, tx] = map[t.status]; return chip(n, tx);
}
const origemKml = t => ({
  medido: "Calculado com o seu consumo: " + dec(t.kml, 1) + " km/l.",
  reserva: "Consumo estimado pela reserva: " + dec(t.kml, 1) + " km/l. Fica mais preciso quando você completar o tanque de novo.",
  informado: "Usando o consumo que você informou: " + dec(t.kml, 1) + " km/l.",
  padrao: "Usando um consumo médio de " + dec(t.kml, 1) + " km/l. Complete o tanque duas vezes e o app aprende o seu."
})[t.origem];
function textoAutonomia(t) {
  if (t.status === "vazio") return "O tanque deve estar vazio. Abasteça assim que puder.";
  if (t.status === "reserva") return "Na reserva. Dá para rodar cerca de <strong>" + num(t.autonomia) + " km</strong>.";
  return "Dá para rodar cerca de <strong>" + num(t.autonomia) + " km</strong>, sendo <strong>" + num(t.ateReserva) + " km</strong> até a reserva.";
}
G.tanqueAtual = (c, chave, extra = {}) => {
  const t = c.tank, m = c.m;
  return G.tanqueSVG({
    pct: t ? t.pct : 0, antes: t ? t.pct : 0, reserva: m.tanque ? m.reserva / m.tanque : 0, comb: t ? t.comb : "gasolina", chave, capacidade: m.tanque,
    rotulo: t ? "Tanque com " + dec(t.atual, 1) + " de " + dec(m.tanque, 0) + " litros" : "Tanque vazio no desenho, sem registros ainda", ...extra
  });
};

/* ---------- INÍCIO ---------- */
function blocoTanque(c) {
  const { tank: t, m, d, h } = c;
  if (!(m.tanque > 0)) return secao("Tanque", vazio("Informe a capacidade do tanque para o app calcular o nível.", '<button class="btn" data-act="editarMoto" data-id="' + esc(m.id) + '">Informar capacidade</button>'));
  if (!t) return '<section class="tanque-bloco"><div class="tanque-arte">' + G.tanqueAtual(c, "inicio") + '</div><div class="nivel-vazio"><h2>Seu tanque aparece aqui</h2><p class="muted">Registre o primeiro abastecimento. Se for até a boca, o app já sabe quanto tem.</p></div>' +
    '<div class="acoes"><button class="btn primario grande" data-act="abastecer">' + ico.bomba + "Abastecer</button></div></section>";
  const parado = K.diasEntre(d.kmData, h);
  const dicas = [];
  if (!t.calibrado) dicas.push("O nível ainda é um palpite. Complete o tanque no próximo abastecimento ou use Ajustar nível.");
  if (parado >= 3 && t.status !== "vazio") dicas.push("Atualize o km para o nível acompanhar o que você rodou.");
  return '<section class="tanque-bloco st-' + t.status + '"><div class="tanque-arte">' + G.tanqueAtual(c, "inicio") + "</div>" +
    '<div class="nivel"><p class="litros" id="nivel-litros">' + dec(t.atual, 1) + "<small>de " + dec(m.tanque, 0) + " L</small></p>" + chipTanque(t) + "</div>" +
    "<p>" + textoAutonomia(t) + "</p>" +
    (t.kmReserva ? '<p class="muted">Entra na reserva por volta do km ' + num(t.kmReserva) + ". " + origemKml(t) + "</p>" : '<p class="muted">' + origemKml(t) + "</p>") +
    dicas.map(x => '<p class="dica">' + ico.alerta + "<span>" + esc(x) + "</span></p>").join("") +
    '<div class="acoes"><button class="btn primario grande" data-act="abastecer">' + ico.bomba + "Abastecer</button>" +
    '<button class="btn" data-act="reserva">Entrei na reserva</button><button class="btn" data-act="nivel">Ajustar nível</button></div></section>';
}
function alertas(c) {
  const a = [];
  c.itens.filter(x => x.s.nivel === "vencido" || x.s.nivel === "atencao").forEach(x => a.push({ n: x.s.nivel, t: x.it.nome, s: x.s.detalhe.split(".")[0], aba: "manut" }));
  c.docs.filter(x => x.s.nivel !== "ok").forEach(x => a.push({ n: x.s.nivel, t: x.nome, s: x.s.texto, aba: "mais" }));
  const bk = S.db.prefs.backup, registros = c.d.abast.length + c.d.serv.length;
  if (registros >= 5 && (!bk || Date.now() - bk > 45 * 864e5)) a.push({ n: "sem", t: "Salve uma cópia dos seus dados", s: "Eles ficam só neste aparelho.", act: "copia" });
  if (!c.d.serv.length) return secao("Manutenção", vazio("Registre a última troca de óleo e o app avisa quando a próxima chegar.", '<button class="btn" data-aba="manut">Abrir manutenção</button>'));
  if (!a.length) return secao("Manutenção", '<p class="tudo-certo">' + ico.ok + "Tudo em dia por enquanto.</p>");
  return secao("Precisa de atenção", '<div class="lista">' + a.slice(0, 4).map(x => linha({
    cls: "al-" + x.n, attrs: x.aba ? 'data-aba="' + x.aba + '"' : 'data-act="' + x.act + '"', esq: '<span class="ponto ' + x.n + '"></span>', t: esc(x.t), s: esc(x.s), dir: ico.seta
  })).join("") + "</div>");
}
G.telas = {};
G.telas.inicio = c => {
  const { m, d, ritmo, tr } = c, gm = gastoMes(d, c.h), kl = kmlGeral(tr), ck = custoKm(tr);
  return '<section class="hero"><div class="hero-topo">' + G.avatar(m, "p") + '<div><h1>' + esc(semMarca(m)) + '</h1><p class="muted">' + esc([marca(m), m.ano, m.versao].filter(Boolean).join(" ")) + "</p></div></div>" + G.odometro(d.km) +
    '<div class="hero-pe"><p class="muted">' + (ritmo ? "Você roda cerca de " + num(ritmo) + " km por dia. " : "") + "Km atualizado " + G.rotuloData(d.kmData) + '.</p><button class="btn pequeno" data-act="km">Atualizar km</button></div></section>' +
    blocoTanque(c) + alertas(c) +
    secao("Resumo", '<dl class="faixa"><div><dt>Consumo</dt><dd>' + (kl ? dec(kl, 1) + "<small> km/l</small>" : "—") + '</dd></div><div><dt>Gasto no mês</dt><dd>' + reais(gm.comb + gm.serv) + '</dd></div><div><dt>Por km rodado</dt><dd>' + (ck ? reais(ck) : "—") + "</dd></div></dl>" +
      (kl ? "" : '<p class="muted">O consumo aparece depois de dois abastecimentos completos.</p>'));
};

/* ---------- COMBUSTÍVEL ---------- */
function linhaAbast(x, c) {
  const p = c.tank && c.tank.porId[x.id], t = c.tr.find(y => y.id === x.id), cap = c.m.tanque;
  const mini = p && cap ? G.tanqueSVG({ pct: p.depois / cap, antes: p.antes / cap, reserva: c.m.reserva / cap, comb: x.comb, mini: true, rotulo: "Tanque de " + dec(p.antes, 1) + " para " + dec(p.depois, 1) + " litros" }) : "";
  return linha({
    cls: "abast", attrs: 'data-act="abrirAbast" data-id="' + esc(x.id) + '"', esq: '<span class="mini-wrap">' + mini + "</span>",
    t: dec(x.litros, 1) + " L de " + esc(K.COMB[x.comb].nome.toLowerCase()), s: esc(dataBR(x.data)) + (x.posto ? " em " + esc(x.posto) : ""),
    s2: num(x.km) + " km, " + reais(x.valor / x.litros) + " por litro" + (t ? ", " + dec(t.kml, 1) + " km/l" : ""),
    dir: "<b>" + reais(x.valor) + "</b><small>" + (x.cheio ? "tanque cheio" : "parcial") + "</small>"
  });
}
G.telas.comb = c => {
  const { d, tank: t, m, tr, h } = c, l = K.ordenar(d.abast).reverse(), gm = gastoMes(d, h), kl = kmlGeral(tr);
  const ultimo = l[0], porComb = ["gasolina", "etanol", "mistura"].map(k => [k, K.media(tr, k)]).filter(x => x[1]);
  let tira = "";
  if (t) tira = '<button type="button" class="tira-tanque st-' + t.status + '" data-aba="inicio" aria-label="Ver o tanque"><span class="tira-mini">' + G.tanqueAtual(c, "tira", { mini: true, chave: null }) + '</span><span class="tira-info"><span class="litros m">' + dec(t.atual, 1) + "<small>de " + dec(m.tanque, 0) + " L</small></span>" + chipTanque(t) + "</span>" + ico.seta + "</button>";
  const vis = l.slice(0, U.mostrar);
  const grupos = grupar(vis, k => '<h3 class="mes-titulo">' + esc(G.mesTitulo(k)) + "<small>" + reais(d.abast.filter(y => y.data.startsWith(k)).reduce((s2, y) => s2 + y.valor, 0)) + "</small></h3>", x => linhaAbast(x, c));
  const calcCard = secao("Gasolina ou etanol?", '<div class="duas"><label class="campo"><span class="rot">Gasolina (R$/l)</span><span class="entrada"><input type="text" inputmode="decimal" id="c-g" value="' + esc(U.calc.g) + '" placeholder="6,19" autocomplete="off"></span></label>' +
    '<label class="campo"><span class="rot">Etanol (R$/l)</span><span class="entrada"><input type="text" inputmode="decimal" id="c-e" value="' + esc(U.calc.e) + '" placeholder="4,29" autocomplete="off"></span></label></div><p id="c-r" class="resultado" role="status"></p>');
  return '<div class="titulo-linha"><h1>Combustível</h1><button class="btn primario" data-act="abastecer">' + ico.bomba + "Abastecer</button></div>" + tira +
    '<dl class="faixa"><div><dt>Consumo</dt><dd>' + (kl ? dec(kl, 1) + "<small> km/l</small>" : "—") + '</dd></div><div><dt>Neste mês</dt><dd>' + reais(gm.comb) + '</dd></div><div><dt>Último preço</dt><dd>' + (ultimo ? reais(ultimo.valor / ultimo.litros) + "<small>/l</small>" : "—") + "</dd></div></dl>" +
    (porComb.length > 1 ? '<p class="muted">' + porComb.map(([k, v]) => K.COMB[k].nome + " " + dec(v, 1) + " km/l").join(", ") + ".</p>" : "") +
    G.graficoKml(tr) + calcCard +
    secao("Todos os abastecimentos", l.length ? grupos + (l.length > vis.length ? '<button class="btn largo" data-act="maisAbast">Mostrar mais ' + Math.min(30, l.length - vis.length) + "</button>" : "") :
      vazio("Nenhum abastecimento ainda. Cada um que você registrar ganha um tanque mostrando quanto entrou.", '<button class="btn primario" data-act="abastecer">Registrar o primeiro</button>'), l.length ? '<span class="contagem">' + l.length + "</span>" : "");
};
G.atualizarCalc = () => {
  const r = $("#c-r"); if (!r) return;
  const g = K.lerDec(U.calc.g), e = K.lerDec(U.calc.e), res = K.melhorCombustivel(g, e, S.dados() ? K.trechos(S.dados().abast) : []);
  if (!res) { r.textContent = "Digite os dois preços do posto."; return; }
  r.innerHTML = "Abasteça com <strong>" + (res.vence === "etanol" ? "etanol" : "gasolina") + "</strong>. " + (res.medido ?
    "Pelo seu consumo, a gasolina sai " + reais(res.cg) + " por km e o etanol " + reais(res.ce) + "." :
    "O etanol está a " + num(res.razao * 100) + "% do preço da gasolina. A regra geral é compensar abaixo de 70%. Depois de abastecer com os dois, o app usa o consumo medido da sua moto.");
};

/* ---------- MANUTENÇÃO ---------- */
G.telas.manut = c => {
  const { itens, d } = c, q = n => itens.filter(x => x.s.nivel === n).length;
  const f = U.manut, lista = itens.filter(x => f === "todas" || (f === "vencido" && x.s.nivel === "vencido") || (f === "atencao" && x.s.nivel === "atencao") || (f === "ok" && (x.s.nivel === "ok" || x.s.nivel === "sem")));
  const filtros = [["todas", "Todas", itens.length], ["vencido", "Vencidas", q("vencido")], ["atencao", "Chegando", q("atencao")], ["ok", "Em dia", q("ok") + q("sem")]]
    .map(([v, n, k]) => '<button type="button" class="filtro" data-filtro="manut:' + v + '" aria-pressed="' + (f === v) + '">' + n + "<small>" + k + "</small></button>").join("");
  return '<div class="titulo-linha"><h1>Manutenção</h1><button class="btn pequeno" data-act="outroServico">Outro serviço</button></div>' +
    '<div class="filtros" role="group" aria-label="Filtrar manutenções">' + filtros + "</div>" +
    (lista.length ? '<div class="lista manut">' + lista.map(({ it, s }) => {
      const aberto = U.aberto[it.id], u = s.ultimo;
      return '<article class="item-manut ' + s.nivel + (aberto ? " aberto" : "") + '"><button type="button" class="cab" data-act="abrirItem" data-id="' + esc(it.id) + '" aria-expanded="' + !!aberto + '">' +
        '<span class="ponto ' + s.nivel + '"></span><span class="meio"><b>' + esc(it.nome) + "</b><small>" + esc(s.detalhe) + "</small></span>" + chip(s.nivel === "sem" ? "sem" : s.nivel, s.texto) + "</button>" +
        (s.nivel === "sem" ? "" : '<div class="barra-uso ' + s.nivel + '"><i style="width:' + Math.min(100, Math.max(3, s.uso * 100)) + '%"></i></div>') +
        '<div class="corpo">' + (it.dica ? '<p class="muted">' + esc(it.dica) + "</p>" : "") + (u ? '<p class="muted">Última vez em ' + esc(dataBR(u.data)) + ", aos " + num(u.km) + " km.</p>" : "") +
        '<div class="acoes-linha"><button class="btn pequeno primario" data-act="feito" data-id="' + esc(it.id) + '">Registrar serviço</button><button class="btn pequeno" data-act="intervalo" data-id="' + esc(it.id) + '">Mudar intervalo</button></div></div></article>';
    }).join("") + "</div>" : vazio("Nada nesse filtro.")) +
    (d.serv.length ? "" : '<p class="muted">Toque numa manutenção e registre quando foi feita pela última vez. Daí em diante o app conta os km e os dias.</p>');
};

/* ---------- HISTÓRICO ---------- */
function eventos(c) {
  const { d, tank } = c, cap = c.m.tanque;
  const a = d.abast.map(x => ({ tipo: "abast", id: x.id, data: x.data, km: x.km, ts: x.ts || 0, x }));
  const s = d.serv.map(x => ({ tipo: "serv", id: x.id, data: x.data, km: x.km, ts: 0, x }));
  const n = d.niveis.map(x => ({ tipo: "nivel", id: x.id, data: x.data, km: x.km, ts: x.ts || 0, x }));
  return [...a, ...s, ...n].sort((p, q) => (p.data < q.data ? 1 : p.data > q.data ? -1 : q.km - p.km || q.ts - p.ts));
}
G.telas.hist = c => {
  const { d, h, tank } = c, ev = eventos(c), f = U.hist;
  const lista = ev.filter(e => f === "tudo" || e.tipo === f);
  const soma = l => l.reduce((s, x) => s + (Number(x.valor) || 0), 0), ano = h.slice(0, 4);
  const filtros = [["tudo", "Tudo"], ["abast", "Abastecimentos"], ["serv", "Serviços"], ["nivel", "Nível"]].map(([v, n]) => '<button type="button" class="filtro" data-filtro="hist:' + v + '" aria-pressed="' + (f === v) + '">' + n + "</button>").join("");
  const vis = lista.slice(0, U.mostrar);
  const corpo = grupar(vis, k => '<h3 class="mes-titulo">' + esc(G.mesTitulo(k)) + "</h3>", e => {
    if (e.tipo === "abast") return linha({ attrs: 'data-act="abrirAbast" data-id="' + esc(e.id) + '"', esq: '<span class="icone-ev gas">' + ico.bomba + "</span>", t: esc(K.COMB[e.x.comb].nome) + ", " + dec(e.x.litros, 1) + " L", s: esc(dataBR(e.data)) + (e.x.posto ? " em " + esc(e.x.posto) : ""), s2: num(e.km) + " km", dir: "<b>" + reais(e.x.valor) + "</b>" });
    if (e.tipo === "serv") return linha({ attrs: 'data-act="abrirServ" data-id="' + esc(e.id) + '"', esq: '<span class="icone-ev serv">' + ico.chave + "</span>", t: esc(e.x.nome), s: esc(dataBR(e.data)) + (e.x.obs ? ", " + esc(e.x.obs) : ""), s2: num(e.km) + " km", dir: e.x.valor ? "<b>" + reais(e.x.valor) + "</b>" : "" });
    return linha({ attrs: 'data-act="abrirNivel" data-id="' + esc(e.id) + '"', esq: '<span class="icone-ev niv">' + ico.gota + "</span>", t: e.x.tipo === "reserva" ? "Entrou na reserva" : "Nível ajustado para " + dec(e.x.litros, 1) + " L", s: esc(dataBR(e.data)), s2: num(e.km) + " km", dir: "" });
  });
  const totalKm = (() => { const k = [...d.abast, ...d.serv].map(x => x.km).filter(Boolean); return k.length > 1 ? Math.max(...k) - Math.min(...k) : 0; })();
  const tot = soma(d.abast) + soma(d.serv);
  return '<div class="titulo-linha"><h1>Histórico</h1></div>' +
    '<dl class="faixa"><div><dt>Neste ano</dt><dd>' + reais(soma(d.abast.filter(x => x.data.startsWith(ano))) + soma(d.serv.filter(x => x.data.startsWith(ano)))) + '</dd></div><div><dt>Combustível</dt><dd>' + reais(soma(d.abast)) + '</dd></div><div><dt>Serviços</dt><dd>' + reais(soma(d.serv)) + "</dd></div></dl>" +
    (totalKm > 200 && tot ? '<p class="muted">No total, a moto custou ' + reais(tot / totalKm) + " por km desde o primeiro registro.</p>" : "") +
    G.graficoGastos(K.gastosPorMes(d.abast, d.serv, 6, h)) +
    '<div class="filtros" role="group" aria-label="Filtrar histórico">' + filtros + "</div>" +
    (lista.length ? corpo + (lista.length > U.mostrar ? '<button class="btn largo" data-act="maisAbast">Mostrar mais</button>' : "") : vazio("Nada registrado ainda. Abasteça, registre um serviço ou atualize o km.")) +
    (d.abast.length || d.serv.length ? '<div class="acoes-linha"><button class="btn pequeno" data-act="csv" data-tipo="abast">Baixar abastecimentos (planilha)</button><button class="btn pequeno" data-act="csv" data-tipo="serv">Baixar serviços (planilha)</button></div>' : "");
};

/* ---------- MAIS ---------- */
function ficha(c) {
  const { m } = c, d = G.dadosModelo(m), url = (entrada(m) || {}).manual, esd = /esd/i.test(m.versao || "");
  let linhas = [];
  if (K.ehBros150(m)) {
    linhas = [["Óleo do motor", "SAE 20W-50 4T"], ["Quantidade na troca", "1,0 litro"], ["Vela", "NGK CPR8EA-9"], ["Pneu dianteiro", "22 psi"], ["Pneu traseiro", "22 psi (29 com garupa)"], ["Folga da corrente", "20 a 30 mm"]];
    if (esd) linhas.push(["Fluido de freio", "DOT 4"]);
  }
  const ordem = ["Motor", "Potência", "Torque", "Câmbio", "Peso", "Alimentação", "Pneu dianteiro", "Pneu traseiro", "Freios", "Óleo do motor", "Produção"];
  const extra = Object.entries(d.detalhes).filter(([k]) => !linhas.some(l => l[0] === k)).sort((x, y) => { const i = ordem.indexOf(x[0]), j = ordem.indexOf(y[0]); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
  const topo = [];
  if (d.categoria) topo.push(["Categoria", d.categoria]);
  topo.push(["Tanque", m.tanque ? dec(m.tanque, m.tanque % 1 ? 1 : 0) + " litros" : "não informado"], ["Reserva", m.reserva ? dec(m.reserva, 1) + " litros" : "não informada"]);
  linhas = topo.concat(extra, linhas);
  if (m.consumo) linhas.push(["Consumo informado", dec(m.consumo, 1) + " km/l"]);
  const procurar = '<a href="https://www.google.com/search?q=' + encodeURIComponent(m.modelo + " " + m.ano + " ficha técnica") + '" target="_blank" rel="noopener">Procurar ficha técnica na internet</a>';
  let nota;
  if (K.ehBros150(m)) nota = 'Óleo, vela e pneus vêm do <a href="https://www.honda.com.br/pos-venda/motos/sites/customer_service_motos/files/manuais/NXR%20150%20Bros%202010%20MIX.pdf" target="_blank" rel="noopener">manual da NXR150 Bros Mix 2010</a>, da mesma linha flex. A capacidade de 12 litros vem da ficha técnica da moto. A reserva é uma estimativa: confira na sua.';
  else if (d.existe) nota = "Valores de referência do modelo" + (d.fonte ? ' (<a href="' + esc(d.fonte) + '" target="_blank" rel="noopener">fonte</a>)' : "") + ". Mudam conforme o ano e a versão: confira no manual da sua moto." + (d.obs ? " " + esc(d.obs) : "");
  else nota = "Este modelo não está no catálogo do app. Preencha o que faltar em Editar moto. " + procurar + ".";
  const aplicar = d.tanque && (!m.tanque || !m.reserva) ? '<button class="btn pequeno" data-act="aplicarCatalogo" data-id="' + esc(m.id) + '">Usar tanque e reserva do catálogo</button>' : "";
  return '<dl class="ficha">' + linhas.map(([k, v]) => "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>").join("") + '</dl><p class="muted">' + nota + "</p>" + aplicar +
    (url ? '<p class="muted"><a href="' + esc(url) + '" target="_blank" rel="noopener">Biblioteca de manuais</a>' + (d.existe ? " · " + procurar : "") + "</p>" : d.existe ? '<p class="muted">' + procurar + "</p>" : "");
}
G.telas.mais = c => {
  const { m, d, docs } = c, tema = S.db.prefs.tema, instalado = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const ganhos = d.ganhos.filter(x => x.data.startsWith(c.h.slice(0, 7))).reduce((s, x) => s + x.receita - x.despesa, 0);
  return '<div class="titulo-linha"><h1>Mais</h1></div>' +
    '<section class="secao moto-card"><div class="moto-topo">' + G.avatar(m, "g") + '<div><h2>' + esc(m.modelo) + '</h2><p class="muted">' + esc(m.ano) + (m.versao ? " " + esc(m.versao) : "") + '</p></div></div>' + G.fotoHero(m) + ficha(c) +
    '<div class="acoes-linha"><button class="btn pequeno primario" data-act="editarMoto" data-id="' + esc(m.id) + '">Editar moto</button><button class="btn pequeno" data-act="garagem">Minha garagem' + (S.db.motos.length > 1 ? " (" + S.db.motos.length + ")" : "") + "</button></div></section>" +
    secao("Documentos", docs.length ? '<div class="lista">' + docs.map(x => linha({ attrs: 'data-act="abrirDoc" data-id="' + esc(x.id) + '"', esq: '<span class="ponto ' + x.s.nivel + '"></span>', t: esc(x.nome), s: esc(dataBR(x.data)), dir: chip(x.s.nivel, x.s.texto) })).join("") + "</div>" :
      vazio("Guarde o vencimento do licenciamento, IPVA, seguro e CNH. O app avisa quando estiver perto."), '<button class="btn pequeno" data-act="novoDoc">Adicionar</button>') +
    secao("Ferramentas", '<div class="lista">' + linha({ attrs: 'data-act="viagem"', esq: '<span class="icone-ev">' + ico.moto + "</span>", t: "Calculadora de viagem", s: "Litros, custo e paradas para abastecer", dir: ico.seta }) +
      linha({ attrs: 'data-act="ganhos"', esq: '<span class="icone-ev">' + ico.mais2 + "</span>", t: "Entregas e corridas", s: ganhos ? "Lucro do mês: " + reais(ganhos) : "Registre receita e despesas do dia", dir: ico.seta }) + "</div>") +
    secao("Seus dados", '<p class="muted">Tudo fica guardado neste aparelho' + (S.db.prefs.backup ? ". Última cópia: " + G.rotuloData(new Date(S.db.prefs.backup).toISOString().slice(0, 10)) + "." : ". Você ainda não salvou nenhuma cópia.") + '</p><div class="lista">' +
      linha({ attrs: 'data-act="copia"', t: "Salvar uma cópia", s: "Arquivo com todas as motos, fotos e registros", dir: ico.seta }) +
      linha({ attrs: 'data-act="importar"', t: "Restaurar uma cópia", s: "Troca os dados deste aparelho pelos do arquivo", dir: ico.seta }) +
      (S.temAnterior() ? linha({ attrs: 'data-act="desfazerRestauro"', t: "Desfazer a última restauração", s: "Volta ao que havia antes", dir: ico.seta }) : "") +
      linha({ attrs: 'data-act="apagarTudo"', cls: "perigo", t: "Apagar todos os dados", s: "Remove tudo deste aparelho", dir: ico.seta }) + "</div>" +
      (S.falhou ? '<p class="erro">Este navegador não deixou salvar os dados. Eles se perdem ao fechar a página. Salve uma cópia.</p>' : "")) +
    secao("Aparência", '<div class="seg solo" role="group" aria-label="Tema">' + [["auto", "Automático"], ["claro", "Claro"], ["escuro", "Escuro"]].map(([v, n]) => '<button type="button" data-tema="' + v + '" aria-pressed="' + (tema === v) + '">' + n + "</button>").join("") + "</div>") +
    (instalado ? "" : secao("Aplicativo", '<p class="muted">Instale para abrir como app, em tela cheia e sem internet.</p><button class="btn" data-act="instalar">Instalar aplicativo</button><p class="muted" id="ajuda-instalar" hidden></p>')) +
    '<p class="rodape muted">Minha Garagem 6.0</p>';
};
})(window);
