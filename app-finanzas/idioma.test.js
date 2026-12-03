const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const Idioma = require("./idioma.js");
const Bienvenida = require("./bienvenida.js");
const Novedades = require("./novedades.js");
for (const idioma of ["en", "pt", "fr"]) require("./idioma-" + idioma + ".js");
for (const idioma of ["en", "pt", "fr"]) require("./idioma-" + idioma + "-2.js");
for (const idioma of ["en", "pt", "fr"]) require("./idioma-" + idioma + "-8.js");
for (const idioma of ["en", "pt", "fr"]) require("./idioma-" + idioma + "-9.js");
for (const idioma of ["en", "pt", "fr"]) require("./idioma-" + idioma + "-10.js");
for (const idioma of ["en", "pt", "fr"]) require("./idioma-" + idioma + "-11.js");

test("detecta variantes regionales y usa español como respaldo", () => {
  const entradas = { "pt-BR": "pt", "fr-CA": "fr", "en-US": "en", de: "es" };
  for (const [entrada, esperado] of Object.entries(entradas)) assert.equal(Idioma.detectar(entrada), esperado);
  assert.equal(Idioma.detectar(null), "es");
});

test("traduce coincidencias exactas y conserva el original si falta", () => {
  assert.equal(Idioma.t("Inicio", "en"), "Home");
  assert.equal(Idioma.t("Inicio", "es"), "Inicio");
  assert.equal(Idioma.t("Mi descripción", "de"), "Mi descripción");
  assert.equal(Idioma.traducirTexto("Una frase de otra pantalla", "en"), "Una frase de otra pantalla");
  assert.equal(Idioma.t("Te quedan {0} hasta el {1}", "en", ["$ 45.000", "May 20"]), "You have $ 45.000 left until May 20");
  assert.equal(Idioma.traducirTexto("Te quedan $ 45.000 hasta el 20 may", "pt"), "Restam $ 45.000 até 20 may");
  assert.equal(Idioma.traducirTexto("Gastaste $ 45.000 más de lo que entró", "en"), "You spent $ 45.000 more than you received");
});

test("las plantillas escapan regex y pueden repetir o reordenar huecos", () => {
  Idioma.agregar("prueba", {
    "Resultado ({0}) [$ {1}] {0}": "[{1}] ({0})",
    "Resultado (x) [$ 10] x": "Exacta",
    "S/{0}": "N/{0}"
  });
  assert.equal(Idioma.traducirTexto("Resultado (x) [$ 10] x", "prueba"), "Exacta");
  assert.equal(Idioma.traducirTexto("Resultado (Ana) [$ 1.000] Ana", "prueba"), "[1.000] (Ana)");
  assert.equal(Idioma.traducirTexto("Resultado (Ana) [$ 1.000] Luis", "prueba"), "Resultado (Ana) [$ 1.000] Luis");
  assert.equal(Idioma.traducirTexto("S/$ 4.000", "prueba"), "N/$ 4.000");
});

test("los tres diccionarios cubren la etapa 1, incluidas las pantallas y el catálogo", async () => {
  const { extraerTextos } = await import("../scripts/idioma-faltantes.mjs");
  const html = readFileSync(require.resolve("./index.html"), "utf8");
  const segmentos = [
    [/<section id="pantalla-auth"[\s\S]*?<\/section>/, []],
    [/<nav class="nav-inferior"[\s\S]*?<\/nav>/, []],
    [/<section class="vista" data-vista="inicio">[\s\S]*?(?=<!-- PLANES)/i, []],
    [/<section id="bienvenida"[\s\S]*?(?=<div id="bloqueo")/, []]
  ];
  const claves = new Set(Idioma.CLAVES_ETAPA_1);
  for (const [segmento, plantillas] of segmentos) {
    const seleccion = html.match(segmento);
    assert.ok(seleccion, String(segmento));
    for (const texto of extraerTextos(seleccion[0])) {
      if (!plantillas.includes(texto)) assert.ok(claves.has(texto), texto);
    }
  }
  for (const paso of Bienvenida.PASOS.concat(Novedades.PAGINAS)) {
    const textos = [paso.titulo, paso.texto, paso.donde, paso.pie, ...(paso.puntos || []).flatMap((p) => p.slice(1))];
    for (const texto of textos.filter(Boolean)) assert.ok(claves.has(texto), texto);
  }
  for (const categoria of Bienvenida.categoriasIniciales("es")) assert.ok(claves.has(categoria.nombre), categoria.nombre);
  for (const idioma of ["en", "pt", "fr"]) {
    assert.deepEqual(Idioma.claves(idioma).filter((clave) => claves.has(clave)).sort(), Array.from(claves).sort());
    for (const clave of claves) assert.ok(Idioma.t(clave, idioma).trim(), clave);
  }
});

test("el observador conserva el original y protege texto marcado, campos y datos dinámicos", () => {
  const cuadros = [];
  let notificar;
  function nodo(tag, attrs = {}, hijos = []) {
    const elemento = {
      nodeType: 1, childNodes: hijos,
      closest(selector) {
        const coincide = selector.split(", ").some((s) => s.startsWith("[") ? Object.prototype.hasOwnProperty.call(attrs, s.slice(1, -1)) : s === tag);
        return coincide ? this : this.parentElement && this.parentElement.closest(selector);
      },
      matches() { return false; },
      getAttribute(nombre) { return attrs[nombre] === undefined ? null : attrs[nombre]; },
      setAttribute(nombre, nuevo) { attrs[nombre] = nuevo; },
      contains(n) { for (let p = n; p; p = p.parentNode) if (p === this) return true; return false; }
    };
    for (const hijo of hijos) hijo.parentElement = hijo.parentNode = elemento;
    return elemento;
  }
  const texto = (data) => ({ nodeType: 3, data });
  const titulo = texto(" Inicio "), usuario = texto("Inicio"), campo = texto("Inicio");
  const etiqueta = nodo("span", { "aria-label": "Inicio" }, [titulo]);
  const entrada = nodo("textarea", { placeholder: "Inicio" }, [campo]);
  const dinamico = nodo("section", { "data-traducir": "" });
  const moneda = nodo("button", { "data-traducir-atributos": "", "aria-label": "Moneda de origen: USD" });
  const miercoles = texto("M");
  const dia = nodo("span", { "data-idioma-contexto": "miércoles" }, [miercoles]);
  const selector = nodo("select", { "data-traducir": "" });
  const body = nodo("body", {}, [etiqueta, nodo("div", { "data-no-traducir": "" }, [usuario]), entrada, dinamico, moneda, dia, selector]);
  const doc = {
    body,
    defaultView: {
      requestAnimationFrame(fn) { return cuadros.push(fn); },
      MutationObserver: class { constructor(fn) { notificar = fn; } observe() {} disconnect() {} }
    }
  };
  Idioma.elegir("en");
  const observador = Idioma.observar(doc, { protegerDinamicos: true });
  assert.equal(titulo.data, " Home ");
  assert.equal(entrada.getAttribute("placeholder"), "Home");
  assert.equal(campo.data, "Inicio");
  assert.equal(usuario.data, "Inicio");
  assert.equal(moneda.getAttribute("aria-label"), "Source currency: USD");
  assert.equal(miercoles.data, "We");
  const nuevo = texto("Inicio"), dato = texto("Inicio");
  dinamico.childNodes.push(nuevo);
  nuevo.parentNode = nuevo.parentElement = dinamico;
  body.childNodes.push(dato);
  dato.parentNode = dato.parentElement = body;
  const textoOpcion = texto("Quincenal");
  const opcion = nodo("option", { value: "quincenal" }, [textoOpcion]);
  opcion.parentNode = opcion.parentElement = selector;
  selector.childNodes.push(opcion);
  moneda.setAttribute("aria-label", "Moneda de origen: EUR");
  notificar([
    { type: "childList", addedNodes: [nuevo, dato, opcion] },
    { type: "attributes", target: moneda, attributeName: "aria-label" }
  ]);
  assert.equal(cuadros.length, 1);
  cuadros.shift()();
  assert.equal(nuevo.data, "Home");
  assert.equal(dato.data, "Inicio");
  assert.equal(moneda.getAttribute("aria-label"), "Source currency: EUR");
  assert.equal(textoOpcion.data, "Fortnightly");
  assert.equal(opcion.getAttribute("value"), "quincenal");
  Idioma.elegir("fr");
  observador.actualizar();
  cuadros.shift()();
  assert.equal(titulo.data, " Accueil ");
  assert.equal(nuevo.data, "Accueil");
  assert.equal(moneda.getAttribute("aria-label"), "Devise source : EUR");
  assert.equal(miercoles.data, "Mer.");
  Idioma.elegir("es");
  observador.actualizar();
  cuadros.shift()();
  assert.equal(titulo.data, " Inicio ");
  assert.equal(nuevo.data, "Inicio");
  assert.equal(usuario.data, "Inicio");
  assert.equal(moneda.getAttribute("aria-label"), "Moneda de origen: EUR");
  assert.equal(miercoles.data, "M");
  assert.equal(textoOpcion.data, "Quincenal");
});

test("las traducciones estáticas en inglés, portugués y francés están completas", async () => {
  const { extraerTextos } = await import("../scripts/idioma-faltantes.mjs");
  const html = readFileSync(require.resolve("./index.html"), "utf8");
  const textos = extraerTextos(html.split(/<body\b[^>]*>/i).at(-1));
  const iguales = new Set([
    "Aa", "Ana, Pedro, Laura", "Android", "COP", "Didi, Uber…", "Excel",
    "ExchangeRate-API", "IA", "Play Store", "Supabase", "Vercel",
    "Emoji", "Freelance", "PDF", "PIN", "Play Protect", "XLS"
  ]);
  // La etapa 1 mantiene estas formas compartidas y el ejemplo que entiende el asistente.
  const igualesEtapa1 = {
    en: new Set(["gasté 20 mil en almuerzo"]),
    pt: new Set([
      "📍 NOVA IA", "Idioma", "Continuar", "Mercado", "Compras", "Transporte",
      "Cancelar", "Entrar", "NOVA IA", "Buscar", "gasté 20 mil en almuerzo",
      "Interpretar", "Repetir último gasto", "Editar", "✦ IA", "Principal",
      "Entrando…", "Verificando…", "de"
    ]),
    fr: new Set([
      "📍 NOVA IA", "APK Android", "Si", "NOVA IA", "Disponible",
      "gasté 20 mil en almuerzo", "✦ IA", "Principal"
    ])
  };
  const marcas = /\{\d+\}/g;
  const simbolos = /\p{RGI_Emoji}|\p{Extended_Pictographic}|[›+✓→↗↘↻⇄⇅✦✕$€£¥₱%⋮]/gv;
  for (const idioma of ["en", "pt", "fr"]) {
    const claves = new Set(Idioma.claves(idioma));
    const faltantes = textos.filter((texto) => !claves.has(texto));
    assert.deepEqual(faltantes, [], idioma + " sin traducción:\n" + faltantes.join("\n"));
    for (const clave of claves) {
      const traduccion = Idioma.t(clave, idioma);
      const mensaje = idioma + ": " + clave;
      assert.ok(traduccion.trim(), mensaje);
      if (!iguales.has(clave) && !igualesEtapa1[idioma].has(clave)) assert.notEqual(traduccion, clave, mensaje);
      assert.deepEqual((traduccion.match(marcas) || []).sort(), (clave.match(marcas) || []).sort(), mensaje);
      assert.deepEqual(traduccion.match(simbolos), clave.match(simbolos), mensaje);
    }
  }
});

test("el inventario dinámico encuentra literales de interfaz y conserva sus orígenes", async () => {
  const { inventariarDinamicos } = await import("../scripts/idioma-dinamicos.mjs");
  const codigo = [
    '// toast("Comentario");',
    'el("p", "clase", listo ? "Con saldo" : "Sin saldo");',
    'boton.setAttribute("aria-label", "Editar movimiento");',
    'campo.placeholder = "Escribe un valor";',
    'mensaje("formulario", "Revisa el valor", true);',
    'toast("Sin saldo");',
    'const CICLOS = { mensual: "Mensual", anual: "Anual" };'
  ].join("\n");
  const textos = inventariarDinamicos(codigo, "app");
  assert.deepEqual([...textos.keys()], ["Con saldo", "Sin saldo", "Editar movimiento", "Escribe un valor", "Revisa el valor", "Mensual", "Anual"]);
  assert.equal(textos.get("Sin saldo").apariciones, 2);
  assert.deepEqual([...textos.get("Sin saldo").lineas], [2, 6]);
});
