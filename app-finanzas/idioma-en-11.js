(function (Idioma) {
  "use strict";
  if (!Idioma) return;
  Idioma.agregar("en", {
    "Al encenderla te pediremos crear un PIN, por si la huella o la cara no funcionan.": "When you turn it on, we’ll ask you to create a PIN in case fingerprint or face don’t work.",
    "Crea un PIN de 4 a 6 números por si la huella o la cara no funcionan": "Create a 4 to 6 digit PIN in case fingerprint or face don’t work",
    "¡Listo!": "All set!",
    "Abrirás NOVA con tu huella o tu cara. Si no funcionan, usa tu PIN.": "You’ll open NOVA with your fingerprint or face. If they don’t work, use your PIN.",
    "Tu celular no deja usar la huella ni la cara en apps. NOVA te pedirá el bloqueo de tu celular (PIN, patrón o clave).": "Your phone doesn’t allow fingerprint or face in apps. NOVA will ask for your phone’s lock (PIN, pattern or password).",
    "Revisar huella y cara": "Check fingerprint and face",
    "Probar ahora": "Test now",
    "Pon tu dedo o mira la pantalla…": "Place your finger or look at the screen…",
    "¡Funciona! Tu huella o tu cara abren NOVA.": "It works! Your fingerprint or face opens NOVA.",
    "No se confirmó. Inténtalo otra vez.": "Not confirmed. Try again.",
    "Prueba de NOVA": "NOVA test",
    "Usa tu huella o tu cara.": "Use your fingerprint or face.",
    "Huella: el celular tiene lector.": "Fingerprint: the phone has a reader.",
    "Huella: no se detectó lector.": "Fingerprint: no reader detected.",
    "Cara: el celular tiene reconocimiento facial.": "Face: the phone has face recognition.",
    "Cara: no se detectó reconocimiento facial seguro (algunos celulares lo usan igual).": "Face: no secure face recognition detected (some phones still use it).",
    "Estado para NOVA: lista para usar.": "Status for NOVA: ready to use.",
    "Estado para NOVA: sin ninguna registrada en el celular.": "Status for NOVA: none registered on the phone.",
    "Estado para NOVA: el celular no la trae.": "Status for NOVA: the phone doesn’t have it.",
    "Estado para NOVA: el lector no está listo.": "Status for NOVA: the reader isn’t ready.",
    "Estado para NOVA: falta una actualización de seguridad.": "Status for NOVA: a security update is missing.",
    "Estado para NOVA: no disponible (código {0}).": "Status for NOVA: not available (code {0}).",
    "Todo listo: enciende el interruptor y toca «Probar ahora».": "All set: turn on the switch and tap “Test now”.",
    "Registra tu huella o tu cara en los Ajustes del celular (Seguridad) y vuelve.": "Register your fingerprint or face in your phone’s Settings (Security) and come back.",
    "Para ver el detalle instala la última versión de la app NOVA (descárgala desde Configuración → Buscar actualización).": "To see the details, install the latest version of the NOVA app (get it from Settings → Check for updates)."
  });
})(typeof window !== "undefined" ? window.NovaIdioma : require("./idioma.js"));
