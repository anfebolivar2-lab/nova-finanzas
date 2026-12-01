const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const Idioma = require("./idioma.js");
const Analisis = require("./analisis.js");
const Consejos = require("./consejos.js");

const idiomas = ["en", "pt", "fr"];
const nuevos = {};
for (const idioma of idiomas) {
  for (const sufijo of ["", "-2", "-4", "-5"]) require("./idioma-" + idioma + sufijo + ".js");
  const ruta = require.resolve("./idioma-" + idioma + "-6.js");
  const NovaIdioma = {
    agregar(codigo, entradas) {
      nuevos[codigo] = entradas;
      Idioma.agregar(codigo, entradas);
    }
  };
  runInNewContext(readFileSync(ruta, "utf8"), { window: { NovaIdioma } });
}

const armar = (plantilla, valores) => plantilla.replace(/\{(\d+)\}/g, (_, n) => valores[n]);
const casos = [
  ["En {0} no se registró ningún ingreso ni gasto. Cuando anotes movimientos, este resumen se llena solo.", ["noviembre de 2026"], "No income or expenses were recorded in noviembre de 2026. This summary will fill in as you record transactions.", "Em noviembre de 2026 não houve registro de receitas nem despesas. Ao registrar movimentações, este resumo será preenchido automaticamente.", "Aucun revenu ni aucune dépense n’a été enregistré sur noviembre de 2026. Ce résumé se remplira à mesure que vous saisirez des opérations."],
  ["En {0} entraron {1} y salieron {2}. Te quedaron {3}.", ["noviembre de 2026", "$ 2.000.000", "$ 1.234.000", "$ 766.000"], "In noviembre de 2026, you received $ 2.000.000 and spent $ 1.234.000. You had $ 766.000 left.", "Em noviembre de 2026, entraram $ 2.000.000 e saíram $ 1.234.000. Sobraram $ 766.000.", "Sur noviembre de 2026, vous avez reçu $ 2.000.000 et dépensé $ 1.234.000. Il vous est resté $ 766.000."],
  ["En {0} entraron {1} y salieron {2}. Te quedaron {3}, el {4} de lo que ganaste.", ["noviembre de 2026", "$ 2.000.000", "$ 1.234.000", "$ 766.000", "38,3 %"], "In noviembre de 2026, you received $ 2.000.000 and spent $ 1.234.000. You kept $ 766.000, or 38,3 % of what you earned.", "Em noviembre de 2026, entraram $ 2.000.000 e saíram $ 1.234.000. Sobraram $ 766.000, o equivalente a 38,3 % do que você ganhou.", "Sur noviembre de 2026, vous avez reçu $ 2.000.000 et dépensé $ 1.234.000. Il vous est resté $ 766.000, soit 38,3 % de vos revenus."],
  ["En {0} entraron {1} y salieron {2}. Faltaron {3}: conviene revisar los gastos más grandes.", ["noviembre de 2026", "$ 2.000.000", "$ 1.234.000", "$ 766.000"], "In noviembre de 2026, you received $ 2.000.000 and spent $ 1.234.000. You were short $ 766.000: review your biggest expenses.", "Em noviembre de 2026, entraram $ 2.000.000 e saíram $ 1.234.000. Faltaram $ 766.000: vale revisar os maiores gastos.", "Sur noviembre de 2026, vous avez reçu $ 2.000.000 et dépensé $ 1.234.000. Il vous a manqué $ 766.000 : examinez vos plus grosses dépenses."],
  ["Tu mayor gasto: {0}", ["Comida"], "Your biggest expense: Comida", "Seu maior gasto: Comida", "Votre plus grosse dépense : Comida"],
  ["Se llevó {0}, el {1} de todo lo que gastaste.", ["$ 500.000", "55 %"], "It accounted for $ 500.000, or 55 % of all your spending.", "Foram $ 500.000, ou 55 % de tudo o que você gastou.", "Cette dépense représente $ 500.000, soit 55 % de vos dépenses."],
  ["Se llevó {0}, el {1} de todo lo que gastaste. Le sigue {2} con {3}.", ["$ 500.000", "55 %", "Transporte", "$ 180.000"], "It accounted for $ 500.000, or 55 % of all your spending. Next was Transporte at $ 180.000.", "Foram $ 500.000, ou 55 % de tudo o que você gastou. Em seguida veio Transporte, com $ 180.000.", "Cette dépense représente $ 500.000, soit 55 % de vos dépenses. Vient ensuite Transporte avec $ 180.000."],
  ["Comparado con {0} ({1}), tus gastos cambiaron {2}.", ["octubre de 2026", "$ 750.000", "+5,2 %"], "Compared with octubre de 2026 ($ 750.000), your spending changed by +5,2 %.", "Em comparação com octubre de 2026 ($ 750.000), seus gastos variaram +5,2 %.", "Par rapport à octubre de 2026 ($ 750.000), vos dépenses ont varié de +5,2 %."],
  ["Tu día de más gasto: {0}", ["Lun"], "Your highest-spending day: Lun", "Seu dia de maior gasto: Lun", "Votre jour de dépenses le plus élevé : Lun"],
  ["Ese día de la semana sumaste {0}. Tu gasto promedio es de {1} por día.", ["$ 450.000", "$ 25.000"], "Your spending on that weekday totaled $ 450.000. You spend $ 25.000 per day on average.", "Nesse dia da semana, seus gastos somaram $ 450.000. Seu gasto médio é de $ 25.000 por dia.", "Vos dépenses pour ce jour de la semaine totalisent $ 450.000. Vous dépensez en moyenne $ 25.000 par jour."],
  ["Llevas {0} de {1} en {2} ({3}).", ["$ 240.000", "$ 300.000", "Comida", "80 %"], "You’ve used $ 240.000 of $ 300.000 in Comida (80 %).", "Você usou $ 240.000 de $ 300.000 em Comida (80 %).", "Vous avez utilisé $ 240.000 sur $ 300.000 dans Comida (80 %)."],
  ["Guardar al menos el 10 % de lo que ganas ({0} este periodo) te ayuda a tener un colchón para imprevistos.", ["$ 120.000"], "Saving at least 10 % of your earnings ($ 120.000 this period) helps you build an emergency fund.", "Guardar pelo menos 10 % do que você ganha ($ 120.000 neste período) ajuda a criar uma reserva para imprevistos.", "Épargner au moins 10 % de vos revenus ($ 120.000 sur cette période) vous aide à constituer une réserve pour les imprévus."],
  ["Debes {0}.", ["$ 500.000"], "You owe $ 500.000.", "Você deve $ 500.000.", "Vous devez $ 500.000."],
  ["Te deben {0}.", ["$ 500.000"], "You’re owed $ 500.000.", "Devem $ 500.000 a você.", "On vous doit $ 500.000."],
  ["Debo {0}", ["$ 500.000"], "I owe $ 500.000", "Devo $ 500.000", "Je dois $ 500.000"],
  ["Me deben {0}", ["$ 500.000"], "I’m owed $ 500.000", "Devem-me $ 500.000", "On me doit $ 500.000"],
  ["Hay {0} deuda vencida.", ["1"], "There is 1 overdue debt.", "Há 1 dívida vencida.", "Il y a 1 dette en retard."],
  ["Hay {0} deudas vencidas.", ["2"], "There are 2 overdue debts.", "Há 2 dívidas vencidas.", "Il y a 2 dettes en retard."],
  ["Si sigues con el ritmo de los últimos 90 días, en 30 días tendrías {0} en tus cuentas.", ["$ 980.000"], "At the pace of the past 90 days, you would have $ 980.000 in your accounts in 30 days.", "Mantendo o ritmo dos últimos 90 dias, você teria $ 980.000 nas suas contas em 30 dias.", "Au rythme des 90 derniers jours, vous auriez $ 980.000 sur vos comptes dans 30 jours."],
  ["Informe NOVA - {0}", ["noviembre de 2026"], "NOVA report - noviembre de 2026", "Relatório NOVA - noviembre de 2026", "Rapport NOVA - noviembre de 2026"],
  ["Del {0} al {1}", ["01/11/2026", "30/11/2026"], "From 01/11/2026 to 30/11/2026", "De 01/11/2026 a 30/11/2026", "Du 01/11/2026 au 30/11/2026"],
  ["Usa NOVA desde el {0}", ["13 de noviembre de 2026"], "Using NOVA since 13 de noviembre de 2026", "Usa a NOVA desde 13 de noviembre de 2026", "Utilise NOVA depuis le 13 de noviembre de 2026"],
  ["Generado el {0}, {1}", ["30/11/2026", "8:35 p. m."], "Generated on 30/11/2026, 8:35 p. m.", "Gerado em 30/11/2026, 8:35 p. m.", "Généré le 30/11/2026, 8:35 p. m."],
  ["Ingresos y gastos, {0}", ["últimos 7 días"], "Income and expenses, últimos 7 días", "Receitas e despesas, últimos 7 días", "Revenus et dépenses, últimos 7 días"],
  ["Los {0} gastos más grandes", ["5"], "Top 5 expenses", "Os 5 maiores gastos", "Les 5 plus grosses dépenses"],
  ["Vence {0}", ["30/11/2026"], "Due 30/11/2026", "Vence em 30/11/2026", "Échéance le 30/11/2026"],
  ["Movimientos del periodo ({0})", ["30"], "Transactions for the period (30)", "Movimentações do período (30)", "Opérations de la période (30)"],
  ["{0} (pendiente)", ["Pago a Ana"], "Pago a Ana (pending)", "Pago a Ana (pendente)", "Pago a Ana (en attente)"],
  ["Página {0} de {1}", ["2", "8"], "Page 2 of 8", "Página 2 / 8", "Page 2 sur 8"],
  ["Transacciones · {0} · {1} movimientos (todo el historial)", ["Ana María", "423"], "Transactions · Ana María · 423 entries (all time)", "Transações · Ana María · 423 movimentações (histórico completo)", "Transactions · Ana María · 423 opérations (historique complet)"],
  ["Deudas y préstamos · {0}", ["Ana María"], "Debts and loans · Ana María", "Dívidas e empréstimos · Ana María", "Dettes et prêts · Ana María"],
  ["¿Borrar la plantilla «{0}»?", ["Viaje de Ana"], "Delete the template «Viaje de Ana»?", "Excluir o modelo «Viaje de Ana»?", "Supprimer le modèle «Viaje de Ana» ?"],
  ["¿Borrar «{0}» para siempre?", ["Pago de Ana"], "Delete «Pago de Ana» permanently?", "Excluir «Pago de Ana» definitivamente?", "Supprimer définitivement «Pago de Ana» ?"],
  ["No se pudo restaurar: {0}", ["HTTP 503"], "Couldn’t restore: HTTP 503", "Não foi possível restaurar: HTTP 503", "Impossible de restaurer : HTTP 503"],
  ["No se pudo importar: {0}", ["HTTP 503"], "Couldn’t import: HTTP 503", "Não foi possível importar: HTTP 503", "Impossible d’importer : HTTP 503"],
  ["Restaurando {0} movimientos…", ["24"], "Restoring 24 transactions…", "Restaurando 24 movimentações…", "Restauration de 24 opérations…"],
  ["Importando {0} movimientos…", ["24"], "Importing 24 transactions…", "Importando 24 movimentações…", "Importation de 24 opérations…"],
  ["{0} movimientos agregados", ["24"], "24 transactions added", "24 movimentações adicionadas", "24 opérations ajoutées"],
  ["Listo: se agregaron {0} movimientos.", ["24"], "Done: added 24 transactions.", "Pronto: 24 movimentações adicionadas.", "Terminé : 24 opérations ajoutées."],
  ["Listo: se importaron {0} movimientos.", ["24"], "Done: imported 24 transactions.", "Pronto: 24 movimentações importadas.", "Terminé : 24 opérations importées."]
];

test("comprueba el resultado de las plantillas prioritarias en los tres idiomas", () => {
  for (const [clave, valores, ...esperados] of casos) {
    const origen = armar(clave, valores);
    assert.equal(Idioma.traducirTexto(origen, "es"), origen);
    idiomas.forEach((idioma, i) => {
      assert.equal(Idioma.traducirTexto(origen, idioma), esperados[i], idioma + " · " + clave);
    });
  }
});

test("valida todas las entradas nuevas y ejecuta cada plantilla", () => {
  const claves = Object.keys(nuevos.en);
  const iguales = { en: new Set(["No"]), pt: new Set(["mil"]), fr: new Set() };
  const huecos = (s) => (s.match(/\{\d+\}/g) || []).sort();
  const simbolos = (s) => (s.match(/[\p{Extended_Pictographic}\uFE0F✓✦·©%$+→#|]/gu) || []).sort();
  const valores = ["Ana María", "$ 1.234", "30 nov.", "24", "20 %", "Bogotá"];
  for (const idioma of idiomas) {
    assert.deepEqual(Object.keys(nuevos[idioma]), claves);
    for (const clave of claves) {
      const traduccion = nuevos[idioma][clave];
      const contexto = idioma + " · " + clave;
      assert.ok(traduccion.trim(), contexto);
      assert.equal(traduccion === clave, iguales[idioma].has(clave), contexto);
      assert.deepEqual(huecos(traduccion), huecos(clave), contexto);
      assert.deepEqual(simbolos(traduccion), simbolos(clave), contexto);
      if (huecos(clave).length) {
        assert.equal(Idioma.traducirTexto(armar(clave, valores), idioma), armar(traduccion, valores), contexto);
      }
    }
  }
});

test("prioriza coincidencia exacta y después el mayor texto fijo entre prefijos", () => {
  Idioma.agregar("prueba-48", {
    "Informe de {0}": "general {0}",
    "{0} de Ana María · {1}": "específica {1} / {0}",
    "Informe de Ana María · $ 1.234": "exacta"
  });
  assert.equal(Idioma.traducirTexto("Informe de Ana María · $ 1.234", "prueba-48"), "exacta");
  assert.equal(Idioma.traducirTexto("Informe de Ana María · $ 3.200", "prueba-48"), "específica $ 3.200 / Informe");
  assert.equal(Idioma.traducirTexto("Informe de Nova", "prueba-48"), "general Nova");
});

test("reimporta CSV con encabezados localizados y conserva los datos personales", () => {
  const movimientos = [
    { fecha: "2026-11-30T12:00:00", tipo: "gasto", descripcion: "Comida", categoria_id: 1, monto: 1234 },
    { fecha: "2026-11-30T12:00:00", tipo: "ingreso", descripcion: "Ana", monto: 2500 }
  ];
  for (const idioma of ["es", ...idiomas]) {
    const csv = Analisis.movimientosACsv(movimientos, [{ id: 1, nombre: "Comida" }], [],
      (texto) => Idioma.traducirTexto(texto, idioma));
    const resultado = Consejos.importarCSV(csv);
    assert.deepEqual(resultado.errores, [], idioma);
    assert.deepEqual(resultado.filas.map((m) => [m.tipo, m.descripcion, m.monto]), [
      ["gasto", "Comida", 1234], ["ingreso", "Ana", 2500]
    ], idioma);
    assert.equal(resultado.filas[0].categoria, "Comida", idioma);
  }
});

test("traduce 1.000 textos en menos de 80 ms por idioma", (t) => {
  const textos = Array.from({ length: 1000 }, (_, i) => {
    if (i % 5 === 0) return "¡Aporte anotado!";
    if (i % 5 === 1) return "Texto sin clave " + i;
    const [clave, valores] = casos[i % casos.length];
    return armar(clave, valores);
  });
  for (const idioma of idiomas) {
    textos.forEach((texto) => Idioma.traducirTexto(texto, idioma));
    const inicio = performance.now();
    textos.forEach((texto) => Idioma.traducirTexto(texto, idioma));
    const ms = performance.now() - inicio;
    t.diagnostic(idioma + " " + ms.toFixed(2) + " ms");
    assert.ok(ms < 80, idioma + " · " + ms.toFixed(2) + " ms");
  }
});

test("genera PDF y Excel localizados, con los mismos nombres de archivo y montos", async () => {
  const jspdf = require("./vendor/informes/jspdf.umd.min.js");
  const jspdfAutoTable = require("./vendor/informes/jspdf.plugin.autotable.min.js");
  const ExcelJS = require("./vendor/informes/exceljs.min.js");
  const ventana = { NovaIdioma: Idioma, NovaAnalisis: Analisis, jspdf, jspdfAutoTable, ExcelJS };
  // Solo se simula el dibujo: la generación y relectura de cada archivo usan las librerías reales.
  const lienzo = {
    getContext() {
      return new Proxy({ measureText: (texto) => ({ width: texto.length * 8 }) }, {
        get: (objeto, propiedad) => objeto[propiedad] || (() => {})
      });
    },
    toDataURL() {
      return "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC";
    }
  };
  const documento = {
    createElement: (tag) => tag === "canvas" ? lienzo : {},
    head: { append: (script) => script.onload() }
  };
  // ExcelJS comprueba que las filas sean instancias de Array en su propio contexto.
  new Function("window", "document", readFileSync(require.resolve("./informes.js"), "utf8"))(ventana, documento);
  const fecha = new Date(2026, 10, 30, 12);
  const movimiento = {
    fecha, tipo: "gasto", monto: 1234, descripcion: "Comida de Ana", categoria: "Comida", cuenta: "Mi cuenta"
  };
  const informe = {
    generado: fecha, desde: new Date(2026, 10, 1), hasta: fecha,
    persona: { nombre: "Ana María", email: "ana@example.com" },
    periodoNombre: "noviembre 2026", periodoNombreArchivo: "noviembre 2026",
    cicloNombre: "Mensual", cicloPresupuesto: "Mensual", serieTitulo: "últimos 6 periodos",
    perfil: { cuentas: 0, movimientosTotal: 1 },
    kpis: { movimientos: 1, ingresos: 10000, gastos: 1234, balance: 8766, saldoTotal: 8766, promedioDiario: 41, ahorroPct: 87.66 },
    serie: [{ etiqueta: "nov", ingresos: 10000, gastos: 1234 }], semana: [{ dia: "Lun", total: 1234 }],
    categorias: [{ nombre: "Comida", total: 1234, cantidad: 1, pct: 100 }],
    ingresosCat: [], topGastos: [], presupuestos: [], cuentas: [], metas: [], documentos: [],
    anterior: {}, proyeccion30: 1234, movimientos: [movimiento], todos: [movimiento]
  };
  const esperados = [
    ["es", "Transacciones", "Fecha", "Informe financiero personal", "$ 1.234", "1 movimientos en el periodo"],
    ["en", "Transactions", "Date", "Personal financial report", "$ 1,234", "1 transaction in the period"],
    ["pt", "Transações", "Data", "Relatório financeiro pessoal", "$ 1.234", "1 movimentação no período"],
    ["fr", "Transactions", "Date", "Rapport financier personnel", "$ 1\u00a0234", "1 opération sur la période"]
  ];
  try {
    for (const [idioma, nombreHoja, encabezado, asuntoPdf, monto, cantidad] of esperados) {
      Idioma.elegir(idioma);
      const pdf = await ventana.NovaInformes.pdf(informe);
      const excel = await ventana.NovaInformes.excel(informe);
      assert.equal(pdf.nombre, "NOVA-informe-noviembre-2026.pdf");
      assert.equal(excel.nombre, "NOVA-informe-noviembre-2026.xlsx");
      const textoPdf = Buffer.from(pdf.bytes).toString("latin1");
      assert.ok(textoPdf.startsWith("%PDF-"));
      assert.ok(textoPdf.includes("/Subject (" + asuntoPdf + ")"), idioma);
      assert.equal(ventana.NovaInformes.cop(1234), monto);
      const libro = new ExcelJS.Workbook();
      await libro.xlsx.load(excel.bytes);
      assert.equal(libro.worksheets[1].getCell("H7").value, cantidad);
      const hoja = libro.getWorksheet(nombreHoja);
      assert.equal(hoja.getCell("A3").value, encabezado);
      assert.equal(hoja.getCell("A4").numFmt, idioma === "en" ? "mm/dd/yyyy" : "dd/mm/yyyy");
      assert.equal(hoja.getCell("D4").value, "Comida de Ana");
      assert.equal(hoja.getCell("F4").value, -1234);
    }
  } finally {
    Idioma.elegir("es");
  }
});
