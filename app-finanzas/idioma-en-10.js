(function (Idioma) {
  "use strict";
  if (!Idioma) return;
  Idioma.agregar("en", {
    "Revisando tu celular…": "Checking your phone…",
    "Tu celular no tiene huella ni cara registrada. Regístrala en los Ajustes del celular (Seguridad) y vuelve a NOVA.": "Your phone has no fingerprint or face registered. Set one up in your phone’s Settings (Security) and come back to NOVA.",
    "Este celular no tiene lector de huella ni de cara que NOVA pueda usar.": "This phone has no fingerprint or face reader NOVA can use.",
    "El lector del celular no está listo ahora. Inténtalo de nuevo en un momento.": "The phone’s reader isn’t ready right now. Try again in a moment.",
    "Tu celular necesita una actualización de seguridad para usar la huella.": "Your phone needs a security update to use fingerprint unlock.",
    "NOVA no pudo usar la huella de este celular. Revisa que tengas una registrada en los Ajustes del celular.": "NOVA couldn’t use this phone’s fingerprint. Make sure you have one registered in your phone’s Settings.",
    "Demasiados intentos. Usa tu PIN y prueba más tarde.": "Too many attempts. Use your PIN and try again later.",
    "La huella o la cara no están disponibles ahora. Revisa que tengas una registrada en el celular.": "Fingerprint or face isn’t available right now. Make sure you have one registered on your phone.",
    "No se pudo verificar la huella. Inténtalo otra vez.": "Couldn’t verify your fingerprint. Try again."
  });
})(typeof window !== "undefined" ? window.NovaIdioma : require("./idioma.js"));
