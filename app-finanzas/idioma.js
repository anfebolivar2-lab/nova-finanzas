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
  function escapar(texto) { return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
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
        var longitudFija = partes.reduce(function (total, parte, i) { return total + (i % 2 === 0 ? parte.length : 0); }, 0);
        grupo.set(clave, { regex: new RegExp("^" + patron + "$"), indices: indices, longitudFija: longitudFija });
      }
      porPrefijo.set(prefijo, grupo);
    });
    // Si comparten prefijo, la plantilla con más texto fijo tiene prioridad.
    porPrefijo.forEach(function (grupo, prefijo) {
      porPrefijo.set(prefijo, new Map(Array.from(grupo).sort(function (a, b) { return b[1].longitudFija - a[1].longitudFija; })));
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
  var categoriasCanonicas = new Set([
    "Comida", "Transporte", "Hogar", "Suscripciones", "Entretenimiento", "Salud",
    "Compras", "Educación", "Otros gastos", "Salario", "Otros ingresos", "Mercado",
    "Servicios", "Ropa", "Gasolina", "Cuidado personal", "Mascotas", "Regalos",
    "Viajes", "Deudas", "Freelance", "Bonos", "Inversiones", "Arriendo recibido"
  ]);
  function nombreCategoria(nombre, idioma) {
    return categoriasCanonicas.has(nombre) ? t(nombre, idioma) : nombre;
  }
  function traducirTexto(texto, idioma) {
    idioma = idioma || actual;
    var dic = diccionarios.get(idioma);
    if (!dic || idioma === "es") return texto;
    if (dic[texto]) return dic[texto];
    var grupos = plantillas.get(idioma);
    if (!grupos) return texto;
    var primero = indice(texto), prefijos = primero ? [primero, ""] : [""];
    var mejor, captura;
    for (var i = 0; i < prefijos.length; i++) {
      var grupo = grupos.get(prefijos[i]);
      if (!grupo) continue;
      for (var entrada of grupo) {
        if (mejor && entrada[1].longitudFija <= mejor[1].longitudFija) break;
        var m = entrada[1].regex.exec(texto);
        if (!m) continue;
        mejor = entrada;
        captura = m;
        break;
      }
    }
    if (!mejor) return texto;
    var valores = Object.create(null);
    mejor[1].indices.forEach(function (n, j) { valores[n] = captura[j + 1]; });
    return t(mejor[0], idioma, valores);
  }

  // La app inicializa el observador antes de cargar datos. Las vistas que renderizan
  // datos solo traducen texto dinámico cuando se marca su origen como interfaz.
  function observar(doc, opciones) {
    opciones = opciones || {};
    var win = doc.defaultView, raizDom = doc.body, pendientes = new Set(), turno = null;
    var originales = new WeakMap();
    var atributos = ["placeholder", "aria-label", "title", "alt", "value"];
    var excluir = "[data-no-traducir], script, style, [contenteditable]";
    function aplicar(nodo, attr, valor, editable, contexto) {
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
      var clave = contexto ? limpio + " [" + contexto + "]" : limpio;
      var traduccion = traducirTexto(clave);
      var nuevo = original.replace(limpio, function () { return traduccion === clave ? limpio : traduccion; });
      if (!datos) { datos = Object.create(null); originales.set(nodo, datos); }
      datos[attr] = { original: original, pintado: nuevo };
      if (valor === nuevo) return;
      if (attr === "texto") nodo.data = nuevo;
      else nodo.setAttribute(attr, nuevo);
    }
    function visitar(nodo, inicial) {
      var elemento = nodo.nodeType === 3 ? nodo.parentElement : nodo;
      if (!elemento || elemento.nodeType !== 1 || elemento.closest(excluir)) return;
      var editable = inicial || !opciones.protegerDinamicos || !!elemento.closest("[data-traducir], #toast, #aviso-version, #rapido-mensaje, .mensaje, .aviso-config-texto");
      if (nodo.nodeType === 3) {
        if (!elemento.closest("textarea, input")) aplicar(nodo, "texto", nodo.data, editable, elemento.getAttribute("data-idioma-contexto"));
        return;
      }
      var atributosEditables = editable || nodo.getAttribute("data-traducir-atributos") !== null;
      atributos.forEach(function (attr) {
        if (attr === "value" && !nodo.matches("button, input[type=button], input[type=submit], input[type=reset]")) return;
        aplicar(nodo, attr, nodo.getAttribute(attr), atributosEditables);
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
    return {
      actualizar: function () { programar(raizDom); },
      traducir: function (nodo) { visitar(nodo, false); },
      desconectar: function () { observador.disconnect(); }
    };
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

  // Inventario compartido por los tres diccionarios de la primera etapa.
  var CLAVES_ETAPA_1 = [
    "¡Bienvenido a NOVA!",
    "Organiza tu plata a tu ritmo. NOVA es gratis, sin anuncios, y tus datos son tuyos.",
    "Anota en segundos",
    "Toca + o escribe «almuerzo 20 mil». También puedes hablar, tomarle una foto al recibo o, en Android, compartir un pantallazo del banco o Nequi.",
    "Atajos de Android",
    "Usa el widget, mantén presionado el ícono de NOVA o activa las teclas rápidas en Configuración.",
    "📍 Inicio → +",
    "Tu inicio",
    "Mira tu balance, lo que te sobró del mes y cuánto es seguro gastar hoy. Toca el ojo para ocultar los valores.",
    "📍 Inicio",
    "Presupuesto y límites",
    "Pon un presupuesto para el periodo y límites por categoría. Mira cuánto llevas y cuánto te queda.",
    "Ahorra a tu ritmo",
    "Crea una meta de ahorro y anota cada aporte. Si quieres gastar menos, prueba el reto de no gastar.",
    "Deudas y préstamos",
    "Lleva la cuenta de lo que debes y lo que te deben. Registra los abonos en la deuda, sin contarlos como ingresos.",
    "📍 Planes → Deudas",
    "Comparte un espacio",
    "Invita por correo a tu pareja o familia. En un espacio compartido pueden ver y anotar movimientos.",
    "📍 Cambiar de espacio",
    "Entiende tus gastos",
    "📍 Análisis",
    "Pregúntale a NOVA IA",
    "Pide ayuda con tus finanzas. Escribe, habla o adjunta una foto para darle más contexto.",
    "📍 NOVA IA",
    "Sin internet también",
    "Sigue anotando. Los movimientos quedan en este dispositivo y se sincronizan cuando vuelve la conexión.",
    "Cuida tus datos",
    "Protege el acceso con un PIN y, en Android compatible, con huella o cara. Haz respaldos y recupera lo que borraste desde la papelera.",
    "📍 Configuración",
    "Tu mes en historias",
    "Al empezar un mes, mira el resumen del anterior si anotaste al menos tres movimientos. Si un saldo te parece raro, usa «¿Cuadra con tu banco?».",
    "📍 Configuración → Ver el resumen del mes pasado",
    "Idioma",
    "Idioma / Language",
    "Español",
    "Inglés",
    "Portugués",
    "Francés",
    "¿Qué puede hacer NOVA? Ver el recorrido",
    "Ver el recorrido de bienvenida",
    "Ver el resumen del mes pasado",
    "Progreso del recorrido",
    "Saltar",
    "Atrás",
    "Siguiente",
    "Continuar",
    "Crear mi cuenta",
    "¡Empezar!",
    "Tus categorías",
    "Elige las que usarás. Siempre puedes cambiarlas después.",
    "Tipo de categoría",
    "Gastos",
    "Ingresos",
    "Mercado",
    "Comida",
    "Hogar",
    "Servicios",
    "Suscripciones",
    "Compras",
    "Entretenimiento",
    "Salud",
    "Educación",
    "Transporte",
    "Gasolina",
    "Cuidado personal",
    "Mascotas",
    "Regalos",
    "Viajes",
    "Deudas",
    "Otros gastos",
    "Salario",
    "Freelance",
    "Bonos",
    "Inversiones",
    "Arriendo recibido",
    "Otros ingresos",
    "Crear nueva",
    "Nombre",
    "Emoji",
    "Agregar categoría",
    "Cancelar",
    "Continuar con {0} →",
    "Escribe un nombre.",
    "Pega un solo emoji.",
    "Ya existe una categoría con ese nombre.",
    "Guardando tus categorías…",
    "Sin internet. Guardaremos las categorías en este dispositivo.",
    "No pudimos guardar tus categorías. Revisa tu conexión y vuelve a intentarlo.",
    "Anota tus gastos escribiendo o hablando. NOVA hace las cuentas.",
    "Correo",
    "Contraseña",
    "Mostrar la contraseña",
    "Ocultar la contraseña",
    "¿Olvidaste tu contraseña?",
    "Entrar",
    "Crear cuenta",
    "o",
    "Continuar con Google",
    "Ya tengo el código del correo",
    "Reenviar el correo de verificación",
    "Crea tu nueva contraseña",
    "Nueva contraseña",
    "Repítela",
    "Guardar contraseña",
    "Escribe el código",
    "Código del correo",
    "Verificar y entrar",
    "Reenviar el código",
    "Volver",
    "Cambiar mi contraseña",
    "Cambiar contraseña y entrar",
    "APK Android",
    "Descarga la versión más nueva de NOVA",
    "¿No se descarga?",
    "Prueba este otro enlace",
    "NOVA baja sola las actualizaciones con wifi. Cuando haya una lista, toca «Actualizar ahora».",
    "🔄 Buscar actualización de NOVA",
    "Ver la demostración sin cuenta",
    "Política de privacidad",
    "NOVA · Creada por",
    "· © 2026. Todos los derechos reservados.",
    "¿No te deja instalarla?",
    "Al abrir el archivo, Android pide permiso: toca",
    "Ajustes",
    "y activa",
    "Permitir de esta fuente",
    ". Vuelve y toca Instalar.",
    "Si dice",
    "«App no instalada»",
    "«conflicto con un paquete»",
    ": desinstala la NOVA anterior (mantén presionado su ícono → Desinstalar) e instala esta. No pierdes nada: tus datos están en tu cuenta.",
    "Si",
    "Play Protect",
    "la bloquea: toca",
    "Más detalles → Instalar de todos modos",
    "Si el navegador dice que el archivo puede ser dañino: toca",
    "Descargar de todos modos",
    "Hay una versión nueva de NOVA",
    "Toca para descargarla. Al abrir el archivo, toca Actualizar.",
    "Cargando…",
    "Escribe tu PIN",
    "Olvidé mi PIN",
    "Usar huella",
    "PIN",
    "Inicio",
    "Planes",
    "NOVA IA",
    "Análisis",
    "Buscar",
    "Secciones",
    "Más",
    "Modo demostración: los datos son de ejemplo y no se guardan.",
    "Cambiar de espacio",
    "Periodo anterior",
    "Periodo siguiente",
    "Ver calendario día por día",
    "Ocultar los valores",
    "Mostrar los valores",
    "Configuración",
    "Balance disponible",
    "Saldo en cuentas",
    "Disponible",
    "Seguro para gastar",
    "Presupuesto",
    "Ahorro",
    "¿Cuadra con tu banco?",
    "Cuadrar con mi banco",
    "Cuadrar el saldo de tus cuentas",
    "Ya lo revisé",
    "⚠ Déficit del periodo",
    "Tus gastos superan tus ingresos",
    "Ocultar por ahora",
    "Mensajes del banco por anotar",
    "Los compartiste con NOVA. Toca para revisarlos y guardarlos.",
    "Préstamos sin registrar",
    "Parece un préstamo. Si alguien te prestó o tú prestaste, anótalo en Deudas: así tu saldo y lo que debes o te deben quedan bien.",
    "Revisar en Deudas",
    "Ir a Deudas",
    "¿Qué gastaste o recibiste?",
    "+ Registrar a mano, con el asistente o chatear",
    "Dictar",
    "Foto del recibo",
    "Seleccionar foto del recibo",
    "gasté 20 mil en almuerzo",
    "Interpretar",
    "Repetir último gasto",
    "Registros comunes",
    "Guardar también como registro común",
    "Guardar",
    "Editar",
    "Movimientos",
    "Ver todo",
    "Solo quien creó el espacio puede cambiar esto.",
    "Gastos de esta semana",
    "Gastos de la semana",
    "💵 Tu próximo pago",
    "💸 Tus deudas",
    "🔮 Proyección del periodo",
    "🚖 Mi jornada de hoy",
    "＋ Ganancia de viaje",
    "＋ Gasto del trabajo",
    "Ganancia de hoy después de gasolina y demás gastos",
    "↗ Ganado",
    "↘ Gastos",
    "Ver mi trabajo",
    "✦ IA",
    "Pídele un plan a NOVA",
    "Pregúntale a NOVA",
    "Chatea con la IA: pregúntale lo que quieras, de tu plata o de cualquier tema.",
    "¿En qué quieres NO gastar?",
    "¿Cuántos días?",
    "Categoría",
    "Empezar reto",
    "Descargar informe",
    "Descargar informe en Excel",
    "Descargar informe en PDF",
    "PDF",
    "XLS",
    "Principal",
    "Todo gratis · sin anuncios",
    "Incluye lo que te sobró antes",
    "Incluye {0} que te sobraron antes",
    "{0} / día · {1} día restante",
    "{0} / día · {1} días restantes",
    "Ya gastaste todo lo del presupuesto en este periodo.",
    "Ya gastaste todo lo que entró en este periodo.",
    "Del presupuesto hasta el {0}",
    "De lo que entró hasta el {0}",
    "Te quedan {0} hasta el {1}",
    "Actualizar",
    "Crear cuenta ({0} s)",
    "Reenviar el correo de verificación ({0} s)",
    "Reenviar el código ({0} s)",
    "Espera {0} segundos antes de pedir otro correo.",
    "Se acabó el cupo de correos de esta hora: el servicio gratis de correos manda muy pocos por hora. Espera un rato (hasta una hora) y vuelve a intentarlo. Si ya habías pedido uno, abre solo el más reciente.",
    "Escribe tu correo y una contraseña de al menos 6 caracteres.",
    "No hay conexión con el servidor. Prueba la demostración.",
    "Creando tu cuenta…",
    "Entrando…",
    "Ese correo ya tiene cuenta. Toca Entrar. Si no recuerdas la contraseña, toca «¿Olvidaste tu contraseña?».",
    "Correo o contraseña incorrectos.",
    "Tu cuenta todavía no está verificada. Toca «Ya tengo el código del correo», o pide un código nuevo con «Reenviar».",
    "Ese correo ya tiene cuenta. Usa Entrar.",
    "Escribe arriba el correo con el que creaste la cuenta.",
    "Abriendo Google…",
    "Entrar con Google todavía no está activado.",
    "No se pudo abrir Google: {0}",
    "No se pudo entrar con Google: {0}",
    "No se pudo reenviar: {0}",
    "No se pudieron cargar tus datos: {0}",
    "Sin internet y todavía no hay datos guardados en este celular. Conéctate una vez para descargarlos.",
    "Te enviamos un correo a {0}. Si trae un código de números, escríbelo aquí. Si trae un botón o enlace, tócalo desde este mismo celular. Revisa también Spam.",
    "Si {0} tiene cuenta, te enviamos un correo. Si trae un código de números, escríbelo aquí y elige tu contraseña nueva; si trae un enlace, tócalo desde este mismo celular. Revisa también Spam.",
    "Ese código no sirve: está mal escrito o ya venció. Usa el del último correo que te llegó, o pide uno nuevo con «Reenviar el código».",
    "Escribe el código completo que te llegó al correo.",
    "Verificando…",
    "Listo, te enviamos un código nuevo. Usa solo el último.",
    "La contraseña debe tener al menos 6 caracteres.",
    "Las dos contraseñas no coinciden.",
    "Cambiando tu contraseña…",
    "La nueva contraseña debe ser distinta de la anterior.",
    "No se pudo completar el inicio de sesión: {0}",
    "El enlace del correo ya se usó o venció (a veces Gmail lo abre antes que tú). Si es de verificar tu cuenta, puede que ya esté verificada: escribe tu correo y contraseña y toca Entrar. Si no entra, pide un correo nuevo y abre solo el último.",
    "Tienes la versión {0} de NOVA.",
    "Tienes la versión {0} de NOVA. Contenido web: {1}.",
    "NOVEDAD",
    "Cerrar",
    "Cerrar resumen",
    "Diapositivas del resumen",
    "Compartan sus gastos y metas",
    "Lleven juntos las cuentas de la casa o una meta de ahorro.",
    "Invita por correo",
    "Crea un espacio e invita a tu pareja o a alguien de tu familia.",
    "Anoten en el mismo lugar",
    "Quienes entren pueden ver y anotar gastos, ingresos y aportes a las metas.",
    "Tú manejas tu espacio",
    "Solo quien lo creó puede administrar el espacio y a sus miembros.",
    "📍 Abre el selector de espacios en Inicio.",
    "Un balance más fácil de cuadrar",
    "En Inicio ves de dónde sale lo que tienes disponible.",
    "Lo que sobró pasa al nuevo mes",
    "El balance cuenta lo que ya tenías en tus cuentas y lo que te sobró. Baja a medida que gastas.",
    "Al empezar un mes, la tarjeta te ayuda a revisar el saldo de tus cuentas.",
    "Préstamos en su lugar",
    "Si algo parece un préstamo, NOVA te avisa que puedes anotarlo en Deudas.",
    "NOVA se actualiza casi sola",
    "Recibe las mejoras con menos pasos.",
    "Descarga por wifi",
    "En Android, NOVA puede descargar la nueva versión cuando tienes wifi.",
    "Instala con un toque",
    "Cuando termine la descarga, toca el aviso para instalarla.",
    "La web se actualiza sola",
    "Si usas NOVA en el navegador, los cambios llegan automáticamente.",
    "Anota sin dar tantas vueltas",
    "Hay varias formas de registrar desde tu teléfono.",
    "Desde la pantalla de inicio",
    "Usa los botones del widget o mantén presionado el ícono de NOVA y elige «Nuevo gasto».",
    "Comparte un pantallazo",
    "Envía a NOVA un comprobante de Nequi o Daviplata para ayudarte a anotar.",
    "Abre y anota donde estés",
    "Abre con huella o cara si tu teléfono lo permite. Anota sin internet y NOVA sincroniza cuando vuelve la conexión.",
    "Más herramientas en NOVA",
    "Elige las que te sirvan para organizar tu plata.",
    "Compara precios y ponte un reto",
    "Busca precios con NOVA IA o prueba el reto de no gastar en una categoría.",
    "Pon NOVA a tu gusto",
    "En Ajustes puedes elegir un color o activar el modo sencillo para ver lo básico con letra más grande.",
    "Haz cuentas antes de decidir",
    "En Calculadoras puedes estimar IVA si trabajas por tu cuenta, revisar aportes y calcular la retención de un CDT.",
    "Al empezar un mes, repasa el anterior en unas pocas pantallas.",
    "Mira cómo te fue",
    "Descubre cuánto gastaste, cuánto te quedó y en qué se te fue más plata.",
    "Celebra lo que mejoró",
    "Compara con otros meses y descubre si lograste un nuevo récord.",
    "Piensa en el mes que empieza",
    "Si hubo un cambio grande en tus gastos, verás una idea para el mes que viene.",
    "📍 Vuelve a verlo cuando quieras en Ajustes.",
    "Aquí llevas tus gastos, tus metas y tus deudas, gratis y sin anuncios.",
    "Anota rápido",
    "Toca el botón + para registrar un gasto. También puedes escribirle a la IA: «almuerzo 20 mil».",
    "Mira cómo vas",
    "En Inicio ves tu balance y cuánto puedes gastar hoy. En Análisis encuentras consejos, calendario y calculadoras.",
    "Metas y deudas",
    "En Planes pones límites, metas de ahorro, deudas y gastos compartidos con amigos.",
    "Tus datos, seguros",
    "En Configuración activas el PIN, haces respaldos y recuperas lo que borraste en la Papelera.",
    "Tu {0} en NOVA",
    "Veamos cómo te fue",
    "En la demostración te mostramos el mes actual. Veamos cómo va.",
    "Tus gastos del mes",
    "Gastaste {0}",
    "Anotaste {0} movimiento.",
    "Anotaste {0} movimientos.",
    "Anotaste {0} movimiento. El día que más gastaste fue el {1} de {2}.",
    "Anotaste {0} movimientos. El día que más gastaste fue el {1} de {2}.",
    "Te quedó plata",
    "¡Te sobraron {0}!",
    "Eso es el {0} de lo que ganaste. ¡Vas súper bien!",
    "Tu balance del mes",
    "Gastaste {0} más de lo que entró",
    "Pasa. Con un pequeño ajuste el mes que viene lo puedes equilibrar.",
    "Tu balance quedó en equilibrio",
    "Entró la misma plata que salió.",
    "Tus gastos quedaron cerca de los de {0}",
    "Gastaste más que en {0}",
    "Gastaste {0} menos que en {1}",
    "¡Gastaste {0} menos que en {1}! 🎉",
    "Gastaste {0} más que en {1}",
    "Cada mes es distinto. Compararlos te ayuda a ver cómo vas.",
    "¡Nuevo récord!",
    "Es el mes en que más plata te sobró en este repaso.",
    "Es el mes en que menos gastaste en este repaso.",
    "Vas estable",
    "Tu balance en los últimos meses",
    "Vas mejorando: {0} meses seguidos ahorrando más",
    "Este mes bajó un poco. El siguiente puede ser mejor",
    "Este mes te quedó más plata",
    "Lo que te quedó cada mes.",
    "En qué gastaste más",
    "Tus principales categorías del mes.",
    "Sin categoría",
    "Lo que puedes mejorar",
    "{0} subió {1}. Podrías ponerle un límite de {2} el mes que viene.",
    "{0} sumó {1} este mes. Podrías ponerle un límite de {2} el mes que viene.",
    "Tus gastos estuvieron bajo control",
    "No hay nada que corregir en tus categorías este mes.",
    "Tú puedes con el mes que viene",
    "¡Sigue así!",
    "Sigue anotando para comparar tus próximos meses.",
    "Cada movimiento que anotas te ayuda a conocer mejor tu plata.",
    "Empezar {0}",
    "Diapositiva {0} de {1}",
    "Aún no hay suficiente para un resumen",
    "📍 Presupuesto en Inicio y Límites de gasto en Planes",
    "📍 Metas en Planes y reto en Inicio",
    "Explora consejos, el calendario, el mapa de calor y las calculadoras, incluida la de IVA para independientes.",
    "Compara precios en Planes",
    "Escribe un producto y busca precios con NOVA IA.",
    "Presupuesto diario",
    "Presupuesto semanal",
    "Presupuesto quincenal",
    "Presupuesto mensual",
    "Sin presupuesto",
    "Toca Editar para definir cuánto quieres gastar.",
    "Te pasaste por {0} en este periodo",
    "APK Android · versión {0}",
    "Descargar la versión nueva ({0})",
    "Descargar la app para Android",
    "Hay versión nueva: toca para descargarla",
    "Hay una versión nueva",
    "¡Tu correo quedó verificado! Bienvenido a NOVA.",
    "✓ Contraseña cambiada",
    "de",
    "3 días",
    "7 días",
    "14 días",
    "30 días",
    "📴 Sin internet: todo sigue funcionando y tus cambios se guardan en el celular.",
    "📴 Sin internet: todo sigue funcionando y tus cambios se guardan en el celular ({0} por enviar).",
    "🔄 1 cambio pendiente. Toca para reintentar.",
    "🔄 {0} cambios pendientes. Toca para reintentar."
  ];

  var api = {
    CLAVES_ETAPA_1: CLAVES_ETAPA_1,
    detectar: detectar, agregar: agregar, t: t, traducirTexto: traducirTexto, observar: observar,
    iniciar: iniciar, elegir: elegir, nombreCategoria: nombreCategoria, alCambiar: function (fn) { listeners.push(fn); },
    traducirNodo: function (nodo) { if (dom) dom.traducir(nodo); },
    actual: function () { return actual; }, locale: function () { return locales[actual]; },
    claves: function (idioma) { return Object.keys(diccionarios.get(idioma) || {}); }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.NovaIdioma = api;
})(typeof window !== "undefined" ? window : globalThis);
