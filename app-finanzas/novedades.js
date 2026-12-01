(function (raiz) {
  "use strict";

  // Cada actualización: subir VERSION y agregar una página. Renueva las anteriores
  // cuando haga falta para mantener el recorrido corto y dar prioridad a lo nuevo.
  var api = {
    VERSION: 4,
    PAGINAS: [
      {
        titulo: "Compartan sus gastos y metas",
        texto: "Lleven juntos las cuentas de la casa o una meta de ahorro.",
        puntos: [
          ["💌", "Invita por correo", "Crea un espacio e invita a tu pareja o a alguien de tu familia."],
          ["🤝", "Anoten en el mismo lugar", "Quienes entren pueden ver y anotar gastos, ingresos y aportes a las metas."],
          ["🔑", "Tú manejas tu espacio", "Solo quien lo creó puede administrar el espacio y a sus miembros."]
        ],
        pie: "📍 Abre el selector de espacios en Inicio."
      },
      {
        titulo: "Un balance más fácil de cuadrar",
        texto: "En Inicio ves de dónde sale lo que tienes disponible.",
        puntos: [
          ["💰", "Lo que sobró pasa al nuevo mes", "El balance cuenta lo que ya tenías en tus cuentas y lo que te sobró. Baja a medida que gastas."],
          ["🏦", "¿Cuadra con tu banco?", "Al empezar un mes, la tarjeta te ayuda a revisar el saldo de tus cuentas."],
          ["💡", "Préstamos en su lugar", "Si algo parece un préstamo, NOVA te avisa que puedes anotarlo en Deudas."]
        ]
      },
      {
        titulo: "NOVA se actualiza casi sola",
        texto: "Recibe las mejoras con menos pasos.",
        puntos: [
          ["📶", "Descarga por wifi", "En Android, NOVA puede descargar la nueva versión cuando tienes wifi."],
          ["📲", "Instala con un toque", "Cuando termine la descarga, toca el aviso para instalarla."],
          ["🌐", "La web se actualiza sola", "Si usas NOVA en el navegador, los cambios llegan automáticamente."]
        ]
      },
      {
        titulo: "Anota sin dar tantas vueltas",
        texto: "Hay varias formas de registrar desde tu teléfono.",
        puntos: [
          ["⚡", "Desde la pantalla de inicio", "Usa los botones del widget o mantén presionado el ícono de NOVA y elige «Nuevo gasto»."],
          ["📸", "Comparte un pantallazo", "Envía a NOVA un comprobante de Nequi o Daviplata para ayudarte a anotar."],
          ["🔓", "Abre y anota donde estés", "Abre con huella o cara si tu teléfono lo permite. Anota sin internet y NOVA sincroniza cuando vuelve la conexión."]
        ]
      },
      {
        titulo: "Más herramientas en NOVA",
        texto: "Elige las que te sirvan para organizar tu plata.",
        puntos: [
          ["🛒", "Compara precios y ponte un reto", "Busca precios con NOVA IA o prueba el reto de no gastar en una categoría."],
          ["🎨", "Pon NOVA a tu gusto", "En Ajustes puedes elegir un color o activar el modo sencillo para ver lo básico con letra más grande."],
          ["🧮", "Haz cuentas antes de decidir", "En Calculadoras puedes estimar IVA si trabajas por tu cuenta, revisar aportes y calcular la retención de un CDT."]
        ]
      },
      {
        titulo: "Tu mes en historias",
        texto: "Al empezar un mes, repasa el anterior en unas pocas pantallas.",
        puntos: [
          ["🗓️", "Mira cómo te fue", "Descubre cuánto gastaste, cuánto te quedó y en qué se te fue más plata."],
          ["🏆", "Celebra lo que mejoró", "Compara con otros meses y descubre si lograste un nuevo récord."],
          ["🌱", "Piensa en el mes que empieza", "Si hubo un cambio grande en tus gastos, verás una idea para el mes que viene."]
        ],
        pie: "📍 Vuelve a verlo cuando quieras en Ajustes."
      }
    ]
  };

  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.NovaNovedades = api;
})(typeof window !== "undefined" ? window : this);
