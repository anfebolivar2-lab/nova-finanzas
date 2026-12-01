const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const Idioma = require("./idioma.js");

const idiomas = ["en", "pt", "fr"];
for (const idioma of idiomas) {
  require("./idioma-" + idioma + ".js");
  require("./idioma-" + idioma + "-2.js");
}
const nuevos = Object.create(null);
for (const idioma of idiomas) {
  const ruta = require.resolve("./idioma-" + idioma + "-4.js");
  const NovaIdioma = { agregar(codigo, entradas) { nuevos[codigo] = entradas; Idioma.agregar(codigo, entradas); } };
  runInNewContext(readFileSync(ruta, "utf8"), { window: { NovaIdioma } });
}

const casos = [
  ["No se pudo enviar «{0}». Revisa el cambio e intenta de nuevo.", ["Pan y café"], "Couldn’t send «Pan y café». Check the change and try again.", "Não foi possível enviar «Pan y café». Confira a alteração e tente de novo.", "Impossible d’envoyer «Pan y café». Vérifiez la modification et réessayez."],
  ["No se pudo enviar «{0}»: {1}. Quedó guardado en este celular.", ["Pan y café", "HTTP 503"], "Couldn’t send «Pan y café»: HTTP 503. It was saved on this phone.", "Não foi possível enviar «Pan y café»: HTTP 503. A alteração ficou salva neste celular.", "Impossible d’envoyer «Pan y café» : HTTP 503. La modification a été enregistrée sur ce téléphone."],
  ["Ver el detalle de {0}", ["Mercado de Ana $&"], "View details for Mercado de Ana $&", "Ver detalhes de Mercado de Ana $&", "Voir les détails de Mercado de Ana $&"],
  ["Acciones de {0}", ["Mercado de Ana $&"], "Actions for Mercado de Ana $&", "Ações de Mercado de Ana $&", "Actions pour Mercado de Ana $&"],
  ["Editar {0}", ["Mercado de Ana $&"], "Edit Mercado de Ana $&", "Editar o item Mercado de Ana $&", "Modifier Mercado de Ana $&"],
  ["Borrar {0}", ["Mercado de Ana $&"], "Delete Mercado de Ana $&", "Excluir Mercado de Ana $&", "Supprimer Mercado de Ana $&"],
  ["Anotó {0}", ["Ana María"], "Logged by Ana María", "Registrado por Ana María", "Saisi par Ana María"],
  ["{0} pago más aquí · {1}", ["1", "$ 1.234"], "1 more payment here · $ 1.234", "1 pagamento a mais aqui · $ 1.234", "1 autre paiement ici · $ 1.234"],
  ["{0} pagos más aquí · {1}", ["3", "$ 1.234"], "3 more payments here · $ 1.234", "3 pagamentos a mais aqui · $ 1.234", "3 autres paiements ici · $ 1.234"],
  ["Empezó un periodo nuevo. NOVA tiene anotado {0} en tus cuentas. Compáralo con lo que dice tu banco: si no es igual, toca «Cuadrar».", ["$ 125.400"], "A new period has started. NOVA shows $ 125.400 in your accounts. Compare that with your bank: if they differ, tap «Reconcile».", "Começou um novo período. A NOVA registrou $ 125.400 nas suas contas. Compare com o saldo do banco: se for diferente, toque em «Conciliar».", "Une nouvelle période commence. NOVA affiche $ 125.400 sur vos comptes. Comparez avec votre banque : si les montants diffèrent, touchez «Rapprocher»."],
  ["Tienes {0} movimientos que parecen préstamos y no están en Deudas (por {1} en total). Registrarlos hace que el saldo y lo que debes o te deben queden bien.", ["2", "$ 35.000"], "You have 2 transactions that look like loans and aren’t listed under Debts ($ 35.000 total). Log them to keep your balance and debts accurate.", "Você tem 2 movimentações que parecem empréstimos e não aparecem em Dívidas (total de $ 35.000). Registre-as para ajustar o saldo e os valores que você deve ou tem a receber.", "Vous avez 2 opérations qui ressemblent à des prêts et ne figurent pas dans Dettes (total de $ 35.000). Enregistrez-les pour tenir à jour votre solde et vos dettes ou créances."],
  ["Gastarías {0}", ["$ 1.234"], "You’d spend $ 1.234", "Você gastaria $ 1.234", "Vous dépenseriez $ 1.234"],
  ["Vas gastando {0} al día. Te sobrarían {1} al terminar.", ["$ 1.234", "$ 2.500"], "You’re spending $ 1.234 per day. You’d have $ 2.500 left at the end.", "Você está gastando $ 1.234 por dia. Sobrariam $ 2.500 no fim.", "Vous dépensez $ 1.234 par jour. Il vous resterait $ 2.500 à la fin."],
  ["Vas gastando {0} al día. Te faltarían {1} para llegar a fin de periodo.", ["$ 1.234", "$ 2.500"], "You’re spending $ 1.234 per day. You’d be $ 2.500 short by the end of the period.", "Você está gastando $ 1.234 por dia. Faltariam $ 2.500 para chegar ao fim do período.", "Vous dépensez $ 1.234 par jour. Il vous manquerait $ 2.500 pour finir la période."],
  ["Vas gastando {0} al día. Quedan {1} días.", ["$ 1.234", "7"], "You’re spending $ 1.234 per day. 7 days left.", "Você está gastando $ 1.234 por dia. Restam 7 dias.", "Vous dépensez $ 1.234 par jour. Il reste 7 jours."],
  ["Gastos por día: {0}", ["Lun $ 1.234, Mar $ 2.500"], "Spending by day: Lun $ 1.234, Mar $ 2.500", "Gastos por dia: Lun $ 1.234, Mar $ 2.500", "Dépenses par jour : Lun $ 1.234, Mar $ 2.500"],
  ["Guardar ahora: {0}", ["almuerzo 20 mil"], "Save now: almuerzo 20 mil", "Salvar agora: almuerzo 20 mil", "Enregistrer maintenant : almuerzo 20 mil"],
  ["{0} al mes", ["$ 1.234"], "$ 1.234 per month", "$ 1.234 por mês", "$ 1.234 par mois"],
  ["{0} al año", ["$ 1.234"], "$ 1.234 per year", "$ 1.234 por ano", "$ 1.234 par an"],
  ["{0} pago que se repite · {1} al año", ["1", "$ 1.234"], "1 recurring payment · $ 1.234 per year", "1 pagamento recorrente · $ 1.234 por ano", "1 paiement récurrent · $ 1.234 par an"],
  ["{0} pagos que se repiten · {1} al año", ["2", "$ 1.234"], "2 recurring payments · $ 1.234 per year", "2 pagamentos recorrentes · $ 1.234 por ano", "2 paiements récurrents · $ 1.234 par an"],
  ["Cada mes · próximo cobro {0}", ["30 nov."], "Monthly · next charge 30 nov.", "Todo mês · próxima cobrança 30 nov.", "Tous les mois · prochain prélèvement le 30 nov."],
  ["▲ subió {0}", ["$ 1.234"], "▲ up $ 1.234", "▲ aumentou $ 1.234", "▲ hausse de $ 1.234"],
  ["{0} cobros", ["4"], "4 charges", "4 cobranças", "4 prélèvements"],
  ["Total estimado: {0} · Comprado: {1}", ["$ 1.234", "$ 2.500"], "Estimated total: $ 1.234 · Purchased: $ 2.500", "Total estimado: $ 1.234 · Comprado até agora: $ 2.500", "Total estimé : $ 1.234 · Achats effectués : $ 2.500"],
  ["Presupuesto: {0}", ["$ 1.234"], "Budget: $ 1.234", "Orçamento: $ 1.234", "Budget : $ 1.234"],
  ["Te pasas por {0}", ["$ 1.234"], "You’re $ 1.234 over budget", "Você ultrapassa o orçamento em $ 1.234", "Vous dépassez le budget de $ 1.234"],
  ["Te quedan {0}", ["$ 1.234"], "You have $ 1.234 left", "Restam $ 1.234", "Il vous reste $ 1.234"],
  ["Te pasaste por {0}", ["$ 1.234"], "You went over by $ 1.234", "Você passou $ 1.234 do limite", "Vous avez dépassé le plafond de $ 1.234"],
  ["¿Quitar «{0}» de la lista?", ["Café de Ana"], "Remove «Café de Ana» from the list?", "Remover «Café de Ana» da lista?", "Retirer «Café de Ana» de la liste ?"],
  ["¿Quitar el recordatorio de «{0}»?", ["Café de Ana"], "Remove the reminder for «Café de Ana»?", "Remover o lembrete de «Café de Ana»?", "Supprimer le rappel pour «Café de Ana» ?"],
  ["Ya la cancelé: {0}", ["Café de Ana"], "I’ve canceled it: Café de Ana", "Já cancelei: Café de Ana", "J’ai résilié : Café de Ana"],
  ["Valor invertido ({0})", ["COP"], "Amount invested (COP)", "Valor aplicado (COP)", "Montant investi (COP)"],
  ["Valor actual ({0})", ["COP"], "Current value (COP)", "Valor de hoje (COP)", "Valeur actuelle (COP)"],
  ["Valor de compra ({0})", ["COP"], "Purchase price (COP)", "Preço de compra (COP)", "Prix d’achat (COP)"],
  ["Invertido {0} · Valor actual {1}", ["$ 1.234", "$ 2.500"], "Invested $ 1.234 · Current value $ 2.500", "Investido $ 1.234 · Valor atual $ 2.500", "Investi $ 1.234 · Valeur actuelle $ 2.500"],
  ["{0} de {1} · te quedan {2}", ["$ 1.234", "$ 2.500", "$ 1.266"], "$ 1.234 of $ 2.500 · $ 1.266 left", "$ 1.234 de $ 2.500 · restam $ 1.266", "$ 1.234 sur $ 2.500 · il reste $ 1.266"],
  ["{0} de {1} · te pasaste por {2}", ["$ 1.234", "$ 2.500", "$ 1.266"], "$ 1.234 of $ 2.500 · $ 1.266 over", "$ 1.234 de $ 2.500 · excedeu em $ 1.266", "$ 1.234 sur $ 2.500 · dépassement de $ 1.266"],
  ["Valor a abonar a {0}", ["Viaje a París"], "Amount to add to Viaje a París", "Valor para adicionar a Viaje a París", "Montant à verser à Viaje a París"],
  ["Abonar a {0}", ["Viaje a París"], "Add to Viaje a París", "Fazer aporte em Viaje a París", "Verser à Viaje a París"]
];
const armar = (clave, valores) => clave.replace(/\{(\d+)\}/g, (_, n) => valores[n]);

test("las traducciones mantienen huecos, emojis y símbolos de interfaz", () => {
  const huecos = (texto) => [...texto.matchAll(/\{\d+\}/g)].map((m) => m[0]).sort();
  const simbolos = (texto) => texto.match(/[\p{Extended_Pictographic}\uFE0F%·→–—×+«»≈$#•−]/gu) || [];
  const sinCambios = new Set(["CDT"]);
  for (const idioma of idiomas) {
    assert.deepEqual(Object.keys(nuevos[idioma]), Object.keys(nuevos.en));
    for (const [clave, traduccion] of Object.entries(nuevos[idioma])) {
      assert.ok(traduccion.trim(), clave + " / " + idioma);
      assert.deepEqual(huecos(traduccion), huecos(clave), clave + " / " + idioma);
      assert.deepEqual(simbolos(traduccion).sort(), simbolos(clave).sort(), clave + " / " + idioma);
      assert.ok(traduccion !== clave || sinCambios.has(clave), clave + " / " + idioma);
    }
  }
});

test("traduce 40 plantillas de interfaz con sus valores intactos", () => {
  assert.equal(casos.length, 40);
  for (const [clave, valores, ...esperados] of casos) {
    const texto = armar(clave, valores);
    idiomas.forEach((idioma, i) => {
      assert.equal(Idioma.t(clave, idioma, valores), esperados[i], clave + " / " + idioma);
      assert.equal(Idioma.traducirTexto(texto, idioma), esperados[i], texto + " / " + idioma);
    });
  }
});

test("elige primero la coincidencia exacta y luego la plantilla con más texto fijo", () => {
  Idioma.agregar("choque", {
    "Aviso {0}": "genérico {0}",
    "{0} listo para descargar": "descarga {0}",
    "Aviso para {0}": "destino {0}",
    "Aviso para Ana listo para descargar": "exacto"
  });
  assert.equal(Idioma.traducirTexto("Aviso para Ana listo para descargar", "choque"), "exacto");
  assert.equal(Idioma.traducirTexto("Aviso para Luis listo para descargar", "choque"), "descarga Aviso para Luis");
  assert.equal(Idioma.traducirTexto("Aviso para Ana", "choque"), "destino Ana");
  assert.equal(Idioma.traducirTexto("Aviso simple", "choque"), "genérico simple");
  assert.equal(Idioma.traducirTexto("Te quedan $ 1.234 hasta el 30 nov.", "en"), "You have $ 1.234 left until 30 nov.");
});

test("traduce 1.000 textos en menos de 80 ms por idioma", (t) => {
  for (const idioma of idiomas) {
    const textos = Array.from({ length: 1000 }, (_, i) => {
      if (i % 5 === 0) return "Presupuesto guardado";
      if (i % 5 === 1) return "Descripción sin coincidencia " + i;
      const [clave, valores] = casos[i % casos.length];
      return armar(clave, valores);
    });
    textos.forEach((texto) => Idioma.traducirTexto(texto, idioma));
    const inicio = performance.now();
    textos.forEach((texto) => Idioma.traducirTexto(texto, idioma));
    const ms = performance.now() - inicio;
    t.diagnostic(idioma + ": " + ms.toFixed(2) + " ms");
    assert.ok(ms < 80, idioma + ": " + ms.toFixed(2) + " ms");
  }
});

test("las demás plantillas también se resuelven con el diccionario completo", () => {
  const valores = ["$ 1.234", "Ana María", "30 nov.", "3", "Nequi", "12", "COP"];
  for (const idioma of idiomas) {
    for (const [clave, traduccion] of Object.entries(nuevos[idioma])) {
      if (!clave.includes("{0}")) continue;
      assert.equal(Idioma.traducirTexto(armar(clave, valores), idioma), armar(traduccion, valores), clave + " / " + idioma);
    }
  }
});
