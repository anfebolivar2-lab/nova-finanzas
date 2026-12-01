(function (raiz) {
  "use strict";

  var meses = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ");
  var moneda = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
  var numero = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });

  function clavesMes(fecha) {
    return String(fecha.getFullYear()).padStart(4, "0") + "-" + String(fecha.getMonth() + 1).padStart(2, "0");
  }

  function fechaLocal(valor) {
    // Las fechas sin hora ya representan un día local, no la medianoche UTC.
    if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return new Date(valor + "T00:00:00");
    return valor == null ? new Date(NaN) : new Date(valor);
  }

  function resumenMes(movs, anio, mes0) {
    var ingresos = 0, gastos = 0, cantidad = 0, mayor = null, diaMayor = null;
    var categorias = new Map(), dias = new Map();
    (movs || []).forEach(function (m) {
      if (!m || m.transferencia || m.estado === "pendiente" || (m.tipo !== "gasto" && m.tipo !== "ingreso")) return;
      var fecha = fechaLocal(m.fecha);
      if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes0) return;
      var monto = Number.isFinite(m.monto) ? m.monto : 0;
      cantidad++;
      if (m.tipo === "ingreso") { ingresos += monto; return; }
      gastos += monto;
      var id = m.categoria_id == null ? null : m.categoria_id;
      var dia = fecha.getDate();
      categorias.set(id, (categorias.get(id) || 0) + monto);
      dias.set(dia, (dias.get(dia) || 0) + monto);
      if (!mayor || monto > mayor.monto) mayor = { descripcion: m.descripcion || "", monto: monto, fecha: m.fecha };
    });
    dias.forEach(function (total, dia) {
      if (diaMayor === null || total > dias.get(diaMayor) || (total === dias.get(diaMayor) && dia < diaMayor)) diaMayor = dia;
    });
    var neto = ingresos - gastos;
    var resumen = {
      ingresos: ingresos, gastos: gastos, neto: neto, ahorroPct: ingresos ? neto / ingresos * 100 : 0,
      cantidad: cantidad, categorias: Array.from(categorias, function (par) {
        return { id: par[0], total: par[1], pct: gastos ? par[1] / gastos * 100 : 0 };
      }).sort(function (a, b) { return b.total - a.total; }),
      mayor: mayor, diasConGasto: dias.size
    };
    return { resumen: resumen, diaMayor: diaMayor };
  }

  function serieMeses(movs, anio, mes0, n) {
    var serie = [];
    for (var i = (n == null ? 6 : n) - 1; i >= 0; i--) {
      var fecha = new Date(anio, mes0 - i, 1);
      var resumen = resumenMes(movs, fecha.getFullYear(), fecha.getMonth()).resumen;
      if (resumen.cantidad || serie.length) {
        serie.push(Object.assign({ anio: fecha.getFullYear(), mes0: fecha.getMonth() }, resumen));
      }
    }
    return serie;
  }

  function diapositivas(movs, categorias, anio, mes0, opciones) {
    opciones = opciones || {};
    var mes = resumenMes(movs, anio, mes0), actual = mes.resumen;
    if (!actual.cantidad) return [];
    var serie = serieMeses(movs, anio, mes0, 6);
    var anterior = serie[serie.length - 2];
    var mesLargo = opciones.locale && new Intl.DateTimeFormat(opciones.locale, { month: "long" });
    var mesCorto = opciones.locale && new Intl.DateTimeFormat(opciones.locale, { month: "short" });
    function nombreMes(m) { return mesLargo ? mesLargo.format(new Date(2024, m, 1)) : meses[m]; }
    var nombre = nombreMes(mes0), anteriorNombre = nombreMes((mes0 + 11) % 12);
    var paginas = [];
    function agregar(id, tono, emoji, titulo, valor, texto, datos) {
      paginas.push({ id: id, tipo: id, tono: tono, emoji: emoji, titulo: titulo, valor: valor, texto: texto, datos: datos || {} });
    }
    function dinero(valor) {
      if (opciones.ocultos) return "$ ••••";
      return opciones.formatoMonto ? opciones.formatoMonto(valor) : moneda.format(valor);
    }
    function pct(valor) { return opciones.ocultos ? "$ ••••" : numero.format(valor) + " %"; }
    function categoria(id) {
      var c = (categorias || []).find(function (fila) { return fila.id === id; });
      return { nombre: (c && c.nombre) || "Sin categoría", emoji: (c && c.icono) || "🏷️" };
    }

    agregar("portada", "neutro", "🗓️", "Tu " + nombre + " en NOVA", null,
      opciones.demoMesActual ? "En la demostración te mostramos el mes actual. Veamos cómo va." : "Veamos cómo te fue");
    var cantidad = opciones.ocultos ? "$ •••• movimientos" : actual.cantidad + (actual.cantidad === 1 ? " movimiento" : " movimientos");
    var dia = mes.diaMayor === null ? "" : " El día que más gastaste fue el " + (opciones.ocultos ? "$ ••••" : mes.diaMayor) + " de " + nombre + ".";
    agregar("gastos", "neutro", "🛍️", "Tus gastos del mes", "Gastaste " + dinero(actual.gastos), "Anotaste " + cantidad + "." + dia);
    var tono = actual.neto > 0 ? "bien" : (actual.neto < 0 ? "ojo" : "neutro");
    if (tono === "bien") {
      agregar("balance", tono, "🌱", "Te quedó plata", "¡Te sobraron " + dinero(actual.neto) + "!", "Eso es el " + pct(actual.ahorroPct) + " de lo que ganaste. ¡Vas súper bien!");
    } else if (tono === "ojo") {
      agregar("balance", tono, "💛", "Tu balance del mes", "Gastaste " + dinero(-actual.neto) + " más de lo que entró", "Pasa. Con un pequeño ajuste el mes que viene lo puedes equilibrar.");
    } else {
      agregar("balance", tono, "⚖️", "Tu balance quedó en equilibrio", dinero(0), "Entró la misma plata que salió.");
    }

    if (anterior && anterior.cantidad) {
      var cambio = anterior.gastos > 0 ? (actual.gastos - anterior.gastos) / anterior.gastos * 100 : null;
      var comparacion = "Tus gastos quedaron cerca de los de " + anteriorNombre;
      var tonoComparacion = "neutro";
      if (cambio === null && actual.gastos > 0) {
        tonoComparacion = "ojo";
        comparacion = "Gastaste más que en " + anteriorNombre;
      } else if (cambio < 0) {
        comparacion = "Gastaste " + pct(-cambio) + " menos que en " + anteriorNombre;
        if (cambio < -5) {
          tonoComparacion = "bien";
          comparacion = "¡" + comparacion + "! 🎉";
        }
      } else if (cambio > 0) {
        comparacion = "Gastaste " + pct(cambio) + " más que en " + anteriorNombre;
        if (cambio > 5) tonoComparacion = "ojo";
      }
      agregar("comparacion", tonoComparacion, "📆", comparacion, null, "Cada mes es distinto. Compararlos te ayuda a ver cómo vas.");
    }

    var conDatos = serie.filter(function (m) { return m.cantidad > 0; });
    var previos = conDatos.slice(0, -1);
    if (conDatos.length >= 3) {
      var recordNeto = actual.neto > 0 && previos.every(function (m) { return actual.neto > m.neto; });
      var recordGastos = actual.gastos > 0 && previos.every(function (m) { return actual.gastos < m.gastos; });
      if (recordNeto || recordGastos) agregar("record", "bien", "🏆", "¡Nuevo récord!", null,
        recordNeto ? "Es el mes en que más plata te sobró en este repaso." : "Es el mes en que menos gastaste en este repaso.");
    }

    if (conDatos.length >= 2) {
      var subidas = 0;
      for (var i = serie.length - 1; i > 0 && serie[i - 1].cantidad && serie[i].neto > serie[i - 1].neto; i--) subidas++;
      var tendencia = anterior && anterior.cantidad ? "Vas estable" : "Tu balance en los últimos meses";
      var tonoTendencia = "neutro";
      if (subidas >= 2) {
        tendencia = "Vas mejorando: " + (opciones.ocultos ? "$ ••••" : subidas) + " meses seguidos ahorrando más";
        tonoTendencia = "bien";
      } else if (anterior && anterior.cantidad && actual.neto < anterior.neto) {
        tendencia = "Este mes bajó un poco. El siguiente puede ser mejor";
        tonoTendencia = "ojo";
      } else if (subidas === 1) {
        tendencia = "Este mes te quedó más plata";
        tonoTendencia = "bien";
      }
      agregar("tendencia", tonoTendencia, "📊", tendencia, null, "Lo que te quedó cada mes.", {
        barras: serie.map(function (m, indice) {
          return { etiqueta: mesCorto ? mesCorto.format(new Date(2024, m.mes0, 1)) : meses[m.mes0].slice(0, 3), valor: m.neto, actual: indice === serie.length - 1 };
        })
      });
    }

    if (actual.categorias.length) {
      agregar("categorias", "neutro", "🧺", "En qué gastaste más", null, "Tus principales categorías del mes.", {
        items: actual.categorias.slice(0, 3).map(function (c) {
          return Object.assign(categoria(c.id), { id: c.id, valor: dinero(c.total), pct: c.pct, porcentaje: pct(c.pct) });
        })
      });
    }

    if (anterior && anterior.cantidad) {
      var aumento = 0, ajuste = null;
      actual.categorias.forEach(function (c) {
        var previa = anterior.categorias.find(function (p) { return p.id === c.id; });
        var base = previa ? previa.total : 0, diferencia = c.total - base;
        if (diferencia >= 50000 && diferencia > aumento && (base === 0 || (base > 0 && diferencia >= base * 0.2))) {
          aumento = diferencia;
          ajuste = { nombre: categoria(c.id).nombre, base: base };
        }
      });
      if (ajuste) {
        var detalle = ajuste.base ? " subió " + pct(aumento / ajuste.base * 100) : " sumó " + dinero(aumento) + " este mes";
        agregar("mejorar", "ojo", "💡", "Lo que puedes mejorar", null, ajuste.nombre + detalle +
          ". Podrías ponerle un límite de " + dinero(ajuste.base + aumento / 2) + " el mes que viene.");
      } else {
        agregar("mejorar", "bien", "👌", "Tus gastos estuvieron bajo control", null, "No hay nada que corregir en tus categorías este mes.");
      }
    }

    agregar("cierre", tono, tono === "ojo" ? "💪" : "🚀", tono === "ojo" ? "Tú puedes con el mes que viene" : "¡Sigue así!", null,
      conDatos.length === 1 ? "Sigue anotando para comparar tus próximos meses." : "Cada movimiento que anotas te ayuda a conocer mejor tu plata.",
      { boton: "Empezar " + nombreMes((mes0 + 1) % 12) });
    return paginas;
  }

  function mesPendienteDeRepaso(hoy, ultimoMostrado, movs) {
    var fecha = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
    var anio = fecha.getFullYear(), mes0 = fecha.getMonth();
    if (clavesMes(fecha) === ultimoMostrado || resumenMes(movs, anio, mes0).resumen.cantidad < 3) return null;
    return { anio: anio, mes0: mes0 };
  }

  var api = {
    clavesMes: clavesMes,
    resumenMes: function (movs, anio, mes0) { return resumenMes(movs, anio, mes0).resumen; },
    serieMeses: serieMeses, diapositivas: diapositivas, mesPendienteDeRepaso: mesPendienteDeRepaso
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.NovaRepaso = api;
})(typeof window !== "undefined" ? window : this);
