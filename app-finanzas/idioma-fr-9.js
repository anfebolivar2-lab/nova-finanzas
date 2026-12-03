(function (Idioma) {
  "use strict";
  if (!Idioma) return;
  Idioma.agregar("fr", {
    "📷 Tomar foto del recibo": "📷 Photographier le reçu",
    "✕ Quitar foto": "✕ Retirer la photo",
    "Leyendo el recibo…": "Lecture du reçu…",
    "Leyendo el recibo… {0}%": "Lecture du reçu… {0} %",
    "Preparando el lector de recibos… la primera vez tarda unos segundos.": "Préparation du lecteur de reçus… La première utilisation prend quelques secondes.",
    "No pude leer el valor; escríbelo tú. La foto sí quedará guardada.": "Impossible de lire le montant. Saisissez-le manuellement. La photo sera quand même enregistrée.",
    "Guardado, pero no se pudo subir la foto; agrégala luego desde el movimiento": "Opération enregistrée. Impossible d’envoyer la photo. Ajoutez-la plus tard depuis l’opération.",
    "Programado sin foto. Podrás agregarla cuando se cree el movimiento.": "Opération programmée sans photo. Vous pourrez l’ajouter à la création de l’opération.",
    "Solo quien lo anotó (o quien creó el espacio) puede cambiarlo.": "Seule la personne qui a saisi l’opération ou créé l’espace peut la modifier."
  });
})(typeof window !== "undefined" ? window.NovaIdioma : require("./idioma.js"));
