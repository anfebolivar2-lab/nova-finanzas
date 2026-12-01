const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const Idioma = require("./idioma.js");
const Parser = require("./parser.js");
const Bienvenida = require("./bienvenida.js");

const idiomas = ["en", "pt", "fr"];
const nuevos = {};
for (const idioma of idiomas) {
  for (const sufijo of ["", "-2", "-4"]) require("./idioma-" + idioma + sufijo + ".js");
  const ruta = require.resolve("./idioma-" + idioma + "-5.js");
  const NovaIdioma = {
    agregar(codigo, entradas) {
      nuevos[codigo] = entradas;
      Idioma.agregar(codigo, entradas);
    }
  };
  runInNewContext(readFileSync(ruta, "utf8"), { window: { NovaIdioma } });
}

const armar = (clave, valores) => clave.replace(/\{(\d+)\}/g, (_, n) => valores[n]);

const casos = [
  ["¡Guardado! {0} {1}",["almuerzo familiar","$ 20.000"],"Saved! almuerzo familiar $ 20.000","Salvo! almuerzo familiar $ 20.000","Enregistré ! almuerzo familiar $ 20.000"],
  ["¡Guardado! {0} {1} · también quedó en registros comunes",["almuerzo familiar","$ 20.000"],"Saved! almuerzo familiar $ 20.000 · also added to common entries","Salvo! almuerzo familiar $ 20.000 · também adicionado aos registros frequentes","Enregistré ! almuerzo familiar $ 20.000 · également ajouté aux saisies fréquentes"],
  ["No se pudo guardar: {0}",["HTTP 503: connection reset"],"Couldn’t save: HTTP 503: connection reset","Não foi possível salvar: HTTP 503: connection reset","Enregistrement impossible : HTTP 503: connection reset"],
  ["¡Anotado en {0} categorías!",["3"],"Logged in 3 categories!","Registrado em 3 categorias!","Enregistré dans 3 catégories !"],
  ["¿Deshacer el movimiento «{0}»?",["almuerzo $&"],"Undo the transaction «almuerzo $&»?","Desfazer o lançamento «almuerzo $&»?","Annuler l’opération «almuerzo $&» ?"],
  ["{0} movimientos · gastos {1}",["2","$ 83.000"],"2 transactions · expenses $ 83.000","2 lançamentos · despesas $ 83.000","2 opérations · dépenses $ 83.000"],
  ["Ver movimientos con #{0}",["viaje-ana"],"View transactions with #viaje-ana","Ver lançamentos com #viaje-ana","Voir les opérations avec #viaje-ana"],
  ["¿Quitar #{0}? Se quitará de {1} movimientos (los movimientos no se borran).",["viaje-ana","2"],"Remove #viaje-ana? It will be removed from 2 transactions (the transactions will be kept).","Remover #viaje-ana? Ela será retirada de 2 lançamentos (os lançamentos serão mantidos).","Retirer #viaje-ana ? Le tag sera retiré de 2 opérations (les opérations seront conservées)."],
  ["Etiqueta cambiada a #{0}",["café"],"Tag renamed to #café","Etiqueta renomeada para #café","Tag renommé en #café"],
  ["{0} · próxima: {1}",["Cada mes","30 nov."],"Cada mes · next: 30 nov.","Cada mes · próxima data: 30 nov.","Cada mes · prochaine date : 30 nov."],
  ["¿Borrar la programación «{0}»? Los movimientos que ya se registraron no se borran.",["Internet de casa"],"Delete the schedule «Internet de casa»? Previously logged transactions will be kept.","Excluir o agendamento «Internet de casa»? Os lançamentos já registrados serão mantidos.","Supprimer la programmation «Internet de casa» ? Les opérations déjà saisies seront conservées."],
  ["🔁 Se registraron {0} movimiento programado",["1"],"🔁 1 scheduled transaction logged","🔁 1 lançamento programado registrado","🔁 1 opération programmée enregistrée"],
  ["🔁 Se registraron {0} movimientos programados",["3"],"🔁 3 scheduled transactions logged","🔁 3 lançamentos programados registrados","🔁 3 opérations programmées enregistrées"],
  ["¿Borrar la cuenta «{0}»?",["Cuenta de Ana"],"Delete the account «Cuenta de Ana»?","Excluir a conta «Cuenta de Ana»?","Supprimer le compte «Cuenta de Ana» ?"],
  ["No se puede borrar porque tiene {0} movimiento. Si quieres, bórralos antes.",["1"],"It has 1 transaction. Delete it first if you want to delete the account.","A conta tem 1 lançamento. Se quiser excluí-la, primeiro exclua o lançamento.","Le compte contient 1 opération. Supprimez-la d’abord si vous souhaitez supprimer le compte."],
  ["No se puede borrar porque tiene {0} movimientos. Si quieres, bórralos antes.",["2"],"It has 2 transactions. Delete them first if you want to delete the account.","A conta tem 2 lançamentos. Se quiser excluí-la, primeiro exclua os lançamentos.","Le compte contient 2 opérations. Supprimez-les d’abord si vous souhaitez supprimer le compte."],
  ["{0} viaje hoy · {1} por viaje",["1","$ 21.400"],"1 trip today · $ 21.400 per trip","1 viagem hoje · $ 21.400 por viagem","1 trajet aujourd’hui · $ 21.400 par trajet"],
  ["{0} viajes hoy · {1} por viaje",["3","$ 21.400"],"3 trips today · $ 21.400 per trip","3 viagens hoje · $ 21.400 por viagem","3 trajets aujourd’hui · $ 21.400 par trajet"],
  ["Próximo vencimiento: {0} · {1}",["SOAT","30 nov."],"Next due date: SOAT · 30 nov.","Próximo vencimento: SOAT · 30 nov.","Prochaine échéance : SOAT · 30 nov."],
  ["⛔ {0}: se pasó la fecha de pago",["Ana María"],"⛔ Ana María: payment overdue","⛔ Ana María: pagamento em atraso","⛔ Ana María : paiement en retard"],
  ["{0}: vence en {1} días",["Ana María","3"],"Ana María: due in 3 days","Ana María: vence em 3 dias","Ana María : échéance dans 3 jours"],
  ["{0} deudas pendientes",["4"],"4 outstanding debts","4 dívidas pendentes","4 dettes en cours"],
  ["¿Borrar la deuda con «{0}» y todos sus abonos?",["Ana María"],"Delete the debt with «Ana María» and all its payments?","Excluir a dívida com «Ana María» e todos os seus pagamentos?","Supprimer la dette avec «Ana María» et tous ses remboursements ?"],
  ["✓ Abono guardado. Falta {0}",["$ 24.700"],"✓ Payment saved. $ 24.700 remaining","✓ Pagamento salvo. Faltam $ 24.700","✓ Remboursement enregistré. Il reste $ 24.700"],
  ["Es más de lo que falta ({0}).",["$ 1.234"],"That exceeds the remaining balance ($ 1.234).","O valor supera o saldo restante ($ 1.234).","Ce montant dépasse le solde restant ($ 1.234)."],
  ["Recordatorio a las {0}",["7:30 p. m."],"Reminder at 7:30 p. m.","Lembrete às 7:30 p. m.","Rappel à 7:30 p. m."],
  ["Llevas {0} hoy, unas {1} veces tu día normal ({2}).",["$ 50.000","2,3","$ 21.400"],"You’ve spent $ 50.000 today, about 2,3 times your usual daily spend ($ 21.400).","Você gastou $ 50.000 hoje, cerca de 2,3 vezes o habitual por dia ($ 21.400).","Vous avez dépensé $ 50.000 aujourd’hui, soit environ 2,3 fois vos dépenses quotidiennes habituelles ($ 21.400)."],
  ["No se pudo exportar: {0}",["HTTP 503"],"Couldn’t export: HTTP 503","Não foi possível exportar: HTTP 503","Impossible d’exporter : HTTP 503"],
  ["Categoría de la parte {0}",["3"],"Category for part 3","Categoria da parte 3","Catégorie de la part 3"],
  ["Leí la factura: {0}. Revisa y guarda.",["$ 50.000"],"Bill scanned: $ 50.000. Review and save.","Fatura lida: $ 50.000. Confira e salve.","Facture lue : $ 50.000. Vérifiez et enregistrez."],
  ["Pagó {0} · Le toca {1} · Saldo: {2}",["$ 21.400","$ 16.400","+$ 5.000"],"Paid $ 21.400 · Share $ 16.400 · Balance: +$ 5.000","Pagou $ 21.400 · Parte $ 16.400 · Saldo: +$ 5.000","A payé $ 21.400 · Part $ 16.400 · Solde : +$ 5.000"],
  ["{0} le paga {1} a {2}",["Ana","$ 30.000","Luís"],"Ana pays $ 30.000 to Luís","Ana paga $ 30.000 a Luís","Ana verse $ 30.000 à Luís"],
  ["Cuentas de «{0}» · total {1}",["Viaje a París","$ 83.000"],"Expenses for «Viaje a París» · total $ 83.000","Contas de «Viaje a París» · total de $ 83.000","Comptes de «Viaje a París» · total $ 83.000"],
  ["¿Quitar a {0} de «{1}»?",["Ana","Casa"],"Remove Ana from «Casa»?","Remover Ana de «Casa»?","Retirer Ana de «Casa» ?"],
  ["Lo que tienes es justo lo que NOVA tiene anotado en {0}.",["Cuenta de Ana"],"Your balance matches what NOVA recorded in Cuenta de Ana.","Seu saldo confere com o que a NOVA registrou em Cuenta de Ana.","Votre solde correspond à ce que NOVA a enregistré dans Cuenta de Ana."],
  ["{0} ahora tiene {1} (sin tocar tus gastos ni ingresos)",["Cuenta de Ana","$ 83.000"],"Cuenta de Ana now has $ 83.000 (your expenses and income stay the same)","Cuenta de Ana agora tem $ 83.000 (suas despesas e receitas continuam iguais)","Le solde de Cuenta de Ana est maintenant de $ 83.000 (vos dépenses et revenus restent inchangés)"],
  ["{0} mensajes del banco por anotar",["3"],"3 bank messages to log","3 mensagens do banco para registrar","3 messages bancaires à saisir"],
  ["Gastas en promedio {0} al día.",["$ 7.500"],"You spend an average of $ 7.500 per day.","Você gasta em média $ 7.500 por dia.","Vous dépensez en moyenne $ 7.500 par jour."],
  ["Ahorraste el {0} % de tus ingresos. ¡Excelente!",["25"],"You saved 25% of your income. Great job!","Você economizou 25% da sua renda. Excelente!","Vous avez épargné 25 % de vos revenus. Bravo !"],
  ["{0} % de tus gastos va a «{1}».",["35","Mercado de Ana"],"35% of your spending goes to «Mercado de Ana».","35% dos seus gastos vão para «Mercado de Ana».","35 % de vos dépenses vont à «Mercado de Ana»."],
];

test("valida el contenido de los diccionarios de la tanda 47", () => {
  const huecos = (s) => (s.match(/\{\d+\}/g) || []).sort();
  const simbolos = (s) => (s.match(/\p{RGI_Emoji}|\p{Extended_Pictographic}|[›+✓→↗↘↻⇄⇅✦✕$€£¥₱%⋮·«»≈#•−–—×]/gv) || []).sort();
  const comunes = new Set(["Didi", "Uber", "inDrive", "Cabify", "SOAT", "1 USD = {0} {1}"]);
  const iguales = {
    en: new Set(["Gas"]),
    pt: new Set(["abril", "Abril", "agosto", "Agosto", "domingo", "Domingo", "sábado", "Sábado", "mar", "abr", "jun", "jul", "ago", "nov"]),
    fr: new Set()
  };
  for (const idioma of idiomas) {
    assert.deepEqual(Object.keys(nuevos[idioma]), Object.keys(nuevos.en));
    for (const [clave, traduccion] of Object.entries(nuevos[idioma])) {
      const contexto = idioma + " · " + clave;
      assert.ok(traduccion.trim(), contexto);
      assert.deepEqual(huecos(traduccion), huecos(clave), contexto);
      assert.deepEqual(simbolos(traduccion), simbolos(clave), contexto);
      if (!comunes.has(clave) && !iguales[idioma].has(clave)) assert.notEqual(traduccion, clave, contexto);
    }
  }
});

test("traduce las 40 plantillas prioritarias con nombres, montos y fechas intactos", () => {
  assert.equal(casos.length, 40);
  for (const [clave, valores, ...esperados] of casos) {
    for (const [i, idioma] of idiomas.entries()) {
      assert.equal(Idioma.t(clave, idioma, valores), esperados[i], idioma + " · " + clave);
      assert.equal(Idioma.traducirTexto(armar(clave, valores), idioma), esperados[i], idioma + " · " + clave);
    }
  }
});

test("resuelve las demás plantillas con todos los diccionarios cargados", () => {
  const valores = ["Café Ana $&", "$ 1.234", "30 nov.", "3", "Nequi", "12", "COP"];
  for (const idioma of idiomas) {
    for (const [clave, traduccion] of Object.entries(nuevos[idioma])) {
      if (!clave.includes("{0}")) continue;
      assert.equal(Idioma.traducirTexto(armar(clave, valores), idioma), armar(traduccion, valores), idioma + " · " + clave);
    }
  }
});

test("una coincidencia exacta gana al guardado genérico y el sufijo de registros comunes gana por especificidad", () => {
  for (const [i, idioma] of idiomas.entries()) {
    assert.equal(Idioma.traducirTexto("¡Guardado!", idioma), ["Saved!", "Salvo!", "Enregistré !"][i]);
    assert.equal(Idioma.traducirTexto(armar(casos[1][0], casos[1][1]), idioma), casos[1][i + 2]);
    assert.equal(Idioma.traducirTexto("¿Quitar #café?", idioma), ["Remove #café?", "Remover #café?", "Retirer #café ?"][i]);
  }
});

test("localiza solo los nombres canónicos completos y conserva los datos del parser", () => {
  const nombres = new Set(Parser.CATEGORIAS.concat(Bienvenida.categoriasIniciales("es")).map((c) => c.nombre));
  assert.equal(nombres.size, 23);
  for (const [i, idioma] of idiomas.entries()) {
    for (const nombre of nombres) {
      assert.ok(Idioma.claves(idioma).includes(nombre));
      assert.equal(Idioma.nombreCategoria(nombre, idioma), Idioma.t(nombre, idioma));
    }
    assert.equal(Idioma.nombreCategoria("Comida", idioma), ["Dining", "Alimentação", "Restaurants"][i]);
    for (const nombre of ["comida", "Comida ", "Comida de Ana", "Inicio", "Editar", "Ahorro"]) {
      assert.equal(Idioma.nombreCategoria(nombre, idioma), nombre);
    }
    assert.equal(Parser.interpretar("gasté 20 mil en almuerzo").categoria, "Comida");
  }
});

test("traduce nodos de toast, avisos y mensajes nuevos o reutilizados", () => {
  const cuadros = [];
  let notificar;
  function nodo(etiqueta, selectores = []) {
    return {
      nodeType: 1, childNodes: [],
      closest(consulta) {
        if (consulta.split(", ").some((s) => s === etiqueta || selectores.includes(s))) return this;
        return this.parentElement && this.parentElement.closest(consulta);
      },
      append(hijo) {
        hijo.parentNode = hijo.parentElement = this;
        this.childNodes.push(hijo);
        return hijo;
      },
      getAttribute() { return null; },
      matches() { return false; },
      contains(otro) {
        for (let actual = otro; actual; actual = actual.parentNode) if (actual === this) return true;
        return false;
      }
    };
  }
  const texto = (data) => ({ nodeType: 3, data });
  const body = nodo("body");
  const toast = body.append(nodo("div", ["#toast"]));
  const aviso = body.append(nodo("a", ["#aviso-version"]));
  const rapido = body.append(nodo("p", ["#rapido-mensaje"]));
  const mensaje = body.append(nodo("p", [".mensaje"]));
  const dato = toast.append(nodo("strong", ["[data-no-traducir]"]));
  const doc = {
    body,
    defaultView: {
      requestAnimationFrame(fn) { return cuadros.push(fn); },
      MutationObserver: class {
        constructor(fn) { notificar = fn; }
        observe() {}
        disconnect() {}
      }
    }
  };
  Idioma.elegir("en");
  const observador = Idioma.observar(doc, { protegerDinamicos: true });
  const titulo = toast.append(nodo("strong")).append(texto("¡Guardado!"));
  const subtexto = dato.append(texto("Comida"));
  const version = aviso.append(texto("Toca para bajar la versión 2.5."));
  const lectura = rapido.append(texto("Leí tu pantallazo. Revisa y guarda."));
  const error = mensaje.append(texto("No se pudo guardar: HTTP 503"));
  notificar([{ type: "childList", addedNodes: [titulo.parentNode, subtexto, version, lectura, error] }]);
  cuadros.shift()();
  assert.equal(titulo.data, "Saved!");
  assert.equal(subtexto.data, "Comida");
  assert.equal(version.data, "Tap to download version 2.5.");
  assert.equal(lectura.data, "Screenshot read. Review and save.");
  assert.equal(error.data, "Couldn’t save: HTTP 503");
  titulo.data = "¡Cambios guardados!";
  notificar([{ type: "characterData", target: titulo }]);
  cuadros.shift()();
  assert.equal(titulo.data, "Changes saved!");
  Idioma.elegir("fr");
  observador.actualizar();
  cuadros.shift()();
  assert.equal(titulo.data, "Modifications enregistrées !");
  assert.equal(lectura.data, "Capture d’écran lue. Vérifiez et enregistrez.");
  assert.equal(error.data, "Enregistrement impossible : HTTP 503");
  Idioma.elegir("es");
  observador.actualizar();
  cuadros.shift()();
  assert.equal(titulo.data, "¡Cambios guardados!");
  assert.equal(version.data, "Toca para bajar la versión 2.5.");
});

test("traduce 1.000 textos con todos los diccionarios en menos de 80 ms por idioma", (t) => {
  const textos = Array.from({ length: 1000 }, (_, i) => {
    if (i % 5 === 0) return "¡Guardado!";
    if (i % 5 === 1) return "Descripción sin clave " + i;
    const [clave, valores] = casos[i % casos.length];
    return armar(clave, valores);
  });
  for (const idioma of idiomas) {
    textos.forEach((texto) => Idioma.traducirTexto(texto, idioma));
    const inicio = performance.now();
    textos.forEach((texto) => Idioma.traducirTexto(texto, idioma));
    const ms = performance.now() - inicio;
    t.diagnostic(idioma + ": " + ms.toFixed(2) + " ms");
    assert.ok(ms < 80, idioma + " · " + ms.toFixed(2) + " ms");
  }
});
