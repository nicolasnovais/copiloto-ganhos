// Contas puras, sem tela. Tudo em R$, km e milissegundos.
const H = 36e5,
  MIN = 6e4;
// Valores de exemplo: cada motorista ajusta os seus na tela Ajustes.
const PADRAO = {
  meta: 4000,
  nome: 'Minha meta',
  itens: [
    { n: 'Contas da casa', v: 2500 },
    { n: 'Reserva', v: 500 },
    { n: 'Meu objetivo', v: 1000 },
  ],
  horasDia: 8,
  dias: 6,
  carro: 'Próprio',
  fixo: 1200,
  comb: 6,
  consumo: 12,
  prev: 0.1,
  rh: 35,
  kmh: 20,
  minkm: 2,
  placa: '',
  upd: 0,
  custos: {
    proprio: {
      seguro: 3000,
      ipva: 1800,
      parcela: 0,
      desval: 600,
      lavagem: 120,
      outros: 80,
      consumo: 12,
      prev: 0.1,
    },
    locadora: {
      aluguel: 800,
      protecao: 0,
      franquia: 1250,
      excedente: 0.4,
      caucao: 2000,
      lavagem: 120,
      outros: 80,
      consumo: 12,
    },
  },
  reg: [
    'Centro',
    'Paulista / Jardins',
    'Pinheiros / Faria Lima',
    'Itaim / Vila Olímpia',
    'Moema / Congonhas',
    'Santo Amaro / Zona Sul',
    'Butantã / Zona Oeste',
    'Lapa / Barra Funda',
    'Santana / Zona Norte',
    'Tatuapé / Zona Leste',
    'Guarulhos / Aeroporto',
    'Osasco / ABC',
  ],
};
const FAIXAS = [0, 5, 7, 10, 12, 14, 17, 20, 24];
const nomeFaixa = (i) =>
  String(FAIXAS[i]).padStart(2, '0') + 'h–' + String(FAIXAS[i + 1]).padStart(2, '0') + 'h';
// Centros aproximados das regiões; Osasco / ABC tem dois.
const LUGAR = [
  [-23.546, -46.638, 0],
  [-23.563, -46.656, 1],
  [-23.567, -46.692, 2],
  [-23.59, -46.68, 3],
  [-23.612, -46.661, 4],
  [-23.652, -46.709, 5],
  [-23.572, -46.725, 6],
  [-23.523, -46.69, 7],
  [-23.5, -46.625, 8],
  [-23.54, -46.565, 9],
  [-23.445, -46.5, 10],
  [-23.532, -46.791, 11],
  [-23.664, -46.533, 11],
];
function dist(a, b) {
  const r = Math.PI / 180,
    x = (b[1] - a[1]) * r * Math.cos(((a[0] + b[0]) / 2) * r),
    y = (b[0] - a[0]) * r;
  return Math.hypot(x, y) * 6371;
}
function regiaoPerto(p) {
  let m = 12,
    r = null;
  for (const l of LUGAR) {
    const d = dist(p, l);
    if (d < m) {
      m = d;
      r = l[2];
    }
  }
  return r;
}
// O dia de trabalho vira às 4h, para a madrugada contar no turno da noite.
function diaOp(t) {
  const d = new Date(t - 4 * H);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
const chave = (t) => {
  const d = diaOp(t);
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
};
const temValor = (b) => b.uber != null || b.n99 != null;
const bruto = (b) => (b.uber || 0) + (b.n99 || 0);
const custoKm = (c) => c.comb / c.consumo + (c.carro === 'Próprio' ? c.prev : 0);
// Fim do trecho já valorizado: bloco aberto conta até a última atualização.
const fimVal = (b) => b.fim ?? b.valT ?? b.ini;
const horasVal = (b) => (temValor(b) ? Math.max(0, fimVal(b) - b.ini) / H : 0);
const kmDe = (b) => b.km ?? (b.gps > 0.3 ? b.gps : null);
const kmOuEst = (b, c) => kmDe(b) ?? (Math.max(0, fimVal(b) - b.ini) / H) * c.kmh;
const margem = (b, c) => bruto(b) - kmOuEst(b, c) * custoKm(c);
const vivos = (L) => L.filter((b) => !b.del).sort((a, b) => a.ini - b.ini);
function medias(L, c, agora) {
  let h = 0,
    g = 0,
    kh = 0,
    k = 0;
  for (const b of L) {
    if (b.ini < agora - 60 * 24 * H) continue;
    const x = horasVal(b);
    h += x;
    if (x) g += bruto(b);
    if (b.fim && kmDe(b) != null) {
      kh += (b.fim - b.ini) / H;
      k += kmDe(b);
    }
  }
  return { h, rh: h >= 10 ? g / h : c.rh, kmh: kh >= 10 ? k / kh : c.kmh, minha: h >= 10 };
}
function metas(L, c, agora) {
  L = vivos(L);
  const hj = diaOp(agora),
    a = hj.getFullYear(),
    m = hj.getMonth(),
    D = new Date(a, m + 1, 0).getDate(),
    d = hj.getDate(),
    k = chave(agora);
  const ini = L.length ? diaOp(L[0].ini) : hj,
    d0 = ini.getFullYear() === a && ini.getMonth() === m ? ini.getDate() : ini > hj ? d : 1;
  const frac = (D - d0 + 1) / D,
    preciso = (c.meta + c.fixo) * frac;
  const mes = L.filter((b) => {
    const x = diaOp(b.ini);
    return x.getFullYear() === a && x.getMonth() === m;
  });
  const antes = mes.filter((b) => chave(b.ini) < k).reduce((s, b) => s + margem(b, c), 0),
    hoje = L.filter((b) => chave(b.ini) === k);
  const restam = Math.max(1, Math.round(((D - d + 1) * c.dias) / 7)),
    md = Math.max(0, (preciso - antes) / restam);
  // A média que define a meta usa só dias anteriores, para a meta não mudar no meio do dia.
  const av = medias(
      L.filter((b) => chave(b.ini) < k),
      c,
      agora,
    ),
    mh = av.rh - av.kmh * custoKm(c),
    horas = mh > 0 ? md / mh : Infinity;
  const ganho = hoje.reduce((s, b) => s + bruto(b), 0),
    hv = hoje.reduce((s, b) => s + horasVal(b), 0);
  return {
    preciso,
    d0,
    frac,
    feito: mes.reduce((s, b) => s + margem(b, c), 0),
    restam,
    av,
    horas,
    meta: isFinite(horas) ? horas * av.rh : null,
    ganho,
    rh: hv > 0.05 ? ganho / hv : null,
    tempo: hoje.reduce((s, b) => s + ((b.fim ?? agora) - b.ini), 0),
    km: hoje.reduce((s, b) => s + (kmDe(b) || 0), 0),
    temKm: hoje.some((b) => kmDe(b) != null),
  };
}
const cent = (x) => Math.round(x * 100) / 100;
function repartir(total, pesos) {
  const s = pesos.reduce((a, b) => a + b, 0) || 1;
  let r = cent(total);
  return pesos.map((p, i) => {
    if (i === pesos.length - 1) return cent(r);
    const v = cent((total * p) / s);
    r -= v;
    return v;
  });
}
// Lança ganhos em `alvo`. modo 'dia': v é o total de hoje no app; a diferença é dividida pelo tempo dos blocos sem valor.
function lancar(L, alvo, v, modo, t) {
  const k = chave(alvo.ini),
    dia = vivos(L).filter((b) => chave(b.ini) === k),
    out = new Map();
  const alvos =
    modo === 'dia' ? dia.filter((b) => b === alvo || (b.fim && !temValor(b) && b.ini < alvo.ini)) : [alvo];
  const pesos = alvos.map((b) => Math.max(1, (b.fim ?? t) - b.ini));
  for (const app of ['uber', 'n99']) {
    let d = v[app] ?? 0;
    if (modo === 'dia') {
      const base = dia.filter((b) => !alvos.includes(b)).reduce((s, b) => s + (b[app] || 0), 0);
      d = v[app] == null ? alvo[app] || 0 : v[app] - base;
      if (d < -0.004)
        return {
          erro: `O total da ${app === 'uber' ? 'Uber' : '99'} é menor que os R$ ${base.toFixed(2).replace('.', ',')} já lançados hoje. Confira ou escolha “Só este bloco”.`,
        };
    }
    repartir(Math.max(0, d), pesos).forEach((x, i) => out.set(alvos[i], { ...out.get(alvos[i]), [app]: x }));
  }
  for (const [b, x] of out) Object.assign(b, x, { valT: b.fim ?? t, upd: t, rat: alvos.length > 1 });
  return { n: alvos.length };
}
// Hodômetro: divide os km desde a última leitura do turno entre os blocos sem leitura.
function lerHodo(L, alvo, odo, t) {
  const s = vivos(L).filter((b) => b.turno === alvo.turno && b.ini <= alvo.ini),
    i = s.indexOf(alvo);
  let j = i,
    base = null;
  for (; j >= 0; j--) {
    if (j < i && s[j].odo != null) {
      base = s[j].odo;
      j++;
      break;
    }
    if (j === 0) {
      base = s[0].odo0 ?? null;
      break;
    }
  }
  if (base == null) {
    alvo.odo = odo;
    alvo.upd = t;
    return {};
  }
  if (odo < base) return { erro: `O hodômetro é menor que a leitura anterior (${base}).` };
  if (odo - base > 1500) return { erro: 'Mais de 1.500 km desde a última leitura. Confira o número.' };
  const al = s.slice(j, i + 1),
    p = repartir(
      odo - base,
      al.map((b) => Math.max(1, (b.fim ?? t) - b.ini)),
    );
  al.forEach((b, n) => {
    b.km = p[n];
    b.upd = t;
  });
  alvo.odo = odo;
  return {};
}
const tipoDia = (t) => {
  const d = new Date(t).getDay();
  return d === 0 ? 2 : d === 6 ? 1 : 0;
};
const TIPO = ['dias úteis', 'sábados', 'domingos'];
const faixaDe = (t) => {
  const h = new Date(t).getHours();
  return FAIXAS.findIndex((x, n) => h >= x && h < FAIXAS[n + 1]);
};
// Divide cada bloco pelas faixas de horário que ele cruza.
function fatias(L) {
  const r = [];
  for (const b of vivos(L)) {
    const f = fimVal(b);
    if (!temValor(b) || f - b.ini < MIN) continue;
    let t = b.ini;
    while (t < f) {
      const d = new Date(t),
        i = faixaDe(t),
        e = Math.min(f, new Date(d.getFullYear(), d.getMonth(), d.getDate(), FAIXAS[i + 1]).getTime());
      r.push({ reg: b.reg, fx: i, td: tipoDia(t), h: (e - t) / H, g: (bruto(b) * (e - t)) / (f - b.ini) });
      t = e;
    }
  }
  return r;
}
function somar(F, por) {
  const m = {};
  for (const f of F) {
    const k = por(f),
      x = (m[k] ??= { h: 0, g: 0 });
    x.h += f.h;
    x.g += f.g;
  }
  return m;
}
// Cada região começa com 2 h imaginárias a 80% da média: uma corrida boa não vira "melhor região".
function ranking(L, fx, td, base) {
  const F = fatias(L),
    T = F.reduce((s, f) => [s[0] + f.h, s[1] + f.g], [0, 0]),
    md = T[0] >= 3 ? T[1] / T[0] : base;
  for (const [nivel, q] of [
    [0, (f) => f.fx === fx && f.td === td],
    [1, (f) => f.fx === fx],
    [2, () => true],
  ]) {
    const m = somar(F.filter(q), (f) => f.reg),
      r = Object.entries(m)
        .filter(([, x]) => x.h >= 0.49)
        .map(([k, x]) => ({ reg: +k, h: x.h, rh: x.g / x.h, nota: (x.g + 1.6 * md) / (x.h + 2) }))
        .sort((a, b) => b.nota - a.nota);
    if (r.length >= 2 || nivel === 2) return { nivel, r };
  }
}
function corrida(o, c, min) {
  const km = o.ate + o.km,
    k = o.val / km,
    h = o.val / (o.min / 60),
    s = o.val - km * custoKm(c),
    n = (k >= c.minkm) + (h >= min);
  return { k, h, s, ok: n, v: n === 2 ? 'Vale' : n ? 'Depende' : 'Não vale' };
}
// Rodízio de São Paulo: dois finais de placa por dia útil, 7h–10h e 17h–20h.
function rodizio(placa, t) {
  if (!/^\d$/.test(placa)) return null;
  const d = new Date(t),
    dia = placa === '0' ? 5 : Math.ceil(+placa / 2);
  if (d.getDay() !== dia) return null;
  const h = d.getHours() + d.getMinutes() / 60;
  for (const [a, b] of [
    [7, 10],
    [17, 20],
  ]) {
    if (h >= a && h < b) return { agora: true, a, b };
    if (h < a) return { agora: false, a, b };
  }
  return null;
}
// Encerra sem lançar. O que já tinha valor fica; o tempo depois da última atualização vira um bloco sem ganhos.
function adiar(L, b, fim, id, t) {
  b.upd = t;
  if (!temValor(b) || b.valT == null || fim - b.valT < MIN) {
    b.fim = fim;
    if (b.valT != null) b.valT = fim;
    return b;
  }
  const q = (b.valT - b.ini) / (fim - b.ini),
    g = b.gps || 0,
    n = {
      ...b,
      id,
      ini: b.valT,
      fim,
      uber: null,
      n99: null,
      valT: null,
      km: null,
      odo: null,
      odo0: null,
      gps: g * (1 - q),
      rat: false,
    };
  b.gps = g * q;
  b.fim = b.valT;
  L.push(n);
  return n;
}
function sobrepoe(L, n) {
  return vivos(L).some(
    (b) => b.id !== n.id && n.ini < (b.fim ?? Infinity) - MIN / 2 && (n.fim ?? Infinity) > b.ini + MIN / 2,
  );
}

// Soma os últimos n dias de trabalho e compara com os n anteriores.
function resumo(L, c, agora, n) {
  L = vivos(L);
  const h = diaOp(agora),
    dias = [],
    porDia = new Map();
  const id = (d) => chave(d.getTime() + 12 * H);
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(h.getFullYear(), h.getMonth(), h.getDate() - i),
      x = { data: d, uber: 0, n99: 0, h: 0 };
    dias.push(x);
    porDia.set(id(d), x);
  }
  const antes = new Set();
  for (let i = n; i < 2 * n; i++) antes.add(id(new Date(h.getFullYear(), h.getMonth(), h.getDate() - i)));
  const r = { dias, uber: 0, n99: 0, h: 0, km: 0, sobra: 0, anterior: 0, antesUber: 0, antesN99: 0 };
  for (const b of L) {
    if (!temValor(b)) continue;
    const k = chave(b.ini),
      x = porDia.get(k);
    if (antes.has(k)) {
      r.anterior += bruto(b);
      r.antesUber += b.uber || 0;
      r.antesN99 += b.n99 || 0;
    }
    if (!x) continue;
    x.uber += b.uber || 0;
    x.n99 += b.n99 || 0;
    x.h += horasVal(b);
    r.uber += b.uber || 0;
    r.n99 += b.n99 || 0;
    r.h += horasVal(b);
    r.km += kmOuEst(b, c);
    r.sobra += margem(b, c);
  }
  r.total = r.uber + r.n99;
  r.rh = r.h > 0.05 ? r.total / r.h : null;
  r.rkm = r.km > 0 ? r.total / r.km : null;
  r.ativos = dias.filter((d) => d.h > 0).length;
  r.variacao = r.anterior > 0 ? r.total / r.anterior - 1 : null;
  return r;
}
// Uber, 99 e a soma dos dois, hoje, em 7 dias e no mês.
function porApp(L, agora) {
  const h = diaOp(agora),
    hoje = h.getTime(),
    sete = new Date(h.getFullYear(), h.getMonth(), h.getDate() - 6).getTime(),
    mes = new Date(h.getFullYear(), h.getMonth(), 1).getTime();
  const r = {};
  for (const [nome, desde] of [
    ['hoje', hoje],
    ['sete', sete],
    ['mes', mes],
  ]) {
    const x = { uber: 0, n99: 0, total: 0 };
    for (const b of vivos(L)) {
      const d = diaOp(b.ini).getTime();
      if (d < desde || d > hoje) continue;
      x.uber += b.uber || 0;
      x.n99 += b.n99 || 0;
    }
    x.total = x.uber + x.n99;
    r[nome] = x;
  }
  return r;
}
// Backup vem de fora: só entra bloco com os campos e os tipos esperados.
const numOuNulo = (x) => (x == null ? null : Number.isFinite(x) && x >= 0 ? x : undefined);
function validarBloco(b) {
  if (
    !b ||
    typeof b !== 'object' ||
    !/^b[a-z0-9]+$/.test(b.id) ||
    !Number.isFinite(b.ini) ||
    !Number.isFinite(b.upd) ||
    !Number.isInteger(b.reg) ||
    b.reg < 0 ||
    b.reg > 11
  )
    return null;
  const r = {
    id: b.id,
    ini: b.ini,
    upd: b.upd,
    reg: b.reg,
    turno: /^b[a-z0-9]+$/.test(b.turno) ? b.turno : b.id,
    gps: Number.isFinite(b.gps) && b.gps > 0 ? b.gps : 0,
  };
  for (const k of ['fim', 'uber', 'n99', 'km', 'odo', 'odo0', 'valT']) {
    const v = numOuNulo(b[k]);
    if (v === undefined) return null;
    r[k] = v;
  }
  for (const k of ['del', 'rat', 'falha']) if (b[k]) r[k] = true;
  return r.fim != null && r.fim < r.ini ? null : r;
}
function validarConfig(c) {
  if (
    !c ||
    typeof c !== 'object' ||
    !Number.isFinite(c.upd) ||
    !Array.isArray(c.reg) ||
    c.reg.length !== PADRAO.reg.length
  )
    return null;
  const r = {
    ...PADRAO,
    upd: c.upd,
    carro: c.carro === 'Alugado' ? 'Alugado' : 'Próprio',
    placa: /^\d$/.test(c.placa) ? c.placa : '',
    reg: c.reg.map((x, i) => String(x).trim().slice(0, 40) || PADRAO.reg[i]),
  };
  for (const k of ['meta', 'dias', 'horasDia', 'fixo', 'comb', 'consumo', 'prev', 'rh', 'kmh', 'minkm'])
    if (Number.isFinite(c[k]) && (c[k] > 0 || (c[k] === 0 && ['fixo', 'prev', 'minkm'].includes(k))))
      r[k] = c[k];
  r.nome = typeof c.nome === 'string' ? c.nome.trim().slice(0, 40) : PADRAO.nome;
  r.itens = validarItens(c.itens) || undefined;
  r.custos = undefined;
  if (c.custos && typeof c.custos === 'object') {
    r.custos = {};
    for (const cat of ['proprio', 'locadora']) {
      r.custos[cat] = { ...PADRAO.custos[cat] };
      for (const k in r.custos[cat]) {
        const v = c.custos[cat]?.[k];
        if (Number.isFinite(v) && (v > 0 || (v === 0 && k !== 'consumo'))) r.custos[cat][k] = v;
      }
    }
  }
  return completarConfig(r);
}
// Quatro semanas inventadas, sempre as mesmas, para mostrar o app sem dados de ninguém.
function exemplo(agora) {
  let s = 7;
  const al = (a, b) => {
    s = (s * 16807) % 2147483647;
    return a + ((b - a) * s) / 2147483647;
  };
  const faixa = [22, 30, 42, 27, 31, 29, 45, 37],
    peso = [1, 1.08, 1.12, 1.15, 0.98, 0.9, 0.92, 0.95, 0.88, 0.85, 1.1, 0.82],
    b = [];
  let n = 0;
  const por = (ini, fim, reg, x = {}) => {
    const h = ((x.valT ?? fim) - ini) / H,
      g = h * faixa[faixaDe(ini)] * peso[reg] * al(0.85, 1.15) * (new Date(ini).getDay() > 4 ? 1.1 : 1),
      q = al(0.55, 0.8),
      id = 'bex' + n++;
    b.push({
      id,
      ini,
      fim,
      reg,
      uber: cent(g * q),
      n99: cent(g * (1 - q)),
      km: cent(h * al(17, 22)),
      gps: 0,
      turno: id,
      upd: 1,
      valT: fim,
      ...x,
    });
  };
  const h = diaOp(agora),
    em = (d, hh) => new Date(h.getFullYear(), h.getMonth(), h.getDate() - d, hh).getTime();
  for (let d = 27; d > 0; d--) {
    if (new Date(em(d, 12)).getDay() === 0) continue;
    const r = () => [1, 2, 3, 4, 7, 10][Math.floor(al(0, 5.99))];
    por(em(d, 7), em(d, 10), r());
    por(em(d, 10), em(d, 12), r());
    por(em(d, 17), em(d, 20), r());
    if (d % 3 === 0) por(em(d, 20), em(d, 22), r());
  }
  por(agora - 4.5 * H, agora - 2 * H, 2);
  por(agora - 1.5 * H, null, 3, { valT: agora - 5 * MIN });
  return { b, c: completarConfig({ upd: 1, custos: PADRAO.custos, itens: PADRAO.itens }) };
}

// ---------- custos do carro
const SEMANAS = 52 / 12; // por mês
const catDe = (c) => (c.carro === 'Alugado' ? 'locadora' : 'proprio');
// Custo fixo por mês. A caução fica de fora: é devolvida no fim do contrato.
const fixoMes = (cat, x) =>
  cat === 'proprio'
    ? (x.seguro + x.ipva) / 12 + x.parcela + x.desval + x.lavagem + x.outros
    : (x.aluguel + x.protecao) * SEMANAS + x.lavagem + x.outros;
// Horas por semana para sobrar `alvo` por mês, somando o km que passa da franquia da locadora.
function contaCarro(c, cat, rh = c.rh, kmh = c.kmh) {
  const x = c.custos[cat],
    fixo = fixoMes(cat, x),
    porKm = c.comb / x.consumo + (cat === 'proprio' ? x.prev : 0),
    porHora = rh - kmh * porKm;
  const exc = cat === 'locadora' ? x.excedente : 0,
    franquia = cat === 'locadora' ? x.franquia : Infinity;
  const horas = (alvo) => {
    if (porHora <= 0) return Infinity;
    const h = (alvo + fixo) / SEMANAS / porHora;
    if (h * kmh <= franquia || !exc) return h;
    const m = porHora - kmh * exc;
    return m > 0 ? ((alvo + fixo) / SEMANAS - franquia * exc) / m : Infinity;
  };
  const precisa = horas(c.meta),
    extra = Math.max(0, Math.min(precisa, 84) * kmh - franquia) * exc * SEMANAS || 0;
  return {
    fixo,
    porKm,
    horas: precisa,
    paga: horas(0),
    extra,
    km: precisa * kmh,
    bruto: precisa * SEMANAS * rh,
  };
}
// Deixa em c os custos do carro em uso, que o resto do app lê.
function aplicarCarro(c) {
  const cat = catDe(c),
    x = c.custos[cat],
    r = contaCarro(c, cat);
  return { ...c, fixo: r.fixo + r.extra, consumo: x.consumo, prev: cat === 'proprio' ? x.prev : 0 };
}
// Configuração antiga tinha só um custo fixo: ele vira uma linha da categoria em uso.
function completarConfig(c) {
  const r = { ...PADRAO, ...c },
    p = PADRAO.custos;
  if (!c.custos) {
    r.custos = { proprio: { ...p.proprio }, locadora: { ...p.locadora } };
    if (c.upd) {
      if (r.carro === 'Próprio')
        Object.assign(r.custos.proprio, {
          seguro: 0,
          ipva: 0,
          parcela: 0,
          desval: 0,
          lavagem: 0,
          outros: r.fixo,
          consumo: r.consumo,
          prev: r.prev,
        });
      else
        Object.assign(r.custos.locadora, {
          aluguel: r.fixo / SEMANAS,
          lavagem: 0,
          outros: 0,
          consumo: r.consumo,
        });
    }
  }
  // Antes da meta por itens havia só um valor: ele vira o primeiro item.
  if (!c.itens && c.upd) r.itens = [{ n: 'Quanto quero levar', v: r.meta }];
  r.meta = somaItens(r.itens);
  return aplicarCarro(r);
}
// ---------- construtor de meta: itens livres, somados por mês
const MAX_ITENS = 20;
const somaItens = (l) => cent(l.reduce((s, x) => s + x.v, 0));
const validarItens = (l) =>
  Array.isArray(l)
    ? l
        .filter((x) => x && typeof x.n === 'string' && Number.isFinite(x.v) && x.v >= 0)
        .slice(0, MAX_ITENS)
        .map((x) => ({ n: x.n.trim().slice(0, 40), v: cent(x.v) }))
    : null;
// O que a meta pede na jornada escolhida, e quanto a hora precisa render.
function planoMeta(c) {
  const cat = catDe(c),
    x = c.custos[cat],
    r = contaCarro(c, cat),
    horasSemana = c.dias * c.horasDia,
    km = horasSemana * c.kmh,
    extra = cat === 'locadora' ? Math.max(0, km - x.franquia) * x.excedente * SEMANAS : 0,
    carro = r.fixo + extra + km * SEMANAS * r.porKm,
    bruto = c.meta + carro,
    horasMes = horasSemana * SEMANAS,
    porHora = bruto / horasMes;
  return {
    horasSemana,
    carro,
    bruto,
    semana: bruto / SEMANAS,
    dia: bruto / (c.dias * SEMANAS),
    porHora,
    cabe: porHora <= c.rh + 0.005,
    horasDiaPrecisa: r.horas / c.dias,
    sobraria: c.rh * horasMes - carro,
  };
}

export {
  MAX_ITENS,
  somaItens,
  validarItens,
  planoMeta,
  H,
  MIN,
  PADRAO,
  FAIXAS,
  TIPO,
  nomeFaixa,
  dist,
  regiaoPerto,
  diaOp,
  chave,
  temValor,
  bruto,
  horasVal,
  kmDe,
  kmOuEst,
  vivos,
  metas,
  cent,
  lancar,
  lerHodo,
  tipoDia,
  faixaDe,
  fatias,
  somar,
  ranking,
  corrida,
  rodizio,
  adiar,
  sobrepoe,
  resumo,
  porApp,
  validarBloco,
  validarConfig,
  exemplo,
  SEMANAS,
  catDe,
  fixoMes,
  contaCarro,
  aplicarCarro,
  completarConfig,
};
