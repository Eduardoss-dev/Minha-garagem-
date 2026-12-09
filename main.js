/* main.js: desenha a tela, liga os eventos e inicia o app. */
(function (root) {
"use strict";
const K = root.Core, S = root.Store, G = root.G, { esc } = K, { $, $$, U, ico } = G;

const LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 38C7 28 14 19 25 15c9-3 19-2 27 3 5 3 6 8 3 11-4 4-12 3-17 6-4 3-7 8-14 8C16 44 9 43 8 38Z" fill="currentColor" opacity=".2"/><path d="M8 38C7 28 14 19 25 15c9-3 19-2 27 3 5 3 6 8 3 11-4 4-12 3-17 6-4 3-7 8-14 8C16 44 9 43 8 38Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M10 36c8 2 14-3 22-2s14 6 22-3v1c-3 7-10 6-17 9-4 2-7 7-14 7-8 0-12-3-13-12Z" fill="var(--accent)"/></svg>';
const ABAS = [["inicio", "Início", "inicio"], ["comb", "Combustível", "bomba"], ["manut", "Manutenção", "chave"], ["hist", "Histórico", "relogio"], ["mais", "Mais", "mais"]];
const TITULOS = { inicio: "Início", comb: "Combustível", manut: "Manutenção", hist: "Histórico", mais: "Mais" };

function aplicarTema() {
  const t = S.db.prefs.tema, r = document.documentElement;
  r.dataset.theme = t === "claro" ? "light" : t === "escuro" ? "dark" : "auto";
  const meta = $("#meta-tema"), escuro = t === "escuro" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  if (meta) meta.content = escuro ? "#0a1020" : "#eef2f9";
}
G.aplicarTema = aplicarTema;

function boasVindas() {
  U.visto.boas = null;
  return '<section class="boas-vindas"><div class="tanque-arte">' + G.tanqueSVG({ pct: 0.62, antes: 0.62, reserva: 0.25, comb: "gasolina", chave: "boas", capacidade: 12, rotulo: "Ilustração de um tanque de moto com combustível" }) + "</div>" +
    "<h1>Minha Garagem</h1><p>O km, o tanque e as manutenções da sua moto, sempre à mão e sem precisar de internet.</p>" +
    '<button class="btn primario grande" data-act="novaMoto">Cadastrar minha moto</button><button class="btn" data-act="importar">Restaurar uma cópia</button></section>';
}
G.render = function () {
  const app = $("#app"), tabs = $("#tabs"), topo = $("#topo"), m = S.moto();
  if (!m) { topo.innerHTML = ""; topo.hidden = true; tabs.hidden = true; app.innerHTML = boasVindas(); G.animarTanques(app); document.title = "Minha Garagem"; return; }
  topo.hidden = false; tabs.hidden = false;
  topo.innerHTML = '<div class="topo-in"><span class="marca">' + LOGO + "<b>Minha Garagem</b></span>" +
    '<button class="pilula" data-act="garagem" aria-label="Minha garagem. Moto ativa: ' + esc(m.modelo) + '">' + G.avatar(m, "mini") + "<span>" + esc(m.modelo.replace(/^(Honda|Yamaha|Kawasaki|BMW|Suzuki|Triumph|Bajaj|Dafra|KTM|Royal Enfield) /, "")) + "</span>" + ico.seta + "</button></div>";
  if (!G.telas[U.aba]) U.aba = "inicio";
  app.innerHTML = G.telas[U.aba](G.calc());
  tabs.innerHTML = ABAS.map(([v, n, i]) => '<button type="button" data-aba="' + v + '"' + (v === U.aba ? ' aria-current="page"' : "") + ">" + ico[i] + "<span>" + n + "</span></button>").join("");
  document.title = TITULOS[U.aba] + " · Minha Garagem";
  if (U.aba === "comb") G.atualizarCalc();
  G.animarTanques(app);
};

/* ---------- eventos ---------- */
document.addEventListener("click", e => {
  const t = e.target;
  const act = t.closest("[data-act]");
  if (act && G.acoes[act.dataset.act]) { e.preventDefault(); G.acoes[act.dataset.act](act, e); return; }
  const aba = t.closest("[data-aba]");
  if (aba) { U.aba = aba.dataset.aba; U.mostrar = 30; G.fechar(); G.render(); scrollTo(0, 0); return; }
  const fl = t.closest("[data-filtro]");
  if (fl) { const [k, v] = fl.dataset.filtro.split(":"); U[k] = v; U.mostrar = 30; G.render(); return; }
  const tm = t.closest("[data-tema]");
  if (tm) { S.db.prefs.tema = tm.dataset.tema; S.salvar(); aplicarTema(); G.render(); }
});
document.addEventListener("input", e => {
  if (e.target.id === "c-g" || e.target.id === "c-e") { U.calc[e.target.id.slice(2)] = e.target.value; G.atualizarCalc(); }
});
$("#arquivo").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) G.importarArquivo(f); });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => S.db && aplicarTema());
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); G.promptInstalar = e; });
window.addEventListener("appinstalled", () => { G.promptInstalar = null; G.render(); });
/* ao voltar para o app depois de horas, o "hoje" e o nível do tanque precisam ser refeitos */
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.db && $("#sheet").hidden) G.render(); });

/* ---------- início ---------- */
(async function () {
  S.carregar(); aplicarTema();
  try { const r = await fetch("motos.json"); if (r.ok) G.setCatalogo(await r.json()); } catch (e) {}
  G.render();
  G.fotosGaragem();
  const atalho = new URLSearchParams(location.search).get("acao");
  if (S.moto() && G.acoes[atalho] && (atalho === "abastecer" || atalho === "km")) { history.replaceState(null, "", location.pathname); G.acoes[atalho](); }
  if (S.falhou) G.toast("Este navegador não está guardando os dados. Salve cópias em Mais.", null, 9000);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    const tinha = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register("sw.js").catch(() => {});
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (tinha && $("#sheet").hidden) G.toast("App atualizado.", { rotulo: "Recarregar", fn: () => location.reload() }, 8000); });
  }
})();
})(window);
