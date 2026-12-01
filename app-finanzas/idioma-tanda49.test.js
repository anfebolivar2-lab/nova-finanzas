const test = require("node:test");
const assert = require("node:assert/strict");
const Idioma = require("./idioma.js");

const idiomas = ["en", "pt", "fr"];
const clavesNuevas = new Map();
for (const idioma of idiomas) {
  for (const sufijo of ["", "-2", "-4", "-5", "-6"]) {
    require("./idioma-" + idioma + sufijo + ".js");
  }
  const anteriores = new Set(Idioma.claves(idioma));
  require("./idioma-" + idioma + "-7.js");
  clavesNuevas.set(idioma, Idioma.claves(idioma).filter((clave) => !anteriores.has(clave)));
}

// Texto renderizado en español y resultados esperados en EN, PT-BR y FR.
const casos = [
  ["17 en 17 días distintos","17 across 17 different days","17 em 17 dias diferentes","17 sur 17 jours différents"],
  ["A día 1 llevas $ 0; normalmente a esta altura llevas $ 931.451. Vas $ 931.451 por debajo de lo normal.","By day 1, you’ve spent $ 0. You usually spend $ 931.451 by now. You’re $ 931.451 below your usual spending.","Até o dia 1, você gastou $ 0. Normalmente gasta $ 931.451 até aqui. Você está $ 931.451 abaixo do habitual.","Au jour 1, vous avez dépensé $ 0. D’habitude, vous en êtes à $ 931.451. Vous êtes à $ 931.451 sous votre niveau habituel."],
  ["A día 3 llevas $ 931.451; normalmente a esta altura llevas $ 0. Vas $ 931.451 por encima de lo normal.","By day 3, you’ve spent $ 931.451. You usually spend $ 0 by now. You’re $ 931.451 above your usual spending.","Até o dia 3, você gastou $ 931.451. Normalmente gasta $ 0 até aqui. Você está $ 931.451 acima do habitual.","Au jour 3, vous avez dépensé $ 931.451. D’habitude, vous en êtes à $ 0. Vous dépassez votre niveau habituel de $ 931.451."],
  ["A día 3 llevas $ 931.451; normalmente a esta altura llevas $ 931.451. Vas justo en lo normal.","By day 3, you’ve spent $ 931.451. You usually spend $ 931.451 by now. You’re right on track.","Até o dia 3, você gastou $ 931.451. Normalmente gasta $ 931.451 até aqui. Você está dentro do habitual.","Au jour 3, vous avez dépensé $ 931.451. D’habitude, vous en êtes à $ 931.451. Vos dépenses sont au niveau habituel."],
  ["Bajó 100% frente al mes anterior ($ 150.000)","Down 100% from the previous month ($ 150.000)","Caiu 100% em relação ao mês anterior ($ 150.000)","En baisse de 100% par rapport au mois précédent ($ 150.000)"],
  ["Bajó 100% frente al mes anterior ($ 850.000)","Down 100% from the previous month ($ 850.000)","Caiu 100% em relação ao mês anterior ($ 850.000)","En baisse de 100% par rapport au mois précédent ($ 850.000)"],
  ["Bajó 100% frente al mes anterior ($ 900.000)","Down 100% from the previous month ($ 900.000)","Caiu 100% em relação ao mês anterior ($ 900.000)","En baisse de 100% par rapport au mois précédent ($ 900.000)"],
  ["Bajó 100% frente al mes anterior","Down 100% from the previous month","Caiu 100% em relação ao mês anterior","En baisse de 100% par rapport au mois précédent"],
  ["Subió 29% frente al mes anterior ($ 900.000)","Up 29% from the previous month ($ 900.000)","Subiu 29% em relação ao mês anterior ($ 900.000)","En hausse de 29% par rapport au mois précédent ($ 900.000)"],
  ["Subió 29% frente al mes anterior","Up 29% from the previous month","Subiu 29% em relação ao mês anterior","En hausse de 29% par rapport au mois précédent"],
  ["El mes anterior quedó en cero ($ 150.000)","The previous month was at zero ($ 150.000)","O mês anterior ficou em zero ($ 150.000)","Le mois précédent était à zéro ($ 150.000)"],
  ["El mes anterior quedó en cero","The previous month was at zero","O mês anterior ficou em zero","Le mois précédent était à zéro"],
  ["Sin cambio frente al mes anterior","Unchanged from the previous month","Sem alteração em relação ao mês anterior","Stable par rapport au mois précédent"],
  ["Categoría top","Top category","Categoria principal","Catégorie principale"],
  ["Columnas: fecha, descripcion, monto (y tipo, categoria si quieres)","Columns: fecha, descripcion, monto (optionally tipo and categoria)","Colunas: fecha, descripcion, monto (tipo e categoria são opcionais)","Colonnes : fecha, descripcion, monto (tipo et categoria sont facultatives)"],
  ["Con tu saldo de $ 1.200.000 y un gasto promedio de $ 1.875.000 al mes, podrías vivir 0,6 meses sin ingresos.","With a balance of $ 1.200.000 and average spending of $ 1.875.000 per month, you could live 0,6 months without income.","Com um saldo de $ 1.200.000 e um gasto médio de $ 1.875.000 por mês, você poderia viver 0,6 meses sem renda.","Avec un solde de $ 1.200.000 et des dépenses moyennes de $ 1.875.000 par mois, vous pourriez vivre 0,6 mois sans revenus."],
  ["Con tu saldo de $ 1.875.000 y un gasto promedio de $ 1.875.000 al mes, podrías vivir 1 mes sin ingresos.","With a balance of $ 1.875.000 and average spending of $ 1.875.000 per month, you could live 1 month without income.","Com um saldo de $ 1.875.000 e um gasto médio de $ 1.875.000 por mês, você poderia viver 1 mês sem renda.","Avec un solde de $ 1.875.000 et des dépenses moyennes de $ 1.875.000 par mois, vous pourriez vivre 1 mois sans revenus."],
  ["Del 22 en adelante · $ 700.000 · 9 %","From day 22 onward · $ 700.000 · 9 %","Do dia 22 em diante · $ 700.000 · 9 %","À partir du 22 · $ 700.000 · 9 %"],
  ["Deudas frente a ingresos","Debt vs. income","Dívidas em relação à renda","Dettes par rapport aux revenus"],
  ["Día que más gastas","Highest-spending day","Dia de maior gasto","Jour où vous dépensez le plus"],
  ["Días 1 al 7 · $ 3.600.000 · 48 %","Days 1 to 7 · $ 3.600.000 · 48 %","Dias 1 a 7 · $ 3.600.000 · 48 %","Du 1 au 7 · $ 3.600.000 · 48 %"],
  ["Días 15 al 21 · $ 500.000 · 7 %","Days 15 to 21 · $ 500.000 · 7 %","Dias 15 a 21 · $ 500.000 · 7 %","Du 15 au 21 · $ 500.000 · 7 %"],
  ["Días 8 al 14 · $ 2.700.000 · 36 %","Days 8 to 14 · $ 2.700.000 · 36 %","Dias 8 a 14 · $ 2.700.000 · 36 %","Du 8 au 14 · $ 2.700.000 · 36 %"],
  ["Días 8 al 14 · •••• · 36 %","Days 8 to 14 · •••• · 36 %","Dias 8 a 14 · •••• · 36 %","Du 8 au 14 · •••• · 36 %"],
  ["Dólar hoy (TRM): $3.495,77","Today’s USD rate (TRM): $3.495,77","Dólar hoje (TRM): $3.495,77","Cours du dollar aujourd’hui (TRM) : $3.495,77"],
  ["Entró","Money in","Entradas","Entrées"],
  ["Entró $ 0 · Salió $ 0 · Neto $ 0","Money in $ 0 · Money out $ 0 · Net $ 0","Entradas $ 0 · Saídas $ 0 · Líquido $ 0","Entrées $ 0 · Sorties $ 0 · Net $ 0"],
  ["Entró $ 0 · Salió $ 150.000 · Neto -$ 150.000","Money in $ 0 · Money out $ 150.000 · Net -$ 150.000","Entradas $ 0 · Saídas $ 150.000 · Líquido -$ 150.000","Entrées $ 0 · Sorties $ 150.000 · Net -$ 150.000"],
  ["Entró $ 0 · Salió $ 250.000 · Neto -$ 250.000","Money in $ 0 · Money out $ 250.000 · Net -$ 250.000","Entradas $ 0 · Saídas $ 250.000 · Líquido -$ 250.000","Entrées $ 0 · Sorties $ 250.000 · Net -$ 250.000"],
  ["Entró $ 0 · Salió $ 850.000 · Neto -$ 850.000","Money in $ 0 · Money out $ 850.000 · Net -$ 850.000","Entradas $ 0 · Saídas $ 850.000 · Líquido -$ 850.000","Entrées $ 0 · Sorties $ 850.000 · Net -$ 850.000"],
  ["Entró $ 2.400.000 · Salió $ 900.000 · Neto $ 1.500.000","Money in $ 2.400.000 · Money out $ 900.000 · Net $ 1.500.000","Entradas $ 2.400.000 · Saídas $ 900.000 · Líquido $ 1.500.000","Entrées $ 2.400.000 · Sorties $ 900.000 · Net $ 1.500.000"],
  ["Gastos","Expenses","Despesas","Dépenses"],
  ["Gastos $ 0","Expenses $ 0","Despesas $ 0","Dépenses $ 0"],
  ["Igual o por debajo del promedio","At or below average","Na média ou abaixo","Dans la moyenne ou en dessous"],
  ["Hasta un 15 % por encima del promedio","Up to 15 % above average","Até 15 % acima da média","Jusqu’à 15 % au-dessus de la moyenne"],
  ["Más de un 15 % por encima del promedio","More than 15 % above average","Mais de 15 % acima da média","Plus de 15 % au-dessus de la moyenne"],
  ["Ingresos","Income","Receitas","Revenus"],
  ["Ingresos $ 0","Income $ 0","Receitas $ 0","Revenus $ 0"],
  ["Ingresos $ 0 · Gastos $ 0","Income $ 0 · Expenses $ 0","Receitas $ 0 · Despesas $ 0","Revenus $ 0 · Dépenses $ 0"],
  ["Ingresos $ 2.000.000 · Gastos $ 2.100.000","Income $ 2.000.000 · Expenses $ 2.100.000","Receitas $ 2.000.000 · Despesas $ 2.100.000","Revenus $ 2.000.000 · Dépenses $ 2.100.000"],
  ["Ingresos $ 2.100.000 · Gastos $ 1.850.000","Income $ 2.100.000 · Expenses $ 1.850.000","Receitas $ 2.100.000 · Despesas $ 1.850.000","Revenus $ 2.100.000 · Dépenses $ 1.850.000"],
  ["Ingresos $ 2.200.000 · Gastos $ 1.650.000","Income $ 2.200.000 · Expenses $ 1.650.000","Receitas $ 2.200.000 · Despesas $ 1.650.000","Revenus $ 2.200.000 · Dépenses $ 1.650.000"],
  ["Ingresos $ 2.400.000 · Gastos $ 1.900.000","Income $ 2.400.000 · Expenses $ 1.900.000","Receitas $ 2.400.000 · Despesas $ 1.900.000","Revenus $ 2.400.000 · Dépenses $ 1.900.000"],
  ["Gastos $ 1.900.000 · Ingresos $ 2.400.000","Expenses $ 1.900.000 · Income $ 2.400.000","Despesas $ 1.900.000 · Receitas $ 2.400.000","Dépenses $ 1.900.000 · Revenus $ 2.400.000"],
  ["Lo que más pesó","Top spending categories","Categorias com mais gastos","Principales catégories de dépenses"],
  ["Lo que más te ayuda","What would help most","O que mais pode ajudar","Ce qui vous aiderait le plus"],
  ["Lo que más te ayudaría: armar un fondo de emergencia de 3 meses de gastos.","What would help most: build an emergency fund covering 3 months of expenses.","O que mais ajudaria: criar uma reserva de emergência para 3 meses de despesas.","Ce qui vous aiderait le plus : constituer une réserve d’urgence couvrant 3 mois de dépenses."],
  ["Lo que más te ayudaría: gastar un poco menos de lo que ingresa.","What would help most: spend a little less than you earn.","O que mais ajudaria: gastar um pouco menos do que você ganha.","Ce qui vous aiderait le plus : dépenser un peu moins que ce que vous gagnez."],
  ["Lo que más te ayudaría: bajar tus deudas.","What would help most: reduce your debts.","O que mais ajudaria: reduzir suas dívidas.","Ce qui vous aiderait le plus : réduire vos dettes."],
  ["Los aportes comparten el menor de los dos topes. Escribe tu tarifa marginal para estimar el ahorro. Estatuto Tributario, arts. 126-1 y 126-4.","Contributions share the lower of the two limits. Enter your marginal tax rate to estimate your savings. Colombian Tax Statute, arts. 126-1 and 126-4.","As contribuições compartilham o menor dos dois limites. Informe sua alíquota marginal para estimar a economia. Estatuto Tributário colombiano, arts. 126-1 e 126-4.","Le plus bas des deux plafonds s’applique à l’ensemble des versements. Saisissez votre taux marginal d’imposition pour estimer l’économie. Code fiscal colombien, art. 126-1 et 126-4."],
  ["Los expertos recomiendan tener al menos 3 a 6 meses de colchón.","Experts recommend a cash buffer of at least 3 to 6 months.","Especialistas recomendam uma reserva de pelo menos 3 a 6 meses.","Les experts recommandent une réserve d’au moins 3 à 6 mois."],
  ["Mejor y peor mes","Best and worst months","Melhor e pior mês","Meilleur et pire mois"],
  ["Meta de 3 meses · $ 5.400.000","3-month goal · $ 5.400.000","Objetivo de 3 meses · $ 5.400.000","Objectif de 3 mois · $ 5.400.000"],
  ["Meta de 6 meses · $ 10.800.000","6-month goal · $ 10.800.000","Objetivo de 6 meses · $ 10.800.000","Objectif de 6 mois · $ 10.800.000"],
  ["Neto de esta semana $ 0","Net this week $ 0","Saldo líquido desta semana $ 0","Solde net de la semaine $ 0"],
  ["No tienes deudas pendientes. ¡Bien!","You have no outstanding debts. Well done!","Você não tem dívidas pendentes. Muito bem!","Vous n’avez aucune dette en cours. Bravo !"],
  ["Promedio de gasto diario","Average daily spending","Gasto médio diário","Dépenses quotidiennes moyennes"],
  ["Salió","Money out","Saídas","Sorties"],
  ["Tu mayor gasto","Your biggest expense","Sua maior despesa","Votre plus grosse dépense"],
  ["Tu mejor mes","Your best month","Seu melhor mês","Votre meilleur mois"],
  ["Tu mejor mes fue octubre 2026 ($ 550.000) y el más apretado agosto 2026 (-$ 100.000).","Your best month was octubre 2026 ($ 550.000) and your tightest was agosto 2026 (-$ 100.000).","Seu melhor mês foi octubre 2026 ($ 550.000) e o mais apertado foi agosto 2026 (-$ 100.000).","Votre meilleur mois était octubre 2026 ($ 550.000) et le plus difficile était agosto 2026 (-$ 100.000)."],
  ["Tu saldo cubre 0.7 meses de gastos. La meta es 3 o más.","Your balance covers 0.7 months of expenses. The goal is 3 or more.","Seu saldo cobre 0.7 meses de despesas. A meta é 3 ou mais.","Votre solde couvre 0.7 mois de dépenses. L’objectif est d’au moins 3 mois."],
  ["Gastas más días 1 al 7 (48 %).","You spend the most on days 1 to 7 (48 %).","Você gasta mais do dia 1 ao dia 7 (48 %).","Vous dépensez le plus du 1 au 7 (48 %)."],
  ["Gastas más días 8 al 14 (36 %).","You spend the most on days 8 to 14 (36 %).","Você gasta mais do dia 8 ao dia 14 (36 %).","Vous dépensez le plus du 8 au 14 (36 %)."],
  ["Gastas más días 15 al 21 (7 %).","You spend the most on days 15 to 21 (7 %).","Você gasta mais do dia 15 ao dia 21 (7 %).","Vous dépensez le plus du 15 au 21 (7 %)."],
  ["Gastas más del 22 en adelante (9 %).","You spend the most from day 22 onward (9 %).","Você gasta mais a partir do dia 22 (9 %).","Vous dépensez le plus à partir du 22 (9 %)."],
  ["vs periodo anterior","vs. previous period","em relação ao período anterior","par rapport à la période précédente"],
  ["«Arriendo» por $ 900.000","“Arriendo” for $ 900.000","«Arriendo» por $ 900.000","« Arriendo » pour $ 900.000"],
  ["«Ingresos» por $ 900.000","“Ingresos” for $ 900.000","«Ingresos» por $ 900.000","« Ingresos » pour $ 900.000"]
];

test("traduce los textos renderizados y conserva valores y encabezados de importación", () => {
  for (const [original, ...esperados] of casos) {
    assert.equal(Idioma.traducirTexto(original, "es"), original);
    idiomas.forEach((idioma, i) => {
      assert.equal(Idioma.traducirTexto(original, idioma), esperados[i], idioma + " · " + original);
    });
  }
});

test("las plantillas nuevas coinciden con sus propias claves al buscar en todos los diccionarios", () => {
  const valores = ["10", "$ 150.000", "octubre 2026", "$ 60.000", "Arriendo"];
  for (const [idioma, claves] of clavesNuevas) {
    assert.deepEqual(claves, clavesNuevas.get("en"));
    for (const clave of claves) {
      const original = Idioma.t(clave, "es", valores);
      assert.equal(Idioma.traducirTexto(original, idioma), Idioma.t(clave, idioma, valores), idioma + " · " + clave);
    }
  }
});

test("traduce 1.000 textos con todos los diccionarios cargados en menos de 80 ms", (t) => {
  const entradas = Array.from({ length: 1000 }, (_, i) =>
    i % 3 === 0 ? "Descripción sin coincidencia " + i : casos[i % casos.length][0]);
  for (const idioma of idiomas) {
    const inicio = performance.now();
    entradas.forEach((texto) => Idioma.traducirTexto(texto, idioma));
    const ms = performance.now() - inicio;
    t.diagnostic(idioma + " · " + ms.toFixed(2) + " ms");
    assert.ok(ms < 80, idioma + " · " + ms.toFixed(2) + " ms");
  }
});

test("traduce tarjetas renderizadas después de iniciar y conserva descripciones", () => {
  const { readFileSync } = require("node:fs");
  const { runInNewContext } = require("node:vm");
  const app = readFileSync(require.resolve("./app.js"), "utf8");
  function funcion(nombre) {
    const inicio = app.indexOf("  function " + nombre + "(");
    assert.ok(inicio >= 0, nombre);
    return app.slice(inicio, app.indexOf("\n  }", inicio) + 4);
  }

  function elemento(tag) {
    const atributos = new Map();
    return {
      nodeType: 1,
      childNodes: [],
      style: {},
      setAttribute(nombre, valor) { atributos.set(nombre, valor); },
      getAttribute(nombre) { return atributos.get(nombre) || (atributos.has(nombre) ? "" : null); },
      addEventListener() {},
      closest(selector) {
        if (selector.split(", ").some((s) => s === tag || atributos.has(s.slice(1, -1)))) return this;
        return this.parentElement && this.parentElement.closest(selector);
      },
      matches() { return false; },
      append(...hijos) {
        for (const hijo of hijos) {
          hijo.parentElement = hijo.parentNode = this;
          this.childNodes.push(hijo);
        }
      },
      set textContent(data) { this.append({ nodeType: 3, data: String(data) }); },
      get textContent() { return this.childNodes.map((hijo) => hijo.nodeType === 3 ? hijo.data : hijo.textContent).join("\n"); }
    };
  }

  const body = elemento("body");
  const document = {
    body,
    createElement: elemento,
    defaultView: {
      MutationObserver: class { observe() {} disconnect() {} }
    }
  };
  const observador = Idioma.observar(document, { protegerDinamicos: true });
  const contexto = {
    document, Idioma, ocultos: false,
    dinero: (n) => "$ " + n,
    num: Number,
    explicarGrafico() {}
  };
  runInNewContext([
    "traducirInterfaz", "formatearInterfaz", "marcarInterfaz", "marcarAtributosInterfaz",
    "el", "filaAnalisis", "barrasAnalisis", "pintarAnioTexto"
  ].map(funcion).join("\n"), contexto);

  try {
    for (const [i, idioma] of idiomas.entries()) {
      Idioma.elegir(idioma);
      const grafico = elemento("article");
      contexto.barrasAnalisis(grafico, [
        { nombre: "Semana 1", etiqueta: "Semana 1", a: 0, b: 0, neto: 0 }
      ], "Entró", "Salió", "Flujo de caja por semana", "Últimas 8 semanas");
      const anual = elemento("article");
      contexto.pintarAnioTexto(anual, {
        movimientos: 17, diasRegistrados: 17, gastos: 900000, ingresos: 0, top: [],
        mayor: { descripcion: "Ingresos", monto: "900000" }
      }, 2026);
      body.append(grafico, anual);
      observador.traducir(grafico);
      observador.traducir(anual);
      for (const [original, ...esperados] of casos.filter(([texto]) =>
        ["Entró", "Salió", "Entró $ 0 · Salió $ 0 · Neto $ 0"].includes(texto))) {
        assert.ok(grafico.textContent.split("\n").includes(esperados[i]), original + " · " + idioma);
      }
      assert.ok(anual.textContent.includes(casos[0][i + 1]));
      const descripcion = ["“Ingresos” for $ 900000", "«Ingresos» por $ 900000", "« Ingresos » pour $ 900000"];
      assert.ok(anual.textContent.split("\n").includes(descripcion[i]), idioma);
    }
  } finally {
    Idioma.elegir("es");
    observador.desconectar();
  }
});
