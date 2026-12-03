(function (Idioma) {
  "use strict";
  if (!Idioma) return;
  Idioma.agregar("pt", {
    "📷 Tomar foto del recibo": "📷 Tirar foto do comprovante",
    "✕ Quitar foto": "✕ Remover foto",
    "Leyendo el recibo…": "Lendo o comprovante…",
    "Leyendo el recibo… {0}%": "Lendo o comprovante… {0}%",
    "Preparando el lector de recibos… la primera vez tarda unos segundos.": "Preparando o leitor de comprovantes… Na primeira vez, isso leva alguns segundos.",
    "No pude leer el valor; escríbelo tú. La foto sí quedará guardada.": "Não foi possível ler o valor. Digite-o manualmente. A foto será salva mesmo assim.",
    "Guardado, pero no se pudo subir la foto; agrégala luego desde el movimiento": "Movimentação salva. Não foi possível enviar a foto. Adicione-a depois pela movimentação.",
    "Programado sin foto. Podrás agregarla cuando se cree el movimiento.": "Agendado sem foto. Você poderá adicioná-la quando a movimentação for criada.",
    "Solo quien lo anotó (o quien creó el espacio) puede cambiarlo.": "Somente quem registrou a movimentação ou criou o espaço pode alterá-la."
  });
})(typeof window !== "undefined" ? window.NovaIdioma : require("./idioma.js"));
