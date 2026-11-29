const test = require("node:test");
const assert = require("node:assert");
const E = require("./espacios.js");

const datos = () => ({
  perfil: { presupuesto_monto: 1500000, presupuesto_ciclo: "mensual", modo_conductor: false },
  espacios: [{ id: 7, nombre: "Ahorro", icono: "ahorro", moneda: "COP", presupuesto_monto: 200000, presupuesto_ciclo: "semanal" },
    { id: 8, nombre: "Viaje", icono: "viaje", moneda: "USD", presupuesto_monto: null }],
  cuentas: [{ id: 1, saldo_inicial: 100000, espacio_id: null }, { id: 2, saldo_inicial: 0, espacio_id: 7 }, { id: 3, saldo_inicial: 50 }],
  movimientos: [
    { id: 1, tipo: "gasto", monto: 20000, espacio_id: null, cuenta_id: 1 },
    { id: 2, tipo: "ingreso", monto: 300000, cuenta_id: 3 },
    { id: 3, tipo: "ingreso", monto: 80000, espacio_id: 7, cuenta_id: 2 },
    { id: 4, tipo: "gasto", monto: 5000, espacio_id: 7, estado: "pendiente", cuenta_id: 2 },
    { id: 5, tipo: "gasto", monto: 12, espacio_id: 8, cuenta_id: 99 }
  ],
  limites: [{ id: 1, espacio_id: 7 }], programados: [], frecuentes: [{ id: 1 }], categorias: [{ id: 1 }]
});

test("filtrar deja solo lo del espacio activo y usa su presupuesto", () => {
  const p = E.filtrar(datos(), null);
  assert.deepStrictEqual(p.movimientos.map((m) => m.id), [1, 2]);
  assert.deepStrictEqual(p.cuentas.map((c) => c.id), [1, 3]);
  assert.strictEqual(p.perfil.presupuesto_monto, 1500000);
  assert.strictEqual(p.categorias.length, 1); // las categorías son las mismas en todos los espacios
  const a = E.filtrar(datos(), 7);
  assert.deepStrictEqual(a.movimientos.map((m) => m.id), [3, 4]);
  assert.deepStrictEqual(a.limites.map((l) => l.id), [1]);
  assert.strictEqual(a.frecuentes.length, 0);
  assert.strictEqual(a.perfil.presupuesto_monto, 200000);
  assert.strictEqual(a.perfil.presupuesto_ciclo, "semanal");
  assert.strictEqual(E.filtrar(datos(), 8).perfil.presupuesto_ciclo, "mensual"); // sin ciclo propio usa el de la persona
});

test("saldo de cada espacio: igual que «Saldo en cuentas» dentro de él", () => {
  const s = E.saldos(datos());
  assert.strictEqual(s.principal, 100000 + 50 - 20000 + 300000);
  assert.strictEqual(s[7], 80000 - 5000);
  assert.strictEqual(s[8], 0); // su movimiento es de una cuenta que no existe: no cuenta, como en la app
});

test("transferencia: sale de uno y entra al otro, unidas por el mismo código", () => {
  const [g, i] = E.transferencia({ codigo: "abc", desde: null, hacia: 8, monto: 400000, llega: 100, cuentaDesde: 1, cuentaHacia: 9,
    nombreDesde: "Principal", nombreHacia: "Viaje", monedaDesde: "COP", monedaHacia: "USD", fecha: "2026-11-07T12:00:00.000Z" });
  assert.deepStrictEqual([g.tipo, g.monto, g.espacio_id, g.cuenta_id, g.moneda, g.transferencia], ["gasto", 400000, null, 1, "COP", "abc"]);
  assert.deepStrictEqual([i.tipo, i.monto, i.espacio_id, i.cuenta_id, i.moneda, i.transferencia], ["ingreso", 100, 8, 9, "USD", "abc"]);
  assert.strictEqual(g.descripcion, "Pasé a Viaje");
  assert.strictEqual(i.descripcion, "Llegó de Principal");
  assert.throws(() => E.transferencia({ codigo: "x", desde: 7, hacia: 7, monto: 1 }), /distintos/);
  assert.throws(() => E.transferencia({ codigo: "x", desde: null, hacia: 7, monto: 0 }), /mayor/);
});

test("envolver: lo nuevo queda en el espacio activo y el presupuesto se guarda en el espacio", async () => {
  let activo = 7, creados = [], perfilGuardado = null, espacioGuardado = null;
  const base = {
    demo: true,
    cargar: async () => datos(),
    crear: async (t, f) => { creados.push([t, f]); return f; },
    crearVarios: async (t, fs) => { fs.forEach((f) => creados.push([t, f])); return fs; },
    actualizar: async (t, id, c) => { espacioGuardado = [t, id, c]; return Object.assign({}, datos().espacios[0], c); },
    guardarPerfil: async (c) => { perfilGuardado = c; return Object.assign({}, datos().perfil, c); }
  };
  const f = E.envolver(base, { activo: () => activo });
  assert.strictEqual(f.demo, true); // lo demás de la fuente sigue igual
  const d = await f.cargar();
  assert.deepStrictEqual(d.movimientos.map((m) => m.id), [3, 4]);
  await f.crear("movimientos", { monto: 1 });
  await f.crear("categorias", { nombre: "x" });
  await f.crear("movimientos", { monto: 2, espacio_id: null }); // la otra mitad de una transferencia va a Principal
  await f.crearVarios("limites", [{ monto: 3 }]);
  assert.deepStrictEqual(creados.map(([t, x]) => [t, x.espacio_id]), [["movimientos", 7], ["categorias", undefined], ["movimientos", null], ["limites", 7]]);
  const p = await f.guardarPerfil({ presupuesto_monto: 90000, mostrar_seguro: false });
  assert.deepStrictEqual(espacioGuardado, ["espacios", 7, { presupuesto_monto: 90000 }]);
  assert.deepStrictEqual(perfilGuardado, { mostrar_seguro: false });
  assert.strictEqual(p.presupuesto_monto, 90000);
  assert.strictEqual(f.todo().movimientos.length, 5);
  activo = null; creados = [];
  await f.crear("movimientos", { monto: 4 });
  assert.strictEqual(creados[0][1].espacio_id, undefined); // en Principal no se agrega nada
  await f.guardarPerfil({ presupuesto_monto: 5 });
  assert.deepStrictEqual(perfilGuardado, { presupuesto_monto: 5 });
});

test("envolver avisa si el espacio activo ya no existe", async () => {
  let perdido = false;
  const f = E.envolver({ cargar: async () => datos() }, { activo: () => 99, alPerder: () => { perdido = true; } });
  await f.cargar();
  assert.ok(perdido);
});

const casa = { id: 7, user_id: "ana", nombre: "Casa" };
const miembros = [
  { espacio_id: 7, user_id: "beto", nombre: "Beto", invitador_nombre: "Ana", email: "beto@ejemplo.com", estado: "activo" },
  { espacio_id: 7, user_id: null, email: "Luz@ejemplo.com", estado: "pendiente" },
  { espacio_id: 8, user_id: "luz", nombre: "Luz", estado: "activo" }
];
const metaCasa = { id: 7, espacio_id: 7, ahorrado: 999 };
const aportes = [
  { meta_id: 7, espacio_id: 7, anotado_por: "ana", monto: "30" },
  { meta_id: 7, espacio_id: 7, anotado_por: "ana", monto: 3 },
  { meta_id: 7, espacio_id: 7, anotado_por: "beto", monto: 10 },
  { meta_id: 7, espacio_id: 7, anotado_por: "beto", monto: -20 },
  { meta_id: 7, espacio_id: 7, monto: "texto" },
  { meta_id: 100, espacio_id: 7, monto: 1000 }
];

test("dueña, miembro activo e invitación pendiente tienen permisos distintos", () => {
  assert.equal(E.esDueno(casa, "ana"), true);
  assert.equal(E.esDueno(casa, "beto"), false);
  assert.equal(E.esDueno({ id: 1 }, "beto"), true);
  assert.equal(E.esCompartido(casa, undefined, "ana"), false);
  assert.equal(E.esCompartido(casa, undefined, "beto"), true);
  assert.equal(E.esCompartido(casa, miembros.slice(1), "ana"), true);
  assert.equal(E.esCompartido(null, miembros, "ana"), false);
  assert.equal(E.puedeAnotar(casa, undefined, "ana"), true);
  assert.equal(E.puedeAnotar(casa, miembros, "beto"), true);
  assert.equal(E.puedeAnotar(casa, miembros, "luz"), false);
  assert.equal(E.puedeAnotar(casa, undefined, "beto"), false);
  assert.equal(E.puedeAnotar({ id: 4 }, undefined, "beto"), true);
});

test("nombres y autoría distinguen a la dueña, a otras personas y a quien mira", () => {
  const nombres = E.nombresPorUsuario(miembros, [casa], "beto", "Beto");
  assert.deepStrictEqual({ ...nombres }, { ana: "Ana", beto: "Tú", luz: "Luz" });
  assert.equal(E.nombresPorUsuario(undefined, [casa], "beto").ana, "Quien creó el espacio");
  assert.equal(E.quienAnoto({ anotado_por: "ana" }, nombres, "beto"), "Ana");
  assert.equal(E.quienAnoto({ anotado_por: "luz" }, undefined, "beto"), "Otra persona");
  for (const fila of [undefined, {}, { anotado_por: null }, { anotado_por: "beto" }]) {
    assert.equal(E.quienAnoto(fila, nombres, "beto"), null);
  }
});

test("el avance suma aportes válidos de la meta y agrupa por persona", () => {
  assert.equal(E.totalMeta(metaCasa, aportes), 43);
  assert.equal(E.totalMeta(metaCasa), 0);
  assert.equal(E.totalMeta({ ahorrado: "25" }, aportes), 25);
  for (const ahorrado of [undefined, null, "texto", -1, Infinity, true]) {
    assert.equal(E.totalMeta({ ahorrado }), 0);
  }
  assert.equal(E.totalMeta(undefined, aportes), 0);
  const nombres = E.nombresPorUsuario(miembros, [casa], "beto");
  assert.deepStrictEqual(E.aportesPorPersona(metaCasa, aportes, nombres), [
    { id: "ana", nombre: "Ana", total: 33 },
    { id: "beto", nombre: "Tú", total: 10 }
  ]);
  assert.deepStrictEqual(E.aportesPorPersona(metaCasa), []);
});

test("invitaciones pendientes por correo y mensaje con el enlace de NOVA", () => {
  assert.deepStrictEqual(E.invitacionesPendientes(miembros, "LUZ@EJEMPLO.COM"), [miembros[1]]);
  assert.deepStrictEqual(E.invitacionesPendientes(miembros, miembros[0].email), []);
  assert.deepStrictEqual(E.invitacionesPendientes(undefined, "LUZ@EJEMPLO.COM"), []);
  assert.deepStrictEqual(E.invitacionesPendientes(miembros), []);
  const texto = "¡Hola! Te invité al espacio «Casa» en NOVA. Entra a https://nova-finanzas.vercel.app con el correo luz@ejemplo.com (si no tienes cuenta, crea una con ese mismo correo) y acepta la invitación.";
  assert.equal(E.textoInvitacion("Casa", "luz@ejemplo.com"), texto);
  assert.equal(E.textoInvitacion("Casa", "luz@ejemplo.com", "Ana"), texto + " — Ana");
});

test("filtrar aísla el espacio compartido y conserva las metas personales en los demás", () => {
  const d = {
    ...datos(), usuarioId: "beto", miembros: miembros.slice(0, 2), metas_aportes: aportes,
    espacios: [casa, { id: 8, user_id: "beto" }],
    categorias: [{ id: 1, user_id: "ana" }, { id: 2, user_id: "beto" }, { id: 3 }],
    metas: [metaCasa, { id: 8, ahorrado: 15 }, { id: 9, espacio_id: null }]
  };
  const vista = E.filtrar(d, 7);
  assert.deepStrictEqual(vista.categorias.map((c) => c.id), [1]);
  assert.deepStrictEqual(vista.metas, [{ ...metaCasa, ahorrado: 43 }]);
  assert.notStrictEqual(vista.metas[0], metaCasa);
  assert.equal(metaCasa.ahorrado, 999);
  assert.deepStrictEqual(vista.metas_aportes, aportes.slice(0, 5));
  for (const activo of [null, 8]) {
    const propio = E.filtrar(d, activo);
    assert.deepStrictEqual(propio.categorias, d.categorias.slice(1));
    assert.deepStrictEqual(propio.metas, d.metas.slice(1));
    assert.deepStrictEqual(propio.metas_aportes, []);
    for (const tabla of E.POR_ESPACIO) {
      assert.deepStrictEqual(propio[tabla], d[tabla].filter((f) => (f.espacio_id == null ? null : f.espacio_id) === activo));
    }
  }
});

test("la escritura individual y por lote usa la cuenta del espacio y protege las filas ajenas", async () => {
  let activo = 7;
  const base = {
    id: "beto",
    cargar: async () => ({
      usuarioId: "beto", espacios: [casa], miembros,
      cuentas: [{ id: 1 }, { id: 2, espacio_id: 7 }, { id: 3, espacio_id: 7 }],
      movimientos: [{ id: 9, espacio_id: 7, anotado_por: "ana" }, { id: 10, espacio_id: 7, anotado_por: "beto" }]
    }),
    crear: async (tabla, fila) => fila,
    crearVarios: async (tabla, filas) => filas,
    actualizar: async (tabla, id, cambios) => cambios,
    borrar: async () => {}
  };
  const f = E.envolver(base, { activo: () => activo });
  await f.cargar();
  const entrada = { tipo: "gasto", cuenta_id: 3, monto: 2, anotado_por: "ana", user_id: "beto" };
  const esperado = { tipo: "gasto", cuenta_id: 2, monto: 2, espacio_id: 7, user_id: "ana" };
  assert.deepStrictEqual(await f.crear("movimientos", entrada), esperado);
  assert.deepStrictEqual(await f.crearVarios("movimientos", [entrada]), [esperado]);
  assert.deepStrictEqual(await f.crear("metas_aportes", { meta_id: 7, monto: 3 }), {
    user_id: "ana", espacio_id: 7, meta_id: 7, monto: 3
  });
  await assert.rejects(f.crear("movimientos", { ...entrada, transferencia: "x" }), /gastos e ingresos|pasar plata/);
  await assert.rejects(f.borrar("movimientos", 9), /Solo quien lo anotó/);
  await assert.rejects(f.actualizar("movimientos", 9, { monto: 3 }), /Solo quien lo anotó/);
  assert.deepStrictEqual(await f.actualizar("movimientos", 10, { monto: 3, anotado_por: "ana" }), { monto: 3 });
  await f.borrar("movimientos", 10);
  await assert.rejects(f.crear("metas", { nombre: "No permitida" }), /Solo quien creó/);
  await assert.rejects(f.guardarPerfil({ presupuesto_monto: 3 }), /Solo quien creó/);
  activo = null;
  assert.deepStrictEqual(await f.crear("movimientos", entrada), { tipo: "gasto", cuenta_id: 3, monto: 2 });
});

test("un aporte sin internet conserva a la dueña y muestra la autoría local sin enviarla", async () => {
  const Sync = require("./sincronizacion.js");
  const almacen = new Map();
  const enviados = [];
  const d = {
    usuarioId: "beto", espacios: [casa], miembros,
    metas: [metaCasa], metas_aportes: [], cuentas: [{ id: 2, espacio_id: 7 }]
  };
  let enLinea = true;
  const base = Sync.envolver({
    cargar: async () => d,
    crear: async (tabla, fila) => {
      enviados.push({ tabla, fila });
      const aporte = { ...fila, id: 90, anotado_por: "beto" };
      d[tabla].push(aporte);
      return aporte;
    }
  }, {
    usuarioId: "beto", enLinea: () => enLinea,
    almacen: { get: async (k) => almacen.get(k), set: async (k, v) => almacen.set(k, v) }
  });
  const f = E.envolver(base, { activo: () => 7 });
  await f.cargar();
  enLinea = false;
  const aporte = await f.crear("metas_aportes", { meta_id: 7, monto: 12 });
  assert.equal(aporte.anotado_por, "beto");
  assert.equal(aporte.user_id, "ana");
  assert.equal((await f.cargar()).metas[0].ahorrado, 12);
  assert.equal(base.pendientes(), 1);
  assert.deepStrictEqual(enviados, []);
  enLinea = true;
  await base.sincronizar();
  assert.deepStrictEqual(enviados, [{
    tabla: "metas_aportes", fila: { meta_id: 7, monto: 12, espacio_id: 7, user_id: "ana" }
  }]);
  assert.equal((await f.cargar()).metas[0].ahorrado, 12);
  assert.equal(base.pendientes(), 0);
});
