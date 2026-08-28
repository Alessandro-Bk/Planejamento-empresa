function normalizar(v) {
  return String(v ?? "").trim().replace(/\s+/g, " ").toUpperCase();
}

function numero(v) {
  if (v === undefined || v === null || String(v).trim() === "") return 0;
  let s = String(v).trim().replace(/\./g, "").replace(",", ".");
  let n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

function km(metros) {
  return numero(metros) / 1000;
}

function fmt(n) {
  return Number(n || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function fmtInt(n) {
  return Number(n || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, m => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[m]));
}

function grupoDoServico(serv) {
  const s = normalizar(serv);
  if (GRUPOS.GTU.servicos.map(normalizar).includes(s)) return "GTU";
  if (GRUPOS.TUSE.servicos.map(normalizar).includes(s)) return "TUSE";
  return "OUTRO";
}
