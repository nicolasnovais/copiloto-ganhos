import test from 'node:test';
import a from 'node:assert/strict';
import * as L from '../js/logica.js';

const c = { ...L.PADRAO };
const T = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
let i = 0;
const B = (ini, fim, o = {}) => ({
  id: 'b' + i++,
  ini,
  fim,
  reg: 2,
  uber: null,
  n99: null,
  km: null,
  gps: 0,
  turno: 't',
  upd: 1,
  ...o,
});
const perto = (x, y, e = 0.01) => a.ok(Math.abs(x - y) < e, `${x} deveria ser perto de ${y}`);

test('a meta é proporcional para quem começa no meio do mês', () => {
  const m = L.metas([], c, T(20, 10));
  a.equal(m.restam, 10);
  perto(m.preciso, ((c.meta + c.fixo) * 12) / 31);
});
test('a meta do dia não muda com os ganhos do próprio dia', () => {
  const b = B(T(20, 7), T(20, 9), { uber: 80, n99: 20 });
  perto(L.metas([b], c, T(20, 13)).meta, L.metas([], c, T(20, 13)).meta);
});
test('o total do dia é dividido pelo tempo dos blocos sem valor', () => {
  const x = B(T(20, 7), T(20, 9), { uber: 80, n99: 20 }),
    y = B(T(20, 9), T(20, 10)),
    z = B(T(20, 10), null),
    l = [x, y, z];
  a.equal(L.lancar(l, z, { uber: 140, n99: null }, 'dia', T(20, 12)).n, 2);
  a.deepEqual([y.uber, z.uber], [20, 40]);
  L.lancar(l, z, { uber: 150, n99: 50 }, 'dia', T(20, 13));
  a.deepEqual([z.uber, z.n99], [50, 30]);
  a.match(L.lancar(l, z, { uber: 90, n99: 0 }, 'dia', T(20, 13)).erro, /menor/);
});
test('o hodômetro divide os km entre leituras', () => {
  const x = B(T(20, 7), T(20, 9), { odo0: 1000 }),
    y = B(T(20, 9), T(20, 10)),
    z = B(T(20, 10), null),
    l = [x, y, z];
  L.lerHodo(l, y, 1060, 1);
  a.deepEqual([x.km, y.km], [40, 20]);
  L.lerHodo(l, z, 1100, T(20, 13));
  L.lerHodo(l, z, 1130, T(20, 14));
  a.equal(z.km, 70);
  a.match(L.lerHodo(l, z, 1000, 1).erro, /menor/);
});
test('a madrugada pertence ao dia anterior até as 4h', () => {
  a.equal(L.chave(T(21, 2)), '2026-12-20');
  a.equal(L.chave(T(21, 5)), '2026-12-21');
});
test('um bloco é dividido pelas faixas de horário que cruza', () => {
  const f = L.fatias([B(T(18, 19), T(19, 1), { uber: 60, n99: 0 })]);
  a.deepEqual(
    f.map((q) => [q.fx, q.h, q.td]),
    [
      [6, 1, 0],
      [7, 4, 0],
      [0, 1, 1],
    ],
  );
  perto(
    f.reduce((s, q) => s + q.g, 0),
    60,
  );
});
test('meia hora boa não vence seis horas consistentes', () => {
  const r = L.ranking(
    [
      B(T(14, 7), T(14, 10), { uber: 135 }),
      B(T(15, 7), T(15, 10), { uber: 135 }),
      B(T(16, 7), T(16, 7, 30), { reg: 5, uber: 24 }),
    ],
    2,
    0,
    33,
  );
  a.equal(r.r[0].reg, 2);
});
test('a calculadora compara com os mínimos por km e por hora', () => {
  a.equal(L.corrida({ val: 18, ate: 1.5, km: 6.5, min: 27 }, c, 33).v, 'Vale');
  a.equal(L.corrida({ val: 10, ate: 3, km: 7, min: 30 }, c, 33).v, 'Não vale');
});
test('rodízio por final de placa e horário', () => {
  a.equal(L.rodizio('1', T(21, 8)).agora, true);
  a.equal(L.rodizio('1', T(21, 21)), null);
  a.equal(L.rodizio('0', T(25, 15)).agora, false);
  a.equal(L.rodizio('3', T(21, 8)), null);
});
test('distância e região mais próxima', () => {
  perto(L.dist([-23.5, -46.6], [-23.6, -46.6]), 11.12, 0.02);
  a.equal(L.regiaoPerto([-23.5665, -46.69]), 2);
  a.equal(L.regiaoPerto([-22.9, -43.2]), null);
});
test('adiar o lançamento preserva o que já foi salvo', () => {
  const b = B(T(22, 10), null, { uber: 50, n99: 10, valT: T(22, 11), gps: 20 }),
    q = [b],
    n = L.adiar(q, b, T(22, 12), 'bz', 9);
  a.deepEqual([b.fim, b.uber, n.gps, n.ini], [T(22, 11), 50, 10, b.fim]);
  L.lancar(q, n, { uber: 90, n99: null }, 'dia', T(22, 12));
  a.deepEqual([b.uber + n.uber, b.n99 + n.n99], [90, 10]);
});
test('blocos não podem se sobrepor', () => {
  a.equal(L.sobrepoe([B(T(20, 10), null)], B(T(20, 11), T(20, 12))), true);
  a.equal(L.sobrepoe([B(T(20, 7), T(20, 9))], B(T(20, 9), T(20, 12))), false);
});
test('o resumo soma o período e compara com o anterior', () => {
  const l = [
    B(T(20, 7), T(20, 9), { uber: 80, n99: 20, km: 40 }),
    B(T(14, 7), T(14, 9), { uber: 60, n99: 0, km: 30 }),
    B(T(13, 7), T(13, 9), { uber: 80, n99: 0 }),
    B(T(20, 9), T(20, 10), { uber: 999, n99: 0, del: true }),
  ];
  const r = L.resumo(l, c, T(20, 12), 7);
  a.deepEqual([r.total, r.h, r.km, r.ativos, r.anterior], [160, 4, 70, 2, 80]);
  perto(r.variacao, 1);
  perto(r.sobra, 160 - 70 * 0.6);
  a.equal(r.dias.at(-1).uber, 80);
});
test('backup com campos estranhos é recusado', () => {
  const b = B(T(20, 7), T(20, 9), { uber: 80 });
  a.ok(L.validarBloco(b));
  for (const x of [{ id: '<img>' }, { uber: '<b>' }, { reg: 99 }, { km: -1 }, { fim: 1 }, { ini: null }])
    a.equal(L.validarBloco({ ...b, ...x }), null);
  a.equal(L.validarConfig({ upd: 1, reg: ['a'] }), null);
  a.equal(L.validarConfig({ ...c, meta: 'x', placa: '<', upd: 1 }).meta, c.meta);
});
test('os dados de exemplo são válidos e sempre iguais', () => {
  const e = L.exemplo(T(21, 15));
  a.ok(e.b.length > 60);
  a.ok(e.b.every(L.validarBloco));
  a.deepEqual(e, L.exemplo(T(21, 15)));
  a.equal(e.b.filter((b) => !b.fim).length, 1);
});

test('carro próprio: custos anuais viram mensais e a conta de horas fecha', () => {
  const x = L.completarConfig({}),
    r = L.contaCarro(x, 'proprio');
  perto(r.fixo, 1200);
  perto(r.porKm, 0.6);
  perto(r.horas * L.SEMANAS * (x.rh - x.kmh * r.porKm) - r.fixo, x.meta);
});
test('locadora: o km acima da franquia entra na conta', () => {
  const x = L.completarConfig({}),
    y = { ...x, custos: { ...x.custos, locadora: { ...x.custos.locadora, franquia: 1000 } } },
    r = L.contaCarro(y, 'locadora'),
    o = y.custos.locadora;
  perto(r.fixo, (800 * 52) / 12 + 200);
  a.ok(r.km > 1000);
  const extra = (r.horas * y.kmh - 1000) * o.excedente * L.SEMANAS;
  perto(r.horas * L.SEMANAS * (y.rh - y.kmh * r.porKm) - r.fixo - extra, y.meta);
  perto(L.contaCarro({ ...y, rh: 5 }, 'locadora').horas === Infinity ? 1 : 0, 1);
});
test('trocar de carro muda o custo usado nas metas, e a caução não conta', () => {
  const x = L.completarConfig({}),
    y = L.aplicarCarro({ ...x, carro: 'Alugado' });
  a.ok(y.fixo > x.fixo);
  a.equal(y.prev, 0);
  const z = L.aplicarCarro({
    ...y,
    custos: { ...y.custos, locadora: { ...y.custos.locadora, caucao: 99999 } },
  });
  a.equal(z.fixo, y.fixo);
});
test('configuração antiga mantém o custo fixo informado', () => {
  perto(L.completarConfig({ upd: 5, carro: 'Próprio', fixo: 777, consumo: 10, prev: 0.2 }).fixo, 777);
  perto(L.completarConfig({ upd: 5, carro: 'Próprio', fixo: 777, consumo: 10, prev: 0.2 }).prev, 0.2);
});

test('Uber, 99 e a soma, por período', () => {
  const l = [
    B(T(20, 7), T(20, 9), { uber: 80, n99: 20 }),
    B(T(15, 7), T(15, 9), { uber: 10, n99: 5 }),
    B(T(2, 7), T(2, 9), { uber: 1, n99: null }),
  ];
  const p = L.porApp(l, T(20, 12));
  a.deepEqual(p.hoje, { uber: 80, n99: 20, total: 100 });
  a.deepEqual(p.sete, { uber: 90, n99: 25, total: 115 });
  a.deepEqual(p.mes, { uber: 91, n99: 25, total: 116 });
});

test('a meta é a soma dos itens e o plano fecha com a conta', () => {
  const x = L.completarConfig({}),
    p = L.planoMeta(x);
  a.equal(x.meta, 4000);
  perto(p.porHora * x.dias * x.horasDia * L.SEMANAS - p.carro, x.meta);
  const y = { ...x, horasDia: p.horasDiaPrecisa },
    q = L.planoMeta(y);
  perto(q.porHora, x.rh);
});
test('itens de meta vindos de backup são limpos', () => {
  a.deepEqual(L.validarItens([{ n: ' A ', v: 10 }, { n: 1, v: 2 }, { n: 'B', v: -1 }, null]), [
    { n: 'A', v: 10 },
  ]);
  a.equal(L.validarItens('x'), null);
  a.equal(L.completarConfig({ upd: 3, meta: 3210 }).meta, 3210);
});
