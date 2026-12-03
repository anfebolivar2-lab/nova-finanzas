const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("./analisis.js");
const Esp = require("./espacios.js");
const Mon = require("./monedas.js");

test("banderaDeMoneda reconoce códigos y devuelve vacío para monedas desconocidas", () => {
  assert.equal(Mon.banderaDeMoneda("COP"), "🇨🇴");
  assert.equal(Mon.banderaDeMoneda(" usd "), "🇺🇸");
  assert.equal(Mon.banderaDeMoneda("BRL"), "🇧🇷");
  assert.equal(Mon.banderaDeMoneda("EUR"), "🇪🇺");
  assert.equal(Mon.banderaDeMoneda("SEK"), "🇸🇪");
  assert.equal(Mon.banderaDeMoneda("XYZ"), "");
  assert.equal(Mon.banderaDeMoneda(null), "");
});

const ahora = new Date(2026, 3, 15, 12);
const movimientos = [
  { id: 1, categoria_id: 1, monto: 100, tipo: "gasto", fecha: new Date(2026, 2, 31, 23, 59) },
  { id: 2, categoria_id: 1, monto: 500, tipo: "ingreso", estado: "pagado", programado_id: 9, fecha: new Date(2026, 3, 1) },
  { id: 3, categoria_id: 2, monto: 400, tipo: "gasto", estado: "pendiente", fecha: new Date(2026, 3, 15, 23, 59) },
  { id: 4, categoria_id: 3, monto: 80, tipo: "gasto", estado: "pagado", fecha: new Date(2026, 3, 16) },
  { id: 5, categoria_id: null, monto: 10, tipo: "gasto", fecha: new Date(2026, 4, 1) }
];
function buscar(f) {
  return A.filtrarMovimientos(movimientos, f, null, ahora).map((m) => m.id);
}

test("el filtro de estado conserva pagos antiguos y reconoce programados y futuros", () => {
  assert.deepEqual(buscar({ estado: "planeado" }), [5, 4, 3, 2]);
  assert.deepEqual(buscar({ estado: "pendiente" }), [3]);
  assert.deepEqual(buscar({ estado: "pagado" }), [5, 4, 2, 1]);
  assert.equal(A.movimientoPlaneado(movimientos[0], ahora), false);
});

test("el filtro de recurrentes combina tipo y categorías múltiples", () => {
  assert.deepEqual(buscar({ recurrente: "solo", categorias: [1, 2] }), [2]);
  assert.deepEqual(buscar({ recurrente: "no", categorias: [1, 2], tipo: "gasto" }), [3, 1]);
  assert.deepEqual(buscar({ categoriaId: 1 }), [2, 1]);
});

test("los períodos respetan los límites y el orden usa fecha o monto", () => {
  const rango = A.desplazar("mensual", ahora, 0);
  assert.deepEqual(buscar({ rango, orden: "antiguos" }), [2, 3, 4]);
  assert.deepEqual(buscar({ rango, orden: "mayor" }), [2, 3, 4]);
  assert.deepEqual(buscar({ rango, orden: "menor" }), [4, 3, 2]);
  assert.deepEqual(buscar({ rango: A.desplazar("mensual", ahora, -1) }), [1]);
  assert.deepEqual(buscar({ desde: "2026-04-01", hasta: "2026-04-15" }), [3, 2]);
});

test("los conteos usan la búsqueda base y omiten movimientos sin categoría", () => {
  const resultados = A.filtrarMovimientos(movimientos, { recurrente: "no" }, null, ahora);
  assert.deepEqual({ ...A.conteosCategorias(resultados) }, { 1: 1, 2: 1, 3: 1 });
  assert.deepEqual({ ...A.conteosCategorias(movimientos) }, { 1: 2, 2: 1, 3: 1 });
});

test("las metas completadas incluyen el objetivo exacto y el excedido", () => {
  const metas = [
    { id: 1, objetivo: 100, ahorrado: undefined },
    { id: 2, objetivo: 100, ahorrado: 99 },
    { id: 3, objetivo: "100", ahorrado: "100" },
    { id: 4, objetivo: 100, ahorrado: 120 }
  ];
  assert.deepEqual(A.filtrarMetas(metas, false).map((m) => m.id), [1, 2]);
  assert.deepEqual(A.filtrarMetas(metas, true).map((m) => m.id), [3, 4]);
  assert.deepEqual(A.filtrarMetas([], true), []);
});

test("NovaEspacios permite mover y deshacer entre espacios propios y bloquea los compartidos y las transferencias", async () => {
  const datos = {
    espacios: [{ id: 1, user_id: "a" }, { id: 2, user_id: "a" }, { id: 3, user_id: "b" }],
    miembros: [{ espacio_id: 2, user_id: "b", estado: "activo" }],
    movimientos: [
      { id: 1, espacio_id: null, cuenta_id: 1 },
      { id: 2, espacio_id: 2, cuenta_id: 22 },
      { id: 3, espacio_id: null, cuenta_id: 1, transferencia: "par" }
    ]
  };
  const fuente = Esp.envolver({
    id: "a",
    cargar: async () => datos,
    actualizar: async (tabla, id, cambios) => Object.assign(datos[tabla].find((m) => m.id === id), cambios)
  }, { activo: () => null });
  await fuente.cargar();
  assert.equal((await fuente.actualizar("movimientos", 1, { espacio_id: 1, cuenta_id: 11 })).cuenta_id, 11);
  assert.equal((await fuente.actualizar("movimientos", 1, { espacio_id: null, cuenta_id: 1 })).espacio_id, null);
  await assert.rejects(fuente.actualizar("movimientos", 1, { espacio_id: 2, cuenta_id: 22 }));
  await assert.rejects(fuente.actualizar("movimientos", 1, { espacio_id: 3, cuenta_id: 33 }));
  await assert.rejects(fuente.actualizar("movimientos", 2, { espacio_id: null, cuenta_id: 1 }));
  await assert.rejects(fuente.actualizar("movimientos", 3, { espacio_id: 1, cuenta_id: 11 }));
});
