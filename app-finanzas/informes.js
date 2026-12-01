// Informes de NOVA: PDF y Excel con gráficos, hechos en el celular (sin servidor).
// Recibe un objeto "informe" ya calculado por app.js y devuelve los bytes del archivo.
// Las librerías (jsPDF y ExcelJS) están en vendor/informes y se cargan solo al exportar.
(function (raiz) {
  "use strict";

  var VERDE = "#1f9d55", VERDE_OSC = "#0e5a30", ROJO = "#c0392b", GRIS = "#5d695f", CLARO = "#f2f5f3";
  var PALETA = ["#1f9d55", "#2a7de1", "#e67e22", "#8e44ad", "#d35400", "#16a085", "#c0392b", "#f1c40f", "#34495e", "#e84393", "#7f8c8d"];
  var MARCA = "NOVA · Creada por OPITA-DIGITAL · © 2026. Todos los derechos reservados.";

  var A = typeof module === "object" && module.exports ? require("./analisis.js") : raiz.NovaAnalisis;

  function localeInforme() { return raiz.NovaIdioma ? raiz.NovaIdioma.locale() : "es-CO"; }
  function traducir(texto) { return raiz.NovaIdioma ? raiz.NovaIdioma.traducirTexto(texto) : texto; }
  function formatoNumero(valor, decimales) {
    // Helvetica de jsPDF admite el espacio no separable, pero no el estrecho de fr-FR.
    return new Intl.NumberFormat(localeInforme(), {
      minimumFractionDigits: decimales, maximumFractionDigits: decimales
    }).format(valor).replace(/\u202f/g, "\u00a0");
  }

  function estadoFinancieroMensual(movimientos, categorias, cuentasConSaldo, ahora) {
    var mes = A.desplazar("mensual", ahora, 0), anterior = A.desplazar("mensual", ahora, -1);
    var registrados = movimientos.filter(function (m) {
      return !m.transferencia && m.estado !== "pendiente" && new Date(m.fecha) <= ahora;
    });
    var actuales = A.enRango(registrados, mes);
    var totales = A.totales(actuales), previos = A.totales(A.enRango(registrados, anterior));
    var nombres = new Map(categorias.map(function (c) { return [Number(c.id), c.nombre]; }));
    return {
      mes: A.nombrePeriodo("mensual", mes),
      mesAnterior: A.nombrePeriodo("mensual", anterior),
      resumen: [
        { nombre: "Ingresos", actual: totales.ingresos, anterior: previos.ingresos, diferencia: totales.ingresos - previos.ingresos },
        { nombre: "Gastos", actual: totales.gastos, anterior: previos.gastos, diferencia: totales.gastos - previos.gastos },
        { nombre: "Ahorro", actual: totales.neto, anterior: previos.neto, diferencia: totales.neto - previos.neto }
      ],
      categorias: A.porCategoria(actuales).slice(0, 5).map(function (c) {
        return { nombre: nombres.get(c.id) || "Sin categoría", total: c.total };
      }),
      cuentas: cuentasConSaldo.map(function (c) { return { nombre: c.nombre, saldo: c.saldo }; })
    };
  }

  // ---------- Utilidades ----------
  // Puntos de miles y coma decimal puestos a mano: salen igual en cualquier celular, tenga o no el idioma es-CO.
  function agrupar(texto) { return texto.replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  var fmtNum = { format: function (v) { v = Math.round(Number(v) || 0); if (localeInforme() !== "es-CO") return formatoNumero(v, 0); return (v < 0 ? "-" : "") + agrupar(String(Math.abs(v))); } };
  var fmtDec = { format: function (v) { v = Number(v) || 0; if (localeInforme() !== "es-CO") return formatoNumero(v, 1); var p = Math.abs(v).toFixed(1).split("."); return (v < 0 ? "-" : "") + agrupar(p[0]) + "," + p[1]; } };
  function cop(v) { v = Math.round(Number(v) || 0); return (v < 0 ? "-" : "") + "$ " + fmtNum.format(Math.abs(v)); }
  function pct(v) { return fmtDec.format(Number(v) || 0) + " %"; }
  function corto(v) {
    var a = Math.abs(v), s = v < 0 ? "-" : "";
    if (a >= 1e6) return s + fmtDec.format(a / 1e6).replace(/[,.]0$/, "") + " M";
    if (a >= 1e3) return s + fmtNum.format(Math.round(a / 1e3)) + " " + traducir("mil");
    return s + fmtNum.format(Math.round(a));
  }
  function fechaTxt(d) { return new Intl.DateTimeFormat(localeInforme(), { day: "numeric", month: "long", year: "numeric" }).format(d); }
  function fechaCortaTxt(d) { return new Intl.DateTimeFormat(localeInforme(), { day: "2-digit", month: "2-digit", year: "numeric" }).format(d); }
  function horaTxt(d) { return new Intl.DateTimeFormat(localeInforme(), { hour: "numeric", minute: "2-digit" }).format(d); }
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function archivoSeguro(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

  function cargarScript(src) {
    return new Promise(function (ok, mal) {
      var s = document.createElement("script");
      s.src = src; s.onload = ok;
      s.onerror = function () { mal(new Error(traducir("No se pudo cargar " + src + ". Revisa tu conexión e inténtalo otra vez."))); };
      document.head.append(s);
    });
  }
  var cargado = {};
  function cargar(clave, archivos) {
    if (!cargado[clave]) {
      cargado[clave] = archivos.reduce(function (p, a) { return p.then(function () { return cargarScript("vendor/informes/" + a); }); }, Promise.resolve())
        .catch(function (e) { cargado[clave] = null; throw e; });
    }
    return cargado[clave];
  }

  // ---------- Gráficos (se dibujan en un canvas y se meten como imagen) ----------
  function lienzo(w, h) {
    var c = document.createElement("canvas"), k = 2;
    c.width = w * k; c.height = h * k;
    var g = c.getContext("2d");
    g.scale(k, k);
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
    g.textBaseline = "middle";
    return { c: c, g: g, w: w, h: h };
  }
  var FUENTE = "Helvetica, Arial, sans-serif";
  function texto(g, t, x, y, tam, color, alinear, peso) {
    g.font = (peso || "normal") + " " + tam + "px " + FUENTE; g.fillStyle = color; g.textAlign = alinear || "left"; g.fillText(t, x, y);
  }
  function recortar(g, t, max) {
    if (g.measureText(t).width <= max) return t;
    while (t.length > 1 && g.measureText(t + "…").width > max) t = t.slice(0, -1);
    return t + "…";
  }

  // Dona con leyenda: items = [{ nombre, total }]
  function graficoDona(items, totalTxt) {
    var L = lienzo(900, 380), g = L.g, cx = 190, cy = 190, R = 160, r = 98;
    if (!items.length) { texto(g, traducir("Sin gastos en este periodo"), 450, 190, 22, GRIS, "center"); return L.c.toDataURL("image/png"); }
    var tot = items.reduce(function (s, i) { return s + i.total; }, 0), a0 = -Math.PI / 2;
    items.forEach(function (it, i) {
      var a1 = a0 + (it.total / tot) * Math.PI * 2;
      g.beginPath(); g.arc(cx, cy, R, a0, a1); g.arc(cx, cy, r, a1, a0, true); g.closePath();
      g.fillStyle = PALETA[i % PALETA.length]; g.fill();
      g.lineWidth = 3; g.strokeStyle = "#fff"; g.stroke();
      a0 = a1;
    });
    texto(g, traducir("Total gastado"), cx, cy - 14, 17, GRIS, "center");
    texto(g, totalTxt, cx, cy + 16, 24, "#15201a", "center", "bold");
    items.slice(0, 10).forEach(function (it, i) {
      var y = 40 + i * 33;
      g.fillStyle = PALETA[i % PALETA.length]; g.fillRect(400, y - 9, 18, 18);
      g.font = "19px " + FUENTE;
      texto(g, recortar(g, it.nombre, 250), 430, y, 19, "#15201a");
      texto(g, pct(it.pct), 760, y, 19, GRIS, "right");
      texto(g, corto(it.total), 880, y, 19, "#15201a", "right", "bold");
    });
    return L.c.toDataURL("image/png");
  }

  // Barras agrupadas: serie = [{ etiqueta, ingresos, gastos }]
  function graficoSerie(serie) {
    var L = lienzo(900, 340), g = L.g, x0 = 80, x1 = 880, y0 = 40, y1 = 270;
    var max = Math.max.apply(null, serie.map(function (s) { return Math.max(s.ingresos, s.gastos); }).concat([1]));
    var paso = Math.pow(10, Math.floor(Math.log10(max))), techo = Math.ceil(max / paso) * paso;
    if (techo / paso < 3) { paso /= 2; techo = Math.ceil(max / paso) * paso; }
    for (var v = 0; v <= techo + 1; v += paso) {
      var y = y1 - (v / techo) * (y1 - y0);
      g.strokeStyle = "#e3e8e5"; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
      texto(g, corto(v), x0 - 10, y, 15, GRIS, "right");
    }
    var ancho = (x1 - x0) / serie.length, bw = Math.min(46, ancho * 0.32);
    serie.forEach(function (s, i) {
      var c = x0 + ancho * i + ancho / 2;
      [[s.ingresos, VERDE, -bw - 2], [s.gastos, ROJO, 2]].forEach(function (b) {
        var h = (b[0] / techo) * (y1 - y0);
        g.fillStyle = b[1]; g.fillRect(c + b[2], y1 - h, bw, h);
        if (b[0] > 0) texto(g, corto(b[0]), c + b[2] + bw / 2, y1 - h - 11, 13, "#15201a", "center", "bold");
      });
      texto(g, s.etiqueta, c, y1 + 22, 16, GRIS, "center");
    });
    g.fillStyle = VERDE; g.fillRect(x0, 308, 16, 16); texto(g, traducir("Ingresos"), x0 + 24, 316, 16, "#15201a");
    g.fillStyle = ROJO; g.fillRect(x0 + 130, 308, 16, 16); texto(g, traducir("Gastos"), x0 + 154, 316, 16, "#15201a");
    return L.c.toDataURL("image/png");
  }

  // Barras por día de la semana: dias = [{ dia, total }]
  function graficoSemana(dias) {
    var L = lienzo(900, 260), g = L.g, x0 = 40, x1 = 880, y1 = 200, y0 = 30;
    var max = Math.max.apply(null, dias.map(function (d) { return d.total; }).concat([1])), ancho = (x1 - x0) / dias.length, bw = Math.min(70, ancho * 0.5);
    var tope = dias.reduce(function (m, d, i) { return d.total > dias[m].total ? i : m; }, 0);
    dias.forEach(function (d, i) {
      var c = x0 + ancho * i + ancho / 2, h = (d.total / max) * (y1 - y0);
      g.fillStyle = d.total > 0 && i === tope ? VERDE : "#9fd8b6"; g.fillRect(c - bw / 2, y1 - h, bw, h);
      if (d.total > 0) texto(g, corto(d.total), c, y1 - h - 12, 15, "#15201a", "center", "bold");
      texto(g, d.dia, c, y1 + 24, 17, GRIS, "center");
    });
    g.strokeStyle = "#cfd6d2"; g.beginPath(); g.moveTo(x0, y1); g.lineTo(x1, y1); g.stroke();
    return L.c.toDataURL("image/png");
  }

  function graficos(inf) {
    var cats = inf.categorias.slice(0, 9), resto = inf.categorias.slice(9);
    if (resto.length) cats = cats.concat([{ nombre: traducir("Otras"), total: resto.reduce(function (s, c) { return s + c.total; }, 0), pct: resto.reduce(function (s, c) { return s + c.pct; }, 0) }]);
    return { dona: graficoDona(cats, cop(inf.kpis.gastos)), serie: graficoSerie(inf.serie), semana: graficoSemana(inf.semana) };
  }

  // ---------- Textos explicados ----------
  function signo(v) { return (v > 0 ? "+" : v < 0 ? "-" : "") + fmtDec.format(Math.abs(v)) + " %"; }
  // Frases que explican las cifras con palabras sencillas: { titulo, texto, tono: "ok" | "alerta" | "info" }.
  function hallazgos(inf) {
    var K = inf.kpis, L = [], P = inf.periodoNombre;
    if (!K.movimientos) return [{ titulo: traducir("Aún no hay movimientos"), texto: traducir("En " + P + " no se registró ningún ingreso ni gasto. Cuando anotes movimientos, este resumen se llena solo."), tono: "info" }];
    L.push(K.balance >= 0
      ? { titulo: traducir("Te sobró dinero"), texto: traducir("En " + P + " entraron " + cop(K.ingresos) + " y salieron " + cop(K.gastos) + ". Te quedaron " + cop(K.balance) + (K.ahorroPct != null ? ", el " + pct(K.ahorroPct) + " de lo que ganaste." : ".")), tono: "ok" }
      : { titulo: traducir("Gastaste más de lo que entró"), texto: traducir("En " + P + " entraron " + cop(K.ingresos) + " y salieron " + cop(K.gastos) + ". Faltaron " + cop(-K.balance) + ": conviene revisar los gastos más grandes."), tono: "alerta" });
    if (inf.categorias.length) {
      var c = inf.categorias[0];
      L.push({ titulo: traducir("Tu mayor gasto: " + c.nombre), texto: traducir("Se llevó " + cop(c.total) + ", el " + pct(c.pct) + " de todo lo que gastaste" + (inf.categorias[1] ? ". Le sigue " + inf.categorias[1].nombre + " con " + cop(inf.categorias[1].total) + "." : ".")), tono: c.pct > 50 ? "alerta" : "info" });
    }
    if (inf.anterior && inf.anterior.cambioGastos != null) {
      var ch = inf.anterior.cambioGastos;
      L.push({ titulo: traducir(ch > 0 ? "Gastaste más que el periodo anterior" : ch < 0 ? "Gastaste menos que el periodo anterior" : "Gastaste igual que el periodo anterior"),
        texto: traducir("Comparado con " + inf.anterior.nombre + " (" + cop(inf.anterior.gastos) + "), tus gastos cambiaron " + signo(ch) + "."), tono: ch > 10 ? "alerta" : ch < 0 ? "ok" : "info" });
    }
    var dia = inf.semana.reduce(function (m, d) { return d.total > m.total ? d : m; }, { total: 0 });
    if (dia.total > 0) L.push({ titulo: traducir("Tu día de más gasto: " + dia.dia), texto: traducir("Ese día de la semana sumaste " + cop(dia.total) + ". Tu gasto promedio es de " + cop(K.promedioDiario) + " por día."), tono: "info" });
    var gen = inf.presupuestos[0];
    if (gen && gen.limite > 0) {
      var u = (gen.gastado / gen.limite) * 100;
      L.push({ titulo: traducir(u > 100 ? "Te pasaste del presupuesto" : u >= 80 ? "Estás cerca del límite" : "Vas bien con el presupuesto"), texto: traducir("Llevas " + cop(gen.gastado) + " de " + cop(gen.limite) + " en " + gen.nombre.toLowerCase() + " (" + pct(u) + ")."), tono: u > 100 ? "alerta" : u >= 80 ? "alerta" : "ok" });
    }
    if (K.ahorroPct != null && K.ahorroPct < 10 && K.ahorroPct >= 0) L.push({ titulo: traducir("Una meta sencilla"), texto: traducir("Guardar al menos el 10 % de lo que ganas (" + cop(K.ingresos * 0.1) + " este periodo) te ayuda a tener un colchón para imprevistos."), tono: "info" });
    if (inf.deudas && (inf.deudas.debo > 0 || inf.deudas.meDeben > 0)) {
      var venc = inf.deudas.lista.filter(function (d) { return d.estado === "vencida"; }).length;
      L.push({ titulo: traducir("Tus deudas"), texto: (inf.deudas.debo > 0 ? traducir("Debes " + cop(inf.deudas.debo) + ".") + " " : "") +
        (inf.deudas.meDeben > 0 ? traducir("Te deben " + cop(inf.deudas.meDeben) + ".") + " " : "") +
        traducir(venc ? "Hay " + venc + (venc === 1 ? " deuda vencida." : " deudas vencidas.") : "Ninguna está vencida."), tono: venc ? "alerta" : "info" });
    }
    L.push({ titulo: traducir("Hacia dónde vas"), texto: traducir("Si sigues con el ritmo de los últimos 90 días, en 30 días tendrías " + cop(inf.proyeccion30) + " en tus cuentas."), tono: inf.proyeccion30 >= 0 ? "info" : "alerta" });
    return L;
  }
  var GUIA = [
    ["Ingresos", "Todo el dinero que entró: salario, ventas, viajes, regalos."],
    ["Gastos", "Todo el dinero que salió, de cualquier categoría."],
    ["Balance del periodo", "Ingresos menos gastos. Si es positivo, te sobró; si es negativo, gastaste más de lo que entró."],
    ["Saldo en cuentas", "Lo que tienes hoy sumando todas tus cuentas (incluye lo de periodos anteriores)."],
    ["Ahorro del periodo", "Qué parte de tus ingresos no gastaste. Más de 10 % es una buena señal."],
    ["Gasto promedio por día", "Lo gastado en el periodo dividido entre los días que han pasado."],
    ["Presupuesto y límites", "Lo que decidiste no pasar de gastar. 'Cuidado' avisa al llegar al 80 %."]
  ];
  var VARIAS = [
    ["Portada y resumen", "Quién es la persona, qué dice el periodo con palabras sencillas y un índice."],
    ["Dashboard", "Las cifras clave y tres gráficos: a dónde se fue el dinero, ingresos contra gastos y día de más gasto."],
    ["Transacciones", "Cada movimiento con fecha, categoría y cuenta. Se puede filtrar y ordenar."],
    ["Por categoría", "Cuánto se gastó en cada categoría y qué porcentaje del total."],
    ["Evolución", "Ingresos, gastos y balance de los últimos periodos."],
    ["Cuentas y límites", "Saldo de cada cuenta y cómo van los presupuestos."],
    ["Deudas", "Lo que debes y lo que te deben, con lo abonado y lo que falta."],
    ["Metas y vencimientos", "Avance de tus metas de ahorro y fechas de SOAT, tecnomecánica y otros."]
  ];

  // ---------- PDF ----------
  function generarPDF(inf) {
    return cargar("pdf", ["jspdf.umd.min.js", "jspdf.plugin.autotable.min.js"]).then(function () {
      var jsPDF = raiz.jspdf.jsPDF, doc = new jsPDF({ unit: "mm", format: "a4", compress: true }), G = graficos(inf);
      var W = 210, H = 297, M = 14, ANCHO = W - M * 2, y;
      doc.setProperties({ title: traducir("Informe NOVA - " + inf.periodoNombre), subject: traducir("Informe financiero personal"), author: "OPITA-DIGITAL", creator: "NOVA · OPITA-DIGITAL" });

      function tabla(opc) {
        var base = {
          margin: { left: M, right: M, top: 18, bottom: 16 }, styles: { font: "helvetica", fontSize: 8.5, cellPadding: 2, textColor: [30, 40, 34], lineColor: [226, 230, 228], lineWidth: 0.1 },
          headStyles: { fillColor: hex(VERDE), textColor: 255, fontStyle: "bold" }, alternateRowStyles: { fillColor: [246, 249, 247] }, theme: "grid"
        };
        var o = Object.assign(base, opc);
        if (typeof doc.autoTable === "function") doc.autoTable(o); else (raiz.jspdfAutoTable.default || raiz.jspdfAutoTable.autoTable || raiz.jspdfAutoTable)(doc, o);
        return doc.lastAutoTable.finalY;
      }
      function espacio(alto) { if (y + alto > H - 16) { doc.addPage(); y = 18; } }
      function titulo(t, alto) {
        espacio(10 + (alto || 20));
        doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor.apply(doc, hex(VERDE_OSC)); doc.text(t, M, y);
        doc.setDrawColor.apply(doc, hex(VERDE)); doc.setLineWidth(0.5); doc.line(M, y + 1.8, M + 22, y + 1.8);
        y += 7;
      }

      var K = inf.kpis, P = inf.perfil, MENTA = "#2ee06f";
      function gs(o) { return new doc.GState({ opacity: o }); }

      // ---- Portada ----
      doc.setFillColor.apply(doc, hex(VERDE_OSC)); doc.rect(0, 0, W, H, "F");
      doc.setGState(gs(0.09)); doc.setFillColor(255, 255, 255); doc.circle(W - 5, 38, 78, "F"); doc.circle(10, H - 25, 60, "F"); doc.setGState(gs(1));
      doc.setFillColor.apply(doc, hex(MENTA)); doc.rect(M, 62, 24, 1.8, "F");
      doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(58); doc.text("NOVA", M, 52);
      doc.setFont("helvetica", "normal"); doc.setFontSize(17); doc.text(traducir("Informe financiero personal"), M, 76);
      doc.setFont("helvetica", "bold"); doc.setFontSize(32); doc.text(inf.periodoNombre, M, 96);
      doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(200, 232, 214);
      doc.text(traducir("Del " + fechaTxt(inf.desde) + " al " + fechaTxt(inf.hasta)), M, 105);
      doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor.apply(doc, hex(MENTA)); doc.text(traducir("PREPARADO PARA"), M, 140);
      doc.setTextColor(255); doc.setFontSize(25); doc.text(inf.persona.nombre, M, 151, { maxWidth: ANCHO });
      doc.setFont("helvetica", "normal"); doc.setFontSize(12); doc.setTextColor(200, 232, 214); doc.text(inf.persona.email, M, 160);
      if (P.clienteDesde) doc.text(traducir("Usa NOVA desde el " + fechaTxt(P.clienteDesde)), M, 167);
      doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor.apply(doc, hex(MENTA)); doc.text(traducir("QUÉ ENCONTRARÁS EN ESTE INFORME"), M, 192);
      doc.setFont("helvetica", "normal"); doc.setFontSize(10.5); doc.setTextColor(255);
      [traducir("Ficha del cliente y resumen explicado con palabras sencillas"), traducir("Cifras clave comparadas con el periodo anterior"), traducir("Gráficos: en qué gastas, cuánto entra y sale, y qué día gastas más"),
        traducir("Detalle por categoría, presupuestos, cuentas, metas y vencimientos"), traducir("Todos los movimientos del periodo")].forEach(function (t, i) { doc.text((i + 1) + ".  " + t, M, 200 + i * 7); });
      doc.setDrawColor(70, 130, 95); doc.setLineWidth(0.3); doc.line(M, H - 32, W - M, H - 32);
      doc.setFontSize(8.5); doc.setTextColor(200, 232, 214);
      doc.text(traducir("Generado el " + fechaTxt(inf.generado) + ", " + horaTxt(inf.generado)), M, H - 24);
      doc.text(traducir("Documento confidencial: contiene información financiera personal."), M, H - 18.5);
      doc.setFont("helvetica", "bold"); doc.text(traducir("Creada por OPITA-DIGITAL"), W - M, H - 24, { align: "right" });
      doc.setFont("helvetica", "normal"); doc.text(traducir("© 2026. Todos los derechos reservados."), W - M, H - 18.5, { align: "right" });

      // ---- Ficha del cliente ----
      doc.addPage(); y = 20;
      titulo(traducir("Ficha del cliente"), 60);
      var ficha = [[traducir("Nombre"), inf.persona.nombre], [traducir("Correo"), inf.persona.email]];
      if (P.clienteDesde) ficha.push([traducir("Usa NOVA desde"), fechaTxt(P.clienteDesde)]);
      ficha.push([traducir("Periodo analizado"), traducir(inf.periodoNombre + " (del " + fechaCortaTxt(inf.desde) + " al " + fechaCortaTxt(inf.hasta) + ")")], [traducir("Ciclo de presupuesto"), traducir(inf.cicloPresupuesto + (P.presupuesto ? ", con un presupuesto de " + cop(P.presupuesto) : ""))],
        [traducir("Cuentas registradas"), String(P.cuentas)], [traducir("Movimientos guardados"), traducir(P.movimientosTotal + (P.primerRegistro ? " (desde el " + fechaCortaTxt(P.primerRegistro) + ")" : ""))]);
      if (P.modoConductor) ficha.push([traducir("Modo conductor"), traducir("Activo" + (P.vehiculo ? " · " + P.vehiculo : "") + (P.metaDiaria ? ", meta diaria " + cop(P.metaDiaria) : ""))]);
      y = tabla({ startY: y, body: ficha, theme: "grid", columnStyles: { 0: { fontStyle: "bold", fillColor: [236, 243, 239], textColor: [60, 80, 68], cellWidth: 46 } }, styles: { fontSize: 9.5, cellPadding: 2.6, lineColor: [220, 228, 223], lineWidth: 0.1, font: "helvetica" } }) + 9;

      // ---- Resumen explicado ----
      titulo(traducir("Resumen explicado"), 40);
      hallazgos(inf).forEach(function (h) {
        var col = h.tono === "ok" ? VERDE : h.tono === "alerta" ? ROJO : "#2a7de1", fondo = h.tono === "ok" ? [240, 249, 244] : h.tono === "alerta" ? [253, 242, 240] : [240, 246, 253];
        doc.setFont("helvetica", "normal"); doc.setFontSize(9.5);
        var lineas = doc.splitTextToSize(h.texto, ANCHO - 12), alto = 9 + lineas.length * 4.6;
        espacio(alto + 3);
        doc.setFillColor.apply(doc, fondo); doc.roundedRect(M, y, ANCHO, alto, 1.5, 1.5, "F");
        doc.setFillColor.apply(doc, hex(col)); doc.rect(M, y, 1.6, alto, "F");
        doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor.apply(doc, hex(col)); doc.text(h.titulo, M + 6, y + 5.6);
        doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(40, 52, 45); doc.text(lineas, M + 6, y + 10.6);
        y += alto + 3;
      });
      y += 5;

      // ---- Cifras clave ----
      titulo(traducir("Tus cifras clave"), 50);
      function tarjetas(lista) {
        espacio(25);
        var cw = (ANCHO - 9) / 4;
        lista.forEach(function (k, i) {
          var x = M + i * (cw + 3);
          doc.setFillColor(255, 255, 255); doc.setDrawColor(214, 221, 217); doc.setLineWidth(0.3); doc.roundedRect(x, y, cw, 21, 2, 2, "FD");
          doc.setFillColor.apply(doc, hex(k.color || VERDE)); doc.rect(x, y + 3, 1.2, 15, "F");
          doc.setFont("helvetica", "bold"); doc.setFontSize(7); doc.setTextColor.apply(doc, hex(GRIS)); doc.text(traducir(k.t).toUpperCase(), x + 4, y + 6, { maxWidth: cw - 6 });
          doc.setFontSize(12); doc.setTextColor.apply(doc, hex(k.color || "#15201a")); doc.text(k.v, x + 4, y + 13, { maxWidth: cw - 6 });
          if (k.n) { doc.setFont("helvetica", "normal"); doc.setFontSize(6.6); doc.setTextColor.apply(doc, hex(GRIS)); doc.text(k.n, x + 4, y + 18, { maxWidth: cw - 6 }); }
        });
        y += 25;
      }
      var vs = function (c) { return traducir(c == null ? "Sin periodo anterior" : signo(c) + " vs " + inf.anterior.nombre); };
      tarjetas([
        { t: "Ingresos", v: cop(K.ingresos), color: VERDE, n: vs(inf.anterior.cambioIngresos) }, { t: "Gastos", v: cop(K.gastos), color: ROJO, n: vs(inf.anterior.cambioGastos) },
        { t: "Balance del periodo", v: cop(K.balance), color: K.balance >= 0 ? VERDE : ROJO, n: traducir(K.balance >= 0 ? "Te sobró dinero" : "Gastaste más de lo que entró") }, { t: "Saldo en cuentas", v: cop(K.saldoTotal), color: "#15201a", n: traducir("Lo que tienes hoy") }
      ]);
      tarjetas([
        { t: "Gasto promedio por día", v: cop(K.promedioDiario), n: traducir("En el periodo") }, { t: "Ahorro del periodo", v: K.ahorroPct == null ? traducir("Sin ingresos") : pct(K.ahorroPct), n: traducir("Del total de ingresos"), color: K.ahorroPct != null && K.ahorroPct < 0 ? ROJO : VERDE },
        { t: "Movimientos", v: String(K.movimientos), n: traducir("Registros del periodo") }, { t: "Mayor gasto", v: K.mayorGasto ? cop(K.mayorGasto.monto) : "-", n: K.mayorGasto ? K.mayorGasto.descripcion : "", color: ROJO }
      ]);

      // ---- Cómo leer este informe ----
      y += 2; espacio(48);
      doc.setFillColor.apply(doc, hex(CLARO)); doc.setDrawColor(220, 226, 222); doc.setLineWidth(0.2);
      var guia = GUIA.slice(0, 5), altoG = 12 + guia.length * 8;
      doc.roundedRect(M, y, ANCHO, altoG, 2, 2, "FD");
      doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); doc.setTextColor.apply(doc, hex(VERDE_OSC)); doc.text(traducir("Cómo leer este informe"), M + 5, y + 6.5);
      guia.forEach(function (g, i) {
        doc.setFont("helvetica", "bold"); doc.setFontSize(8.3); doc.setTextColor(40, 52, 45); doc.text(traducir(g[0]) + ":", M + 5, y + 13 + i * 8);
        doc.setFont("helvetica", "normal"); doc.setTextColor.apply(doc, hex(GRIS)); doc.text(doc.splitTextToSize(traducir(g[1]), ANCHO - 58)[0], M + 50, y + 13 + i * 8);
      });
      y += altoG + 8;

      // Gráficos
      titulo(traducir("A dónde se fue tu dinero"), ANCHO * 380 / 900);
      doc.addImage(G.dona, "PNG", M, y, ANCHO, ANCHO * 380 / 900); y += ANCHO * 380 / 900 + 6;
      titulo(traducir("Ingresos y gastos, " + inf.serieTitulo), ANCHO * 340 / 900);
      doc.addImage(G.serie, "PNG", M, y, ANCHO, ANCHO * 340 / 900); y += ANCHO * 340 / 900 + 6;
      titulo(traducir("En qué día de la semana gastas más"), ANCHO * 260 / 900);
      doc.addImage(G.semana, "PNG", M, y, ANCHO, ANCHO * 260 / 900); y += ANCHO * 260 / 900 + 6;

      // Tablas
      if (inf.categorias.length) {
        titulo(traducir("Gastos por categoría"));
        y = tabla({
          startY: y, head: [[traducir("Categoría"), traducir("Movimientos"), traducir("Total"), traducir("% del gasto"), ""]],
          body: inf.categorias.map(function (c) { return [c.nombre, c.cantidad, cop(c.total), pct(c.pct), ""]; }),
          foot: [[traducir("Total"), inf.categorias.reduce(function (s, c) { return s + c.cantidad; }, 0), cop(K.gastos), pct(100), ""]],
          footStyles: { fillColor: [232, 240, 235], textColor: [21, 32, 26], fontStyle: "bold" },
          columnStyles: { 1: { halign: "center", cellWidth: 24 }, 2: { halign: "right", cellWidth: 34 }, 3: { halign: "right", cellWidth: 24 }, 4: { cellWidth: 40 } },
          didDrawCell: function (d) {
            if (d.section === "body" && d.column.index === 4) {
              var c = inf.categorias[d.row.index], w = (d.cell.width - 4) * Math.min(1, c.pct / 100);
              doc.setFillColor.apply(doc, hex(PALETA[d.row.index % PALETA.length])); doc.rect(d.cell.x + 2, d.cell.y + d.cell.height / 2 - 1.5, Math.max(0.6, w), 3, "F");
            }
          }
        }) + 8;
      }
      if (inf.ingresosCat.length) {
        titulo(traducir("De dónde viene tu dinero"), 30);
        y = tabla({
          startY: y, head: [[traducir("Categoría de ingreso"), traducir("Total"), traducir("% del ingreso")]], body: inf.ingresosCat.map(function (c) { return [c.nombre, cop(c.total), pct(c.pct)]; }),
          columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } }
        }) + 8;
      }
      if (inf.topGastos.length) {
        titulo(traducir("Los " + inf.topGastos.length + " gastos más grandes"), 40);
        y = tabla({
          startY: y, head: [[traducir("Fecha"), traducir("Descripción"), traducir("Categoría"), traducir("Valor")]],
          body: inf.topGastos.map(function (m) { return [fechaCortaTxt(m.fecha), m.descripcion, m.categoria, "-" + cop(m.monto)]; }),
          columnStyles: { 0: { cellWidth: 24 }, 3: { halign: "right", cellWidth: 32, textColor: hex(ROJO), fontStyle: "bold" } }
        }) + 8;
      }
      if (inf.presupuestos.length) {
        titulo(traducir("Presupuestos y límites"));
        y = tabla({
          startY: y, head: [[traducir("Nombre"), traducir("Periodo"), traducir("Límite"), traducir("Gastado"), traducir("Usado"), traducir("Estado")]],
          body: inf.presupuestos.map(function (p) {
            var u = p.limite > 0 ? p.gastado / p.limite * 100 : 0;
            return [p.nombre, p.ciclo, cop(p.limite), cop(p.gastado), pct(u), traducir(u > 100 ? "Te pasaste" : u >= 80 ? "Cuidado" : "Va bien")];
          }),
          columnStyles: { 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
          didParseCell: function (d) {
            if (d.section === "body" && d.column.index === 5) { d.cell.styles.fontStyle = "bold"; d.cell.styles.textColor = d.cell.raw === traducir("Te pasaste") ? hex(ROJO) : d.cell.raw === traducir("Cuidado") ? [200, 120, 20] : hex(VERDE_OSC); }
          }
        }) + 8;
      }
      if (inf.cuentas.length) {
        titulo(traducir("Mis cuentas"));
        y = tabla({
          startY: y, head: [[traducir("Cuenta"), traducir("Tipo"), traducir("Saldo actual")]], body: inf.cuentas.map(function (c) { return [c.nombre, c.tipo, cop(c.saldo)]; }),
          foot: [[traducir("Total"), "", cop(K.saldoTotal)]], footStyles: { fillColor: [232, 240, 235], textColor: [21, 32, 26], fontStyle: "bold" }, columnStyles: { 2: { halign: "right" } }
        }) + 8;
      }
      if (inf.deudas && inf.deudas.lista.length) {
        titulo(traducir("Deudas y préstamos"), 40);
        y = tabla({
          startY: y, head: [[traducir("Quién"), traducir("Tipo"), traducir("Total"), traducir("Abonado"), traducir("Falta"), traducir("Estado")]],
          body: inf.deudas.lista.map(function (d) { return [d.persona, traducir(d.tipo === "debo" ? "Yo debo" : "Me deben"), cop(d.total), cop(d.abonado), cop(d.falta), traducir(d.estado === "pagada" ? "Pagada" : d.estado === "vencida" ? "Vencida" : (d.vence ? "Vence " + fechaCortaTxt(new Date(d.vence + "T00:00:00")) : "Pendiente"))]; }),
          foot: [[traducir("Pendiente"), "", "", "", traducir("Debo " + cop(inf.deudas.debo)), traducir("Me deben " + cop(inf.deudas.meDeben))]], footStyles: { fillColor: [232, 240, 235], textColor: [21, 32, 26], fontStyle: "bold", fontSize: 7.5 },
          columnStyles: { 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
          didParseCell: function (d) {
            if (d.section === "body" && d.column.index === 5) { var e = inf.deudas.lista[d.row.index].estado; d.cell.styles.fontStyle = "bold"; d.cell.styles.textColor = e === "vencida" ? hex(ROJO) : e === "pagada" ? hex(VERDE_OSC) : [60, 80, 68]; }
          }
        }) + 8;
      }
      if (inf.metas.length) {
        titulo(traducir("Mis metas de ahorro"), 30);
        y = tabla({
          startY: y, head: [[traducir("Meta"), traducir("Ahorrado"), traducir("Objetivo"), traducir("Avance"), ""]],
          body: inf.metas.map(function (m) { return [m.nombre, cop(m.ahorrado), cop(m.objetivo), pct(m.objetivo > 0 ? m.ahorrado / m.objetivo * 100 : 0), ""]; }),
          columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right", cellWidth: 22 }, 4: { cellWidth: 38 } },
          didDrawCell: function (d) {
            if (d.section === "body" && d.column.index === 4) {
              var m = inf.metas[d.row.index], f = m.objetivo > 0 ? Math.min(1, m.ahorrado / m.objetivo) : 0, w = d.cell.width - 4;
              doc.setFillColor(226, 232, 228); doc.rect(d.cell.x + 2, d.cell.y + d.cell.height / 2 - 1.5, w, 3, "F");
              doc.setFillColor.apply(doc, hex(VERDE)); doc.rect(d.cell.x + 2, d.cell.y + d.cell.height / 2 - 1.5, Math.max(0.5, w * f), 3, "F");
            }
          }
        }) + 8;
      }
      if (inf.documentos.length) {
        titulo(traducir("Vencimientos de papeles"), 30);
        y = tabla({
          startY: y, head: [[traducir("Documento"), traducir("Vence"), traducir("Estado"), traducir("Costo")]],
          body: inf.documentos.map(function (d) { return [d.nombre, fechaCortaTxt(new Date(d.vence + "T00:00:00")), d.texto, d.costo ? cop(d.costo) : "-"]; }),
          columnStyles: { 3: { halign: "right" } },
          didParseCell: function (d) {
            if (d.section === "body" && d.column.index === 2) { var e = inf.documentos[d.row.index].estado; d.cell.styles.fontStyle = "bold"; d.cell.styles.textColor = e === "vencido" ? hex(ROJO) : e === "pronto" ? [200, 120, 20] : hex(VERDE_OSC); }
          }
        }) + 8;
      }
      if (inf.conductor) {
        var C = inf.conductor;
        titulo(traducir("Mi trabajo como conductor" + (C.vehiculo ? " · " + C.vehiculo : "")));
        y = tabla({
          startY: y, head: [[traducir("Concepto"), traducir("Valor")]],
          body: [[traducir("Ganado"), cop(C.ingresos)], [traducir("Gastos de operación (gasolina, tinto, peajes, arreglos)"), cop(C.operacion)], [traducir("Papeles y cuotas (SOAT, seguro, cuota)"), cop(C.fijos)],
            [traducir("Ganancia después de gastos de operación"), cop(C.netoOperativo)], [traducir("Ganancia neta, después de todo"), cop(C.neto)], [traducir("Viajes"), String(C.viajes)], [traducir("Ganancia por viaje"), C.porViaje == null ? "-" : cop(C.porViaje)]],
          columnStyles: { 1: { halign: "right" } }
        }) + 4;
        if (C.plataformas.length) y = tabla({ startY: y, head: [[traducir("Plataforma"), traducir("Viajes"), traducir("Ganado")]], body: C.plataformas.map(function (p) { return [p.nombre, p.viajes, cop(p.total)]; }), columnStyles: { 1: { halign: "center" }, 2: { halign: "right" } } }) + 8;
        else y += 4;
      }
      if (inf.movimientos.length) {
        titulo(traducir("Movimientos del periodo (" + inf.movimientos.length + ")"));
        tabla({
          startY: y, head: [[traducir("Fecha"), traducir("Descripción"), traducir("Categoría"), traducir("Cuenta"), traducir("Valor")]],
          body: inf.movimientos.map(function (m) { return [fechaCortaTxt(m.fecha), (m.estado === "pendiente" ? traducir(m.descripcion + " (pendiente)") : m.descripcion), m.categoria, m.cuenta, (m.tipo === "ingreso" ? "+" : "-") + cop(m.monto).replace("-", "")]; }),
          columnStyles: { 0: { cellWidth: 22 }, 4: { halign: "right", cellWidth: 32 } }, styles: { fontSize: 8, cellPadding: 1.7, font: "helvetica", lineColor: [226, 230, 228], lineWidth: 0.1 },
          didParseCell: function (d) {
            if (d.section === "body" && d.column.index === 4) { var m = inf.movimientos[d.row.index]; d.cell.styles.textColor = m.tipo === "ingreso" ? hex(VERDE_OSC) : hex(ROJO); d.cell.styles.fontStyle = "bold"; }
          }
        });
      }

      // Pie de página en todas las hojas
      var n = doc.getNumberOfPages();
      for (var p = 2; p <= n; p++) {
        doc.setPage(p);
        doc.setDrawColor(210, 218, 213); doc.setLineWidth(0.2); doc.line(M, H - 11, W - M, H - 11);
        doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor.apply(doc, hex(GRIS));
        doc.text(traducir(MARCA), M, H - 6.5); doc.text(traducir("Página " + (p - 1) + " de " + (n - 1)), W - M, H - 6.5, { align: "right" });
        { doc.setFont("helvetica", "bold"); doc.setTextColor.apply(doc, hex(VERDE_OSC)); doc.text("NOVA", M, 10); doc.setFont("helvetica", "normal"); doc.setTextColor.apply(doc, hex(GRIS)); doc.text(inf.persona.nombre + " · " + inf.periodoNombre, W - M, 10, { align: "right" }); }
      }
      return { bytes: new Uint8Array(doc.output("arraybuffer")), nombre: "NOVA-informe-" + archivoSeguro(inf.periodoNombreArchivo || inf.periodoNombre) + ".pdf", tipo: "application/pdf" };
    });
  }

  // ---------- Excel ----------
  function generarExcel(inf) {
    return cargar("xlsx", ["exceljs.min.js"]).then(function () {
      var wb = new raiz.ExcelJS.Workbook(), G = graficos(inf), K = inf.kpis;
      wb.creator = "OPITA-DIGITAL"; wb.lastModifiedBy = "NOVA"; wb.created = inf.generado; wb.title = traducir("Informe NOVA - " + inf.periodoNombre); wb.company = "OPITA-DIGITAL";
      var argb = function (h) { return "FF" + h.slice(1).toUpperCase(); };
      var rell = function (h) { return { type: "pattern", pattern: "solid", fgColor: { argb: argb(h) } }; };
      var borde = { style: "thin", color: { argb: "FFD6DDD9" } }, bordes = { top: borde, left: borde, bottom: borde, right: borde };
      var MON = '"$" #,##0;[Red]-"$" #,##0';
      var formatoFecha = localeInforme() === "en-US" ? "mm/dd/yyyy" : "dd/mm/yyyy";
      function enlaceHoja(nombre) { return "#'" + traducir(nombre).replace(/'/g, "''") + "'!A1"; }
      function utc(d) { return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); }
      function encabezado(ws, fila, cols) {
        var r = ws.getRow(fila); r.height = 22;
        cols.forEach(function (t, i) { var c = r.getCell(i + 1); c.value = t; c.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 }; c.fill = rell(VERDE); c.alignment = { vertical: "middle", horizontal: "center", wrapText: true }; c.border = bordes; });
      }
      function pie(ws, fila, ncols) { var c = ws.getCell(fila, 1); c.value = traducir(MARCA); c.font = { italic: true, size: 9, color: { argb: "FF5D695F" } }; ws.mergeCells(fila, 1, fila, ncols); }

      // ---- Portada ----
      var po = wb.addWorksheet(traducir("Portada"), { views: [{ showGridLines: false }], properties: { tabColor: { argb: argb(VERDE_OSC) } }, pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
      po.columns = [{ width: 3 }, { width: 28 }, { width: 62 }, { width: 28 }];
      for (var fr = 1; fr <= 8; fr++) for (var cc = 1; cc <= 5; cc++) po.getCell(fr, cc).fill = rell(VERDE_OSC);
      po.mergeCells("B2:D3"); po.getCell("B2").value = "NOVA"; po.getCell("B2").font = { bold: true, size: 40, color: { argb: "FFFFFFFF" } }; po.getCell("B2").alignment = { vertical: "middle" };
      po.mergeCells("B5:D5"); po.getCell("B5").value = traducir("Informe financiero personal"); po.getCell("B5").font = { size: 16, color: { argb: "FFFFFFFF" } };
      po.mergeCells("B6:D6"); po.getCell("B6").value = traducir(inf.periodoNombre + "  ·  del " + fechaCortaTxt(inf.desde) + " al " + fechaCortaTxt(inf.hasta)); po.getCell("B6").font = { bold: true, size: 14, color: { argb: argb("#2ee06f") } };
      po.getRow(2).height = 28; po.getRow(3).height = 28; po.getRow(5).height = 24; po.getRow(6).height = 22;
      po.getCell("B10").value = traducir("PREPARADO PARA"); po.getCell("B10").font = { bold: true, size: 9, color: { argb: "FF5D695F" } };
      po.mergeCells("B11:D11"); po.getCell("B11").value = inf.persona.nombre; po.getCell("B11").font = { bold: true, size: 22, color: { argb: argb(VERDE_OSC) } }; po.getRow(11).height = 32;
      po.mergeCells("B12:D12"); po.getCell("B12").value = inf.persona.email; po.getCell("B12").font = { size: 12, color: { argb: "FF5D695F" } };
      function secPortada(fila, texto) { po.mergeCells(fila, 2, fila, 4); var c = po.getCell(fila, 2); c.value = texto; c.font = { bold: true, size: 13, color: { argb: argb(VERDE_OSC) } }; c.border = { bottom: { style: "medium", color: { argb: argb(VERDE) } } }; po.getRow(fila).height = 24; }
      var Pf = inf.perfil, fila = 14; secPortada(fila++, traducir("Ficha del cliente"));
      var ficha = [[traducir("Nombre"), inf.persona.nombre], [traducir("Correo"), inf.persona.email]];
      if (Pf.clienteDesde) ficha.push([traducir("Usa NOVA desde"), fechaTxt(Pf.clienteDesde)]);
      ficha.push([traducir("Periodo analizado"), inf.periodoNombre], [traducir("Ciclo de presupuesto"), traducir(inf.cicloPresupuesto + (Pf.presupuesto ? "  ·  presupuesto de " + cop(Pf.presupuesto) : ""))], [traducir("Cuentas registradas"), String(Pf.cuentas)],
        [traducir("Movimientos guardados"), traducir(Pf.movimientosTotal + (Pf.primerRegistro ? " (desde el " + fechaCortaTxt(Pf.primerRegistro) + ")" : ""))], [traducir("Informe generado"), fechaTxt(inf.generado) + ", " + horaTxt(inf.generado)]);
      if (Pf.modoConductor) ficha.push([traducir("Modo conductor"), traducir("Activo" + (Pf.vehiculo ? "  ·  " + Pf.vehiculo : "") + (Pf.metaDiaria ? "  ·  meta diaria " + cop(Pf.metaDiaria) : ""))]);
      ficha.forEach(function (f) {
        po.mergeCells(fila, 3, fila, 4);
        var a = po.getCell(fila, 2), b = po.getCell(fila, 3); a.value = f[0]; b.value = f[1]; a.font = { bold: true, color: { argb: "FF3C5044" } }; a.fill = rell("#ecf3ef");
        po.getCell(fila, 4).border = bordes; a.border = bordes; b.border = bordes; b.alignment = { wrapText: true, vertical: "middle" }; a.alignment = { vertical: "middle" }; po.getRow(fila).height = 20; fila++;
      });
      fila += 1; secPortada(fila++, traducir("Resumen explicado"));
      hallazgos(inf).forEach(function (h) {
        var col = h.tono === "ok" ? VERDE_OSC : h.tono === "alerta" ? ROJO : "#1f5fae", fondo = h.tono === "ok" ? "#f0f9f4" : h.tono === "alerta" ? "#fdf2f0" : "#f0f6fd";
        po.mergeCells(fila, 3, fila, 4);
        var a = po.getCell(fila, 2), b = po.getCell(fila, 3); a.value = h.titulo; b.value = h.texto;
        a.font = { bold: true, color: { argb: argb(col) } }; a.alignment = { wrapText: true, vertical: "middle" }; b.alignment = { wrapText: true, vertical: "middle" };
        [a, b, po.getCell(fila, 4)].forEach(function (c) { c.fill = rell(fondo); c.border = { top: borde, bottom: borde, left: c === a ? { style: "thick", color: { argb: argb(col) } } : undefined, right: c === po.getCell(fila, 4) ? borde : undefined }; });
        po.getRow(fila).height = Math.max(34, Math.ceil(h.texto.length / 72) * 16 + 6); fila++;
      });
      fila += 1; secPortada(fila++, traducir("Contenido de este libro (toca un nombre para ir a la hoja)"));
      VARIAS.forEach(function (v) {
        if (v[0] === "Portada y resumen") return;
        if (v[0] === "Metas y vencimientos" && !inf.metas.length && !inf.documentos.length) return;
        if (v[0] === "Deudas" && !(inf.deudas && inf.deudas.lista.length)) return;
        po.mergeCells(fila, 3, fila, 4);
        var a = po.getCell(fila, 2), b = po.getCell(fila, 3); a.value = { text: traducir(v[0]), hyperlink: enlaceHoja(v[0]) }; a.font = { bold: true, underline: true, color: { argb: "FF1F5FAE" } };
        b.value = traducir(v[1]); b.alignment = { wrapText: true, vertical: "middle" }; a.alignment = { vertical: "middle" }; po.getRow(fila).height = 30;
        a.border = bordes; b.border = bordes; po.getCell(fila, 4).border = bordes; fila++;
      });
      po.getCell(fila, 2).value = { text: traducir("Guía: cómo leer este informe"), hyperlink: enlaceHoja("Guía") }; po.getCell(fila, 2).font = { bold: true, underline: true, color: { argb: "FF1F5FAE" } }; po.mergeCells(fila, 3, fila, 4); po.getCell(fila, 3).value = traducir("Qué significa cada cifra y qué hay en cada hoja."); fila += 2;
      po.mergeCells(fila, 2, fila, 4); po.getCell(fila, 2).value = traducir("Documento confidencial: contiene información financiera personal.") + "  ·  " + traducir(MARCA); po.getCell(fila, 2).font = { italic: true, size: 9, color: { argb: "FF5D695F" } };

      // ---- Hoja 2: Dashboard ----
      var d = wb.addWorksheet(traducir("Dashboard"), { views: [{ showGridLines: false }], properties: { tabColor: { argb: argb(VERDE) } }, pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
      d.columns = [{ width: 2 }].concat(Array.apply(null, Array(11)).map(function (_, i) { return { width: [14, 14, 3, 14, 14, 3, 14, 14, 3, 14, 14][i] }; }));
      d.mergeCells("B1:L2"); var t = d.getCell("B1"); t.value = traducir("NOVA · Informe financiero personal"); t.font = { bold: true, size: 22, color: { argb: "FFFFFFFF" } }; t.fill = rell(VERDE_OSC); t.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      d.getRow(1).height = 22; d.getRow(2).height = 22;
      d.mergeCells("B3:L3"); t = d.getCell("B3"); t.value = traducir("Periodo: " + inf.periodoNombre + "   |   Del " + fechaCortaTxt(inf.desde) + " al " + fechaCortaTxt(inf.hasta) + "   |   Ciclo " + inf.cicloNombre); t.font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } }; t.fill = rell(VERDE); t.alignment = { vertical: "middle", indent: 1 }; d.getRow(3).height = 20;
      d.mergeCells("B5:F5"); d.getCell("B5").value = traducir("INFORME DE"); d.getCell("B5").font = { bold: true, size: 9, color: { argb: "FF5D695F" } };
      d.mergeCells("H5:L5"); d.getCell("H5").value = traducir("GENERADO"); d.getCell("H5").font = { bold: true, size: 9, color: { argb: "FF5D695F" } };
      d.mergeCells("B6:F6"); d.getCell("B6").value = inf.persona.nombre; d.getCell("B6").font = { bold: true, size: 15 };
      d.mergeCells("H6:L6"); d.getCell("H6").value = fechaTxt(inf.generado) + ", " + horaTxt(inf.generado); d.getCell("H6").font = { bold: true, size: 12 };
      d.mergeCells("B7:F7"); d.getCell("B7").value = inf.persona.email; d.getCell("B7").font = { size: 10, color: { argb: "FF5D695F" } };
      d.mergeCells("H7:L7"); d.getCell("H7").value = traducir(K.movimientos + " movimientos en el periodo"); d.getCell("H7").font = { size: 10, color: { argb: "FF5D695F" } };
      d.getRow(6).height = 24;

      function tile(fila, col, titulo, valor, nota, color, esNum) {
        var c1 = col, c2 = col + 1;
        [fila, fila + 1, fila + 2].forEach(function (f) { d.mergeCells(f, c1, f, c2); });
        var a = d.getCell(fila, c1), b = d.getCell(fila + 1, c1), n = d.getCell(fila + 2, c1);
        a.value = titulo.toUpperCase(); a.font = { bold: true, size: 9, color: { argb: "FF5D695F" } }; a.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
        b.value = valor; b.font = { bold: true, size: esNum ? 18 : 12, color: { argb: argb(color || "#15201a") } }; b.alignment = { horizontal: "left", vertical: "middle", indent: 1, wrapText: true };
        if (esNum) b.numFmt = MON;
        n.value = nota || ""; n.font = { size: 8, color: { argb: "FF5D695F" } }; n.alignment = { horizontal: "left", vertical: "middle", indent: 1, wrapText: true };
        for (var f = fila; f <= fila + 2; f++) for (var c = c1; c <= c2; c++) { var cel = d.getCell(f, c); cel.fill = rell(CLARO); cel.border = { top: f === fila ? { style: "medium", color: { argb: argb(color || VERDE) } } : undefined, bottom: f === fila + 2 ? borde : undefined, left: c === c1 ? borde : undefined, right: c === c2 ? borde : undefined }; }
        d.getRow(fila + 1).height = 30;
      }
      var vsX = function (c) { return traducir(c == null ? "Sin periodo anterior" : signo(c) + " vs " + inf.anterior.nombre); };
      tile(9, 2, traducir("Ingresos"), K.ingresos, vsX(inf.anterior.cambioIngresos), VERDE, true);
      tile(9, 5, traducir("Gastos"), K.gastos, vsX(inf.anterior.cambioGastos), ROJO, true);
      tile(9, 8, traducir("Balance del periodo"), K.balance, traducir(K.balance >= 0 ? "Te sobró dinero" : "Gastaste más de lo que entró"), K.balance >= 0 ? VERDE : ROJO, true);
      tile(9, 11, traducir("Saldo en cuentas"), K.saldoTotal, traducir("Lo que tienes hoy"), "#15201a", true);
      tile(13, 2, traducir("Gasto promedio por día"), K.promedioDiario, traducir("En el periodo"), "#15201a", true);
      tile(13, 5, traducir("Ahorro del periodo"), traducir(K.ahorroPct == null ? "Sin ingresos" : pct(K.ahorroPct)), traducir("Del total de ingresos"), K.ahorroPct != null && K.ahorroPct < 0 ? ROJO : VERDE, false);
      tile(13, 8, traducir("Movimientos"), K.movimientos, traducir("Registros del periodo"), "#15201a", false);
      tile(13, 11, traducir("Mayor gasto"), K.mayorGasto ? K.mayorGasto.monto : "-", K.mayorGasto ? K.mayorGasto.descripcion : "", ROJO, !!K.mayorGasto);

      function seccion(fila, texto) { d.mergeCells(fila, 2, fila, 12); var c = d.getCell(fila, 2); c.value = texto; c.font = { bold: true, size: 13, color: { argb: argb(VERDE_OSC) } }; c.border = { bottom: { style: "medium", color: { argb: argb(VERDE) } } }; d.getRow(fila).height = 22; }
      function imagen(url, fila, col, ancho, alto) { var id = wb.addImage({ base64: url, extension: "png" }); d.addImage(id, { tl: { col: col, row: fila - 1 }, ext: { width: ancho, height: alto } }); }
      seccion(17, traducir("A dónde se fue tu dinero"));
      imagen(G.dona, 18, 1.05, 760, 321);          // ~16 filas
      seccion(35, traducir("Ingresos y gastos, " + inf.serieTitulo));
      imagen(G.serie, 36, 1.05, 760, 287);
      seccion(51, traducir("En qué día de la semana gastas más"));
      imagen(G.semana, 52, 1.05, 760, 220);
      pie(d, 65, 12);
      for (var f = 17; f <= 64; f++) if (![17, 35, 51].includes(f)) d.getRow(f).height = 20;

      // ---- Hoja 2: Transacciones ----
      var tx = wb.addWorksheet(traducir("Transacciones"), { views: [{ state: "frozen", ySplit: 3, showGridLines: false }], properties: { tabColor: { argb: argb("#2a7de1") } } });
      tx.mergeCells("A1:J1"); tx.getCell("A1").value = traducir("Transacciones · " + inf.persona.nombre + " · " + inf.todos.length + " movimientos (todo el historial)"); tx.getCell("A1").font = { bold: true, size: 14, color: { argb: argb(VERDE_OSC) } }; tx.getRow(1).height = 26;
      encabezado(tx, 3, [traducir("Fecha"), traducir("Hora"), traducir("Tipo"), traducir("Descripción"), traducir("Categoría"), traducir("Valor"), traducir("Cuenta"), traducir("Estado"), traducir("Etiquetas"), traducir("Nota")]);
      tx.columns = [{ width: 13 }, { width: 13 }, { width: 11 }, { width: 34 }, { width: 22 }, { width: 16 }, { width: 18 }, { width: 11 }, { width: 18 }, { width: 34 }];
      inf.todos.forEach(function (m, i) {
        var r = tx.getRow(4 + i);
        r.values = [utc(m.fecha), horaTxt(m.fecha), traducir(m.tipo === "ingreso" ? "Ingreso" : "Gasto"), m.descripcion, m.categoria, (m.tipo === "ingreso" ? 1 : -1) * m.monto, m.cuenta, traducir(m.estado === "pendiente" ? "Pendiente" : "Pagado"), (m.etiquetas || []).map(function (e) { return "#" + e; }).join(" "), m.nota || ""];
        r.getCell(1).numFmt = formatoFecha; r.getCell(6).numFmt = MON;
        r.getCell(6).font = { bold: true, color: { argb: argb(m.tipo === "ingreso" ? VERDE_OSC : ROJO) } };
        r.getCell(3).font = { bold: true, color: { argb: argb(m.tipo === "ingreso" ? VERDE_OSC : ROJO) } };
        for (var c = 1; c <= 10; c++) { r.getCell(c).border = bordes; if (i % 2) r.getCell(c).fill = rell("#f6f9f7"); }
      });
      var ult = 3 + inf.todos.length, tr = tx.getRow(ult + 1);
      tr.getCell(5).value = traducir("Balance total"); tr.getCell(5).font = { bold: true }; tr.getCell(5).alignment = { horizontal: "right" };
      tr.getCell(6).value = { formula: "SUM(F4:F" + ult + ")", result: inf.todos.reduce(function (s, m) { return s + (m.tipo === "ingreso" ? m.monto : -m.monto); }, 0) };
      tr.getCell(6).numFmt = MON; tr.getCell(6).font = { bold: true, size: 12 };
      for (var c = 5; c <= 6; c++) { tr.getCell(c).fill = rell("#e8f0eb"); tr.getCell(c).border = bordes; }
      if (inf.todos.length) tx.autoFilter = { from: "A3", to: "J" + ult };
      pie(tx, ult + 3, 10);

      // ---- Hoja 3: Por categoría ----
      var ca = wb.addWorksheet(traducir("Por categoría"), { views: [{ showGridLines: false }], properties: { tabColor: { argb: argb("#e67e22") } } });
      ca.columns = [{ width: 30 }, { width: 14 }, { width: 18 }, { width: 14 }];
      ca.mergeCells("A1:D1"); ca.getCell("A1").value = traducir("Gastos por categoría · " + inf.periodoNombre); ca.getCell("A1").font = { bold: true, size: 14, color: { argb: argb(VERDE_OSC) } }; ca.getRow(1).height = 26;
      encabezado(ca, 3, [traducir("Categoría"), traducir("Movimientos"), traducir("Total gastado"), traducir("% del gasto")]);
      inf.categorias.forEach(function (c, i) {
        var r = ca.getRow(4 + i); r.values = [c.nombre, c.cantidad, c.total, c.pct / 100];
        r.getCell(3).numFmt = MON; r.getCell(4).numFmt = "0.0%"; r.getCell(2).alignment = { horizontal: "center" };
        for (var k = 1; k <= 4; k++) r.getCell(k).border = bordes;
      });
      var fc = 3 + inf.categorias.length;
      if (inf.categorias.length) {
        ca.getRow(fc + 1).values = [traducir("Total"), { formula: "SUM(B4:B" + fc + ")", result: inf.categorias.reduce(function (s, c) { return s + c.cantidad; }, 0) }, { formula: "SUM(C4:C" + fc + ")", result: K.gastos }, 1];
        ca.getRow(fc + 1).eachCell(function (c) { c.font = { bold: true }; c.fill = rell("#e8f0eb"); c.border = bordes; });
        ca.getCell(fc + 1, 3).numFmt = MON; ca.getCell(fc + 1, 4).numFmt = "0.0%"; ca.getCell(fc + 1, 2).alignment = { horizontal: "center" };
        ca.addConditionalFormatting({ ref: "D4:D" + fc, rules: [{ type: "dataBar", priority: 1, cfvo: [{ type: "num", value: 0 }, { type: "num", value: 1 }], color: { argb: argb("#2ee06f") }, gradient: false }] });
      } else { ca.getCell("A4").value = traducir("Sin gastos en este periodo."); }
      pie(ca, fc + 4, 4);

      // ---- Hoja 4: Evolución ----
      var ev = wb.addWorksheet(traducir("Evolución"), { views: [{ showGridLines: false }], properties: { tabColor: { argb: argb("#8e44ad") } } });
      ev.columns = [{ width: 22 }, { width: 18 }, { width: 18 }, { width: 18 }];
      ev.mergeCells("A1:D1"); ev.getCell("A1").value = traducir("Ingresos y gastos por periodo"); ev.getCell("A1").font = { bold: true, size: 14, color: { argb: argb(VERDE_OSC) } }; ev.getRow(1).height = 26;
      encabezado(ev, 3, [traducir("Periodo"), traducir("Ingresos"), traducir("Gastos"), traducir("Balance")]);
      inf.serie.forEach(function (s, i) {
        var r = ev.getRow(4 + i); r.values = [s.etiqueta, s.ingresos, s.gastos, { formula: "B" + (4 + i) + "-C" + (4 + i), result: s.ingresos - s.gastos }];
        for (var k = 2; k <= 4; k++) r.getCell(k).numFmt = MON;
        for (k = 1; k <= 4; k++) r.getCell(k).border = bordes;
      });
      var ie = ev.addImage ? wb.addImage({ base64: G.serie, extension: "png" }) : null;
      ev.addImage(ie, { tl: { col: 0.1, row: 5 + inf.serie.length }, ext: { width: 640, height: 242 } });
      pie(ev, 6 + inf.serie.length + 14, 4);

      // ---- Hoja 5: Cuentas y límites ----
      var cu = wb.addWorksheet(traducir("Cuentas y límites"), { views: [{ showGridLines: false }], properties: { tabColor: { argb: argb("#16a085") } } });
      cu.columns = [{ width: 30 }, { width: 16 }, { width: 18 }, { width: 18 }, { width: 14 }, { width: 14 }];
      cu.mergeCells("A1:F1"); cu.getCell("A1").value = traducir("Cuentas, presupuestos y límites"); cu.getCell("A1").font = { bold: true, size: 14, color: { argb: argb(VERDE_OSC) } }; cu.getRow(1).height = 26;
      encabezado(cu, 3, [traducir("Cuenta"), traducir("Tipo"), traducir("Saldo actual")]);
      inf.cuentas.forEach(function (c, i) { var r = cu.getRow(4 + i); r.values = [c.nombre, c.tipo, c.saldo]; r.getCell(3).numFmt = MON; for (var k = 1; k <= 3; k++) r.getCell(k).border = bordes; });
      var fcu = 4 + inf.cuentas.length;
      cu.getRow(fcu).values = [traducir("Total"), "", { formula: "SUM(C4:C" + (fcu - 1) + ")", result: K.saldoTotal }]; cu.getRow(fcu).eachCell(function (c) { c.font = { bold: true }; c.fill = rell("#e8f0eb"); c.border = bordes; }); cu.getCell(fcu, 3).numFmt = MON;
      var fp = fcu + 3;
      cu.getCell(fp - 1, 1).value = traducir("Presupuestos y límites"); cu.getCell(fp - 1, 1).font = { bold: true, size: 12, color: { argb: argb(VERDE_OSC) } };
      encabezado(cu, fp, [traducir("Nombre"), traducir("Periodo"), traducir("Límite"), traducir("Gastado"), traducir("Usado"), traducir("Estado")]);
      inf.presupuestos.forEach(function (p, i) {
        var u = p.limite > 0 ? p.gastado / p.limite : 0, r = cu.getRow(fp + 1 + i);
        r.values = [p.nombre, p.ciclo, p.limite, p.gastado, u, traducir(u > 1 ? "Te pasaste" : u >= 0.8 ? "Cuidado" : "Va bien")];
        r.getCell(3).numFmt = MON; r.getCell(4).numFmt = MON; r.getCell(5).numFmt = "0%";
        r.getCell(6).font = { bold: true, color: { argb: argb(u > 1 ? ROJO : u >= 0.8 ? "#c87814" : VERDE_OSC) } };
        for (var k = 1; k <= 6; k++) r.getCell(k).border = bordes;
      });
      if (!inf.presupuestos.length) cu.getCell(fp + 1, 1).value = traducir("Aún no tienes presupuestos ni límites.");
      pie(cu, fp + inf.presupuestos.length + 4, 6);

      // ---- Deudas ----
      if (inf.deudas && inf.deudas.lista.length) {
        var de = wb.addWorksheet(traducir("Deudas"), { views: [{ showGridLines: false }], properties: { tabColor: { argb: argb("#c0392b") } } });
        de.columns = [{ width: 26 }, { width: 12 }, { width: 28 }, { width: 14 }, { width: 14 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 14 }];
        de.mergeCells("A1:I1"); de.getCell("A1").value = traducir("Deudas y préstamos · " + inf.persona.nombre); de.getCell("A1").font = { bold: true, size: 14, color: { argb: argb(VERDE_OSC) } }; de.getRow(1).height = 26;
        encabezado(de, 3, [traducir("Quién"), traducir("Tipo"), traducir("Para qué"), traducir("Fecha"), traducir("Vence"), traducir("Total"), traducir("Abonado"), traducir("Falta"), traducir("Estado")]);
        inf.deudas.lista.forEach(function (d, i) {
          var r = de.getRow(4 + i);
          r.values = [d.persona, traducir(d.tipo === "debo" ? "Yo debo" : "Me deben"), d.concepto, utc(new Date(d.fecha + "T00:00:00")), d.vence ? utc(new Date(d.vence + "T00:00:00")) : "", d.total, d.abonado, { formula: "F" + (4 + i) + "-G" + (4 + i), result: d.falta }, traducir(d.estado === "pagada" ? "Pagada" : d.estado === "vencida" ? "Vencida" : "Pendiente")];
          r.getCell(4).numFmt = formatoFecha; r.getCell(5).numFmt = formatoFecha; [6, 7, 8].forEach(function (k) { r.getCell(k).numFmt = MON; });
          r.getCell(9).font = { bold: true, color: { argb: argb(d.estado === "vencida" ? ROJO : d.estado === "pagada" ? VERDE_OSC : "#3c5044") } };
          r.getCell(2).font = { bold: true, color: { argb: argb(d.tipo === "debo" ? ROJO : VERDE_OSC) } };
          for (var k = 1; k <= 9; k++) r.getCell(k).border = bordes;
        });
        var fd = 4 + inf.deudas.lista.length + 1;
        de.getCell(fd, 5).value = traducir("Yo debo"); de.getCell(fd, 8).value = inf.deudas.debo; de.getCell(fd, 8).numFmt = MON;
        de.getCell(fd + 1, 5).value = traducir("Me deben"); de.getCell(fd + 1, 8).value = inf.deudas.meDeben; de.getCell(fd + 1, 8).numFmt = MON;
        [fd, fd + 1].forEach(function (f) { de.getCell(f, 5).font = { bold: true }; de.getCell(f, 8).font = { bold: true }; });
        pie(de, fd + 4, 9);
      }

      // ---- Metas y vencimientos ----
      if (inf.metas.length || inf.documentos.length) {
        var me = wb.addWorksheet(traducir("Metas y vencimientos"), { views: [{ showGridLines: false }], properties: { tabColor: { argb: argb("#f1c40f") } } });
        me.columns = [{ width: 32 }, { width: 18 }, { width: 18 }, { width: 14 }, { width: 26 }];
        me.mergeCells("A1:E1"); me.getCell("A1").value = traducir("Metas de ahorro y vencimientos de papeles"); me.getCell("A1").font = { bold: true, size: 14, color: { argb: argb(VERDE_OSC) } }; me.getRow(1).height = 26;
        var fm = 3;
        if (inf.metas.length) {
          encabezado(me, fm, [traducir("Meta"), traducir("Ahorrado"), traducir("Objetivo"), traducir("Avance"), traducir("Lo que falta")]);
          inf.metas.forEach(function (m, i) {
            var r = me.getRow(fm + 1 + i), av = m.objetivo > 0 ? Math.min(1, m.ahorrado / m.objetivo) : 0;
            r.values = [m.nombre, m.ahorrado, m.objetivo, av, Math.max(0, m.objetivo - m.ahorrado)];
            r.getCell(2).numFmt = MON; r.getCell(3).numFmt = MON; r.getCell(4).numFmt = "0%"; r.getCell(5).numFmt = MON;
            for (var k = 1; k <= 5; k++) r.getCell(k).border = bordes;
          });
          me.addConditionalFormatting({ ref: "D" + (fm + 1) + ":D" + (fm + inf.metas.length), rules: [{ type: "dataBar", priority: 2, cfvo: [{ type: "num", value: 0 }, { type: "num", value: 1 }], color: { argb: argb("#2ee06f") }, gradient: false }] });
          fm += inf.metas.length + 3;
        }
        if (inf.documentos.length) {
          me.getCell(fm - 1, 1).value = traducir("Vencimientos de papeles"); me.getCell(fm - 1, 1).font = { bold: true, size: 12, color: { argb: argb(VERDE_OSC) } };
          encabezado(me, fm, [traducir("Documento"), traducir("Vence"), traducir("Estado"), traducir("Costo"), ""]);
          inf.documentos.forEach(function (d, i) {
            var r = me.getRow(fm + 1 + i); r.values = [d.nombre, utc(new Date(d.vence + "T00:00:00")), d.texto, d.costo || "", ""];
            r.getCell(2).numFmt = formatoFecha; r.getCell(4).numFmt = MON;
            r.getCell(3).font = { bold: true, color: { argb: argb(d.estado === "vencido" ? ROJO : d.estado === "pronto" ? "#c87814" : VERDE_OSC) } };
            for (var k = 1; k <= 4; k++) r.getCell(k).border = bordes;
          });
          fm += inf.documentos.length + 1;
        }
        pie(me, fm + 2, 5);
      }

      // ---- Hoja 6: Conductor (solo si el modo conductor está activo) ----
      if (inf.conductor) {
        var C = inf.conductor, co = wb.addWorksheet(traducir("Mi trabajo"), { views: [{ showGridLines: false }], properties: { tabColor: { argb: argb("#d35400") } } });
        co.columns = [{ width: 52 }, { width: 18 }, { width: 14 }];
        co.mergeCells("A1:C1"); co.getCell("A1").value = traducir("Mi trabajo como conductor" + (C.vehiculo ? " · " + C.vehiculo : "") + " · " + inf.periodoNombre); co.getCell("A1").font = { bold: true, size: 14, color: { argb: argb(VERDE_OSC) } }; co.getRow(1).height = 26;
        encabezado(co, 3, [traducir("Concepto"), traducir("Valor"), ""]);
        [[traducir("Ganado"), C.ingresos], [traducir("Gastos de operación (gasolina, tinto, peajes, arreglos)"), C.operacion], [traducir("Papeles y cuotas (SOAT, seguro, cuota)"), C.fijos], [traducir("Ganancia después de gastos de operación"), C.netoOperativo], [traducir("Ganancia neta, después de todo"), C.neto], [traducir("Viajes"), C.viajes], [traducir("Ganancia por viaje"), C.porViaje == null ? "-" : C.porViaje]].forEach(function (f, i) {
          var r = co.getRow(4 + i); r.values = f; if (i !== 5) r.getCell(2).numFmt = MON; for (var k = 1; k <= 2; k++) r.getCell(k).border = bordes;
          if (i === 3 || i === 4) r.eachCell(function (c) { c.font = { bold: true }; c.fill = rell("#e8f0eb"); });
        });
        var fpl = 13; encabezado(co, fpl, [traducir("Plataforma"), traducir("Ganado"), traducir("Viajes")]);
        C.plataformas.forEach(function (p, i) { var r = co.getRow(fpl + 1 + i); r.values = [p.nombre, p.total, p.viajes]; r.getCell(2).numFmt = MON; for (var k = 1; k <= 3; k++) r.getCell(k).border = bordes; });
        pie(co, fpl + C.plataformas.length + 3, 3);
      }

      // ---- Guía ----
      var gu = wb.addWorksheet(traducir("Guía"), { views: [{ showGridLines: false }], properties: { tabColor: { argb: argb("#7f8c8d") } } });
      gu.columns = [{ width: 30 }, { width: 100 }];
      gu.mergeCells("A1:B1"); gu.getCell("A1").value = traducir("Guía: cómo leer este informe"); gu.getCell("A1").font = { bold: true, size: 14, color: { argb: argb(VERDE_OSC) } }; gu.getRow(1).height = 26;
      var fg = 3;
      function bloque(titulo, filas) {
        encabezado(gu, fg, [titulo, traducir("Qué significa")]); fg++;
        filas.forEach(function (f) { var r = gu.getRow(fg); r.values = f.map(traducir); r.getCell(1).font = { bold: true }; r.getCell(2).alignment = { wrapText: true, vertical: "middle" }; r.getCell(1).alignment = { vertical: "middle" }; r.height = 22; for (var k = 1; k <= 2; k++) r.getCell(k).border = bordes; fg++; });
        fg += 1;
      }
      bloque(traducir("Cifra"), GUIA);
      bloque(traducir("Hoja"), VARIAS);
      bloque(traducir("Sobre estos datos"), [[traducir("De dónde salen"), traducir("Todo sale de lo que registraste en NOVA. Si algo falta, es porque no se anotó.")], [traducir("Periodo del informe"), traducir("Las cifras y los gráficos son del periodo " + inf.periodoNombre + ". La hoja Transacciones trae todo el historial.")], [traducir("Gráficos"), traducir("Los gráficos van como imágenes para que se vean igual en cualquier programa de Excel.")], [traducir("Autoría"), traducir("NOVA fue creada por OPITA-DIGITAL. Todos los derechos reservados.")]]);
      pie(gu, fg + 1, 2);

      wb.eachSheet(function (h) { if (h !== d && h !== po) h.pageSetup = { orientation: h === tx ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 }; });
      return wb.xlsx.writeBuffer().then(function (buf) {
        return { bytes: new Uint8Array(buf), nombre: "NOVA-informe-" + archivoSeguro(inf.periodoNombreArchivo || inf.periodoNombre) + ".xlsx", tipo: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
      });
    });
  }

  var api = { pdf: generarPDF, excel: generarExcel, cop: cop, corto: corto, estadoFinancieroMensual: estadoFinancieroMensual };
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.NovaInformes = api;
})(typeof window !== "undefined" ? window : this);
