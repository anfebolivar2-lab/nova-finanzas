const test = require("node:test");
const assert = require("node:assert/strict");
const { PASOS, categoriasIniciales, aFilasDeCategorias } = require("./bienvenida.js");
const { CATEGORIAS } = require("./parser.js");
const { grupoDe } = require("./analisis.js");
require("./idioma-en.js");

test("el recorrido tiene hasta 12 pasos únicos, breves y completos", () => {
  assert.equal(PASOS.length, 12);
  assert.equal(new Set(PASOS.map((paso) => paso.titulo)).size, PASOS.length);
  for (const paso of PASOS) {
    for (const texto of [paso.emoji, paso.titulo, paso.texto, ...(paso.puntos || []).flat()]) {
      assert.ok(texto.trim().length > 0 && texto.length <= 220, texto);
    }
    if (paso.donde) assert.match(paso.donde, /^📍 .+/);
    for (const punto of paso.puntos || []) assert.equal(punto.length, 3);
  }
});

test("el catálogo conserva los nombres canónicos y traduce solo lo que se muestra", () => {
  const catalogo = categoriasIniciales("en");
  assert.equal(catalogo.length, 23);
  for (const c of CATEGORIAS) {
    const item = catalogo.find((item) => item.nombre === c.nombre && item.tipo === c.tipo);
    assert.ok(item, c.nombre);
    assert.equal(item.grupo, grupoDe(c));
    assert.ok(item.marcada);
  }
  const comida = catalogo.find((c) => c.nombre === "Comida");
  assert.equal(comida.mostrado, "Dining");
  assert.equal(aFilasDeCategorias(["Comida"], [])[0].nombre, "Comida");
  assert.deepEqual(catalogo.filter((c) => c.obligatoria).map((c) => c.nombre), ["Otros gastos", "Otros ingresos"]);
});

test("la selección guarda solo las categorías elegidas y siempre incluye las dos de respaldo", () => {
  const personalizadas = [
    { nombre: "  Mi categoría  ", tipo: "gasto", emoji: "💚" },
    { nombre: "Mi categoria", tipo: "ingreso", emoji: "💙" },
    { nombre: "Hogar", tipo: "gasto", emoji: "🏠" },
    { nombre: "  ", tipo: "gasto" },
    { nombre: "A".repeat(70), tipo: "ingreso", emoji: "texto" },
    { nombre: "Inválida", tipo: "otro" }
  ];
  const filas = aFilasDeCategorias(["Salario", "Salario", "Sin catálogo"], personalizadas);
  assert.deepEqual(filas.map((c) => c.nombre), ["Otros gastos", "Salario", "Otros ingresos", "Mi categoría", "A".repeat(60)]);
  assert.equal(filas[3].icono, "💚");
  assert.equal(filas[4].icono, "🏷️");
  for (const c of filas) assert.ok(c.grupo && c.grupo.length <= 40);
  assert.equal(aFilasDeCategorias([], []).length, 2);
});
