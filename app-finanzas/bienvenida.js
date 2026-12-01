(function (raiz) {
  "use strict";

  var esNode = typeof module !== "undefined" && module.exports;
  var A = esNode ? require("./analisis.js") : raiz.NovaAnalisis;
  var Idioma = esNode ? require("./idioma.js") : raiz.NovaIdioma;

  var PASOS = [
    { emoji: "👋", titulo: "¡Bienvenido a NOVA!", texto: "Organiza tu plata a tu ritmo. NOVA es gratis, sin anuncios, y tus datos son tuyos." },
    { emoji: "✍️", titulo: "Anota en segundos", texto: "Toca + o escribe «almuerzo 20 mil». También puedes hablar, tomarle una foto al recibo o, en Android, compartir un pantallazo del banco o Nequi.",
      puntos: [["📱", "Atajos de Android", "Usa el widget, mantén presionado el ícono de NOVA o activa las teclas rápidas en Configuración."]], donde: "📍 Inicio → +"},
    { emoji: "🏠", titulo: "Tu inicio", texto: "Mira tu balance, lo que te sobró del mes y cuánto es seguro gastar hoy. Toca el ojo para ocultar los valores.", donde: "📍 Inicio" },
    { emoji: "🎯", titulo: "Presupuesto y límites", texto: "Pon un presupuesto para el periodo y límites por categoría. Mira cuánto llevas y cuánto te queda.", donde: "📍 Presupuesto en Inicio y Límites de gasto en Planes" },
    { emoji: "🐷", titulo: "Ahorra a tu ritmo", texto: "Crea una meta de ahorro y anota cada aporte. Si quieres gastar menos, prueba el reto de no gastar.", donde: "📍 Metas en Planes y reto en Inicio" },
    { emoji: "🤝", titulo: "Deudas y préstamos", texto: "Lleva la cuenta de lo que debes y lo que te deben. Registra los abonos en la deuda, sin contarlos como ingresos.", donde: "📍 Planes → Deudas" },
    { emoji: "👥", titulo: "Comparte un espacio", texto: "Invita por correo a tu pareja o familia. En un espacio compartido pueden ver y anotar movimientos.", donde: "📍 Cambiar de espacio" },
    { emoji: "📊", titulo: "Entiende tus gastos", texto: "Explora consejos, el calendario, el mapa de calor y las calculadoras, incluida la de IVA para independientes.", puntos: [["🛒", "Compara precios en Planes", "Escribe un producto y busca precios con NOVA IA."]], donde: "📍 Análisis" },
    { emoji: "✨", titulo: "Pregúntale a NOVA IA", texto: "Pide ayuda con tus finanzas. Escribe, habla o adjunta una foto para darle más contexto.", donde: "📍 NOVA IA" },
    { emoji: "📴", titulo: "Sin internet también", texto: "Sigue anotando. Los movimientos quedan en este dispositivo y se sincronizan cuando vuelve la conexión." },
    { emoji: "🔐", titulo: "Cuida tus datos", texto: "Protege el acceso con un PIN y, en Android compatible, con huella o cara. Haz respaldos y recupera lo que borraste desde la papelera.", donde: "📍 Configuración" },
    { emoji: "🎉", titulo: "Tu mes en historias", texto: "Al empezar un mes, mira el resumen del anterior si anotaste al menos tres movimientos. Si un saldo te parece raro, usa «¿Cuadra con tu banco?».",
      donde: "📍 Configuración → Ver el resumen del mes pasado" }
  ];

  var catalogo = {
    gasto: [
      ["Mercado", "🛒"], ["Comida", "🍽️"], ["Hogar", "🏠"], ["Servicios", "💡"],
      ["Suscripciones", "📺"], ["Compras", "🛍️"], ["Entretenimiento", "🎬"], ["Salud", "💊"],
      ["Educación", "📚"], ["Transporte", "🚌"], ["Gasolina", "⛽", true],
      ["Cuidado personal", "🧴", true], ["Mascotas", "🐾", true], ["Regalos", "🎁", true],
      ["Viajes", "✈️", true], ["Deudas", "🤝", true], ["Otros gastos", "📦"]
    ],
    ingreso: [
      ["Salario", "💵"], ["Freelance", "💻", true], ["Bonos", "🎉", true],
      ["Inversiones", "📈", true], ["Arriendo recibido", "🔑", true], ["Otros ingresos", "💰"]
    ]
  };

  function categoriasIniciales(idioma) {
    var filas = [];
    Object.keys(catalogo).forEach(function (tipo) {
      catalogo[tipo].forEach(function (c) {
        filas.push({
          nombre: c[0], mostrado: Idioma.t(c[0], idioma), emoji: c[1], tipo: tipo,
          grupo: A.grupoDe({ nombre: c[0], tipo: tipo }),
          obligatoria: c[0] === "Otros gastos" || c[0] === "Otros ingresos", marcada: !c[2]
        });
      });
    });
    return filas;
  }

  function aFilasDeCategorias(seleccion, personalizadas) {
    var elegidas = new Set(seleccion || []);
    var base = categoriasIniciales("es");
    var usadas = new Set(base.map(function (c) { return claveCategoria(c.nombre); }));
    var filas = base.filter(function (c) { return c.obligatoria || elegidas.has(c.nombre); }).map(function (c) {
      return { nombre: c.nombre, tipo: c.tipo, icono: c.emoji, grupo: c.grupo };
    });
    (personalizadas || []).forEach(function (c) {
      if (!c || !["gasto", "ingreso"].includes(c.tipo)) return;
      var nombre = Array.from(String(c.nombre || "").trim()).slice(0, 60).join("");
      var clave = claveCategoria(nombre);
      if (!clave || usadas.has(clave)) return;
      usadas.add(clave);
      filas.push({ nombre: nombre, tipo: c.tipo, icono: A.emojiPegado(c.emoji) || "🏷️", grupo: A.grupoDe({ nombre: nombre, tipo: c.tipo }) });
    });
    return filas;
  }
  function claveCategoria(nombre) {
    return nombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  }

  var api = { PASOS: PASOS, categoriasIniciales: categoriasIniciales, aFilasDeCategorias: aFilasDeCategorias };
  if (esNode) module.exports = api;
  else raiz.NovaBienvenida = api;
})(typeof window !== "undefined" ? window : globalThis);
