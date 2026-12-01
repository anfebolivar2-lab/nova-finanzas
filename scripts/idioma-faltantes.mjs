import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import Idioma from "../app-finanzas/idioma.js";
import "../app-finanzas/idioma-en.js";
import "../app-finanzas/idioma-pt.js";
import "../app-finanzas/idioma-fr.js";
import "../app-finanzas/idioma-en-2.js";
import "../app-finanzas/idioma-pt-2.js";
import "../app-finanzas/idioma-fr-2.js";

const entidades = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };
function decodificar(texto) {
  return texto.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (todo, nombre) => {
    if (nombre.startsWith("#")) {
      const hex = nombre[1].toLowerCase() === "x";
      const codigo = Number.parseInt(nombre.slice(hex ? 2 : 1), hex ? 16 : 10);
      return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : todo;
    }
    return entidades[nombre] || todo;
  });
}

export function extraerTextos(html) {
  const limpios = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  const encontrados = new Set();
  function incluir(texto, contexto) {
    texto = decodificar(texto).trim();
    if (/\p{L}/u.test(texto) && !/^(NOVA|ES|EN|PT|FR|OPITA-DIGITAL)$/u.test(texto)) {
      encontrados.add(contexto ? texto + " [" + contexto + "]" : texto);
    }
  }
  let contexto;
  for (const token of limpios.matchAll(/<(?:[^>"']|"[^"]*"|'[^']*')+>|[^<]+/g)) {
    const texto = token[0];
    if (!texto.startsWith("<")) { incluir(texto, contexto); continue; }
    contexto = texto.match(/\sdata-idioma-contexto="([^"]+)"/)?.[1];
    for (const attr of texto.matchAll(/\s(placeholder|aria-label|title|alt|value)=(?:"([^"]*)"|'([^']*)')/g)) {
      if (attr[1] === "value" && !/^<(?:button\b|input\b[^>]*type=["'](?:button|reset|submit)["'])/i.test(texto)) continue;
      incluir(attr[2] === undefined ? attr[3] : attr[2]);
    }
  }
  return Array.from(encontrados).sort((a, b) => a.localeCompare(b, "es"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const html = readFileSync(new URL("../app-finanzas/index.html", import.meta.url), "utf8").split(/<body\b[^>]*>/i).at(-1);
  const textos = extraerTextos(html);
  for (const idioma of ["en", "pt", "fr"]) {
    const claves = new Set(Idioma.claves(idioma));
    const faltantes = textos.filter((texto) => !claves.has(texto));
    console.log(`${idioma.toUpperCase()} (${faltantes.length})\n${faltantes.join("\n")}\n`);
  }
}
