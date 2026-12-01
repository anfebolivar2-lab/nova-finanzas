const test = require("node:test");
const assert = require("node:assert/strict");
const { interpretar } = require("./parser.js");

const AHORA = "2026-10-29T15:00:00.000Z";
const HOY = "2026-10-29";
const AYER = "2026-10-28";
const ANTEAYER = "2026-10-27";

const frases = {
  EN: [
    ["lunch 20k", 20000, "gasto", "Comida"],
    ["spent 15,000 on groceries yesterday", 15000, "gasto", "Comida", AYER],
    ["got paid 2.5 million salary", 2500000, "ingreso", "Salario"],
    ["I was paid $20,000 today", 20000, "ingreso", "Otros ingresos"],
    ["paid 1,500.50 for parking", 1501, "gasto", "Transporte"],
    ["bought shoes 20 K", 20000, "gasto", "Compras"],
    ["the day before yesterday movie 14k", 14000, "gasto", "Entretenimiento", ANTEAYER],
    ["received my paycheck 2m", 2000000, "ingreso", "Salario"],
    ["earned 6 thousand", 6000, "ingreso", "Otros ingresos"],
    ["income 1.5 million", 1500000, "ingreso", "Otros ingresos"],
    ["sold my old chair 50k", 50000, "ingreso", "Otros ingresos"],
    ["bonus 20 k", 20000, "ingreso", "Otros ingresos"],
    ["refund 25.000", 25000, "ingreso", "Otros ingresos"],
    ["rent 1,5 millions", 1500000, "gasto", "Hogar"],
    ["phone plan 40k", 40000, "gasto", "Suscripciones"],
    ["subscription 22k", 22000, "gasto", "Suscripciones"],
    ["dentist 60 thousand", 60000, "gasto", "Salud"],
    ["tuition 1 500 000", 1500000, "gasto", "Educación"],
    ["payroll 700 thousand", 700000, "ingreso", "Salario"],
    ["bought a cable 8k", 8000, "gasto", "Otros gastos"],
  ],
  PT: [
    ["almoço 20 mil", 20000, "gasto", "Comida"],
    ["paguei 35.000 de gasolina ontem", 35000, "gasto", "Transporte", AYER],
    ["recebi meu salário 2 milhões", 2000000, "ingreso", "Salario"],
    ["me pagaram 1,5 milhão", 1500000, "ingreso", "Otros ingresos"],
    ["ganhei 75 mil hoje", 75000, "ingreso", "Otros ingresos"],
    ["vendi a bicicleta 90 mil anteontem", 90000, "ingreso", "Otros ingresos", ANTEAYER],
    ["renda 130 mil", 130000, "ingreso", "Otros ingresos"],
    ["gastei 18 mil no jantar", 18000, "gasto", "Comida"],
    ["comprei sapato por 50 mil", 50000, "gasto", "Compras"],
    ["café da manhã 12 mil", 12000, "gasto", "Comida"],
    ["ônibus 4 mil", 4000, "gasto", "Transporte"],
    ["aluguel R$900 mil", 900000, "gasto", "Hogar"],
    ["condomínio 200 mil", 200000, "gasto", "Hogar"],
    ["assinatura 15 mil", 15000, "gasto", "Suscripciones"],
    ["plano de celular 30 mil", 30000, "gasto", "Suscripciones"],
    ["cerveja 8 mil", 8000, "gasto", "Entretenimiento"],
    ["farmácia 19 mil", 19000, "gasto", "Salud"],
    ["remédio 17 mil", 17000, "gasto", "Salud"],
    ["mensalidade da faculdade 350 mil", 350000, "gasto", "Educación"],
    ["comprei um cabo 5 mil", 5000, "gasto", "Otros gastos"],
  ],
  FR: [
    ["déjeuner 20 mille", 20000, "gasto", "Comida"],
    ["j'ai payé 45 000 de loyer", 45000, "gasto", "Hogar"],
    ["hier courses 120 000", 120000, "gasto", "Comida", AYER],
    ["avant-hier petit-déjeuner 12 mille", 12000, "gasto", "Comida", ANTEAYER],
    ["aujourd’hui dîner 33 mille", 33000, "gasto", "Comida"],
    ["j'ai reçu mon salaire 1,5 million", 1500000, "ingreso", "Salario"],
    ["on m’a payé 2 millions", 2000000, "ingreso", "Otros ingresos"],
    ["gagné 21 mille", 21000, "ingreso", "Otros ingresos"],
    ["vendu mon vélo 99 mille", 99000, "ingreso", "Otros ingresos"],
    ["revenu 80 mille", 80000, "ingreso", "Otros ingresos"],
    ["paie 750 mille", 750000, "ingreso", "Salario"],
    ["dépensé 30 mille en essence", 30000, "gasto", "Transporte"],
    ["acheté des vêtements pour 50 mille", 50000, "gasto", "Compras"],
    ["péage 18\u202f500", 18500, "gasto", "Transporte"],
    ["électricité 45\u00a0000 €", 45000, "gasto", "Hogar"],
    ["abonnement 40 mille", 40000, "gasto", "Suscripciones"],
    ["fête 35 mille", 35000, "gasto", "Entretenimiento"],
    ["pharmacie 27 mille", 27000, "gasto", "Salud"],
    ["scolarité 1 500 000", 1500000, "gasto", "Educación"],
    ["acheté un câble 5 mille", 5000, "gasto", "Otros gastos"],
  ],
  Mixtas: [
    ["uber 12k #work", 12000, "gasto", "Transporte"],
    ["ontem lunch 20 mille", 20000, "gasto", "Comida", AYER],
    ["gas and parking 20,000", 20000, "gasto", "Hogar"],
    ["cena after the movie 20k", 20000, "gasto", "Comida"],
    ["pan with coffee on the subway 20k", 20000, "gasto", "Comida"],
    ["bar after dinner 20k", 20000, "gasto", "Entretenimiento"],
    ["plan with school discounts 20k", 20000, "gasto", "Suscripciones"],
    ["metro near the restaurant 20k", 20000, "gasto", "Transporte"],
    ["taxi to lunch 20k", 20000, "gasto", "Transporte"],
    ["hoy lunch 20k yesterday", 20000, "gasto", "Comida"],
    ["anteayer lunch 20k today", 20000, "gasto", "Comida", ANTEAYER],
    ["me pagaron 2 milhões 500 mil de sueldo", 2500000, "ingreso", "Salario"],
    ["lunch 20 000 pesos", 20000, "gasto", "Comida"],
    ["lunch 20 000 COP", 20000, "gasto", "Comida"],
    ["USD 15.5 lunch", 16, "gasto", "Comida"],
    ["repayment showcase gasolinería 7000", 7000, "gasto", "Otros gastos"],
  ],
  ES: [
    ["anteayer gasté 20 mil en cena", 20000, "gasto", "Comida", ANTEAYER],
    ["gasolina 20 mil", 20000, "gasto", "Transporte"],
    ["gas 20 mil", 20000, "gasto", "Hogar"],
    ["plan 20 mil", 20000, "gasto", "Suscripciones"],
    ["bar 20 mil", 20000, "gasto", "Entretenimiento"],
    ["farmacia 20 mil", 20000, "gasto", "Salud"],
    ["zapatos 20 mil", 20000, "gasto", "Compras"],
    ["libro 20 mil", 20000, "gasto", "Educación"],
    ["tornillos 20 mil", 20000, "gasto", "Otros gastos"],
    ["me pagaron 2 millones de sueldo", 2000000, "ingreso", "Salario"],
    ["ayer vendí la bicicleta en 20 mil", 20000, "ingreso", "Otros ingresos", AYER],
  ],
};

for (const [idioma, casos] of Object.entries(frases)) {
  for (const [frase, monto, tipo, categoria, dia = HOY] of casos) {
    test(idioma + " · " + frase, () => {
      const resultado = interpretar(frase, AHORA);
      assert.equal(resultado.ok, true, resultado.error);
      assert.deepEqual(
        [resultado.monto, resultado.tipo, resultado.categoria, resultado.fecha.slice(0, 10)],
        [monto, tipo, categoria, dia]
      );
    });
  }
}

test("conserva mayúsculas, tildes, texto y etiquetas", () => {
  const r = interpretar("j’ai payé 45 000 de LOYER #Travail #travail #école", AHORA);
  assert.equal(r.descripcion, "j’ai payé de LOYER");
  assert.deepEqual(r.etiquetas, ["travail", "école"]);
  assert.deepEqual(interpretar("uber 12k #work", AHORA).etiquetas, ["work"]);
  assert.equal(interpretar("almoço R$20 mil", AHORA).descripcion, "almoço");
  assert.equal(interpretar("USD 15.5 lunch", AHORA).descripcion, "lunch");
  assert.equal(interpretar("lunch 20 000 COP", AHORA).descripcion, "lunch");
  assert.equal(interpretar("paid 1,500.50 for parking", AHORA).montoExacto, 1500.5);
});

test("conserva la descripción y las cifras de las frases en español", () => {
  assert.equal(interpretar("ayer pagué 1,50 por el gas", AHORA).descripcion, "Gas");
  assert.equal(interpretar("ayer pagué 1,50 por el gas", AHORA).montoExacto, 1.5);
  assert.equal(interpretar("anteayer 2 millones 500 mil en matrícula", AHORA).descripcion, "Matrícula");
  assert.equal(interpretar("cena 20.000", AHORA).categoria, "Comida");
});

for (const [nombre, entrada] of [
  ["inglés sin monto", "spent on groceries yesterday"],
  ["portugués sin monto", "recebi meu salário"],
  ["francés sin monto", "hier courses"],
  ["nulo", null],
  ["vacío", ""],
  ["símbolos", "€$ !?"],
  ["cero", "lunch 0 thousand"],
  ["número infinito", "salary " + "9".repeat(400)],
  ["multiplicación infinita", "salary " + "9".repeat(306) + " million"],
]) {
  test(nombre, () => assert.equal(interpretar(entrada, AHORA).ok, false));
}
