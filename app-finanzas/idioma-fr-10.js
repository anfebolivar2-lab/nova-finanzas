(function (Idioma) {
  "use strict";
  if (!Idioma) return;
  Idioma.agregar("fr", {
    "Revisando tu celular…": "Vérification de votre téléphone…",
    "Tu celular no tiene huella ni cara registrada. Regístrala en los Ajustes del celular (Seguridad) y vuelve a NOVA.": "Votre téléphone n’a ni empreinte ni visage enregistrés. Ajoutez-en un dans les Réglages du téléphone (Sécurité) puis revenez dans NOVA.",
    "Este celular no tiene lector de huella ni de cara que NOVA pueda usar.": "Ce téléphone n’a pas de lecteur d’empreinte ni de visage que NOVA puisse utiliser.",
    "El lector del celular no está listo ahora. Inténtalo de nuevo en un momento.": "Le lecteur du téléphone n’est pas prêt pour le moment. Réessayez dans un instant.",
    "Tu celular necesita una actualización de seguridad para usar la huella.": "Votre téléphone a besoin d’une mise à jour de sécurité pour utiliser l’empreinte.",
    "NOVA no pudo usar la huella de este celular. Revisa que tengas una registrada en los Ajustes del celular.": "NOVA n’a pas pu utiliser l’empreinte de ce téléphone. Vérifiez qu’une empreinte est enregistrée dans les Réglages du téléphone.",
    "Demasiados intentos. Usa tu PIN y prueba más tarde.": "Trop de tentatives. Utilisez votre PIN et réessayez plus tard.",
    "La huella o la cara no están disponibles ahora. Revisa que tengas una registrada en el celular.": "L’empreinte ou le visage ne sont pas disponibles pour le moment. Vérifiez qu’il y en a un d’enregistré sur le téléphone.",
    "No se pudo verificar la huella. Inténtalo otra vez.": "Impossible de vérifier l’empreinte. Réessayez."
  });
})(typeof window !== "undefined" ? window.NovaIdioma : require("./idioma.js"));
