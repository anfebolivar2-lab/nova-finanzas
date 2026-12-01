import { readFileSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import Idioma from "../app-finanzas/idioma.js";
import { extraerTextos } from "./idioma-faltantes.mjs";

const archivos = [
  "app", "analisis", "consejos", "herramientas", "informes", "calculadoras",
  "inversiones", "enlaces", "actualizacion", "recibo", "periodos"
];
const idiomas = ["en", "pt", "fr"];
const atributos = new Set(["title", "placeholder", "aria-label", "alt", "label"]);
const campos = new Set([
  ...atributos, "textContent", "innerText", "innerHTML", "texto", "titulo", "nombre",
  "etiqueta", "descripcion", "mensaje", "detalle", "ayuda", "aviso", "error",
  "textoVacio", "textoOk", "subtitulo", "head", "etq", "ph"
]);
const llamadas = {
  el: [2], mensajeInterfaz: [1], traducirInterfaz: [0], toast: [0, 1], mensaje: [1], pintarMensaje: [1], pintarTexto: [1],
  confirm: [0], alert: [0], prompt: [0, 1], Error: [0], insertAdjacentHTML: [1],
  createTextNode: [0], fillText: [0], text: [0], compartirTexto: [0, 1],
  compartirEnlace: [0, 1], avisoExp: [0], filaPrueba: [1], filaAnalisis: [0, 1],
  titulo: [1], campoCalc: [0, 2], calculadora: [1], texto: [1], label: [0], nota: [0], celda: [2], bloque: [0, 1],
  secPortada: [1], seccion: [1], addWorksheet: [0], addRow: [0],
  botonHabito: [0], resultadoPagoTarjeta: [0, 2], alerta: [2]
};
const catalogos = new Set([
  "CICLOS", "FRECUENCIAS", "TIPOS", "MESES", "MESES_CORTOS", "DIAS",
  "DIAS_SEMANA", "FRANJAS", "GRUPO_APPS", "GRUPO_TRABAJO", "GRUPOS",
  "CONSEJOS_AHORRO", "CONSEJOS_DIARIOS", "TIPOS_DEDUCIBLES", "MARCA",
  "hitos", "GUIA", "VARIAS", "TABLAS_HIST", "CAMPOS_HIST", "DIAS_CORTOS"
]);
const columnasCatalogo = new Map([["TIPOS_DEDUCIBLES", 1], ["hitos", 2], ["CAMPOS_HIST", 1]]);
const delimitador = /^[([{]$/;
const operador = /^[=+:?,!&|]$/;

// Tokenización ligera para un inventario. Conserva las líneas y omite comentarios
// y expresiones regulares. Las cadenas interpoladas se registran como candidatos.
function tokenizar(codigo) {
  const patron = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\\r\n])*"|'(?:\\[\s\S]|[^'\\\r\n])*'|`(?:\\[\s\S]|[^`\\])*`|\p{ID_Start}[\p{ID_Continue}$]*|\$[\p{ID_Continue}$]*|===|!==|==|!=|=>|\|\||&&|\+=|[^\s]/gu;
  const regex = /\/(?:\\[^\r\n]|\[(?:\\[^\r\n]|[^\]\\\r\n])*\]|[^/[\\\r\n])+\/[a-z]*/y;
  const tokens = [];
  let anterior = 0, linea = 1;
  for (let m; (m = patron.exec(codigo));) {
    let valor = m[0];
    linea += (codigo.slice(anterior, m.index).match(/\n/g) || []).length;
    const lineaToken = linea;
    const ultimo = tokens.at(-1);
    const previo = ultimo && ultimo.valor;
    if (valor === "/" && (!previo || /^[({\[,=:;!?]$/.test(previo) || ["return", "=>", "&&", "||"].includes(previo))) {
      regex.lastIndex = m.index;
      const literal = regex.exec(codigo);
      if (literal) {
        patron.lastIndex = regex.lastIndex;
        valor = literal[0];
      }
    }
    linea += (valor.match(/\n/g) || []).length;
    anterior = patron.lastIndex;
    if (valor.startsWith("//") || valor.startsWith("/*")) continue;
    const cadena = /^["'`]/.test(valor) && valor.length > 1;
    tokens.push({ valor, linea: lineaToken, cadena });
  }
  return tokens;
}

function textoLiteral(token) {
  return token.valor.slice(1, -1)
    .replace(/\$\{[^{}]*\}/g, (_, indice, original) =>
      "{" + (original.slice(0, indice).match(/\$\{/g) || []).length + "}")
    .replace(/\\(?:u\{([\da-f]+)\}|u([\da-f]{4})|x([\da-f]{2})|([\s\S]))/gi, (_, largo, unicode, hex, letra) => {
      const codigo = largo || unicode || hex;
      if (codigo) return String.fromCodePoint(Number.parseInt(codigo, 16));
      const escape = { n: "\n", r: "\r", t: "\t", "\n": "" }[letra];
      return escape === undefined ? letra : escape;
    });
}

function candidatos(texto) {
  if (/<\/?[a-z][^>]*>/i.test(texto)) return extraerTextos(texto);
  texto = texto.trim();
  if (!/\p{L}/u.test(texto) || /^(?:https?:|mailto:|#[\da-f]{3,8}$|\d{4}-\d\d-|[\w-]+\/|[a-z\d]+(?:[-_.][a-z\d]+)+$)/i.test(texto)) return [];
  if (/^(?:string|number|object|undefined|boolean|function|none|hidden|auto|left|right|center|normal|bold|button|dialog|status|alert|details|div|span|label|NFD|xlsx)$/i.test(texto)) return [];
  return [texto];
}

function esTraduccionInforme(marco, archivo) {
  return archivo === "informes" && marco.nombre === "traducir" && marco.argumento === 0;
}

export function inventariarDinamicos(codigo, archivo) {
  const tokens = tokenizar(codigo);
  const resultados = new Map();
  const marcos = [{ abre: "", argumento: 0 }];
  const valor = (indice) => tokens[indice] && tokens[indice].valor;
  for (const [i, token] of tokens.entries()) {
    const actual = token.valor, previo = valor(i - 1), siguiente = valor(i + 1);
    const marco = marcos.at(-1);
    if (delimitador.test(actual)) {
      const agrupacion = actual === "(" && (delimitador.test(previo) || operador.test(previo) || ["return", "&&", "||"].includes(previo));
      const catalogo = catalogos.has(marco.expresion) ? marco.expresion : marco.catalogo;
      marcos.push({
        abre: actual, argumento: 0, nombre: agrupacion ? undefined : previo, inicio: i,
        catalogo: actual !== "(" ? catalogo : undefined,
        expresion: agrupacion ? marco.expresion : undefined
      });
      continue;
    }
    if (actual === ")" || actual === "]" || actual === "}") {
      if (marcos.length > 1) marcos.pop();
      continue;
    }
    if (actual === "," || actual === ";") {
      marco.argumento++;
      marco.expresion = undefined;
    }
    if (actual === "=" || actual === "+=" || (actual === ":" && !token.cadena)) {
      const campo = (tokens[i - 1] && tokens[i - 1].cadena) ? textoLiteral(tokens[i - 1]) : previo === "]" && (tokens[i - 2] && tokens[i - 2].cadena)
        ? textoLiteral(tokens[i - 2]) : previo;
      if (campos.has(campo) || catalogos.has(campo)) marco.expresion = campo;
      if (actual === "=" && !campos.has(campo) && !catalogos.has(campo)) marco.expresion = undefined;
    }
    if (actual === "return" && ["analisis", "consejos", "herramientas", "informes"].includes(archivo)) marco.expresion = "return";
    if (!token.cadena || ["===", "!==", "==", "!="].includes(previo) ||
        (siguiente === ":" && ["{", ","].includes(previo))) continue;

    let origen = marco.expresion;
    if (!origen && marco.catalogo) {
      const columna = columnasCatalogo.get(marco.catalogo);
      if (columna === undefined || marco.argumento === columna) origen = marco.catalogo;
    }
    for (let nivel = marcos.length - 1; nivel > 0; nivel--) {
      const m = marcos[nivel];
      if (m.abre === "{") break;
      if (m.abre !== "(") continue;
      if (!m.nombre) continue;
      if (m.nombre === "setAttribute" && m.argumento === 1 && (tokens[m.inicio + 1] && tokens[m.inicio + 1].cadena)
          && atributos.has(textoLiteral(tokens[m.inicio + 1]))) origen = m.nombre;
      if (Object.prototype.hasOwnProperty.call(llamadas, m.nombre) && llamadas[m.nombre].includes(m.argumento)) origen = m.nombre;
      if (archivo === "consejos" && m.nombre === "add" && [2, 3].includes(m.argumento)) origen = m.nombre;
      break;
    }
    if (!origen && esTraduccionInforme(marco, archivo)) origen = "traducir";
    if (!origen) continue;
    const literal = textoLiteral(token);
    // El conversor usa este código de error para control de flujo.
    if (origen === "Error" && literal === "tasas") continue;
    for (const texto of candidatos(literal)) {
      const datos = resultados.get(texto) || { apariciones: 0, lineas: new Set(), usos: new Set(), fragmentos: 0 };
      const ramaParcial = (previo === "?" || previo === ":") &&
        (siguiente === ":" || siguiente === ")") &&
        (/^\s|\s$/.test(literal) || valor(i + 2) === "+" ||
          (marco.abre === "(" && valor(marco.inicio - 1) === "+"));
      if (previo === "+" || siguiente === "+" || ramaParcial) datos.fragmentos++;
      datos.apariciones++;
      datos.lineas.add(token.linea);
      datos.usos.add(origen);
      resultados.set(texto, datos);
    }
  }
  return resultados;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const carpeta = new URL("../app-finanzas/", import.meta.url);
  const esDiccionario = /^idioma-(en|pt|fr)(?:-([1-9]\d*))?\.js$/;
  const version = (nombre) => Number(nombre.match(esDiccionario)[2] || 1);
  const diccionarios = readdirSync(carpeta).filter((nombre) => esDiccionario.test(nombre));
  for (const archivo of diccionarios.sort((a, b) => version(a) - version(b))) {
    await import(new URL(archivo, carpeta).href);
  }
  const claves = Object.fromEntries(idiomas.map((idioma) => [idioma, new Set(Idioma.claves(idioma))]));
  const partesFijas = Object.fromEntries(idiomas.map((idioma) =>
    [idioma, [...claves[idioma]].flatMap((clave) => clave.split(/\{\d+\}/)).filter(Boolean)]));
  const totales = new Map();
  const soloResumen = process.argv.includes("--resumen");
  const tanda46 = process.argv.includes("--tanda-46");
  const tanda47 = process.argv.includes("--tanda-47");
  const tanda48 = process.argv.includes("--tanda-48");
  const tramo47 = new Set(["app", "analisis", "consejos", "informes", "calculadoras"]);
  const tramo46 = new Set(["app", "herramientas", "enlaces", "actualizacion", "recibo", "periodos", "inversiones"]);
  const contarTraducido = (idioma, texto, datos) => claves[idioma].has(texto) ||
    (texto.length > 1 && datos.apariciones === datos.fragmentos &&
      partesFijas[idioma].some((parte) => parte.includes(texto)));
  for (const archivo of archivos) {
    if (tanda46 && !tramo46.has(archivo)) continue;
    if (tanda47 && !tramo47.has(archivo)) continue;
    let codigo = readFileSync(new URL(archivo + ".js", carpeta), "utf8");
    if (tanda46 && archivo === "app") {
      // En la revisión de partida, la línea 4500 abre esta lista de categorías.
      const limite = codigo.indexOf('    cont.replaceChildren();', codigo.indexOf('  function pintarHojaCategoria()'));
      if (limite < 0) throw new Error("No se encontró el final del tramo de la tanda 46.");
      codigo = codigo.slice(0, limite);
    }
    if (tanda47 && archivo === "app") {
      const inicio = codigo.indexOf("      datos.limites = datos.limites.filter(function (l) { return l.categoria_id !== id; });");
      const fin = codigo.indexOf("  function cargarEncuestaNube()", inicio);
      if (inicio < 0 || fin < 0) throw new Error("No se encontraron los límites de la tanda 47.");
      codigo = codigo.slice(0, inicio).replace(/[^\n]/g, "") + codigo.slice(inicio, fin);
    }
    if (tanda48 && archivo === "app") {
      const inicio = codigo.indexOf("  function pintarEncuestaInicio()");
      if (inicio < 0) throw new Error("No se encontró el comienzo del tramo de la tanda 48.");
      codigo = codigo.slice(0, inicio).replace(/[^\n]/g, "") + codigo.slice(inicio);
    }
    if (tanda47 && archivo === "informes") {
      const inicio = codigo.indexOf("  function estadoFinancieroMensual(");
      const fin = codigo.indexOf("\n  function ", inicio + 1);
      if (inicio < 0 || fin < 0) throw new Error("No se encontró el informe en pantalla.");
      codigo = codigo.slice(0, inicio).replace(/[^\n]/g, "") + codigo.slice(inicio, fin);
    }
    const textos = inventariarDinamicos(codigo, archivo);
    const estado = idiomas.map((idioma) => {
      const traducidos = [...textos].filter(([texto, datos]) => contarTraducido(idioma, texto, datos)).length;
      return `${idioma.toUpperCase()} ${traducidos}/${textos.size - traducidos}`;
    }).join(" · ");
    console.log(`${archivo}.js · ${textos.size} candidatos · traducidos/faltantes · ${estado}`);
    for (const [texto, datos] of [...textos].sort(([a], [b]) => a.localeCompare(b, "es"))) {
      const faltan = idiomas.filter((idioma) => !contarTraducido(idioma, texto, datos));
      if (faltan.length) {
        const prioridad = [...datos.usos].some((uso) => /^(toast|mensaje|pintarMensaje|confirm|alert|prompt|compartir)/.test(uso)) ? 10 : 0;
        totales.set(texto, (totales.get(texto) || 0) + datos.apariciones + prioridad);
      }
      if (!soloResumen) {
        console.log(`  ${[...datos.lineas].join(",")} · ${[...datos.usos].join(", ")} · ${faltan.length ? "faltan " + faltan.join("/") : "traducido"} · ${JSON.stringify(texto)}`);
      }
    }
  }
  const cantidad = tanda46 || tanda47 || tanda48 ? 40 : 30;
  console.log(`\n${totales.size} candidatos únicos pendientes. Primeros ${Math.min(cantidad, totales.size)} por prioridad y apariciones:`);
  for (const [texto] of [...totales].sort(([a, n], [b, m]) => m - n || b.length - a.length || a.localeCompare(b, "es")).slice(0, cantidad)) {
    console.log(`  ${JSON.stringify(texto)}`);
  }
}
