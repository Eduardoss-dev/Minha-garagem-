/* core.js: lógica pura do app (sem DOM). Roda no navegador (window.Core) e no Node (testes). */
(function (root) {
"use strict";

/* ---------- datas e números (formato brasileiro) ---------- */
const pad = n => String(n).padStart(2, "0");
const hojeISO = (d = new Date()) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const utc = s => { const [a, m, d] = String(s).split("-").map(Number); return Date.UTC(a, m - 1, d); };
const diasEntre = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
const addDias = (s, n) => { const d = new Date(utc(s) + n * 864e5); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); };
const dataBR = s => String(s || "").split("-").reverse().join("/");
const dataCurta = s => { const p = String(s || "").split("-"); return p.length === 3 ? p[2] + "/" + p[1] : ""; };
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const num = n => Math.round(Number(n) || 0).toLocaleString("pt-BR");
const dec = (n, c = 1) => (Number(n) || 0).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c });
const reais = n => (Number(n) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const lerKm = s => { s = String(s ?? "").trim().replace(/\./g, "").split(",")[0]; return Number(s.replace(/\D/g, "")) || 0; };
const lerDec = s => {
  s = String(s ?? "").trim().replace(/[^\d.,]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, "");
  return Number(s) || 0;
};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const arred = (x, c = 2) => { const f = 10 ** c; return Math.round((Number(x) || 0) * f) / f; };

/* ---------- combustíveis ---------- */
const COMB = {
  gasolina: { nome: "Gasolina", fator: 1, padrao: 35 },
  etanol: { nome: "Etanol", fator: 0.72, padrao: 25 },
  mistura: { nome: "Mistura", fator: 0.86, padrao: 30 }
};
const combOk = c => (COMB[c] ? c : "gasolina");

/* ---------- ordem dos registros do tanque ---------- */
const cmpEv = (a, b) => (a.km - b.km) || (a.data < b.data ? -1 : a.data > b.data ? 1 : 0) || ((a.ts || 0) - (b.ts || 0));
const ordenar = l => [...l].sort(cmpEv);

/* ---------- consumo medido (tanque cheio a tanque cheio) ---------- */
function trechos(abast) {
  const l = ordenar(abast), out = [];
  let ini = null, parc = [];
  for (const x of l) {
    if (!ini) { if (x.cheio) ini = x; continue; }
    parc.push(x);
    if (!x.cheio) continue;
    const km = x.km - ini.km, litros = parc.reduce((s, p) => s + p.litros, 0);
    const queimado = [ini, ...parc.slice(0, -1)].map(p => combOk(p.comb));
    if (km > 0 && litros > 0) {
      const kml = km / litros;
      out.push({
        id: x.id, iniId: ini.id, iniKm: ini.km, fimKm: x.km, data: x.data, ts: x.ts || 0, km, litros, kml,
        valor: parc.reduce((s, p) => s + (Number(p.valor) || 0), 0),
        comb: queimado.every(c => c === queimado[0]) ? queimado[0] : "mistura",
        suspeito: kml < 3 || kml > 120
      });
    }
    ini = x; parc = [];
  }
  return out;
}
/* média dos últimos trechos válidos de um combustível (litros e km somados, não média de médias) */
function media(tr, comb, janela = 6) {
  const f = tr.filter(x => x.comb === comb && !x.suspeito).slice(-janela);
  const l = f.reduce((s, x) => s + x.litros, 0);
  return l ? f.reduce((s, x) => s + x.km, 0) / l : null;
}
function mediaGeral(tr) {
  const f = tr.filter(x => !x.suspeito), l = f.reduce((s, x) => s + x.litros, 0);
  return l ? f.reduce((s, x) => s + x.km, 0) / l : null;
}
/* Estimativa pela reserva: tanque cheio -> "entrei na reserva" sem abastecer no meio.
   Só serve de ponto de partida, enquanto não existe um trecho cheio a cheio. */
function estimativasReserva(abast, niveis, cap, reserva) {
  if (!(cap > reserva) || !(reserva > 0)) return [];
  const ev = ordenar([...abast.map(a => ({ ...a, t: "a" })), ...niveis.map(n => ({ ...n, t: "n" }))]);
  const out = []; let cheio = null;
  for (const e of ev) {
    if (e.t === "a") { cheio = e.cheio ? e : null; continue; }
    if (cheio && e.tipo === "reserva" && e.km > cheio.km) {
      const kml = (e.km - cheio.km) / (cap - reserva);
      if (kml >= 3 && kml <= 120) out.push({ comb: combOk(cheio.comb), kml, km: e.km - cheio.km });
    }
    if (e.t === "n") cheio = null;
  }
  return out;
}
function kmlPara(comb, tr, moto, reservas = []) {
  const m = media(tr, comb);
  if (m) return { kml: m, origem: "medido" };
  for (const o of ["gasolina", "mistura", "etanol"]) {
    if (o === comb) continue;
    const mo = media(tr, o);
    if (mo) return { kml: mo * COMB[comb].fator / COMB[o].fator, origem: "medido" };
  }
  const r = reservas.filter(x => x.comb === comb).slice(-3);
  const rr = r.length ? r : reservas.slice(-3);
  if (rr.length) {
    const k = rr.reduce((s, x) => s + x.kml, 0) / rr.length;
    return { kml: r.length ? k : k * COMB[comb].fator / COMB[rr[rr.length - 1].comb].fator, origem: "reserva" };
  }
  if (moto && moto.consumo > 0) return { kml: Number(moto.consumo), origem: "informado" };
  return { kml: COMB[comb].padrao, origem: "padrao" };
}

/* ---------- simulação do tanque ----------
   Eventos: abastecimentos (cheio ou parcial) e ajustes de nível (reserva/manual).
   Entre dois eventos o nível cai pelo km rodado / consumo.
   Tanque cheio calibra pelo tamanho do abastecimento; ajuste manual calibra pelo valor informado. */
function simularTanque({ abast, niveis = [], km, moto }) {
  const C = Number(moto && moto.tanque) || 0, R = clamp(Number(moto && moto.reserva) || 0, 0, C);
  if (!(C > 0)) return null;
  const ev = ordenar([...abast.map(a => ({ ...a, t: "abast" })), ...niveis.map(n => ({ ...n, t: "nivel" }))]);
  if (!ev.length) return null;
  const tr = trechos(abast), res = estimativasReserva(abast, niveis, C, R);
  const kmlC = c => kmlPara(c, tr, moto, res);
  let nivel = 0, calibrado = false, ult = null, comb = "gasolina";
  const passos = [], porId = {};
  for (const e of ev) {
    let kmlUsado = null, rodado = 0; const nivelAntesRodar = nivel;
    if (ult) {
      rodado = Math.max(0, e.km - ult.km);
      kmlUsado = kmlC(comb).kml;
      nivel = Math.max(0, nivel - rodado / kmlUsado);
    }
    /* o erro mede a previsão com o que se sabia ANTES deste registro (sem olhar o futuro) */
    const kmlAntes = ult ? kmlPara(comb, tr.filter(x => cmpEv({ km: x.fimKm, data: x.data, ts: x.ts }, e) < 0), moto, res).kml : null;
    const previsto = ult ? Math.max(0, nivelAntesRodar - rodado / kmlAntes) : nivel;
    const p = { id: e.id, t: e.t, km: e.km, data: e.data, rodado, kml: kmlUsado, calibradoAntes: calibrado };
    if (e.t === "nivel") {
      p.antes = nivel; nivel = clamp(Number(e.litros) || 0, 0, C); p.depois = nivel;
      p.erro = calibrado ? previsto - nivel : null; calibrado = true;
    } else if (e.cheio) {
      p.antes = Math.max(0, C - e.litros); p.depois = C;
      p.erro = calibrado ? previsto - p.antes : null;
      p.excesso = e.litros > C + 0.5;
      nivel = C; calibrado = true; comb = combOk(e.comb);
    } else {
      p.antes = nivel; nivel = Math.min(C, nivel + e.litros); p.depois = nivel; p.erro = null;
      p.transbordou = p.antes + e.litros > C + 0.5;
      comb = combOk(e.comb);
    }
    p.adicionado = Math.max(0, p.depois - p.antes);
    p.incerto = !p.calibradoAntes && e.t === "abast" && !e.cheio;
    passos.push(p); porId[e.id] = p; ult = e;
  }
  const rodado = Math.max(0, (Number(km) || ult.km) - ult.km);
  const k = kmlC(comb), atual = Math.max(0, nivel - rodado / k.kml);
  const status = atual <= 0.05 ? "vazio" : atual <= R + 0.05 ? "reserva" : atual <= R + Math.max(1.5, C * 0.12) ? "baixo" : atual >= C - 0.3 ? "cheio" : "ok";
  const erros = passos.filter(p => p.erro != null && isFinite(p.erro)).slice(-4);
  return {
    capacidade: C, reserva: R, atual, pct: atual / C, status, comb, kml: k.kml, origem: k.origem, calibrado,
    autonomia: atual * k.kml, ateReserva: Math.max(0, atual - R) * k.kml,
    kmReserva: atual > R ? (Number(km) || ult.km) + (atual - R) * k.kml : null,
    ultimo: ult, ultimoPasso: passos[passos.length - 1], rodadoDesdeUltimo: rodado,
    passos, porId, trechos: tr, erroMedio: erros.length ? erros.reduce((s, p) => s + Math.abs(p.erro), 0) / erros.length : null
  };
}

/* coerência do novo registro com os vizinhos (km e data andam juntos) */
function validarSequencia(eventos, novo, ignorarId) {
  const l = ordenar(eventos.filter(x => x.id !== ignorarId));
  const ant = [...l].reverse().find(x => cmpEv(x, novo) <= 0), dep = l.find(x => cmpEv(x, novo) > 0);
  if (ant && novo.data < ant.data) return "A data fica antes do registro de " + dataBR(ant.data) + " (" + num(ant.km) + " km). Confira o km.";
  if (dep && novo.data > dep.data) return "A data fica depois do registro de " + dataBR(dep.data) + " (" + num(dep.km) + " km). Confira o km.";
  return null;
}

/* ---------- manutenção ---------- */
const ehBros150 = m => /bros\s*150/i.test((m && m.modelo) || "");
function planoPara(moto, ficha) {
  if (ehBros150(moto)) {
    const esd = /esd/i.test(moto.versao || "");
    const base = [
      { id: "oleo", nome: "Trocar óleo do motor", dica: "1,0 litro de 20W-50 4T", km: 4000, dias: 365 },
      { id: "corrente", nome: "Ajustar e lubrificar a corrente", dica: "Folga de 20 a 30 mm", km: 1000 },
      { id: "pneus", nome: "Calibrar e olhar os pneus", dica: "Frente 22 psi. Atrás 22 psi, ou 29 com garupa", km: 1000, dias: 7 },
      { id: "revisao", nome: "Revisão geral", dica: "Válvulas, acelerador, embreagem, suspensão, rodas, farol, escapamento, respiro do motor", km: 4000 },
      { id: "ar_limpar", nome: "Limpar filtro de ar", dica: "Antes disso se rodar muito em terra ou poeira", km: 4000 },
      { id: "freio", nome: esd ? "Olhar pastilhas, sapatas e nível do fluido" : "Olhar sapatas de freio", dica: "Antes disso se rodar na terra ou na chuva", km: 4000 },
      { id: "vela", nome: "Trocar vela", dica: "NGK CPR8EA-9", km: 8000 },
      { id: "parafusos", nome: "Reapertar porcas e parafusos", dica: "Fixações em geral", km: 8000 },
      { id: "ar_trocar", nome: "Trocar filtro de ar", dica: "", km: 12000 },
      { id: "filtro_comb", nome: "Trocar filtro de combustível", dica: "", km: 12000 },
      { id: "filtro_oleo", nome: "Limpar tela e filtro centrífugo de óleo", dica: "", km: 12000 },
      { id: "direcao", nome: "Lubrificar coluna de direção", dica: "", km: 12000 }
    ];
    if (esd) base.splice(6, 0, { id: "fluido", nome: "Trocar fluido de freio", dica: "DOT 4, embalagem lacrada", dias: 730 });
    return base;
  }
  const t = "Intervalo típico. Confira no manual da sua moto.";
  const base = [
    { id: "custom0", nome: "Óleo do motor", km: 3000, dias: 180 },
    { id: "custom1", nome: "Corrente", km: 1000 },
    { id: "custom2", nome: "Pneus", km: 1000, dias: 15 },
    { id: "custom3", nome: "Revisão geral", km: 6000, dias: 365 },
    { id: "custom4", nome: "Filtro de ar", km: 6000 },
    { id: "custom5", nome: "Freios", km: 6000 },
    { id: "custom6", nome: "Vela", km: 10000 },
    { id: "custom7", nome: "Fluido de freio", dias: 730 }
  ].map(i => ({ dica: t, tipico: true, ...i }));
  const ov = (ficha && ficha.manut) || [];
  return base.map(i => { const o = ov.find(x => x.id === i.id); return o ? { ...i, ...o, tipico: false } : i; });
}
function intervaloDe(it, ajustes) {
  const a = (ajustes || {})[it.id];
  return a ? { km: Number(a.km) || 0, dias: Number(a.dias) || 0 } : { km: it.km || 0, dias: it.dias || 0 };
}
function kmPorDia({ leituras = [], abast = [], serv = [], km, hoje }) {
  const p = [...leituras, ...abast, ...serv]
    .filter(r => r.data && r.km > 0 && r.km <= km && diasEntre(r.data, hoje) >= 0 && diasEntre(r.data, hoje) <= 120)
    .sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : a.km - b.km);
  if (p.length < 2) return null;
  const a = p[0], b = p[p.length - 1], n = diasEntre(a.data, b.data);
  return n >= 7 && b.km > a.km ? (b.km - a.km) / n : null;
}
function situacao(it, { serv, ajustes, km, hoje, ritmo }) {
  const regs = serv.filter(s => s.item === it.id), i = intervaloDe(it, ajustes);
  if (!i.km && !i.dias) return { nivel: "sem", ordem: 4, uso: 0, texto: "Sem intervalo", detalhe: "Defina de quanto em quanto tempo repetir." };
  if (!regs.length) {
    const rep = [i.km ? num(i.km) + " km" : "", i.dias ? num(i.dias) + " dias" : ""].filter(Boolean).join(" ou ");
    return { nivel: "sem", ordem: 4, uso: 0, texto: "Sem registro", detalhe: "Repete a cada " + rep + ".", intervalo: i };
  }
  const u = regs.reduce((a, b) => b.data > a.data || (b.data === a.data && b.km > a.km) ? b : a);
  const kr = i.km ? u.km + i.km - km : null, dr = i.dias ? i.dias - diasEntre(u.data, hoje) : null;
  const uso = Math.max(i.km ? 1 - kr / i.km : 0, i.dias ? 1 - dr / i.dias : 0);
  const vencido = (kr !== null && kr <= 0) || (dr !== null && dr <= 0);
  const perto = (kr !== null && kr <= i.km * 0.15) || (dr !== null && dr <= Math.min(30, Math.ceil(i.dias * 0.2)));
  const partes = [];
  if (kr !== null && (!vencido || kr <= 0)) partes.push(kr > 0 ? "faltam " + num(kr) + " km" : "passou " + num(-kr) + " km");
  if (dr !== null && (!vencido || dr <= 0)) partes.push(dr > 0 ? "vence em " + num(dr) + (dr === 1 ? " dia" : " dias") : "prazo venceu há " + num(-dr) + (dr === -1 ? " dia" : " dias"));
  let detalhe = partes.join(", "), previsao = null;
  if (!vencido && ritmo && kr !== null) {
    let n = Math.ceil(kr / ritmo); if (dr !== null) n = Math.min(n, dr);
    if (n <= 730) { previsao = addDias(hoje, n); detalhe += ". Previsão: " + dataBR(previsao); }
  }
  return {
    nivel: vencido ? "vencido" : perto ? "atencao" : "ok", ordem: vencido ? 0 : perto ? 1 : 3, uso, kr, dr, previsao, ultimo: u, intervalo: i,
    texto: vencido ? "Vencido" : perto ? "Chegando" : "Em dia", detalhe: detalhe.charAt(0).toUpperCase() + detalhe.slice(1)
  };
}

/* ---------- documentos ---------- */
function statusDoc(data, hoje) {
  const d = diasEntre(hoje, data);
  if (d < 0) return { nivel: "vencido", dias: d, texto: "Venceu há " + num(-d) + (d === -1 ? " dia" : " dias") };
  if (d === 0) return { nivel: "vencido", dias: d, texto: "Vence hoje" };
  if (d <= 30) return { nivel: "atencao", dias: d, texto: "Vence em " + num(d) + (d === 1 ? " dia" : " dias") };
  return { nivel: "ok", dias: d, texto: "Vence em " + num(d) + " dias" };
}

/* ---------- gastos ---------- */
function gastosPorMes(abast, serv, n, hoje) {
  const [a, m] = hoje.split("-").map(Number), out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(a, m - 1 - i, 1)), chave = d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1);
    const soma = l => l.filter(x => String(x.data).startsWith(chave)).reduce((s, x) => s + (Number(x.valor) || 0), 0);
    out.push({ chave, mes: MESES[d.getUTCMonth()], combustivel: soma(abast), servicos: soma(serv) });
  }
  return out;
}

/* ---------- calculadoras ---------- */
function melhorCombustivel(pg, pe, tr) {
  if (!(pg > 0) || !(pe > 0)) return null;
  const mg = media(tr, "gasolina"), me = media(tr, "etanol");
  if (mg && me) { const cg = pg / mg, ce = pe / me; return { vence: ce < cg ? "etanol" : "gasolina", cg, ce, medido: true, razao: pe / pg }; }
  return { vence: pe / pg <= 0.7 ? "etanol" : "gasolina", razao: pe / pg, medido: false };
}
function viagem({ distancia, kml, preco, capacidade, reserva }) {
  if (!(distancia > 0) || !(kml > 0)) return null;
  const litros = distancia / kml, util = Math.max(0, (capacidade || 0) - (reserva || 0)) * kml;
  return { litros, custo: preco > 0 ? litros * preco : null, autonomia: (capacidade || 0) * kml, paradas: util > 0 ? Math.max(0, Math.ceil(distancia / util) - 1) : null };
}

const Core = {
  pad, hojeISO, diasEntre, addDias, dataBR, dataCurta, MESES, num, dec, reais, lerKm, lerDec, esc, clamp, arred,
  COMB, combOk, ordenar, cmpEv, trechos, media, mediaGeral, estimativasReserva, kmlPara, simularTanque, validarSequencia,
  ehBros150, planoPara, intervaloDe, kmPorDia, situacao, statusDoc, gastosPorMes, melhorCombustivel, viagem
};
if (typeof module !== "undefined" && module.exports) module.exports = Core;
root.Core = Core;
})(typeof window !== "undefined" ? window : globalThis);
