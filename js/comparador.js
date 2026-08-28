/* ========================================
   COMPARADOR.JS
   Compara dois planejamentos (PDF/Excel)
======================================== */

let fontesAnterior = [];
let fontesAtual = [];

async function onFileAnterior(input) {
  const status = document.getElementById("statusAnterior");
  status.textContent = "Lendo...";
  try {
    const { fontes, erros } = await lerArquivos(input.files);
    fontesAnterior = fontes;
    let msg = fontes.length + " arquivo(s)";
    if (erros.length) msg += " · " + erros.join("; ");
    status.textContent = msg;
    document.getElementById("chipsAnterior").innerHTML =
      Array.from(input.files).map(f => `<span class="chip-arquivo">${esc(f.name)}</span>`).join("");
  } catch (e) {
    status.textContent = "Erro: " + e.message;
  }
}

async function onFileAtual(input) {
  const status = document.getElementById("statusAtual");
  status.textContent = "Lendo...";
  try {
    const { fontes, erros } = await lerArquivos(input.files);
    fontesAtual = fontes;
    let msg = fontes.length + " arquivo(s)";
    if (erros.length) msg += " · " + erros.join("; ");
    status.textContent = msg;
    document.getElementById("chipsAtual").innerHTML =
      Array.from(input.files).map(f => `<span class="chip-arquivo">${esc(f.name)}</span>`).join("");
  } catch (e) {
    status.textContent = "Erro: " + e.message;
  }
}

function comparar() {
  const tipo = document.getElementById("tipoComparar").value;
  const filtroGrupo = document.getElementById("filtroGrupoComp").value;

  if (!fontesAnterior.length || !fontesAtual.length) {
    alert("Selecione arquivos do planejamento anterior e do atual.");
    return;
  }

  let a = parseMultiplos(fontesAnterior, tipo);
  let b = parseMultiplos(fontesAtual, tipo);

  if (filtroGrupo === "GTU") {
    a = a.filter(r => r.grupo === "GTU");
    b = b.filter(r => r.grupo === "GTU");
  } else if (filtroGrupo === "TUSE") {
    a = a.filter(r => r.grupo === "TUSE");
    b = b.filter(r => r.grupo === "TUSE");
  }

  if (!a.length && !b.length) {
    alert("Nenhuma linha encontrada para o tipo \"" + tipo + "\".");
    return;
  }

  const A = new Map(a.map(x => [x.key, x]));
  const B = new Map(b.map(x => [x.key, x]));
  const keys = new Set([...A.keys(), ...B.keys()]);

  let total = 0, igual = 0, alterada = 0, incluida = 0, excluida = 0;
  let pa = 0, pb = 0, ka = 0, kb = 0;
  const out = [];
  const soAlteracoes = [];

  [...keys].sort().forEach(k => {
    const x = A.get(k);
    const y = B.get(k);

    const serv = (y || x).serv;
    const cons = (y || x).lote || (y || x).vista || "";
    const sent = (y || x).sent;
    const grupo = (y || x).grupo;

    const ap = x ? x.partidas : 0;
    const bp = y ? y.partidas : 0;
    const ak = x ? km(x.ext) : 0;
    const bk = y ? km(y.ext) : 0;
    const difKmViagem = bk - ak;

    const faixasDetalhe = FAIXAS.map(f => {
      const vant = x && x.faixas ? (x.faixas[f] || 0) : 0;
      const vatu = y && y.faixas ? (y.faixas[f] || 0) : 0;
      return { faixa: f, ant: vant, atu: vatu, dif: vatu - vant };
    });

    pa += ap;
    pb += bp;
    ka += ak * ap;
    kb += bk * bp;

    let sit;
    if (!x) { sit = "INCLUÍDA"; incluida++; }
    else if (!y) { sit = "EXCLUÍDA"; excluida++; }
    else if (ap === bp && Math.abs((x.ext || 0) - (y.ext || 0)) < 0.5) { sit = "MANTEVE"; igual++; }
    else { sit = "ALTERADA"; alterada++; }

    total++;
    const item = {
      serv, cons, sent, grupo,
      ak, bk, difKmViagem,
      ap, bp,
      d: bp - ap,
      dk: (bk * bp) - (ak * ap),
      sit,
      faixasDetalhe
    };
    out.push(item);
    if (sit !== "MANTEVE") soAlteracoes.push(item);
  });

  document.getElementById("cTotal").textContent = total;
  document.getElementById("cIgual").textContent = igual;
  document.getElementById("cAlterada").textContent = alterada;
  document.getElementById("cIncluida").textContent = incluida;
  document.getElementById("cExcluida").textContent = excluida;
  document.getElementById("cPartAnt").textContent = fmtInt(pa);
  document.getElementById("cPartAtu").textContent = fmtInt(pb);
  document.getElementById("cDifPart").textContent = fmtInt(pb - pa);
  document.getElementById("cKmAnt").textContent = fmt(ka);
  document.getElementById("cKmAtu").textContent = fmt(kb);

  document.getElementById("msgComp").textContent =
    `${total} serviços/sentidos analisados · ${tipo}`;
  document.getElementById("msgAlt").textContent =
    soAlteracoes.length
      ? `${soAlteracoes.length} linha(s) com alteração`
      : "Nenhuma alteração encontrada.";
  document.getElementById("infoPdfComp").textContent =
    `Tipo: ${tipo} · ${new Date().toLocaleString("pt-BR")}`;

  document.getElementById("resultadoComp").innerHTML = renderTabelaComp(out, "", false);
  document.getElementById("resultadoAlt").innerHTML =
    soAlteracoes.length
      ? renderTabelaComp(soAlteracoes, "alt", true)
      : `<tr><td colspan="11" style="text-align:center;color:#68737d;padding:20px">Nenhuma alteração</td></tr>`;
}

function renderTabelaComp(lista, prefixo, soFaixasAlteradas) {
  return lista.map((r, i) => {
    const id = prefixo + i;
    const cls = r.sit === "MANTEVE" ? "" :
                r.sit === "ALTERADA" ? "changed" :
                r.sit === "INCLUÍDA" ? "added" : "removed";
    const badge = r.sit === "MANTEVE" ? "good" :
                  r.sit === "EXCLUÍDA" ? "warn" : "bad";

    const zerada = (r.ap === 0 && r.bp === 0);
    const badgeZerada = zerada
      ? `<span class="badge zerada">ZERADA</span>` : "";
    const badgeGrupo = r.grupo
      ? `<span class="badge grupo-${r.grupo.toLowerCase()}">${r.grupo}</span>` : "";

    let faixas = r.faixasDetalhe;
    if (soFaixasAlteradas) faixas = faixas.filter(f => f.dif !== 0);

    const faixasHtml = faixas.length
      ? faixas.map(f => {
          const cor = f.dif > 0 ? "dif-up" : (f.dif < 0 ? "dif-down" : "");
          return `<tr class="${cor}">
            <td style="padding-left:28px">${f.faixa}</td>
            <td>${fmtInt(f.ant)}</td>
            <td>${fmtInt(f.atu)}</td>
            <td class="cel-dif">${f.dif > 0 ? "+" : ""}${fmtInt(f.dif)}</td>
          </tr>`;
        }).join("")
      : `<tr><td colspan="4" style="padding-left:28px;color:#68737d">Nenhuma faixa alterada (só KM/extensão)</td></tr>`;

    return `
      <tr class="${cls}" data-idx="${id}">
        <td>
          <button class="btn-expand no-print" onclick="toggleFaixasComp('${id}')">▶</button>
          ${esc(r.serv)} ${badgeGrupo} ${badgeZerada}
        </td>
        <td>${esc(r.cons)}</td>
        <td>${esc(r.sent)}</td>
        <td>${fmt(r.ak)}</td>
        <td>${fmt(r.bk)}</td>
        <td>${r.difKmViagem > 0 ? "+" : ""}${fmt(r.difKmViagem)}</td>
        <td>${fmtInt(r.ap)}</td>
        <td>${fmtInt(r.bp)}</td>
        <td>${r.d > 0 ? "+" : ""}${fmtInt(r.d)}</td>
        <td>${r.dk > 0 ? "+" : ""}${fmt(r.dk)}</td>
        <td><span class="badge ${badge}">${r.sit}</span></td>
      </tr>
      <tr id="faixas-${id}" class="faixas-row" style="display:${soFaixasAlteradas && faixas.length ? "table-row" : "none"}">
        <td colspan="11">
          <table class="tabela-faixas">
            <thead>
              <tr>
                <th style="text-align:left;padding-left:28px">Faixa</th>
                <th>Part. ant.</th>
                <th>Part. atual</th>
                <th>Diferença</th>
              </tr>
            </thead>
            <tbody>${faixasHtml}</tbody>
          </table>
        </td>
      </tr>
    `;
  }).join("");
}

function toggleFaixasComp(idx) {
  const row = document.getElementById(`faixas-${idx}`);
  const btn = document.querySelector(`tr[data-idx="${idx}"] .btn-expand`);
  if (!row || !btn) return;
  if (row.style.display === "none") {
    row.style.display = "table-row";
    btn.textContent = "▼";
  } else {
    row.style.display = "none";
    btn.textContent = "▶";
  }
}

function limparComparar() {
  fontesAnterior = [];
  fontesAtual = [];
  document.getElementById("fileAnteriorComp").value = "";
  document.getElementById("fileAtualComp").value = "";
  document.getElementById("statusAnterior").textContent = "Nenhum arquivo";
  document.getElementById("statusAtual").textContent = "Nenhum arquivo";
  document.getElementById("chipsAnterior").innerHTML = "";
  document.getElementById("chipsAtual").innerHTML = "";
  document.getElementById("resultadoComp").innerHTML = "";
  document.getElementById("resultadoAlt").innerHTML = "";
  document.getElementById("infoPdfComp").textContent = "";
  ["cTotal","cIgual","cAlterada","cIncluida","cExcluida","cPartAnt","cPartAtu","cDifPart"]
    .forEach(id => document.getElementById(id).textContent = "0");
  ["cKmAnt","cKmAtu"].forEach(id => document.getElementById(id).textContent = "0,00");
  document.getElementById("msgComp").textContent = "Faça uma comparação para gerar o relatório.";
  document.getElementById("msgAlt").textContent = "Faça uma comparação para ver as alterações.";
}

function salvarPdfComp() {
  if (!document.getElementById("resultadoAlt").innerHTML.trim()) {
    alert("Faça uma comparação antes de gerar o PDF.");
    return;
  }
  document.querySelectorAll("#resultadoAlt .faixas-row").forEach(r => {
    r.style.display = "table-row";
  });
  // marca só a seção de alterações para impressão
  document.body.classList.add("print-comp");
  window.print();
  setTimeout(() => document.body.classList.remove("print-comp"), 500);
}

document.addEventListener("DOMContentLoaded", () => {
  const fa = document.getElementById("fileAnteriorComp");
  const fb = document.getElementById("fileAtualComp");
  if (fa) fa.addEventListener("change", function () { onFileAnterior(this); });
  if (fb) fb.addEventListener("change", function () { onFileAtual(this); });

  const btnC = document.getElementById("btnComparar");
  if (btnC) btnC.addEventListener("click", comparar);

  const btnL = document.getElementById("btnLimparComp");
  if (btnL) btnL.addEventListener("click", limparComparar);

  const btnP = document.getElementById("btnPdfComp");
  if (btnP) btnP.addEventListener("click", salvarPdfComp);
});
