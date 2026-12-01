// Etapas siguientes: traducir las demás pantallas, el reconocimiento del texto escrito,
// las respuestas de la IA y los mensajes de la base de datos.
(function (raiz) {
  "use strict";

  var locales = { es: "es-CO", en: "en-US", pt: "pt-BR", fr: "fr-FR" };
  var diccionarios = new Map(), plantillas = new Map(), marca = /\{(\d+)\}/g;
  var actual = "es";

  function detectar(valor) {
    var codigo = String(valor || "").toLowerCase().split(/[-_]/)[0];
    return Object.prototype.hasOwnProperty.call(locales, codigo) ? codigo : "es";
  }
  function indice(texto) { return (texto.match(/^[^\s\d]+/) || [""])[0]; }
  function escapar(texto) { return texto.replace(/[.*+^$${}()|[\]\\]/g, "\\$&"); }
  function agregar(idioma, entradas) {
    var dic = diccionarios.get(idioma) || Object.create(null);
    Object.assign(dic, entradas);
    diccionarios.set(idioma, dic);
    var porPrefijo = plantillas.get(idioma) || new Map();
    Object.keys(entradas).forEach(function (clave) {
      var partes = clave.split(marca);
      if (partes.length === 1) return;
      var prefijo = /\s/.test(partes[0]) ? indice(partes[0]) : "";
      var grupo = porPrefijo.get(prefijo) || new Map();
      if (!grupo.has(clave)) {
        var indices = [];
        var patron = partes.map(function (parte, i) {
          if (i % 2 === 0) return escapar(parte);
          if (indices.includes(parte)) return "\\" + (indices.indexOf(parte) + 1) + "(?:)";
          indices.push(parte);
          return "([\\s\\S]*?)";
        }).join("");
        grupo.set(clave, { regex: new RegExp("^" + patron + "$"), indices: indices });
      }
      porPrefijo.set(prefijo, grupo);
    });
    plantillas.set(idioma, porPrefijo);
  }
  function t(textoEs, idioma, valores) {
    var dic = diccionarios.get(idioma || actual);
    var texto = (dic && dic[textoEs]) || textoEs;
    return valores ? texto.replace(marca, function (hueco, i) {
      return valores[i] == null ? hueco : valores[i];
    }) : texto;
  }
  function traducirTexto(texto, idioma) {
    idioma = idioma || actual;
    var exacto = t(texto, idioma);
    if (exacto !== texto || idioma === "es") return exacto;
    var grupos = plantillas.get(idioma);
    if (!grupos) return texto;
    var prefijos = [indice(texto), ""];
    for (var i = 0; i < prefijos.length; i++) {
      var grupo = grupos.get(prefijos[i]);
      if (!grupo) continue;
      for (var entrada of grupo) {
        var m = entrada[1].regex.exec(texto);
        if (!m) continue;
        var valores = Object.create(null);
        entrada[1].indices.forEach(function (n, j) { valores[n] = m[j + 1]; });
        return t(entrada[0], idioma, valores);
      }
    }
    return texto;
  }

  function observar(doc, opciones) {
    opciones = opciones || {};
    var win = doc.defaultView, raizDom = doc.body, pendientes = new Set(), turno = null;
    var originales = new WeakMap();
    var atributos = ["placeholder", "aria-label", "title", "alt", "value"];
    var excluir = "[data-no-traducir], script, style, [contenteditable]";
    function aplicar(nodo, attr, valor, editable) {
      if (valor == null) return;
      var datos = originales.get(nodo);
      var previo = datos && datos[attr];
      if ((!previo || valor !== previo.pintado) && !editable) {
        if (datos) delete datos[attr];
        return;
      }
      var original = previo && valor === previo.pintado ? previo.original : valor;
      var limpio = original.trim();
      if (!limpio) return;
      var nuevo = original.replace(limpio, function () { return traducirTexto(limpio); });
      if (!datos) { datos = Object.create(null); originales.set(nodo, datos); }
      datos[attr] = { original: original, pintado: nuevo };
      if (valor === nuevo) return;
      if (attr === "texto") nodo.data = nuevo;
      else nodo.setAttribute(attr, nuevo);
    }
    function visitar(nodo, inicial) {
      var elemento = nodo.nodeType === 3 ? nodo.parentElement : nodo;
      if (!elemento || elemento.nodeType !== 1 || elemento.closest(excluir)) return;
      var editable = inicial || !opciones.protegerDinamicos || !!elemento.closest("[data-traducir]");
      if (nodo.nodeType === 3) {
        if (!elemento.closest("textarea, input")) aplicar(nodo, "texto", nodo.data, editable);
        return;
      }
      atributos.forEach(function (attr) {
        if (attr === "value" && !nodo.matches("button, input[type=button], input[type=submit], input[type=reset]")) return;
        aplicar(nodo, attr, nodo.getAttribute(attr), editable);
      });
      nodo.childNodes.forEach(function (hijo) { visitar(hijo, inicial); });
    }
    function programar(nodo) {
      pendientes.add(nodo);
      if (turno !== null) return;
      turno = win.requestAnimationFrame(function () {
        turno = null;
        var loteSet = new Set(pendientes);
        pendientes.clear();
        loteSet.forEach(function (n) {
          if (!raizDom.contains(n)) return;
          for (var padre = n.parentNode; padre; padre = padre.parentNode) {
            if (loteSet.has(padre)) return;
          }
          visitar(n, false);
        });
      });
    }
    // El valor pintado se reconoce en el siguiente lote sin volver a escribir el nodo.
    var observador = new win.MutationObserver(function (cambios) {
      cambios.forEach(function (c) {
        if (c.type === "childList") c.addedNodes.forEach(programar);
        else {
          var datos = originales.get(c.target);
          var previo = datos && datos[c.attributeName || "texto"];
          var valor = c.type === "characterData" ? c.target.data : c.target.getAttribute(c.attributeName);
          if (!previo || valor !== previo.pintado) programar(c.target);
        }
      });
    });
    // Conserva los originales incluso en pantallas ocultas para poder volver al español.
    visitar(raizDom, true);
    observador.observe(raizDom, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: atributos });
    return { actualizar: function () { programar(raizDom); }, desconectar: function () { observador.disconnect(); } };
  }

  var dom, listeners = [];
  function iniciar(doc) {
    var preferencia;
    try { preferencia = raiz.localStorage.getItem("nova-idioma"); } catch (e) { /* almacenamiento bloqueado */ }
    actual = detectar(preferencia || (raiz.navigator && raiz.navigator.language));
    doc.documentElement.lang = actual;
    dom = observar(doc, { protegerDinamicos: true });
    doc.addEventListener("click", function (e) {
      var boton = e.target.closest("button[data-idioma]");
      if (boton) elegir(boton.dataset.idioma, doc);
    });
    pintarSelector(doc);
  }
  function pintarSelector(doc) {
    doc.querySelectorAll("button[data-idioma]").forEach(function (boton) {
      boton.setAttribute("aria-pressed", String(boton.dataset.idioma === actual));
    });
  }
  function elegir(idioma, doc) {
    actual = detectar(idioma);
    try { raiz.localStorage.setItem("nova-idioma", actual); } catch (e) { /* almacenamiento bloqueado */ }
    doc = doc || raiz.document;
    if (doc) {
      doc.documentElement.lang = actual;
      pintarSelector(doc);
    }
    listeners.forEach(function (fn) { fn(actual); });
    if (dom) dom.actualizar();
  }

  var api = {
    detectar: detectar, agregar: agregar, t: t, traducirTexto: traducirTexto, observar: observar,
    iniciar: iniciar, elegir: elegir, alCambiar: function (fn) { listeners.push(fn); },
    actual: function () { return actual; }, locale: function () { return locales[actual]; },
    claves: function (idioma) { return Object.keys(diccionarios.get(idioma) || {}); }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.NovaIdioma = api;
})(typeof window !== "undefined" ? window : globalThis);
