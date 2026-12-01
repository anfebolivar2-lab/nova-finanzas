const test = require("node:test");
const assert = require("node:assert/strict");
const { clavesMes, resumenMes, serieMeses, diapositivas, mesPendienteDeRepaso } = require("./repaso.js");

function mov(mes0, monto, tipo = "gasto", categoria_id = 1, dia = 2, anio = 2026) {
  return { fecha: new Date(anio, mes0, dia, 12), tipo, monto, categoria_id, descripcion: tipo };
}

function mes(mes0, gastos, ingresos) {
  return [mov(mes0, gastos), mov(mes0, ingresos, "ingreso")];
}

function paginas(movs, mes0 = 10, opciones) {
  return diapositivas(movs, [{ id: 1, nombre: "Comida", icono: "🍲" }], 2026, mes0, opciones);
}

test("resume días locales, categorías, mayor gasto y montos inválidos", () => {
  const mayor = mov(10, 80, "gasto", 1, 1);
  mayor.fecha = "2026-11-01";
  const movimientos = [
    mayor, mov(10, 30, "gasto", 2, 1), mov(10, 100, "ingreso"),
    mov(10, "50", "gasto", 2), mov(10, NaN, "ingreso"),
    { ...mov(10, 500), transferencia: true }, { ...mov(10, 600), estado: "pendiente" },
    mov(11, 99), { ...mov(10, 99), fecha: "fecha inválida" }
  ];
  assert.deepEqual(resumenMes(movimientos, 2026, 10), {
    ingresos: 100, gastos: 110, neto: -10, ahorroPct: -10, cantidad: 5,
    categorias: [{ id: 1, total: 80, pct: 80 / 110 * 100 }, { id: 2, total: 30, pct: 30 / 110 * 100 }],
    mayor: { fecha: "2026-11-01", descripcion: "gasto", monto: 80 }, diasConGasto: 2
  });
  assert.equal(resumenMes([mayor], 2026, 10).ahorroPct, 0);
  assert.match(paginas([...movimientos, mov(10, 95, "gasto", 2, 3)]).find((p) => p.id === "gastos").texto, /el 1 de noviembre/);
  assert.equal(resumenMes([mov(10, 600, "ingreso")], 2026, 10).mayor, null);
});

test("serie recorta solo los meses vacíos del inicio y cruza diciembre a enero", () => {
  const movs = [mov(10, 30), mov(0, 40, "gasto", 1, 2, 2027)];
  assert.deepEqual(serieMeses(movs, 2027, 0, 6).map((m) => [m.anio, m.mes0, m.gastos]), [
    [2026, 10, 30], [2026, 11, 0], [2027, 0, 40]
  ]);
  assert.deepEqual(serieMeses([], 2026, 10), []);
  assert.equal(clavesMes(new Date(2026, 10, 1)), "2026-11");
  const enero = diapositivas([...movs, mov(11, 25)], [], 2027, 0);
  assert.match(enero.find((p) => p.id === "comparacion").titulo, /diciembre/);
  assert.equal(enero.at(-1).datos.boton, "Empezar febrero");
});

test("primer mes, mes vacío, categoría sin nombre y cierre de diciembre", () => {
  assert.deepEqual(paginas([mov(9, 10)]), []);
  const resultado = paginas([mov(11, 20, "gasto", 99)], 11);
  assert.deepEqual(resultado.map((p) => p.id), ["portada", "gastos", "balance", "categorias", "cierre"]);
  assert.equal(resultado[2].tono, "ojo");
  assert.equal(resultado[3].datos.items[0].nombre, "Sin categoría");
  assert.equal(resultado.at(-1).datos.boton, "Empezar enero");
  assert.match(resultado.at(-1).texto, /Sigue anotando/);
  assert.equal(paginas([mov(10, 100, "ingreso")]).some((p) => p.id === "categorias"), false);
});

test("récord de ahorro y rachas de dos y tres subidas", () => {
  const movs = [...mes(8, 200, 300), ...mes(9, 210, 410), ...mes(10, 220, 520)];
  const resultado = paginas(movs);
  assert.equal(resultado.find((p) => p.id === "balance").tono, "bien");
  assert.match(resultado.find((p) => p.id === "record").texto, /más plata/);
  const tendencia = resultado.find((p) => p.id === "tendencia");
  assert.equal(tendencia.tono, "bien");
  assert.match(tendencia.titulo, /2 meses/);
  assert.deepEqual(tendencia.datos.barras, [
    { etiqueta: "sep", valor: 100, actual: false }, { etiqueta: "oct", valor: 200, actual: false },
    { etiqueta: "nov", valor: 300, actual: true }
  ]);
  assert.match(paginas([...mes(7, 50, 100), ...movs]).find((p) => p.id === "tendencia").titulo, /3 meses/);
});

test("récord de gasto bajo, comparación a la baja y tendencia que empeora", () => {
  const resultado = paginas([...mes(8, 120, 350), ...mes(9, 100, 300), ...mes(10, 88, 120)]);
  assert.match(resultado.find((p) => p.id === "record").texto, /menos gastaste/);
  assert.match(resultado.find((p) => p.id === "comparacion").titulo, /12 % menos/);
  assert.equal(resultado.find((p) => p.id === "tendencia").tono, "ojo");
});

test("un récord requiere superar los meses anteriores y tener cifras positivas", () => {
  const resultado = paginas([...mes(8, 100, 120), ...mes(9, 100, 120), ...mes(10, 100, 120)]);
  assert.equal(resultado.some((p) => p.id === "record"), false);
  const sinGasto = paginas([...mes(8, 100, 0), ...mes(9, 100, 0), ...mes(10, 0, 0)]);
  assert.equal(sinGasto.some((p) => p.id === "record"), false);
});

test("balance en cero, gastos con poco cambio y tendencia estable", () => {
  const resultado = paginas([...mes(9, 100, 100), ...mes(10, 105, 105)]);
  for (const id of ["balance", "comparacion", "tendencia"]) {
    assert.equal(resultado.find((p) => p.id === id).tono, "neutro");
  }
  assert.equal(resultado.find((p) => p.id === "mejorar").tono, "bien");
});

test("comparación al alza y límite para la categoría con el mayor aumento relevante", () => {
  const movs = [
    ...mes(9, 200000, 800000), ...mes(10, 270000, 800000),
    mov(9, 300000, "gasto", 2), mov(10, 350000, "gasto", 2),
    mov(9, 1000000, "gasto", 3), mov(10, 1190000, "gasto", 3)
  ];
  const resultado = paginas(movs);
  assert.match(resultado.find((p) => p.id === "comparacion").titulo, /más que en octubre/);
  const mejorar = resultado.find((p) => p.id === "mejorar");
  assert.equal(mejorar.tono, "ojo");
  assert.match(mejorar.texto, /Comida subió 35 %.*235[.\s]000/);
  assert.equal(resultado.find((p) => p.id === "categorias").datos.items.length, 3);
});

test("mes anterior sin gastos y modo discreto", () => {
  const resultado = paginas([mov(9, 100, "ingreso"), ...mes(10, 100000, 200000)], 10, { ocultos: true });
  assert.equal(resultado.find((p) => p.id === "comparacion").tono, "ojo");
  assert.match(resultado.find((p) => p.id === "mejorar").texto, /sumó \$ ••••/);
  assert.equal(resultado.find((p) => p.id === "categorias").datos.items[0].valor, "$ ••••");
  resultado.forEach((p) => assert.doesNotMatch([p.titulo, p.valor, p.texto].join(" "), /\d/));
});

test("solo el mes calendario anterior cuenta para el repaso pendiente", () => {
  const hoy = new Date(2027, 0, 1);
  const movs = [mov(11, 12), mov(11, 30), mov(11, 40, "ingreso"), mov(0, 50, "gasto", 1, 2, 2027)];
  assert.deepEqual(mesPendienteDeRepaso(hoy, "", movs), { anio: 2026, mes0: 11 });
  assert.deepEqual(mesPendienteDeRepaso(hoy, "2026-11", movs), { anio: 2026, mes0: 11 });
  assert.equal(mesPendienteDeRepaso(hoy, "2026-12", movs), null);
  assert.equal(mesPendienteDeRepaso(hoy, "", movs.slice(1)), null);
  assert.equal(mesPendienteDeRepaso(hoy, "", [movs[0], { ...movs[1], transferencia: true }, { ...movs[2], estado: "pendiente" }]), null);
});

test("un mes sin anotaciones corta la racha y omite la comparación con ese mes", () => {
  const resultado = paginas([...mes(8, 200, 400), ...mes(10, 300, 700)]);
  assert.equal(resultado.some((p) => p.id === "comparacion" || p.id === "mejorar"), false);
  assert.equal(resultado.find((p) => p.id === "tendencia").tono, "neutro");
  assert.equal(resultado.find((p) => p.id === "tendencia").datos.barras[1].valor, 0);
});

test("una subida mejora el balance y los cambios pequeños de gasto quedan neutros", () => {
  const resultado = paginas([...mes(9, 100, 300), ...mes(10, 96, 300)]);
  assert.match(resultado.find((p) => p.id === "tendencia").titulo, /quedó más plata/);
  const comparacion = resultado.find((p) => p.id === "comparacion");
  assert.equal(comparacion.tono, "neutro");
  assert.match(comparacion.titulo, /4 % menos/);
  const sinGastos = paginas([mov(9, 50, "ingreso"), mov(10, 50, "ingreso")]);
  assert.equal(sinGastos.find((p) => p.id === "comparacion").tono, "neutro");
});

test("el aumento de 20 % y $50.000 exactos ya sugiere un límite", () => {
  const resultado = paginas([...mes(9, 250000, 400000), ...mes(10, 300000, 400000)]);
  assert.match(resultado.find((p) => p.id === "mejorar").texto, /20 %.*275[.\s]000/);
});

test("la portada explica cuando la demostración usa el mes actual", () => {
  assert.match(paginas(mes(10, 20, 30), 10, { demoMesActual: true })[0].texto, /demostración.*mes actual/);
});
