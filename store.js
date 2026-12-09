/* store.js: dados guardados no aparelho, migração do app antigo e cópias de segurança. */
(function (root) {
"use strict";
const K = root.Core;
const CHAVE = "garagem:v6", ANTERIOR = "garagem:v6:anterior", FOTO = "garagem:foto:";
const mem = {};
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] ?? null; } },
  set(k, v) { try { localStorage.setItem(k, v); delete mem[k]; return true; } catch (e) { mem[k] = v; Store.falhou = true; return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} delete mem[k]; }
};
const json = k => { try { return JSON.parse(ls.get(k)); } catch (e) { return null; } };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- limpeza: tudo que entra (migração, cópia) passa por aqui ---------- */
const sData = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s)) ? String(s) : K.hojeISO();
const sTxt = (s, n = 80) => String(s ?? "").slice(0, n);
const sNum = x => Math.max(0, Number(x) || 0);
const sId = (x, i) => sTxt(x, 40) || uid() + i;
const lista = a => Array.isArray(a) ? a : a && typeof a === "object" ? Object.entries(a).map(([id, v]) => ({ id, ...v })) : [];

function limparMoto(m) {
  const tanque = Math.min(100, sNum(m.tanque));
  return {
    id: sId(m.id, 0), modelo: sTxt(m.modelo, 60) || "Minha moto",
    ano: Math.round(Math.min(2100, Math.max(1900, Number(m.ano) || new Date().getFullYear()))),
    versao: sTxt(m.versao, 40), tanque, reserva: Math.min(tanque, sNum(m.reserva)), consumo: Math.min(200, sNum(m.consumo))
  };
}
function limparDados(d, km0) {
  d = d || {};
  const e = d.estado && typeof d.estado === "object" ? d.estado : d; /* aceita o formato antigo (estado dentro) */
  const ajustes = {};
  Object.entries(e.ajustes || {}).forEach(([k, a]) => { ajustes[sTxt(k, 40)] = { km: sNum(a && a.km), dias: sNum(a && a.dias) }; });
  const abast = lista(d.abast).map((x, i) => ({
    id: sId(x.id, i), data: sData(x.data), km: sNum(x.km), comb: K.combOk(x.comb), litros: sNum(x.litros), valor: sNum(x.valor),
    posto: sTxt(x.posto), cheio: !!x.cheio, ts: sNum(x.ts)
  })).filter(x => x.litros > 0 && x.km > 0);
  const serv = lista(d.serv).map((x, i) => ({
    id: sId(x.id, i), data: sData(x.data), km: sNum(x.km), item: sTxt(x.item, 40), nome: sTxt(x.nome), valor: sNum(x.valor), obs: sTxt(x.obs, 200)
  }));
  const niveis = lista(d.niveis).map((x, i) => ({
    id: sId(x.id, i), data: sData(x.data), km: sNum(x.km), litros: sNum(x.litros), tipo: x.tipo === "reserva" ? "reserva" : "manual", ts: sNum(x.ts)
  })).filter(x => x.km > 0);
  const docs = lista(d.docs).map((x, i) => ({ id: sId(x.id, i), nome: sTxt(x.nome, 60), data: sData(x.data) })).filter(x => x.nome);
  const ganhos = lista(d.ganhos).map((x, i) => ({ id: sId(x.id, i), data: sData(x.data), receita: sNum(x.receita), despesa: sNum(x.despesa) }));
  const maior = Math.max(0, ...abast.map(x => x.km), ...serv.map(x => x.km), ...niveis.map(x => x.km));
  const km = Math.max(sNum(e.km), maior, sNum(km0));
  return {
    km, kmData: sData(e.kmData), leituras: (e.leituras || []).slice(-60).map(x => ({ data: sData(x.data), km: sNum(x.km) })).filter(x => x.km > 0),
    abast, serv, niveis, ajustes, docs, ganhos
  };
}
function dadosVazios(km = 0) { return limparDados({ km, kmData: K.hojeISO(), leituras: km ? [{ data: K.hojeISO(), km }] : [] }); }

/* ---------- migração do app antigo (versão 5) ---------- */
function migrarAntigo() {
  let motos = json("garagem2");
  const antigo = ls.get("bros150");
  if (!Array.isArray(motos) || !motos.length) motos = antigo ? [{ id: "original", modelo: "Honda NXR Bros 150", ano: 2011, tanque: 12, reserva: 3 }] : [];
  if (!motos.length) return null;
  const db = { v: 6, ativa: "", prefs: { tema: "auto", backup: 0, migrado: true }, motos: [], dados: {} };
  const fotos = {};
  motos.forEach(m => {
    const chave = m.id === "original" ? "bros150" : "garagem-moto-" + m.id;
    const raw = json(chave) || {}, extras = json(chave + "-extras") || {};
    const est = raw.estado || {};
    const moto = limparMoto({ ...m, versao: m.versao || (m.id === "original" ? est.versao : "") || "" });
    if (m.foto && /^data:image\//.test(m.foto)) fotos[moto.id] = m.foto;
    const ganhos = (extras.entregas || []).map(x => { const v = Number(x.valor) || 0; return { data: x.data, receita: Math.max(0, v), despesa: Math.max(0, -v) }; });
    db.motos.push(moto);
    db.dados[moto.id] = limparDados({ ...raw, estado: est, docs: extras.docs, ganhos });
  });
  const at = ls.get("garagemAtiva");
  db.ativa = db.motos.some(m => m.id === at) ? at : db.motos[0].id;
  db.fotosMigradas = fotos;
  return db;
}

/* ---------- estado ---------- */
const Store = {
  db: null, falhou: false, uid,
  carregar() {
    let db = json(CHAVE);
    if (db && db.v === 6 && Array.isArray(db.motos)) {
      db.prefs = { tema: "auto", backup: 0, ...(db.prefs || {}) };
      db.dados = db.dados || {};
      db.motos.forEach(m => { db.dados[m.id] = limparDados(db.dados[m.id]); });
      if (!db.motos.some(m => m.id === db.ativa)) db.ativa = (db.motos[0] || {}).id || "";
    } else {
      db = migrarAntigo() || { v: 6, ativa: "", prefs: { tema: "auto", backup: 0 }, motos: [], dados: {} };
      const f = db.fotosMigradas || {}; delete db.fotosMigradas;
      this.db = db;
      Object.entries(f).forEach(([id, url]) => ls.set(FOTO + id, url));
      this.salvar();
    }
    this.db = db;
    return db;
  },
  salvar() { return ls.set(CHAVE, JSON.stringify(this.db)); },
  moto() { return this.db.motos.find(m => m.id === this.db.ativa) || null; },
  dados() { return this.db.dados[this.db.ativa] || null; },
  trocar(id) { if (this.db.motos.some(m => m.id === id)) { this.db.ativa = id; this.salvar(); } },
  novaMoto(m, km) {
    const moto = limparMoto({ ...m, id: uid() });
    this.db.motos.push(moto); this.db.dados[moto.id] = dadosVazios(sNum(km)); this.db.ativa = moto.id; this.salvar();
    return moto;
  },
  editarMoto(id, m) {
    const i = this.db.motos.findIndex(x => x.id === id);
    if (i >= 0) { this.db.motos[i] = limparMoto({ ...this.db.motos[i], ...m, id }); this.salvar(); }
  },
  apagarMoto(id) {
    this.db.motos = this.db.motos.filter(m => m.id !== id); delete this.db.dados[id]; ls.del(FOTO + id);
    if (this.db.ativa === id) this.db.ativa = (this.db.motos[0] || {}).id || "";
    this.salvar();
  },
  foto(id) { return ls.get(FOTO + id); },
  setFoto(id, url) { return url ? ls.set(FOTO + id, url) : (ls.del(FOTO + id), true); },

  /* ---------- cópia de segurança ---------- */
  exportar() {
    const fotos = {}; this.db.motos.forEach(m => { const f = this.foto(m.id); if (f) fotos[m.id] = f; });
    this.db.prefs.backup = Date.now(); this.salvar();
    return JSON.stringify({ app: "garagem-motos", v: 6, em: new Date().toISOString(), db: this.db, fotos });
  },
  /* devolve {tipo, db?, dados?} já limpo, ou null se o arquivo não for uma cópia nossa */
  lerCopia(obj) {
    if (!obj || typeof obj !== "object") return null;
    if (obj.app === "garagem-motos" && obj.db && Array.isArray(obj.db.motos) && obj.db.motos.length) {
      const motos = obj.db.motos.map(limparMoto), dados = {};
      motos.forEach(m => { dados[m.id] = limparDados((obj.db.dados || {})[m.id]); });
      const fotos = {};
      Object.entries(obj.fotos || {}).forEach(([id, u]) => { if (dados[id] && /^data:image\//.test(u)) fotos[id] = u; });
      const ativa = motos.some(m => m.id === obj.db.ativa) ? obj.db.ativa : motos[0].id;
      return { tipo: "tudo", db: { v: 6, ativa, prefs: { tema: "auto", backup: 0, ...(obj.db.prefs || {}) }, motos, dados }, fotos };
    }
    if (obj.app === "minha-bros" && obj.estado && Number(obj.estado.km) > 0) { /* cópia do app antigo: uma moto só */
      return { tipo: "moto", dados: limparDados({ estado: obj.estado, abast: obj.abast, serv: obj.serv }) };
    }
    return null;
  },
  restaurar(c) {
    ls.set(ANTERIOR, JSON.stringify(this.db));
    if (c.tipo === "tudo") {
      this.db.motos.forEach(m => ls.del(FOTO + m.id));
      this.db = c.db; Object.entries(c.fotos).forEach(([id, u]) => ls.set(FOTO + id, u));
    } else {
      if (!this.db.motos.length) { this.db.motos.push(limparMoto({ id: uid(), modelo: "Honda NXR Bros 150", ano: 2011, tanque: 12, reserva: 3 })); this.db.ativa = this.db.motos[0].id; }
      this.db.dados[this.db.ativa] = { ...this.dados(), ...c.dados, docs: this.dados().docs, ganhos: this.dados().ganhos, niveis: [] };
    }
    return this.salvar();
  },
  temAnterior() { return !!ls.get(ANTERIOR); },
  desfazerRestauro() {
    const a = json(ANTERIOR); if (!a) return false;
    this.db = a; ls.del(ANTERIOR); return this.salvar();
  },
  apagarTudo() {
    this.db.motos.forEach(m => ls.del(FOTO + m.id));
    this.db = { v: 6, ativa: "", prefs: this.db.prefs, motos: [], dados: {} }; this.salvar();
  },

  /* ---------- planilhas (CSV com ; e vírgula decimal, abre direto no Excel brasileiro) ---------- */
  csv(tipo) {
    const d = this.dados(), c = v => { v = String(v ?? ""); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const n = (v, k = 2) => String(Number(v).toFixed(k)).replace(".", ",");
    let linhas;
    if (tipo === "abast") {
      const tr = K.trechos(d.abast);
      linhas = [["Data", "Km", "Combustível", "Litros", "Total (R$)", "Preço por litro (R$)", "Tanque cheio", "Posto", "Km/l do trecho"]]
        .concat(K.ordenar(d.abast).map(x => { const t = tr.find(y => y.id === x.id); return [K.dataBR(x.data), x.km, K.COMB[x.comb].nome, n(x.litros), n(x.valor), n(x.valor / x.litros), x.cheio ? "sim" : "não", x.posto, t ? n(t.kml, 1) : ""]; }));
    } else {
      linhas = [["Data", "Km", "Serviço", "Valor (R$)", "Observação"]]
        .concat([...d.serv].sort((a, b) => a.data < b.data ? -1 : 1).map(x => [K.dataBR(x.data), x.km, x.nome, n(x.valor), x.obs]));
    }
    return "﻿" + linhas.map(l => l.map(c).join(";")).join("\r\n");
  }
};
root.Store = Store;
if (typeof module !== "undefined" && module.exports) module.exports = Store;
})(typeof window !== "undefined" ? window : globalThis);
