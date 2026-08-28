/* ========================================
   CONFIG.JS
   Listas de serviços por grupo
   Edite aqui se entrar/sair linha
======================================== */

const GRUPOS = {
  GTU: {
    nome: "GTU (A2)",
    servicos: [
      "804", "807", "809", "825", "840", "842", "849",
      "868", "870", "892", "898",
      "SN825", "SN840", "SN898"
    ]
  },
  TUSE: {
    nome: "TUSE (B2)",
    servicos: [
      "808", "821", "822", "833", "841", "869", "893",
      "SN821", "SN893"
    ]
  }
};

/* Todos os serviços juntos (para filtro "Todos") */
const TODOS_SERVICOS = [
  ...GRUPOS.GTU.servicos,
  ...GRUPOS.TUSE.servicos
];

/* Mapeamento tipo → possíveis nomes de aba */
const ABAS_TIPO = {
  "DU": ["ANEXO 2 - DU", "ANEXO 2", "DU", "Dias Úteis", "Dia Útil"],
  "SÁBADO": ["ANEXO 3 - Sábado", "ANEXO 3", "SÁBADO", "Sábado"],
  "DOMINGO": ["ANEXO 4 - Domingo", "ANEXO 4", "DOMINGO", "Domingo"],
  "FACULTATIVO": ["ANEXO 5 - Facultativo", "ANEXO 5", "FACULTATIVO", "Facultativo", "Ponto Facultativo"]
};

const FAIXAS = [
  "00h-01h", "01h-02h", "02h-03h", "03h-04h",
  "04h-05h", "05h-06h", "06h-09h", "09h-12h",
  "12h-15h", "15h-18h", "18h-21h", "21h-22h",
  "22h-23h", "23h-24h"
];
