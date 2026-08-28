/* ========================================
   ANALISE.JS
   Modo: analisar 1 ou vários planejamentos
======================================== */

let fontesCarregadas = [];
let nomesArquivos = [];

async function onArquivosSelecionados(input) {
  const files = input.files;
  if (!files || !files.length) return;

  const status = document.getElementById("statusArquivos");
  status.textContent = "Lendo arquivos...";

  try {
    const { fontes, erros } = await lerArquivos(files);
    fontesCarregadas = fontes;
    nomesArquivos = Array.from(files).map(f => f.name);

    let msg = fontes.length + " arquivo(s) carregado(s)";
    if (erros.length) msg += " · Avisos: " + erros.join("; ");
    status.textContent = msg;

    document.getElementById("listaArquivos").innerHTML = nomesArquivos
      .map(n => `<span class="chip-arquivo">${esc(n)}</span>`)
      .join("");
  } catch (err) {
    status.textContent = "Erro: " + err.message;
  }
}

function analisar() {
  if (!fontesCarregadas.length) {
    alert("Selecione pelo menos um arquivo (PDF ou Excel).");
    return;
  }

  const tipo = document.getElementById("tipoAnalise").value;
  const filtroGrupo = document.getElementById("filtroGrupo").value;

  let rows = parseMultiplos(fontesCarregadas, tipo);

  if (filtroGrupo === "GTU") {
    rows = rows.filter(r => r.grupo === "GTU");
  } else if (filtroGrupo === "TUSE") {
    rows = rows.filter(r => r.grupo === "TUSE");
  }

  if (!rows.length) {
    document.getElementById("resumoAnalise").innerHTML =
      `<p class="hint">Nenhuma linha encontrada para o tipo <strong>${tipo}</strong>.<br>
       Verifique se o PDF tem a aba/anexo correspondente ou tente outro tipo de dia.</p>`;
    document.getElementById("listaLinhas").innerHTML = "";
    return;
  }

  const totalPartidas = rows.reduce((s, r) => s + r.partidas, 0);
  const totalKm = rows.reduce((s, r) => s + km(r.ext) * r.partidas, 0);
  const qtdGtu = rows.filter(r => r.grupo === "GTU").length;
  const qtdTuse = rows.filter(r => r.grupo === "TUSE").length;

  document.getElementById("resumoAnalise").innerHTML = `
    <div class="summary">
      <div class="metric"><span>Linhas</span><b>${rows.length}</b></div>
      <div class="metric"><span>GTU</span><b>${qtdGtu}</b></div>
      <div class="metric"><span>TUSE</span><b>${qtdTuse}</b></div>
      <div class="metric"><span>Partidas</span><b>${fmtInt(totalPartidas)}</b></div>
      <div class="metric"><span>KM total</span><b>${fmt(totalKm)}</b></div>
    </div>
    <p class="hint" style="margin-top:10px">Tipo: <strong>${tipo}</strong> · Clique na seta para ver as faixas</p>
  `;

  document.getElementById("listaLinhas").innerHTML = rows.map((r, i) => {
    const faixasHtml = FAIXAS.map(f => {
      const v = r.faixas[f] || 0;
      if (v === 0) return "";
      return `<div class="faixa-item"><span class="faixa-hora">${f}</span><span class="faixa-val">${fmtInt(v)}</span></div>`;
    }).join("");

    const temFaixa = FAIXAS.some(f => (r.faixas[f] || 0) > 0);

    return `
      <div class="linha-card" data-idx="${i}">
        <div class="linha-header" onclick="toggleLinha(${i})">
          <button class="btn-expand" id="btn-linha-${i}">▶</button>
          <div class="linha-info">
            <span class="linha-servico">${esc(r.serv)}</span>
            <span class="badge grupo-${r.grupo.toLowerCase()}">${r.grupo}</span>
            <span class="linha-sentido">${esc(r.sent)}</span>
          </div>
          <div class="linha-nums">
            <span title="Extensão">${fmt(km(r.ext))} km</span>
            <span title="Partidas"><strong>${fmtInt(r.partidas)}</strong> part.</span>
            <span title="KM total">${fmt(km(r.ext) * r.partidas)} km·p</span>
          </div>
        </div>
        <div class="linha-detalhe" id="detalhe-${i}" style="display:none">
          <div class="linha-meta">
            <span><strong>Vista:</strong> ${esc(r.vista || "—")}</span>
            <span><strong>Lote:</strong> ${esc(r.lote || "—")}</span>
            <span><strong>Extensão:</strong> ${fmtInt(r.ext)} m</span>
          </div>
          <div class="faixas-grid">
            ${temFaixa ? faixasHtml : '<span class="hint">Sem partidas neste tipo</span>'}
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function toggleLinha(idx) {
  const det = document.getElementById(`detalhe-${idx}`);
  const btn = document.getElementById(`btn-linha-${idx}`);
  if (!det || !btn) return;

  if (det.style.display === "none") {
    det.style.display = "block";
    btn.textContent = "▼";
  } else {
    det.style.display = "none";
    btn.textContent = "▶";
  }
}

function limparAnalise() {
  fontesCarregadas = [];
  nomesArquivos = [];
  document.getElementById("fileAnalise").value = "";
  document.getElementById("statusArquivos").textContent = "Nenhum arquivo selecionado";
  document.getElementById("listaArquivos").innerHTML = "";
  document.getElementById("resumoAnalise").innerHTML = "";
  document.getElementById("listaLinhas").innerHTML = "";
}

document.addEventListener("DOMContentLoaded", () => {
  const input = document.getElementById("fileAnalise");
  if (input) {
    input.addEventListener("change", function () {
      onArquivosSelecionados(this);
    });
  }
  const btnAnalisar = document.getElementById("btnAnalisar");
  if (btnAnalisar) btnAnalisar.addEventListener("click", analisar);

  const btnLimpar = document.getElementById("btnLimparAnalise");
  if (btnLimpar) btnLimpar.addEventListener("click", limparAnalise);
});
