/* ========================================
   PARSER.JS
   Lê Excel/ODS e PDF (formato ANEXO prefeitura)
======================================== */

function encontrarAba(workbook, tipo) {
  const candidatos = ABAS_TIPO[tipo] || [tipo];
  for (const nome of candidatos) {
    const found = workbook.SheetNames.find(n =>
      normalizar(n) === normalizar(nome) ||
      normalizar(n).includes(normalizar(nome))
    );
    if (found) return found;
  }
  return workbook.SheetNames.find(n =>
    !normalizar(n).includes("RESUMO") &&
    !normalizar(n).includes("ITINER")
  ) || workbook.SheetNames[0];
}

function parseSheet(workbook, tipo) {
  if (!workbook) return [];

  const sheetName = encontrarAba(workbook, tipo);
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];

  const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

  let headerRow = -1;
  for (let i = 0; i < Math.min(data.length, 20); i++) {
    const row = data[i].map(c => String(c || "").toUpperCase());
    if (row.some(c => c.includes("SERVIÇO") || c.includes("SERVICO"))) {
      headerRow = i;
      break;
    }
  }
  if (headerRow === -1) return [];

  const header = data[headerRow].map(c => String(c || "").trim().replace(/\n/g, " "));
  const headerNorm = header.map(normalizar);

  const idx = (names) => {
    for (const n of names) {
      const i = headerNorm.indexOf(normalizar(n));
      if (i >= 0) return i;
    }
    return -1;
  };

  const iServico = idx(["SERVIÇO", "SERVICO"]);
  const iVista   = idx(["VISTA"]);
  const iLote    = idx(["LOTE / CONCESSIONÁRIA", "LOTE/CONCESSIONÁRIA", "LOTE", "CONSÓRCIO", "CONSORCIO"]);
  const iSent    = idx(["SENTIDO"]);
  const iExt     = idx([
    "EXTENSÃO (METROS)", "EXTENSAO (METROS)", "EXTENSÃO",
    "EXTENSAO", "EXTENSÃO (EM METROS)"
  ]);

  const iFaixas = FAIXAS.map(f => {
    let i = headerNorm.indexOf(normalizar("Partidas " + f));
    if (i < 0) i = headerNorm.indexOf(normalizar(f));
    return i;
  });

  const filtroTodos = new Set(TODOS_SERVICOS.map(normalizar));
  const rows = [];

  for (let r = headerRow + 1; r < data.length; r++) {
    const c = data[r];
    if (!c || c.every(x => String(x || "").trim() === "")) continue;

    const serv = (iServico >= 0 ? String(c[iServico] || "") : "").trim();
    if (!serv) continue;
    if (!filtroTodos.has(normalizar(serv))) continue;

    const vista = (iVista >= 0 ? String(c[iVista] || "") : "").trim();
    const lote  = (iLote >= 0 ? String(c[iLote] || "") : "").trim();
    const sent  = (iSent >= 0 ? String(c[iSent] || "") : "").trim();
    const ext   = iExt >= 0 ? numero(c[iExt]) : 0;

    let partidas = 0;
    const faixas = {};
    FAIXAS.forEach((f, idxF) => {
      const col = iFaixas[idxF];
      const val = col >= 0 ? numero(c[col]) : 0;
      faixas[f] = val;
      partidas += val;
    });

    const grupo = grupoDoServico(serv);
    const key = [normalizar(serv), normalizar(sent)].join("|");

    rows.push({ key, serv, vista, lote, sent, ext, partidas, faixas, grupo });
  }

  return rows;
}

/* ---------- PDF ---------- */

function tipoDaPagina(texto) {
  const t = normalizar(texto);
  if (t.includes("ANEXO 2") || t.includes("DIAS UTEIS") || t.includes("DIA UTIL")) return "DU";
  if (t.includes("ANEXO 3") || t.includes("SABADO")) return "SÁBADO";
  if (t.includes("ANEXO 4") || t.includes("DOMINGO")) return "DOMINGO";
  if (t.includes("ANEXO 5") || t.includes("FACULTATIVO")) return "FACULTATIVO";
  if (t.includes("ANEXO 1") || t.includes("RESUMO")) return "RESUMO";
  return null;
}

function parseNumeroBr(str) {
  if (!str) return 0;
  // remove pontos de milhar, troca vírgula por ponto
  const s = String(str).trim().replace(/\./g, "").replace(",", ".");
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

/**
 * Extrai linhas de texto de um PDF usando pdf.js
 * Retorna array de { pageNum, text, lines }
 */
async function extrairTextoPdf(arrayBuffer) {
  if (typeof pdfjsLib === "undefined") {
    throw new Error("pdf.js não carregado");
  }
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const paginas = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    // junta itens por posição Y aproximada para formar linhas
    const items = content.items.map(it => ({
      str: it.str,
      x: it.transform[4],
      y: Math.round(it.transform[5])
    }));

    // agrupa por Y
    const byY = {};
    items.forEach(it => {
      if (!byY[it.y]) byY[it.y] = [];
      byY[it.y].push(it);
    });

    const lines = Object.keys(byY)
      .map(Number)
      .sort((a, b) => b - a) // cima → baixo
      .map(y => byY[y].sort((a, b) => a.x - b.x).map(i => i.str).join(" ").trim())
      .filter(l => l.length > 0);

    paginas.push({ pageNum: p, text: lines.join("\n"), lines });
  }

  return paginas;
}

/**
 * Parseia páginas de PDF do formato ANEXO da prefeitura
 * para o tipo solicitado (DU, SÁBADO, etc.)
 */
function parsePdfPaginas(paginas, tipo) {
  const filtroTodos = new Set(TODOS_SERVICOS.map(normalizar));
  const rows = [];

  // encontra páginas do tipo pedido
  const paginasTipo = paginas.filter(p => tipoDaPagina(p.text) === tipo);
  if (!paginasTipo.length) return [];

  // regex: começa com código de serviço conhecido
  // Ex: 804  Terminal ...  A2 - GTU  Ida  23955  2  47,910  ...
  const servPattern = TODOS_SERVICOS
    .map(s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .sort((a, b) => b.length - a.length) // SN898 antes de 898
    .join("|");

  const reLinha = new RegExp(
    `^(${servPattern})\\s+(.+?)\\s+(A2\\s*-\\s*GTU|B2\\s*-\\s*TUSE|GTU|TUSE)\\s+(Ida|Volta|Circular)\\s+([\\d.,]+)\\s+(.*)$`,
    "i"
  );

  paginasTipo.forEach(pag => {
    pag.lines.forEach(line => {
      const m = line.match(reLinha);
      if (!m) return;

      const serv = m[1].trim();
      if (!filtroTodos.has(normalizar(serv))) return;

      const vista = m[2].trim();
      const lote  = m[3].trim();
      const sent  = m[4].trim();
      const ext   = parseNumeroBr(m[5]);

      // resto: pares partidas / km intercalados
      const resto = m[6].trim().split(/\s+/);
      const faixas = {};
      let partidas = 0;

      // espera 14 faixas × 2 valores (partidas + km)
      for (let i = 0; i < FAIXAS.length; i++) {
        const idxPart = i * 2;
        const val = idxPart < resto.length ? parseNumeroBr(resto[idxPart]) : 0;
        faixas[FAIXAS[i]] = val;
        partidas += val;
      }

      const grupo = grupoDoServico(serv);
      const key = [normalizar(serv), normalizar(sent)].join("|");

      rows.push({ key, serv, vista, lote, sent, ext, partidas, faixas, grupo });
    });
  });

  return rows;
}

async function lerPdf(file) {
  const buffer = await file.arrayBuffer();
  const paginas = await extrairTextoPdf(buffer);
  return { tipo: "pdf", paginas, nome: file.name };
}

function parseSheetOuPdf(fonte, tipo) {
  if (!fonte) return [];
  if (fonte.tipo === "pdf") return parsePdfPaginas(fonte.paginas, tipo);
  return parseSheet(fonte, tipo); // workbook Excel
}

function parseMultiplos(fontes, tipo) {
  const mapa = new Map();

  fontes.forEach(fonte => {
    const rows = parseSheetOuPdf(fonte, tipo);
    rows.forEach(row => {
      if (!mapa.has(row.key) || row.partidas > (mapa.get(row.key).partidas || 0)) {
        mapa.set(row.key, row);
      }
    });
  });

  return [...mapa.values()].sort((a, b) => {
    if (a.grupo !== b.grupo) return a.grupo.localeCompare(b.grupo);
    return a.serv.localeCompare(b.serv, undefined, { numeric: true });
  });
}

function lerArquivoExcel(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        resolve(workbook);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error("Falha ao ler o arquivo"));
    reader.readAsArrayBuffer(file);
  });
}

async function lerArquivos(fileList) {
  const files = Array.from(fileList || []);
  const fontes = [];
  const erros = [];

  for (const file of files) {
    const nome = file.name.toLowerCase();
    try {
      if (nome.endsWith(".pdf")) {
        const pdfData = await lerPdf(file);
        fontes.push(pdfData);
      } else if (nome.endsWith(".xlsx") || nome.endsWith(".xls") || nome.endsWith(".ods")) {
        const wb = await lerArquivoExcel(file);
        fontes.push(wb);
      } else {
        erros.push(file.name + " (formato não suportado)");
      }
    } catch (err) {
      erros.push(file.name + ": " + err.message);
    }
  }

  return { fontes, erros };
}
