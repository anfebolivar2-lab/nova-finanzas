(function (Idioma) {
  "use strict";
  if (!Idioma) return;
  Idioma.agregar("en", {
    "📷 Tomar foto del recibo": "📷 Take a photo of the receipt",
    "✕ Quitar foto": "✕ Remove photo",
    "Leyendo el recibo…": "Reading the receipt…",
    "Leyendo el recibo… {0}%": "Reading the receipt… {0}%",
    "Preparando el lector de recibos… la primera vez tarda unos segundos.": "Getting the receipt reader ready… This takes a few seconds the first time.",
    "No pude leer el valor; escríbelo tú. La foto sí quedará guardada.": "Couldn’t read the amount. Enter it manually. The photo will still be saved.",
    "Guardado, pero no se pudo subir la foto; agrégala luego desde el movimiento": "Transaction saved. The photo couldn’t be uploaded. Add it later from the transaction.",
    "Programado sin foto. Podrás agregarla cuando se cree el movimiento.": "Scheduled without a photo. You can add it when the transaction is created.",
    "Solo quien lo anotó (o quien creó el espacio) puede cambiarlo.": "Only the person who recorded it or the space owner can change it."
  });
})(typeof window !== "undefined" ? window.NovaIdioma : require("./idioma.js"));
