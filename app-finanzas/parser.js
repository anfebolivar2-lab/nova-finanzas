// Convierte frases como "gasté 20 mil en almuerzo" en un movimiento.
// Funciona en el navegador (window.NovaParser) y en Node (require) para las pruebas.
(function (raiz) {
  "use strict";

  var CATEGORIAS = [
    { nombre: "Comida", tipo: "gasto", icono: "comida",
      palabras: ["almuerzo", "desayuno", "cena", "comida", "restaurante", "café", "cafe", "tinto", "mercado", "domicilio", "rappi", "pan", "empanada", "pizza", "hamburguesa", "onces", "frutas"] },
    { nombre: "Transporte", tipo: "gasto", icono: "transporte",
      palabras: ["uber", "didi", "taxi", "bus", "buseta", "transmilenio", "metro", "pasaje", "gasolina", "parqueadero", "peaje", "moto", "indriver"] },
    { nombre: "Hogar", tipo: "gasto", icono: "hogar",
      palabras: ["arriendo", "luz", "agua", "gas", "servicios", "internet", "aseo", "administración", "administracion"] },
    { nombre: "Suscripciones", tipo: "gasto", icono: "suscripciones",
      palabras: ["netflix", "spotify", "disney", "youtube", "prime", "suscripción", "suscripcion", "plan", "celular", "datos", "icloud"] },
    { nombre: "Entretenimiento", tipo: "gasto", icono: "entretenimiento",
      palabras: ["cine", "fiesta", "cerveza", "trago", "rumba", "concierto", "juego", "partido", "bar"] },
    { nombre: "Salud", tipo: "gasto", icono: "salud",
      palabras: ["droguería", "drogueria", "medicina", "médico", "medico", "cita", "eps", "farmacia", "gimnasio", "gym"] },
    { nombre: "Compras", tipo: "gasto", icono: "compras",
      palabras: ["ropa", "zapatos", "tenis", "camisa", "regalo", "audífonos", "audifonos", "celular nuevo", "tienda", "compra"] },
    { nombre: "Educación", tipo: "gasto", icono: "educacion",
      palabras: ["matrícula", "matricula", "universidad", "curso", "libro", "fotocopias", "semestre", "colegio"] },
    { nombre: "Otros gastos", tipo: "gasto", icono: "otro", palabras: [] },
    { nombre: "Salario", tipo: "ingreso", icono: "ingreso",
      palabras: ["salario", "sueldo", "nómina", "nomina", "quincena", "prima"] },
    { nombre: "Otros ingresos", tipo: "ingreso", icono: "ingreso", palabras: [] }
  ];

  var PALABRAS_INGRESO = ["me pagaron", "me pagan", "me consignaron", "me transfirieron", "me dieron", "me regalaron",
    "recibí", "recibi", "ingreso", "gané", "gane", "vendí", "vendi", "cobré", "cobre", "salario", "sueldo",
    "nómina", "nomina", "quincena", "prima", "me llegó", "me llego"];

  // Las palabras compartidas ya están en el vocabulario español.
  var PALABRAS_CATEGORIA = {
    "Comida": ["lunch", "dinner", "breakfast", "groceries", "restaurant", "coffee", "burger",
      "almoço", "jantar", "café da manhã", "lanche", "déjeuner", "dîner", "petit-déjeuner", "courses"],
    "Transporte": ["fuel", "gasoline", "parking", "toll", "subway",
      "ônibus", "estacionamento", "pedágio", "essence", "carburant", "péage"],
    "Hogar": ["rent", "electricity", "water", "cleaning", "aluguel", "condomínio", "loyer", "électricité", "eau", "charges"],
    "Suscripciones": ["subscription", "phone plan", "assinatura", "plano de celular", "abonnement", "forfait"],
    "Entretenimiento": ["movie", "cinema", "party", "beer", "concert", "game", "festa", "cerveja", "show", "jogo", "fête", "bière", "jeu"],
    "Salud": ["pharmacy", "doctor", "medicine", "dentist", "remédio", "academia", "dentista", "pharmacie", "médecin", "médicament", "dentiste"],
    "Compras": ["clothes", "shoes", "gift", "shopping", "shirt", "sapato", "presente", "compras", "vêtements", "chaussures", "cadeau", "achats"],
    "Educación": ["tuition", "course", "book", "school", "university", "mensalidade", "livro", "escola", "faculdade", "scolarité", "cours", "livre", "école", "université"],
    "Salario": ["salary", "paycheck", "payroll", "salaire", "paie"]
  };
  var OTROS_INGRESOS = ["got paid", "i was paid", "received", "earned", "income", "sold", "bonus", "refund",
    "me pagaram", "ganhei", "renda", "j'ai reçu", "on m'a payé", "gagné", "vendu", "revenu"];
  var VERBOS_GASTO = ["spent", "paid", "bought", "gastei", "paguei", "comprei", "dépensé", "payé", "acheté"];
  var DIAS = [
    { dias: 2, palabras: ["the day before yesterday", "anteontem", "avant-hier"] },
    { dias: 1, palabras: ["yesterday", "ontem", "hier"] },
    { dias: 0, palabras: ["today", "hoje", "aujourd'hui"] }
  ];

  var MULTIPLICADORES = {
    "mil": 1e3, "lucas": 1e3, "lukas": 1e3, "luca": 1e3, "luka": 1e3, "k": 1e3,
    "millón": 1e6, "millon": 1e6, "millones": 1e6, "palo": 1e6, "palos": 1e6, "m": 1e6
  };
  var OTROS_MULTIPLICADORES = { thousand: 1e3, mille: 1e3, million: 1e6, millions: 1e6, "milhão": 1e6, "milhões": 1e6 };
  var SUFIJOS_MONTO = Object.keys(MULTIPLICADORES).concat(Object.keys(OTROS_MULTIPLICADORES))
    .sort(function (a, b) { return b.length - a.length; }).join("|");

  function sinTildes(s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  // Lee un número escrito como 20.000, 20,000, 1,5 o 1.5 (decimal solo con 1-2 cifras finales).
  function leerNumero(txt) {
    var t = txt.replace(/\s/g, "");
    if (/^\d{1,3}(,\d{3})+\.\d{1,2}$/.test(t)) return Number(t.replace(/,/g, ""));
    if (/^\d{1,3}([.,]\d{3})+$/.test(t)) return Number(t.replace(/[.,]/g, ""));
    if (/^\d+[.,]\d{1,2}$/.test(t)) return Number(t.replace(",", "."));
    return Number(t.replace(/[.,]/g, ""));
  }

  function buscarMonto(texto) {
    var re = new RegExp("(?:(?<![\\p{L}\\d])r\\$|\\$)?\\s*(\\d{1,3}(?:[ \\u00a0\\u202f]+\\d{3})+(?!\\d)(?:[.,]\\d{1,2}(?!\\d))?|\\d[\\d.,]*)\\s*(" +
      SUFIJOS_MONTO + ")?\\b", "giu");
    var m, mejor = null;
    while ((m = re.exec(texto)) !== null) {
      var n = leerNumero(m[1]);
      if (!isFinite(n) || n <= 0) continue;
      var sufijo = (m[2] || "").toLowerCase();
      var otroFormato = Boolean(OTROS_MULTIPLICADORES[sufijo]) || /\s|,\d{3}\./.test(m[1]);
      var mult = MULTIPLICADORES[sufijo] || OTROS_MULTIPLICADORES[sufijo] || 1;
      // "2 millones 500 mil" → suma las partes consecutivas
      var valor = Math.round(n * mult), exacto = n * mult;   // exacto conserva los centavos (para dólares, euros…)
      if (!isFinite(exacto)) continue;
      if (mejor && texto.slice(mejor.fin, m.index).replace(/\s+/g, " ").length <= 2 && mejor.mult > mult) {
        if (!isFinite(mejor.exacto + exacto)) continue;
        mejor = { valor: mejor.valor + valor, exacto: mejor.exacto + exacto, ini: mejor.ini, fin: re.lastIndex, mult: mult,
          otroFormato: mejor.otroFormato || otroFormato };
      } else if (!mejor) {
        mejor = { valor: valor, exacto: exacto, ini: m.index, fin: re.lastIndex, mult: mult, otroFormato: otroFormato };
      }
    }
    return mejor;
  }

  function contiene(texto, palabra) {
    var p = sinTildes(palabra.toLowerCase());
    return new RegExp("[^a-z0-9]" + p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[^a-z0-9]").test(texto);
  }

  function interpretar(texto, ahora) {
    var completo = String(texto || "").trim();
    if (!completo) return { ok: false, error: "Escribe qué gastaste o recibiste." };
    // Etiquetas: "#trabajo #viaje" se guardan aparte y no cuentan para el resto.
    var etiquetas = [];
    var original = completo.replace(/#([\p{L}\d_-]{1,30})/gu, function (_, e) {
      e = e.toLowerCase();
      if (etiquetas.indexOf(e) < 0) etiquetas.push(e);
      return " ";
    }).trim();
    if (!original) return { ok: false, error: "No encontré el valor. Prueba con \"gasté 20 mil en almuerzo\"." };
    ahora = ahora ? new Date(ahora) : new Date();

    var monto = buscarMonto(original);
    if (!monto) return { ok: false, error: "No encontré el valor. Prueba con \"gasté 20 mil en almuerzo\"." };

    var textoNormalizado = " " + sinTildes(original.toLowerCase()).replace(/’/g, "'").replace(/\s+/g, " ") + " ";
    function coincide(palabras) {
      return palabras.some(function (p) { return contiene(textoNormalizado, p); });
    }

    var ingresoNuevo = coincide(OTROS_INGRESOS) || coincide(PALABRAS_CATEGORIA.Salario);
    var tipo = coincide(PALABRAS_INGRESO) || ingresoNuevo ? "ingreso" : "gasto";

    var categoriaNueva = CATEGORIAS.find(function (c) {
      return c.tipo === tipo && coincide(PALABRAS_CATEGORIA[c.nombre] || []);
    });
    var categoria = CATEGORIAS.find(function (c) { return c.tipo === tipo && coincide(c.palabras); }) || categoriaNueva;
    if (!categoria) categoria = CATEGORIAS.find(function (c) { return c.tipo === tipo && !c.palabras.length; });

    var fecha = new Date(ahora);
    var diaNuevo = DIAS.find(function (d) { return coincide(d.palabras); });
    if (contiene(textoNormalizado, "anteayer")) fecha.setDate(fecha.getDate() - 2);
    else if (contiene(textoNormalizado, "ayer")) fecha.setDate(fecha.getDate() - 1);
    else if (diaNuevo && !contiene(textoNormalizado, "hoy")) fecha.setDate(fecha.getDate() - diaNuevo.dias);

    // Las frases con vocabulario o formatos nuevos conservan la escritura del usuario.
    var conservarDescripcion = categoriaNueva || ingresoNuevo || diaNuevo || monto.otroFormato || coincide(VERBOS_GASTO);
    var sinMonto = [original.slice(0, monto.ini).trimEnd(), original.slice(monto.fin).trimStart()]
      .filter(Boolean).join(" ");

    // Descripción: el texto sin el monto, sin la moneda ni las palabras de relleno.
    var desc = sinMonto
      .replace(/(?<![\p{L}\d])(d[oó]lares|d[oó]lar|euros?|reales?|soles|usd|eur|us\$|u\$s|r\$|mxn|cad|brl|gbp)(?![\p{L}\d])/giu, " ")
      .replace(/[€£$]/g, " ");
    if (conservarDescripcion) {
      desc = desc.replace(/(?<![\p{L}\d])(pesos|cop)(?![\p{L}\d])/giu, " ").trim();
    } else {
      desc = desc.replace(/\s+/g, " ")
        .replace(/(?<![\p{L}\d])(gast[eé]|pagu[eé]|compr[eé]|me pagaron|me consignaron|me transfirieron|me dieron|recib[ií]|anteayer|ayer|hoy|pesos|por|de|del|en|un|una|el|la|los|las|y)(?![\p{L}\d])/giu, " ")
        .replace(/\s+/g, " ").trim() || categoria.nombre;
      desc = desc.charAt(0).toUpperCase() + desc.slice(1);
    }

    var centavos = monto.exacto * 100;
    return { ok: true, tipo: tipo, monto: monto.valor, montoExacto: isFinite(centavos) ? Math.round(centavos) / 100 : monto.exacto, categoria: categoria.nombre, icono: categoria.icono,
             descripcion: desc, fecha: fecha.toISOString(), etiquetas: etiquetas };
  }

  var api = { interpretar: interpretar, CATEGORIAS: CATEGORIAS };
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.NovaParser = api;
})(typeof window !== "undefined" ? window : this);
