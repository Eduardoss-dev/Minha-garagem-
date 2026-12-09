/* forms.js: formulários, detalhes e ações do app. */
(function (root) {
"use strict";
const K = root.Core, S = root.Store, G = root.G, { esc, num, dec, reais, dataBR, lerKm, lerDec } = K, { $, $$, U, ico, campo, segmento, chave, cabecalho } = G;
const hoje = () => K.hojeISO();
const fmt2 = x => (Math.round(x * 100) / 100).toFixed(2).replace(".", ",");
const pisoKm = d => Math.max(0, ...d.abast.map(x => x.km), ...d.serv.map(x => x.km), ...d.niveis.map(x => x.km));
const botoes = (ok, extra = "") => '<p class="erro" id="f-erro" role="alert" hidden></p><div class="botoes">' + extra + '<button type="button" class="btn" data-act="fechar">Cancelar</button><button class="btn primario">' + esc(ok) + "</button></div>";
const gravar = () => { if (!S.salvar()) G.toast("Este navegador não deixou salvar. Salve uma cópia dos dados em Mais."); };
G.gravar = gravar;
function avancarKm(data, km) {
  const d = S.dados();
  if (km > d.km && data >= d.kmData) { d.km = km; d.kmData = data; d.leituras = (d.leituras || []).filter(x => x.data !== data && x.km <= km).concat({ data, km }).slice(-60); }
}
const ligar = (f, fn) => { const form = $("#form"); form.onsubmit = e => { e.preventDefault(); const erro = fn(); G.erro(erro); }; return form; };
const pronto = (msg, opt = {}) => { G.fechar(); if (opt.aba) U.aba = opt.aba; G.render(); if (opt.topo) scrollTo(0, 0); if (msg) G.toast(msg, opt.acao); };

/* apagar sem pedir confirmação: aparece "Desfazer" */
G.apagar = function (col, id, msg) {
  const mid = S.db.ativa, d = S.dados(), i = d[col].findIndex(x => x.id === id); if (i < 0) return;
  const [rec] = d[col].splice(i, 1); gravar(); G.fechar(); G.render();
  G.toast(msg, { rotulo: "Desfazer", fn: () => { const dd = S.db.dados[mid]; if (dd) { dd[col].splice(Math.min(i, dd[col].length), 0, rec); gravar(); G.render(); } } });
};
G.confirmar = function ({ titulo, texto, ok, perigo, fn }) {
  G.folha(cabecalho(titulo) + '<p class="corpo-texto">' + texto + '</p><div class="botoes"><button type="button" class="btn" data-act="fechar">Cancelar</button><button type="button" class="btn ' + (perigo ? "perigo" : "primario") + '" id="confirmar-ok">' + esc(ok) + "</button></div>", { rotulo: titulo, foco: false });
  $("#confirmar-ok").onclick = () => { fn(); };
};

/* ---------- km ---------- */
G.formKm = function () {
  const d = S.dados(), piso = pisoKm(d);
  G.folha(cabecalho("Atualizar km", "Hodômetro no app: " + num(d.km) + " km") + '<form id="form" novalidate>' + campo("km", "Km no painel", { valor: d.km, modo: "numeric", sufixo: "km", len: 9 }) + '<p class="ajuda-grande" id="km-dif" aria-live="polite"></p>' + botoes("Salvar") + "</form>", { rotulo: "Atualizar km" });
  const dif = () => { const k = lerKm($("#f-km").value); $("#km-dif").textContent = k > d.km ? "Você rodou " + num(k - d.km) + " km desde " + dataBR(d.kmData) + "." : ""; };
  $("#f-km").oninput = dif; dif(); $("#f-km").select();
  ligar(null, () => {
    const km = lerKm($("#f-km").value);
    if (!km) return "Informe o km do painel.";
    if (km < piso) return "Já existe um registro com " + num(piso) + " km. O km não pode ser menor que isso.";
    d.km = km; d.kmData = hoje(); d.leituras = (d.leituras || []).filter(x => x.data !== hoje() && x.km <= km).concat({ data: hoje(), km }).slice(-60);
    gravar(); pronto("Km atualizado.");
  });
};

/* ---------- abastecer ---------- */
G.abastecer = function (ed) {
  const c = G.calc(), { m, d, h } = c, cap = m.tanque, ult = K.ordenar(d.abast).pop();
  const v = ed || { data: h, km: d.km, comb: ult ? ult.comb : "gasolina", litros: "", valor: "", posto: ult ? ult.posto : "", cheio: true };
  const refPreco = [...d.abast].reverse().find(x => x.comb === v.comb);
  G.folha(cabecalho(ed ? "Editar abastecimento" : "Abastecer", ed ? dataBR(ed.data) : "") + '<form id="form" novalidate><div class="previa" id="previa" aria-live="polite"></div>' +
    '<div class="duas">' + campo("data", "Data", { tipo: "date", valor: v.data, max: h, modo: "none" }) + campo("km", "Km no painel", { valor: v.km, modo: "numeric", sufixo: "km", len: 9 }) + "</div>" +
    segmento("comb", "Combustível", [["gasolina", "Gasolina"], ["etanol", "Etanol"], ["mistura", "Mistura"]], v.comb) +
    '<div class="duas">' + campo("litros", "Litros", { valor: ed ? String(v.litros).replace(".", ",") : "", modo: "decimal", sufixo: "L", ph: "8,2", len: 7 }) +
    campo("preco", "Preço por litro", { valor: ed ? fmt2(v.valor / v.litros) : "", modo: "decimal", sufixo: "R$", ph: refPreco ? fmt2(refPreco.valor / refPreco.litros) : "6,19", len: 7 }) + "</div>" +
    campo("valor", "Total pago", { valor: ed ? fmt2(v.valor) : "", modo: "decimal", sufixo: "R$", ph: "50,00", len: 9, ajuda: "Digite dois dos três campos e o app calcula o outro." }) +
    campo("posto", "Posto (opcional)", { valor: v.posto }) +
    chave("cheio", "Completei o tanque", v.cheio, "Marque quando encher até a boca. É isso que deixa o nível e o consumo certos.") +
    botoes(ed ? "Salvar alterações" : "Salvar abastecimento") + "</form>", { rotulo: ed ? "Editar abastecimento" : "Abastecer" });
  const val = () => ({ data: $("#f-data").value, km: lerKm($("#f-km").value), comb: $("input[name=comb]:checked").value, litros: lerDec($("#f-litros").value), preco: lerDec($("#f-preco").value), valor: lerDec($("#f-valor").value), posto: $("#f-posto").value.trim(), cheio: $("#f-cheio").checked });
  const previa = () => {
    const el = $("#previa"); if (!el) return;
    if (!(cap > 0)) { el.innerHTML = ""; return; }
    const x = val();
    if (!(x.litros > 0) || !(x.km > 0)) { el.innerHTML = '<div class="previa-mini">' + G.tanqueSVG({ pct: (c.tank ? c.tank.pct : 0), reserva: m.reserva / cap, comb: x.comb, mini: true, rotulo: "Tanque" }) + '</div><p class="muted">Digite os litros para ver como fica o tanque.</p>'; return; }
    const novo = { id: "__novo", data: x.data || h, km: x.km, comb: x.comb, litros: x.litros, valor: 0, cheio: x.cheio, ts: ed ? ed.ts : Date.now() };
    const sim = K.simularTanque({ abast: [...d.abast.filter(y => !ed || y.id !== ed.id), novo], niveis: d.niveis, km: Math.max(x.km, d.km), moto: m }), p = sim.porId.__novo;
    const t = p.excesso || p.transbordou ? " Isso passa da capacidade de " + dec(cap, 0) + " L. Confira os litros." : p.incerto ? " (palpite, o tanque ainda não foi calibrado)" : "";
    el.innerHTML = '<div class="previa-mini">' + G.tanqueSVG({ pct: p.depois / cap, antes: p.antes / cap, reserva: m.reserva / cap, comb: x.comb, mini: true, rotulo: "Tanque de " + dec(p.antes, 1) + " para " + dec(p.depois, 1) + " litros" }) + "</div>" +
      "<p>" + (x.cheio ? "Já tinha cerca de <strong>" + dec(p.antes, 1) + " L</strong>. " : "") + "Fica com <strong>" + dec(p.depois, 1) + " L</strong>" + (x.cheio ? " (cheio)" : "") + "." + esc(t) + "</p>";
  };
  const form = $("#form");
  form.addEventListener("input", e => {
    const L = lerDec($("#f-litros").value), P = lerDec($("#f-preco").value), V = lerDec($("#f-valor").value);
    if (e.target.id === "f-litros") { if (P > 0) $("#f-valor").value = fmt2(L * P); else if (V > 0 && L > 0) $("#f-preco").value = fmt2(V / L); }
    else if (e.target.id === "f-preco") { if (L > 0) $("#f-valor").value = fmt2(L * P); }
    else if (e.target.id === "f-valor") { if (L > 0) $("#f-preco").value = fmt2(V / L); }
    previa();
  });
  form.addEventListener("change", previa); previa();
  ligar(null, () => {
    const x = val();
    if (!x.data || x.data > h) return "Informe uma data até hoje.";
    if (!x.km) return "Informe o km do painel.";
    if (!(x.litros > 0)) return "Informe quantos litros entraram.";
    if (cap > 0 && x.litros > cap + 1) return "Confira os litros. O tanque da moto cabe " + dec(cap, 0) + " L.";
    const valor = x.valor > 0 ? x.valor : x.preco > 0 ? x.litros * x.preco : 0;
    if (!(valor > 0)) return "Informe o total pago ou o preço por litro.";
    const novo = { id: ed ? ed.id : S.uid(), data: x.data, km: x.km, comb: x.comb, litros: K.arred(x.litros, 2), valor: K.arred(valor, 2), posto: x.posto, cheio: x.cheio, ts: ed ? ed.ts : Date.now() };
    const seq = K.validarSequencia([...d.abast, ...d.niveis], novo, ed && ed.id); if (seq) return seq;
    if (ed) d.abast[d.abast.findIndex(y => y.id === ed.id)] = novo; else d.abast.push(novo);
    avancarKm(novo.data, novo.km); gravar();
    const t = G.calc().tank;
    pronto(ed ? "Abastecimento atualizado." : "Abastecimento salvo." + (t ? " Tanque com " + dec(t.atual, 1) + " L." : ""), ed ? {} : { aba: "inicio", topo: true });
  });
};

/* ---------- nível do tanque ---------- */
G.formReserva = function () {
  const { m, d, h } = G.calc();
  if (!(m.tanque > 0) || !(m.reserva > 0)) { G.folha(cabecalho("Entrei na reserva") + '<p class="corpo-texto">Informe a capacidade do tanque e o tamanho da reserva para usar este atalho.</p><div class="botoes"><button class="btn primario" data-act="editarMoto" data-id="' + esc(m.id) + '">Editar moto</button></div>'); return; }
  G.folha(cabecalho("Entrei na reserva", "Quando você virar a torneira para RES") + '<form id="form" novalidate><p class="corpo-texto">O app passa a considerar <strong>' + dec(m.reserva, 1) + " L</strong> no tanque a partir do km abaixo e recalcula o resto.</p>" +
    campo("km", "Km em que entrou na reserva", { valor: d.km, modo: "numeric", sufixo: "km", len: 9, ajuda: "Foi há alguns km? Corrija aqui." }) + botoes("Registrar reserva") + "</form>", { rotulo: "Entrei na reserva" });
  ligar(null, () => {
    const km = lerKm($("#f-km").value); if (!km) return "Informe o km.";
    const n = { id: S.uid(), data: h, km, litros: m.reserva, tipo: "reserva", ts: Date.now() };
    const seq = K.validarSequencia([...d.abast, ...d.niveis], n); if (seq) return seq;
    d.niveis.push(n); avancarKm(h, km); gravar();
    const t = G.calc().tank; pronto("Reserva registrada." + (t ? " Dá para rodar cerca de " + num(t.autonomia) + " km." : ""), { aba: "inicio", topo: true });
  });
};
G.formNivel = function () {
  const { m, d, h, tank } = G.calc(), cap = m.tanque;
  if (!(cap > 0)) { G.folha(cabecalho("Ajustar nível") + '<p class="corpo-texto">Informe a capacidade do tanque para ajustar o nível.</p><div class="botoes"><button class="btn primario" data-act="editarMoto" data-id="' + esc(m.id) + '">Editar moto</button></div>'); return; }
  const ini = Math.round((tank ? tank.atual : 0) * 2) / 2;
  const rapido = [["Vazio", 0], ["Reserva", m.reserva], ["Metade", cap / 2], ["Cheio", cap]].filter(x => x[0] !== "Reserva" || m.reserva > 0);
  G.folha(cabecalho("Ajustar nível", "Olhou no tanque? Diga quanto tem.") + '<form id="form" novalidate><div class="previa-nivel" id="previa-nivel"></div>' +
    '<label class="campo"><span class="rot">Litros no tanque agora: <b id="nv-txt"></b></span><input type="range" id="f-nivel" min="0" max="' + cap + '" step="0.5" value="' + Math.min(cap, ini) + '"></label>' +
    '<div class="atalhos">' + rapido.map(([n, v]) => '<button type="button" class="filtro" data-nivel="' + v + '">' + n + "</button>").join("") + "</div>" +
    campo("km", "Km do painel", { valor: d.km, modo: "numeric", sufixo: "km", len: 9 }) + botoes("Salvar nível") + "</form>", { rotulo: "Ajustar nível", foco: false });
  const atual = () => Number($("#f-nivel").value);
  const mostra = () => {
    const v = atual(); $("#nv-txt").textContent = dec(v, 1) + " L";
    $("#previa-nivel").innerHTML = G.tanqueSVG({ pct: v / cap, reserva: m.reserva / cap, comb: tank ? tank.comb : "gasolina", mini: true, rotulo: "Tanque com " + dec(v, 1) + " litros" });
  };
  $("#f-nivel").oninput = mostra; mostra();
  $$("[data-nivel]").forEach(b => b.onclick = () => { $("#f-nivel").value = b.dataset.nivel; mostra(); });
  ligar(null, () => {
    const km = lerKm($("#f-km").value); if (!km) return "Informe o km.";
    const n = { id: S.uid(), data: h, km, litros: atual(), tipo: "manual", ts: Date.now() };
    const seq = K.validarSequencia([...d.abast, ...d.niveis], n); if (seq) return seq;
    d.niveis.push(n); avancarKm(h, km); gravar(); pronto("Nível ajustado.", { aba: "inicio", topo: true });
  });
};

/* ---------- detalhes de um abastecimento ---------- */
G.abrirAbast = function (id) {
  const c = G.calc(), { d, m } = c, x = d.abast.find(y => y.id === id); if (!x) return;
  const p = c.tank && c.tank.porId[id], cap = m.tanque, t = c.tr.find(y => y.id === id);
  const ord = K.ordenar([...d.abast, ...d.niveis]), i = ord.findIndex(y => y.id === id), ant = i > 0 ? ord[i - 1] : null;
  let arte = "";
  if (p && cap > 0) {
    U.visto.detalhe = { depois: p.antes / cap, antes: p.antes / cap };
    arte = '<div class="tanque-arte detalhe">' + G.tanqueSVG({ pct: p.depois / cap, antes: p.antes / cap, reserva: m.reserva / cap, comb: x.comb, chave: "detalhe", capacidade: cap, rotulo: "Tanque de " + dec(p.antes, 1) + " para " + dec(p.depois, 1) + " litros" }) + "</div>" +
      '<p class="legenda-tanque"><span><i class="sw b-' + x.comb + '"></i>Já tinha ' + (p.incerto ? "(palpite) " : "") + dec(p.antes, 1) + ' L</span><span><i class="sw b-' + x.comb + ' claro"></i>Entrou ' + dec(p.adicionado, 1) + " L</span><span>Ficou com " + dec(p.depois, 1) + " L</span></p>";
  }
  const f = [["Combustível", K.COMB[x.comb].nome], ["Litros", dec(x.litros, 2) + " L"], ["Preço por litro", reais(x.valor / x.litros)], ["Total pago", reais(x.valor)], ["Km do painel", num(x.km)], ["Tanque", x.cheio ? "completado" : "abastecimento parcial"]];
  if (x.posto) f.push(["Posto", x.posto]);
  if (ant && x.km > ant.km) f.push(["Rodou desde o registro anterior", num(x.km - ant.km) + " km"]);
  if (t) { f.push(["Consumo no trecho", dec(t.kml, 1) + " km/l" + (t.suspeito ? " (confira os dados)" : "")]); if (t.km) f.push(["Combustível por km", reais(t.valor / t.km)]); }
  const precisao = p && p.erro != null && isFinite(p.erro) && p.antes != null ? '<p class="muted">Antes deste abastecimento o app estimava ' + dec(Math.max(0, p.antes + p.erro), 1) + " L. O real era " + dec(p.antes, 1) + " L.</p>" : "";
  G.folha(cabecalho("Abastecimento", dataBR(x.data)) + arte + '<dl class="ficha">' + f.map(([k, v]) => "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>").join("") + "</dl>" + precisao +
    '<div class="botoes"><button class="btn perigo" data-act="apagarAbast" data-id="' + esc(id) + '">Apagar</button><button class="btn primario" data-act="editarAbast" data-id="' + esc(id) + '">Editar</button></div>', { rotulo: "Detalhes do abastecimento", foco: false });
  G.animarTanques($("#sheet"));
};
G.abrirNivel = function (id) {
  const d = S.dados(), n = d.niveis.find(y => y.id === id); if (!n) return;
  G.folha(cabecalho(n.tipo === "reserva" ? "Entrou na reserva" : "Nível ajustado", dataBR(n.data)) + '<dl class="ficha"><dt>Litros no tanque</dt><dd>' + dec(n.litros, 1) + " L</dd><dt>Km do painel</dt><dd>" + num(n.km) + '</dd></dl><p class="muted">Este registro calibra o nível do tanque a partir daqui.</p><div class="botoes"><button class="btn perigo" data-act="apagarNivel" data-id="' + esc(id) + '">Apagar</button><button class="btn" data-act="fechar">Fechar</button></div>', { rotulo: "Ajuste de nível", foco: false });
};

/* ---------- serviços e intervalos ---------- */
G.formServico = function (item, ed) {
  const { d, h } = G.calc();
  const v = ed || { data: h, km: d.km, nome: "", valor: "", obs: "" }, it = item || (ed && ed.item ? { id: ed.item, nome: ed.nome } : null);
  G.folha(cabecalho(ed ? "Editar serviço" : it ? it.nome : "Outro serviço", ed ? dataBR(ed.data) : "") + '<form id="form" novalidate>' + (it ? "" : campo("nome", "O que foi feito", { valor: v.nome, ph: "Ex.: troca de bateria", req: false })) +
    '<div class="duas">' + campo("data", "Data", { tipo: "date", valor: v.data, max: h, modo: "none" }) + campo("km", "Km no painel", { valor: v.km, modo: "numeric", sufixo: "km", len: 9 }) + "</div>" +
    campo("valor", "Quanto custou (opcional)", { valor: ed && v.valor ? fmt2(v.valor) : "", modo: "decimal", sufixo: "R$", len: 9 }) + campo("obs", "Observação (opcional)", { valor: v.obs, len: 200 }) +
    botoes(ed ? "Salvar alterações" : "Registrar serviço", ed ? '<button type="button" class="btn perigo" data-act="apagarServ" data-id="' + esc(ed.id) + '">Apagar</button>' : "") + "</form>", { rotulo: "Registrar serviço" });
  ligar(null, () => {
    const x = { data: $("#f-data").value, km: lerKm($("#f-km").value), valor: lerDec($("#f-valor").value), obs: $("#f-obs").value.trim(), nome: it ? it.nome : $("#f-nome").value.trim() };
    if (!x.nome) return "Escreva o que foi feito.";
    if (!x.data || x.data > h) return "Informe uma data até hoje.";
    if (!x.km) return "Informe o km do painel.";
    const r = { id: ed ? ed.id : S.uid(), data: x.data, km: x.km, item: it ? it.id : "", nome: x.nome, valor: x.valor, obs: x.obs };
    if (ed) d.serv[d.serv.findIndex(y => y.id === ed.id)] = r; else d.serv.push(r);
    avancarKm(x.data, x.km); gravar(); pronto(ed ? "Serviço atualizado." : "Serviço registrado.");
  });
};
G.formIntervalo = function (it) {
  const d = S.dados(), i = K.intervaloDe(it, d.ajustes);
  G.folha(cabecalho(it.nome, "De quanto em quanto tempo repetir") + '<form id="form" novalidate>' + campo("km", "A cada quantos km (0 ignora)", { valor: i.km, modo: "numeric", sufixo: "km" }) + campo("dias", "Ou a cada quantos dias (0 ignora)", { valor: i.dias, modo: "numeric", sufixo: "dias" }) +
    botoes("Salvar", d.ajustes[it.id] ? '<button type="button" class="btn" data-act="padraoIntervalo" data-id="' + esc(it.id) + '">Voltar ao padrão</button>' : "") + "</form>", { rotulo: "Mudar intervalo" });
  ligar(null, () => {
    const km = lerKm($("#f-km").value), dias = lerKm($("#f-dias").value); if (!km && !dias) return "Informe km ou dias.";
    d.ajustes[it.id] = { km, dias }; gravar(); pronto("Intervalo salvo.");
  });
};

/* ---------- documentos ---------- */
G.formDoc = function (ed) {
  G.folha(cabecalho(ed ? "Editar documento" : "Novo documento", "Venceu ou vai vencer? O app avisa.") + '<form id="form" novalidate>' +
    '<div class="atalhos">' + ["Licenciamento", "IPVA", "Seguro", "CNH"].map(n => '<button type="button" class="filtro" data-nome="' + n + '">' + n + "</button>").join("") + "</div>" +
    campo("nome", "Documento", { valor: ed ? ed.nome : "", ph: "Ex.: Licenciamento", len: 60 }) + campo("data", "Vencimento", { tipo: "date", valor: ed ? ed.data : "", modo: "none" }) +
    botoes(ed ? "Salvar alterações" : "Adicionar", ed ? '<button type="button" class="btn perigo" data-act="apagarDoc" data-id="' + esc(ed.id) + '">Apagar</button>' : "") + "</form>", { rotulo: "Documento" });
  $$("[data-nome]").forEach(b => b.onclick = () => { $("#f-nome").value = b.dataset.nome; });
  ligar(null, () => {
    const nome = $("#f-nome").value.trim(), data = $("#f-data").value;
    if (!nome) return "Escreva o nome do documento."; if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return "Informe a data de vencimento.";
    const d = S.dados();
    if (ed) Object.assign(d.docs.find(x => x.id === ed.id), { nome, data }); else d.docs.push({ id: S.uid(), nome, data });
    gravar(); pronto("Documento salvo.");
  });
};

/* ---------- viagem ---------- */
G.formViagem = function () {
  const c = G.calc(), { m, d, tank } = c, ult = K.ordenar(d.abast).pop();
  G.folha(cabecalho("Calculadora de viagem", "Quanto vai gastar e onde parar") + '<form id="form" novalidate>' + campo("dist", "Distância", { modo: "decimal", sufixo: "km", ph: "350" }) +
    '<div class="duas">' + campo("kml", "Consumo", { valor: tank ? dec(tank.kml, 1) : m.consumo ? dec(m.consumo, 1) : "", modo: "decimal", sufixo: "km/l" }) + campo("preco", "Preço do litro", { valor: ult ? fmt2(ult.valor / ult.litros) : "", modo: "decimal", sufixo: "R$" }) + "</div>" +
    '<div class="resultado" id="v-res" role="status" aria-live="polite"><p class="muted">Digite a distância.</p></div><div class="botoes"><button type="button" class="btn primario" data-act="fechar">Fechar</button></div></form>', { rotulo: "Calculadora de viagem" });
  const calc = () => {
    const r = K.viagem({ distancia: lerDec($("#f-dist").value), kml: lerDec($("#f-kml").value), preco: lerDec($("#f-preco").value), capacidade: m.tanque, reserva: m.reserva });
    $("#v-res").innerHTML = r ? "<p><strong>" + dec(r.litros, 1) + " L</strong>" + (r.custo ? " e <strong>" + reais(r.custo) + "</strong>" : "") + " de combustível.</p>" + (r.paradas != null ? "<p>" + (r.paradas === 0 ? "Dá para ir sem parar, saindo com o tanque cheio." : "Saindo com o tanque cheio, pare para abastecer <strong>" + r.paradas + (r.paradas === 1 ? " vez" : " vezes") + "</strong>.") + "</p><p class=\"muted\">Autonomia por tanque cheio: " + num(r.autonomia) + " km, usando a reserva só em emergência.</p>" : "") : '<p class="muted">Informe a distância e o consumo.</p>';
  };
  $("#form").addEventListener("input", calc); $("#form").onsubmit = e => e.preventDefault();
};

/* ---------- entregas e corridas ---------- */
G.formGanhos = function () {
  const d = S.dados(), h = hoje(), recentes = [...d.ganhos].sort((a, b) => a.data < b.data ? 1 : -1).slice(0, 10), mes = d.ganhos.filter(x => x.data.startsWith(h.slice(0, 7))).reduce((s, x) => s + x.receita - x.despesa, 0);
  G.folha(cabecalho("Entregas e corridas", "Lucro do mês: " + reais(mes)) + '<form id="form" novalidate><div class="duas">' + campo("receita", "Recebeu hoje", { modo: "decimal", sufixo: "R$" }) + campo("despesa", "Gastou hoje", { modo: "decimal", sufixo: "R$" }) + "</div>" + campo("data", "Data", { tipo: "date", valor: h, max: h, modo: "none" }) + botoes("Registrar") + "</form>" +
    (recentes.length ? '<h3 class="mes-titulo">Últimos registros</h3><div class="lista">' + recentes.map(x => '<div class="linha"><span class="meio"><b>' + reais(x.receita - x.despesa) + "</b><small>" + esc(dataBR(x.data)) + ", recebeu " + reais(x.receita) + ", gastou " + reais(x.despesa) + '</small></span><button type="button" class="icone" data-act="apagarGanho" data-id="' + esc(x.id) + '" aria-label="Apagar registro">' + ico.lixo + "</button></div>").join("") + "</div>" : ""), { rotulo: "Entregas e corridas" });
  ligar(null, () => {
    const receita = lerDec($("#f-receita").value), despesa = lerDec($("#f-despesa").value), data = $("#f-data").value;
    if (!receita && !despesa) return "Informe quanto recebeu ou gastou."; if (!data || data > h) return "Informe uma data até hoje.";
    d.ganhos.push({ id: S.uid(), data, receita, despesa }); gravar(); G.render(); G.toast("Registrado."); G.formGanhos();
  });
};

/* ---------- moto e garagem ---------- */
G.garagem = function () {
  const ativa = S.db.ativa;
  G.folha(cabecalho("Minha garagem", S.db.motos.length + (S.db.motos.length === 1 ? " motocicleta" : " motocicletas")) + '<div class="lista garagem">' + S.db.motos.map(m => {
    const d = S.db.dados[m.id];
    return '<div class="linha moto-linha' + (m.id === ativa ? " ativa" : "") + '">' + G.avatar(m) + '<span class="meio"><b>' + esc(m.modelo) + "</b><small>" + esc(m.ano) + (m.versao ? " " + esc(m.versao) : "") + ", " + num(d.km) + " km</small>" + (m.id === ativa ? '<small class="ativa-tag">Moto ativa</small>' : "") + "</span>" +
      '<span class="acoes-mini">' + (m.id === ativa ? "" : '<button class="btn pequeno primario" data-act="abrirMoto" data-id="' + esc(m.id) + '">Abrir</button>') + '<button class="icone" data-act="editarMoto" data-id="' + esc(m.id) + '" aria-label="Editar ' + esc(m.modelo) + '">' + ico.lapis + '</button><button class="icone perigo" data-act="excluirMoto" data-id="' + esc(m.id) + '" aria-label="Excluir ' + esc(m.modelo) + '">' + ico.lixo + "</button></span></div>";
  }).join("") + '</div><div class="botoes"><button class="btn primario largo" data-act="novaMoto">' + ico.mais2 + "Adicionar motocicleta</button></div>", { rotulo: "Minha garagem", foco: false });
};
G.formMoto = function (m) {
  const novo = !m, cat = G.catalogo();
  let foto;  /* undefined = não mexeu, null = removeu, texto = nova */
  const pre = novo ? { modelo: "", ano: new Date().getFullYear(), versao: "", tanque: "", reserva: "", consumo: "" } : m;
  const fotoAtual = () => foto === undefined ? (novo ? null : S.foto(m.id)) : foto;
  const arteFoto = () => { const f = fotoAtual(), mm = { id: novo ? "x" : m.id, modelo: $("#f-modelo") ? $("#f-modelo").value.trim() : pre.modelo }; return f ? '<img src="' + f + '" alt="Foto da moto">' : G.avatar(mm, "g").replace('class="avatar g"', 'class="avatar g sem-borda"'); };
  G.folha(cabecalho(novo ? "Nova motocicleta" : "Editar motocicleta") + '<form id="form" novalidate>' +
    (novo ? '<label class="campo"><span class="rot">Fabricante</span><span class="entrada"><select id="f-marca"><option value="">Todas as marcas</option>' + G.marcas.map(b => "<option>" + b + "</option>").join("") + '</select></span></label>' +
      campo("busca", "Buscar modelo", { tipo: "search", ph: "Ex.: Bros, R3, Ténéré" }) + '<div class="modelos" id="modelos"></div>' : "") +
    campo("modelo", "Modelo", { valor: pre.modelo, ph: "Escolha acima ou digite", len: 60 }) +
    '<div class="duas">' + campo("ano", "Ano", { valor: pre.ano, modo: "numeric", len: 4 }) + campo("versao", "Versão (opcional)", { valor: pre.versao, ph: "Ex.: ES, ESD, ABS", len: 40 }) + "</div>" +
    (novo ? campo("km", "Km atual do painel", { valor: "", modo: "numeric", sufixo: "km", len: 9 }) : "") +
    '<div class="duas">' + campo("tanque", "Tanque", { valor: pre.tanque ? String(pre.tanque).replace(".", ",") : "", modo: "decimal", sufixo: "L", ph: "12", len: 5 }) + campo("reserva", "Reserva", { valor: pre.reserva ? String(pre.reserva).replace(".", ",") : "", modo: "decimal", sufixo: "L", ph: "3", len: 5 }) + "</div>" +
    '<p class="muted" id="dica-moto">A reserva é o que sobra quando você vira a torneira para RES. Se não souber, deixe 3 L e ajuste depois.</p>' +
    campo("consumo", "Consumo (opcional)", { valor: pre.consumo ? String(pre.consumo).replace(".", ",") : "", modo: "decimal", sufixo: "km/l", len: 5, ajuda: "Ponto de partida. O app passa a usar o consumo medido nos abastecimentos." }) +
    '<div class="foto-campo"><div class="foto-previa" id="foto-previa">' + arteFoto() + '</div><div class="foto-botoes"><label class="btn pequeno">' + ico.camera + 'Escolher foto<input type="file" id="f-foto" accept="image/*" hidden></label><button type="button" class="btn pequeno" id="rm-foto">Remover foto</button></div></div>' +
    botoes(novo ? "Cadastrar moto" : "Salvar alterações") + "</form>", { rotulo: novo ? "Nova motocicleta" : "Editar motocicleta", foco: !novo });
  const norm = x => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const preencher = nome => {
    const d = G.dadosModelo({ modelo: nome, ano: lerKm($("#f-ano").value) }), dica = $("#dica-moto");
    if (d.tanque) {
      if (!$("#f-tanque").value) $("#f-tanque").value = String(d.tanque).replace(".", ",");
      if (!$("#f-reserva").value) $("#f-reserva").value = String(d.reserva || G.reservaEstimada(d.tanque)).replace(".", ",");
      dica.textContent = d.reservaEst ? "Tanque do catálogo. A reserva é uma estimativa para este modelo: ajuste quando souber." : "Tanque e reserva do catálogo. Confira na sua moto.";
    }
    $("#foto-previa").innerHTML = arteFoto();
    if (nome.length > 2) G.fotoModelo.buscar(nome);
    return d;
  };
  if (novo) {
    const lista = () => {
      const marca = $("#f-marca").value, q = norm($("#f-busca").value);
      const r = cat.map(x => x.modelo).filter(x => (!marca || x.startsWith(marca + " ")) && norm(x).includes(q)).slice(0, 24);
      $("#modelos").innerHTML = r.map(x => '<button type="button" class="modelo-op" data-modelo="' + esc(x) + '">' + esc(x) + "</button>").join("") || '<p class="muted">Não achou? Digite o modelo no campo abaixo.</p>';
    };
    $("#f-marca").onchange = lista; $("#f-busca").oninput = lista; lista();
    $("#modelos").onclick = e => { const b = e.target.closest("[data-modelo]"); if (!b) return; $("#f-modelo").value = b.dataset.modelo; const d = preencher(b.dataset.modelo), r = G.resumoModelo(d); $("#modelos").innerHTML = '<p class="muted">' + esc(b.dataset.modelo) + " escolhido." + (r ? " " + esc(r.charAt(0).toUpperCase() + r.slice(1)) + "." : "") + "</p>"; };
  }
  $("#f-modelo").onchange = () => preencher($("#f-modelo").value.trim());
  $("#rm-foto").onclick = () => { foto = null; $("#foto-previa").innerHTML = arteFoto(); };
  $("#f-foto").onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = () => { const im = new Image(); im.onload = () => { const c = document.createElement("canvas"), s = Math.min(1, 720 / Math.max(im.width, im.height)); c.width = Math.max(1, Math.round(im.width * s)); c.height = Math.max(1, Math.round(im.height * s)); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); foto = c.toDataURL("image/jpeg", 0.72); $("#foto-previa").innerHTML = arteFoto(); }; im.onerror = () => G.erro("Não consegui abrir essa foto. Tente outra."); im.src = r.result; };
    r.readAsDataURL(file);
  };
  ligar(null, () => {
    const modelo = $("#f-modelo").value.trim(), ano = lerKm($("#f-ano").value), tanque = lerDec($("#f-tanque").value), reserva = lerDec($("#f-reserva").value), consumo = lerDec($("#f-consumo").value);
    if (!modelo) return "Escolha ou digite o modelo da moto.";
    if (ano < 1950 || ano > new Date().getFullYear() + 1) return "Confira o ano da moto.";
    if (tanque > 100) return "Confira a capacidade do tanque.";
    if (reserva && reserva >= tanque) return "A reserva precisa ser menor que o tanque.";
    if (consumo > 200) return "Confira o consumo.";
    let km = 0; if (novo) { km = lerKm($("#f-km").value); if (!km && km !== 0) return "Informe o km do painel."; if (!$("#f-km").value.trim()) return "Informe o km atual do painel."; }
    const dados = { modelo, ano, versao: $("#f-versao").value.trim(), tanque, reserva, consumo };
    const alvo = novo ? S.novaMoto(dados, km) : (S.editarMoto(m.id, dados), m);
    if (foto !== undefined && !S.setFoto(alvo.id, foto)) G.toast("A foto não coube na memória do navegador. Tente uma menor.");
    S.salvar(); G.fechar(); U.aba = "inicio"; G.render(); scrollTo(0, 0);
    G.toast(novo ? "Moto cadastrada." : "Moto atualizada.");
    G.fotosGaragem();
  });
};

/* ---------- cópia de segurança ---------- */
const baixar = async (texto, nome, tipo, titulo) => {
  const arq = new File([texto], nome, { type: tipo });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [arq] })) {
    try { await navigator.share({ files: [arq], title: titulo }); return true; } catch (e) { if (e && e.name === "AbortError") return false; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(arq); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return true;
};
G.importarArquivo = async function (file) {
  let c = null; try { c = S.lerCopia(JSON.parse(await file.text())); } catch (e) {}
  if (!c) { G.toast("Esse arquivo não é uma cópia da Minha Garagem."); return; }
  const r = c.tipo === "tudo" ? c.db.motos.length + (c.db.motos.length === 1 ? " moto" : " motos") + ", " + Object.values(c.db.dados).reduce((s, x) => s + x.abast.length, 0) + " abastecimentos e " + Object.values(c.db.dados).reduce((s, x) => s + x.serv.length, 0) + " serviços. Isso troca <strong>todos</strong> os dados deste aparelho." :
    "Cópia do app antigo, com " + c.dados.abast.length + " abastecimentos e " + c.dados.serv.length + " serviços. Isso troca os dados da moto ativa.";
  G.confirmar({ titulo: "Restaurar cópia?", texto: r + " Dá para desfazer logo depois.", ok: "Restaurar", fn: () => { S.restaurar(c); U.aba = "inicio"; pronto("Dados restaurados.", { topo: true, acao: { rotulo: "Desfazer", fn: () => { S.desfazerRestauro(); G.render(); } } }); } });
};

/* ---------- ações dos botões ---------- */
const itemPor = id => G.calc().itens.map(x => x.it).find(i => i.id === id);
G.acoes = {
  fechar: () => G.fechar(),
  km: () => G.formKm(), abastecer: () => G.abastecer(), reserva: () => G.formReserva(), nivel: () => G.formNivel(),
  outroServico: () => G.formServico(null), feito: b => G.formServico(itemPor(b.dataset.id)), intervalo: b => G.formIntervalo(itemPor(b.dataset.id)),
  padraoIntervalo: b => { delete S.dados().ajustes[b.dataset.id]; gravar(); pronto("Intervalo padrão restaurado."); },
  abrirItem: b => { U.aberto[b.dataset.id] = !U.aberto[b.dataset.id]; G.render(); },
  abrirAbast: b => G.abrirAbast(b.dataset.id), editarAbast: b => G.abastecer(S.dados().abast.find(x => x.id === b.dataset.id)),
  apagarAbast: b => G.apagar("abast", b.dataset.id, "Abastecimento apagado."),
  abrirNivel: b => G.abrirNivel(b.dataset.id), apagarNivel: b => G.apagar("niveis", b.dataset.id, "Registro apagado."),
  abrirServ: b => G.formServico(null, S.dados().serv.find(x => x.id === b.dataset.id)), apagarServ: b => G.apagar("serv", b.dataset.id, "Serviço apagado."),
  novoDoc: () => G.formDoc(), abrirDoc: b => G.formDoc(S.dados().docs.find(x => x.id === b.dataset.id)), apagarDoc: b => G.apagar("docs", b.dataset.id, "Documento apagado."),
  viagem: () => G.formViagem(), ganhos: () => G.formGanhos(), apagarGanho: b => { G.apagar("ganhos", b.dataset.id, "Registro apagado."); },
  maisAbast: () => { U.mostrar += 30; G.render(); },
  aplicarCatalogo: b => { const m = S.db.motos.find(x => x.id === b.dataset.id), d = G.dadosModelo(m); if (!d.tanque) return;
    S.editarMoto(m.id, { ...m, tanque: m.tanque || d.tanque, reserva: m.reserva || d.reserva || G.reservaEstimada(m.tanque || d.tanque) }); gravar(); pronto("Tanque e reserva atualizados."); },
  garagem: () => G.garagem(), novaMoto: () => G.formMoto(), editarMoto: b => G.formMoto(S.db.motos.find(x => x.id === b.dataset.id)),
  abrirMoto: b => { S.trocar(b.dataset.id); U.aba = "inicio"; U.visto = {}; G.fechar(); G.render(); scrollTo(0, 0); },
  excluirMoto: b => { const m = S.db.motos.find(x => x.id === b.dataset.id); G.confirmar({ titulo: "Excluir " + m.modelo + "?", texto: "Todos os abastecimentos, serviços e documentos dessa moto serão apagados. Salve uma cópia antes se quiser guardar.", ok: "Excluir moto", perigo: true, fn: () => { S.apagarMoto(m.id); U.visto = {}; G.fechar(); G.render(); G.toast("Moto excluída."); } }); },
  copia: async () => { const ok = await baixar(S.exportar(), "garagem-" + hoje() + ".json", "application/json", "Cópia da Minha Garagem"); if (ok) { G.toast("Cópia salva."); G.render(); } },
  importar: () => $("#arquivo").click(),
  desfazerRestauro: () => { S.desfazerRestauro(); U.visto = {}; G.render(); G.toast("Restauração desfeita."); },
  apagarTudo: () => G.confirmar({ titulo: "Apagar todos os dados?", texto: "Todas as motos, fotos e registros serão removidos deste aparelho. Isso não tem volta. Salve uma cópia antes.", ok: "Apagar tudo", perigo: true, fn: () => { S.apagarTudo(); U.visto = {}; G.fechar(); G.render(); } }),
  csv: async b => { const t = b.dataset.tipo; await baixar(S.csv(t), (t === "abast" ? "abastecimentos-" : "servicos-") + hoje() + ".csv", "text/csv", "Planilha da Minha Garagem"); },
  instalar: async () => {
    if (G.promptInstalar) { G.promptInstalar.prompt(); try { await G.promptInstalar.userChoice; } catch (e) {} G.promptInstalar = null; return; }
    const a = $("#ajuda-instalar"); a.hidden = false;
    a.textContent = /iPhone|iPad/.test(navigator.userAgent) ? "No iPhone, toque em Compartilhar e escolha Adicionar à Tela de Início." : location.protocol === "file:" ? "Publique a pasta em HTTPS (por exemplo no GitHub Pages) para instalar." : "No menu do navegador, escolha Instalar aplicativo ou Adicionar à tela inicial.";
  }
};
})(window);
