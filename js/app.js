import {
  MAX_ITENS,
  somaItens,
  planoMeta,
  H,
  MIN,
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
  catDe,
  contaCarro,
  aplicarCarro,
  completarConfig,
} from './logica.js';
const $ = (i) => document.getElementById(i);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const rs = (x, n = 0) =>
  'R$\u00a0' +
  (x || 0).toLocaleString('pt-BR', { minimumFractionDigits: n, maximumFractionDigits: n }).replace('-', '−');
const nm = (x, n = 1) => x.toLocaleString('pt-BR', { maximumFractionDigits: n });
const hm = (ms) => {
  const m = Math.max(0, Math.floor(ms / MIN));
  return Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0');
};
const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dataL = (t) =>
  new Date(t).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
const campoData = (t) => {
  const d = new Date(t);
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
};
// Aceita "1.234,56", "1234,56" e "1234.56". Vazio = null; inválido = NaN.
const num = (s) => {
  s = String(s ?? '')
    .trim()
    .replace(/^R\$\s*/, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^\d+(\.\d+)?$/.test(s) ? +s : NaN;
};
const din = (x) => (x == null ? '' : cent(x).toFixed(2).replace('.', ',').replace(/,00$/, ''));
const txt = (x) => (x == null || x === '' ? '' : String(cent(x)).replace('.', ','));

// ---------- dados: ficam só neste navegador. Com ?demo, tudo é inventado e nada é gravado.
const K = 'copiloto-v1',
  DEMO = new URLSearchParams(location.search).has('demo');
let S = {
    b: [],
    c: completarConfig({}),
    ui: { modo: 'dia', reg: 2, gps: true, dias: 7, ver: '', app: 'juntos' },
  },
  semDisco = false;
if (DEMO) S = { ...S, ...exemplo(Date.now()) };
else
  try {
    const x = JSON.parse(localStorage.getItem(K) || 'null');
    if (x) S = { b: x.b || [], c: completarConfig(x.c || {}), ui: { ...S.ui, ...x.ui } };
  } catch {
    semDisco = true;
  }
function salvar() {
  if (DEMO) return;
  try {
    localStorage.setItem(K, JSON.stringify(S));
    semDisco = false;
  } catch {
    semDisco = true;
  }
}
function mesclar(b) {
  const i = S.b.findIndex((x) => x.id === b.id);
  if (i < 0) S.b.push({ ...b });
  else if (b.upd > S.b[i].upd) Object.assign(S.b[i], b);
  else return false;
  return true;
}
const txtEstado = () =>
  DEMO
    ? 'Dados de exemplo. Nada é gravado.'
    : semDisco
      ? 'Este navegador não deixa guardar dados. Baixe o backup antes de fechar.'
      : 'Salvo só neste aparelho. Faça backup de vez em quando.';

// ---------- turno
const ativo = () =>
  vivos(S.b)
    .filter((b) => !b.fim)
    .pop();
const novo = (x) => ({
  id: 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
  uber: null,
  n99: null,
  km: null,
  gps: 0,
  upd: Date.now(),
  ...x,
});
let aviso;
function toast(t, desf) {
  const e = $('toast');
  e.innerHTML = '<span></span>';
  e.firstChild.textContent = t;
  if (desf) {
    const b = document.createElement('button');
    b.textContent = 'Desfazer';
    b.onclick = () => {
      desf();
      e.hidden = true;
    };
    e.append(b);
  }
  e.hidden = false;
  clearTimeout(aviso);
  aviso = setTimeout(() => (e.hidden = true), desf ? 8000 : 3500);
}

// ---------- GPS: soma a distância entre posições e descarta tremores e saltos do sinal
let vigia = null,
  ult = null,
  aqui = null,
  gpsTxt = '',
  trava = null,
  gravou = 0;
function ligarGPS() {
  if (DEMO || !S.ui.gps || !ativo() || vigia != null) return;
  if (!navigator.geolocation || !isSecureContext) {
    gpsTxt = 'GPS indisponível: abra por um endereço https.';
    return;
  }
  gpsTxt = 'Procurando GPS…';
  vigia = navigator.geolocation.watchPosition(
    pos,
    (e) => {
      gpsTxt = e.code === 1 ? 'GPS sem permissão. Use o hodômetro.' : 'Sem sinal de GPS.';
      if (e.code === 1) {
        navigator.geolocation.clearWatch(vigia);
        vigia = null;
      }
      pulso();
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 },
  );
  travar();
}
async function travar() {
  try {
    if (ativo() && S.ui.gps && !DEMO && document.visibilityState === 'visible')
      trava = await navigator.wakeLock.request('screen');
  } catch {}
}
function pararGPS() {
  if (vigia != null) navigator.geolocation.clearWatch(vigia);
  vigia = null;
  ult = null;
  gpsTxt = '';
  trava?.release().catch(() => {});
  trava = null;
}
function pos(p) {
  const { latitude: a, longitude: o, accuracy: ac } = p.coords;
  if (ac > 60) {
    gpsTxt = 'Sinal de GPS fraco.';
    return;
  }
  aqui = [a, o];
  gpsTxt = 'GPS ligado.';
  const b = ativo();
  if (!b) return;
  const n = { p: aqui, t: p.timestamp };
  if (!ult) {
    ult = n;
    pulso();
    return;
  }
  const d = dist(ult.p, aqui),
    s = (n.t - ult.t) / 1000;
  if (d * 1000 < Math.max(15, ac)) return;
  if (s <= 0 || (d * 1000) / s > 45) return; // parado ou salto do sinal
  if (s > 120 && d > 1) b.falha = 1;
  b.gps = (b.gps || 0) + d;
  ult = n;
  if (Date.now() - gravou > 15e3) {
    gravou = b.upd = Date.now();
    salvar();
  }
  pulso();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    travar();
    ligarGPS();
    refazer();
  } else salvar();
});

// ---------- telas
const TELAS = [
  ['agora', 'Agora'],
  ['onde', 'Onde ir'],
  ['corrida', 'Corrida'],
  ['resumo', 'Ganhos'],
  ['carro', 'Carro'],
  ['meta', 'Meta'],
];
const existe = (h) => h === 'historico' || h === 'ajustes' || TELAS.some((t) => t[0] === h);
let tela = existe(location.hash.slice(1)) ? location.hash.slice(1) : 'agora',
  calc = { val: '18', ate: '1,5', km: '6,5', min: '27' },
  todos = false;
const nReg = (i) => S.c.reg[i] ?? 'Região';
const chips = (sel) =>
  `<div class="chips">${S.c.reg.map((r, i) => `<button data-a="reg" data-v="${i}" aria-pressed="${i === sel}">${esc(r)}</button>`).join('')}</div>`;
const CARRO =
  '<rect x="10" y="3" width="10" height="6" rx="2" fill="#000"/><rect x="42" y="3" width="10" height="6" rx="2" fill="#000"/><rect x="10" y="31" width="10" height="6" rx="2" fill="#000"/><rect x="42" y="31" width="10" height="6" rx="2" fill="#000"/><rect x="3" y="6" width="56" height="28" rx="9" fill="#fff" stroke="#22262b"/><path d="M40 9q8 11 0 22l-7-3V12zM15 11l7 3v12l-7 3q-4-9 0-18z" fill="#33424f"/><path d="M22 13h11v14H22z" fill="#dfe5ea"/><path d="M56 11v4M56 25v4" stroke="#ffb300" stroke-width="4" stroke-linecap="round"/><path d="M5 12v3M5 25v3" stroke="#d7322b" stroke-width="3" stroke-linecap="round"/>';
function vHojeApps() {
  const x = porApp(S.b, Date.now()).hoje;
  return card(
    `<h2>Hoje em cada app</h2><div class="trio cent"><div><span><i class="cu"></i>Uber</span><b>${rs(x.uber, 2)}</b></div><div><span><i class="cn"></i>99</span><b>${rs(x.n99, 2)}</b></div><div class="soma"><span>Uber + 99</span><b>${rs(x.total, 2)}</b></div></div>`,
  );
}
function vAgora() {
  const t = Date.now(),
    b = ativo(),
    m = metas(S.b, S.c, t),
    rz = rodizio(S.c.placa, t),
    pend = vivos(S.b).filter((x) => x.fim && !temValor(x));
  const p = m.meta ? Math.min(1, m.ganho / m.meta) : m.meta === 0 ? 1 : 0,
    falta = m.meta == null ? null : Math.max(0, m.meta - m.ganho),
    al = [];
  if (m.tempo >= 12 * H)
    al.push(
      'Você passou de 12 horas hoje. Pare e descanse. Se esqueceu o turno aberto, encerre e corrija a hora do fim.',
    );
  if (rz)
    al.push(
      rz.agora
        ? `Rodízio agora para a sua placa, até ${rz.b}h. Evite o centro expandido.`
        : `Hoje é seu rodízio, das ${rz.a}h às ${rz.b}h. Confira se não está suspenso.`,
    );
  return `<section class="sign"><div class="in"><div class="row sb"><h1>${b ? esc(nReg(b.reg)) : 'Meta de hoje'}</h1><button class="red" data-a="ir" data-v="ajustes" aria-label="Ajustes">${icone('ajustes')}</button></div>
 <div><p class="mut">${b ? 'Turno aberto' : dataL(t)}. ${m.meta == null ? 'Com estes custos, a conta não fecha' : falta ? (m.ganho ? 'Falta para a meta de hoje' : 'Fazer hoje, somando Uber e 99') : 'Meta de hoje batida. Você fez'}</p><p class="big">${m.meta == null ? '—' : rs(falta || m.ganho)}</p></div>
 <div class="road" role="img" aria-label="${Math.round(p * 100)}% da meta de hoje"><i></i><u style="width:${10 + p * 82}%"></u><svg style="left:${10 + p * 82}%" viewBox="0 0 62 40">${CARRO}</svg><em>Meta ${m.meta == null ? '' : rs(m.meta)}</em></div>
 <div class="figs"><div><b id="tempo">${hm(m.tempo)}</b><span>${m.meta == null ? 'hoje' : 'de ' + hm(m.horas * H) + ' previstas'}</span></div><div><b>${m.rh == null ? '—' : rs(m.rh)}</b><span>por hora hoje</span></div><div><b id="km">${m.temKm ? nm(m.km) : '—'}</b><span>km hoje</span></div></div>
 ${b ? `<button class="go" data-a="valores">Atualizar ganhos</button><div class="row"><button data-a="trocar" style="flex:1">Trocar região</button><button data-a="encerrar" style="flex:1">Encerrar turno</button></div><p class="mut">Mexa no app só com o carro parado. <span id="gps">${esc(gpsTxt)}</span></p>` : `<button class="go" data-a="iniciar">Iniciar turno</button>`}</div></section>
 <section class="in">${DEMO ? '<div class="note y row sb"><span>Você está vendo dados de exemplo.</span><button data-a="sair">Usar com meus dados</button></div>' : !S.c.upd && !S.b.length ? '<div class="note"><p>A meta e os custos começam com valores de exemplo. Troque pelos seus antes do primeiro turno.</p><div class="row" style="margin-top:10px"><button data-a="ir" data-v="meta">Construir minha meta</button><button data-a="ir" data-v="carro">Informar custos do carro</button><button data-a="demo">Ver com dados de exemplo</button></div></div>' : ''}${al.map((a) => `<p class="note y">${esc(a)}</p>`).join('')}
 ${pend.length ? `<div class="note row sb"><span>${pend.length === 1 ? '1 bloco sem ganhos lançados.' : pend.length + ' blocos sem ganhos lançados.'}</span><button data-a="editar" data-v="${esc(pend.at(-1).id)}">Preencher</button></div>` : ''}
 ${vHojeApps()}
 <div class="card"><h2>Este mês: ${rs(m.feito)} de ${rs(m.preciso)}</h2><div class="bar"><i style="width:${m.preciso ? Math.max(0, Math.min(100, (m.feito / m.preciso) * 100)) : 100}%"></i></div>
 <p class="mut">Já sem combustível${S.c.carro === 'Próprio' ? ' e manutenção' : ''}. O alvo soma ${rs(S.c.meta)} da sua meta e ${rs(S.c.fixo)} de custos fixos do carro ${S.c.carro === 'Próprio' ? 'próprio' : 'de locadora'}${m.frac < 1 ? `, na proporção de quem começou no dia ${m.d0}` : ''}. Conta com ${m.restam} ${m.restam === 1 ? 'dia' : 'dias'} de trabalho até o fim do mês.</p>
 <p class="mut">${m.av.minha ? `Previsão pela sua média: ${rs(m.av.rh)} por hora.` : `Previsão de ${rs(m.av.rh)} por hora. Passa a usar a sua média quando os dias anteriores somarem 10 horas.`}</p></div>
 <p class="mut" id="estado">${txtEstado()}</p></section>`;
}
function vOnde() {
  const t = Date.now(),
    fx = faixaDe(t),
    td = tipoDia(t),
    R = ranking(S.b, fx, td, S.c.rh),
    F = fatias(S.b),
    mx = Math.max(1, ...R.r.map((x) => x.rh));
  const M = somar(F, (f) => f.reg + '-' + f.fx),
    regs = S.c.reg.map((_, i) => i).filter((i) => F.some((f) => f.reg === i)),
    vals = Object.values(M).map((x) => x.g / x.h),
    lo = Math.min(...vals),
    hi = Math.max(...vals);
  const q =
      R.nivel === 0
        ? `${TIPO[td]}, ${nomeFaixa(fx)}`
        : R.nivel === 1
          ? `${nomeFaixa(fx)}, em qualquer dia`
          : 'todos os horários',
    col = FAIXAS.slice(0, -1);
  return `<section class="in"><h1>Onde ir agora</h1>${
    R.r.length
      ? `<p class="mut">Seu histórico: ${q}.${R.nivel ? ' Ainda faltam dados para este dia e horário exatos.' : ''}</p>
 <div class="card">${R.r.map((x, i) => `<div class="rank${i ? '' : ' top'}"><b>${esc(nReg(x.reg))}</b><b>${rs(x.rh)}/h</b><div class="bar"><i style="width:${(x.rh / mx) * 100}%"></i></div><span class="mut">${nm(x.h)} h no histórico${x.h < 5 ? ', poucos dados' : ''}</span></div>`).join('')}</div>
 <p class="note">Regiões com poucas horas pesam menos na ordem. Compare com o mapa de demanda da Uber e da 99: este app não enxerga a procura da cidade ao vivo.</p>
 <div class="card"><h2>R$ por hora em cada horário</h2><div class="scroll"><table><thead><tr><th>Região</th>${col.map((_, i) => `<th>${nomeFaixa(i)}</th>`).join('')}</tr></thead><tbody>${regs
   .map(
     (r) =>
       `<tr><th>${esc(nReg(r))}</th>${col
         .map((_, i) => {
           const x = M[r + '-' + i];
           if (!x) return '<td></td>';
           const v = x.g / x.h,
             a = hi > lo ? (v - lo) / (hi - lo) : 0.5;
           return `<td class="${x.h < 5 ? 'few' : ''}" style="background:color-mix(in srgb,var(--y) ${a > 0.5 ? 90 : a > 0.25 ? 35 : 12}%,var(--soft));${a > 0.5 ? 'color:#14201b' : ''}">${Math.round(v)}</td>`;
         })
         .join('')}</tr>`,
   )
   .join(
     '',
   )}</tbody></table></div><p class="mut">Borda tracejada: menos de 5 horas, ainda não confie.</p></div>`
      : `<p>Ainda não há ganhos lançados. Depois de meia hora em uma região, ela aparece aqui com o quanto rendeu por hora.</p><p class="note">Nas primeiras duas semanas, repita as mesmas 3 ou 4 regiões em horários diferentes. Assim a comparação fica confiável mais cedo.</p>`
  }</section>`;
}
function vCorrida() {
  return `<section class="in"><h1>Vale a corrida?</h1><p class="mut">Use parado. Os números iniciais são um exemplo.</p>
 <div class="card g2">${[
   ['val', 'Valor (R$)'],
   ['min', 'Minutos no total'],
   ['ate', 'Km até o passageiro'],
   ['km', 'Km da corrida'],
 ]
   .map(
     ([k, l]) =>
       `<label for="c-${k}">${l}<input id="c-${k}" inputmode="decimal" value="${esc(calc[k])}"></label>`,
   )
   .join('')}</div><div id="verd" class="card" aria-live="polite"></div></section>`;
}
function verd() {
  const o = {},
    e = $('verd');
  if (!e) return;
  for (const k in calc) o[k] = num(calc[k]);
  if (!(o.val > 0 && o.min > 0 && o.km > 0 && o.ate != null && o.ate >= 0)) {
    e.innerHTML = '<p class="mut">Preencha os quatro campos para ver a resposta.</p>';
    return;
  }
  const r = corrida(o, S.c, S.c.rh);
  e.innerHTML = `<p class="verd ${r.ok === 2 ? 's' : r.ok ? '' : 'n'}">${r.v}</p><p>${rs(r.k, 2)} por km e ${rs(r.h)} por hora. Sobram ${rs(r.s, 2)} depois do combustível${S.c.carro === 'Próprio' ? ' e da manutenção' : ''}.</p><p class="mut">Seu mínimo: ${rs(S.c.minkm, 2)} por km e ${rs(S.c.rh)} por hora. “Depende” bate só um dos dois. Mude em Ajustes.</p>`;
}
function vHist() {
  const T = vivos(S.b).reverse(),
    L = todos ? T : T.slice(0, 150),
    g = {};
  for (const b of L) (g[chave(b.ini)] ??= []).push(b);
  return `<section class="in"><div class="row sb"><h1>Ganhos</h1><button data-a="novo">Adicionar bloco</button></div>${segGanhos()}<div id="lista" class="card">
 ${
   L.length
     ? Object.values(g)
         .map(
           (l) =>
             `<h2 style="margin-top:18px">${dataL(diaOp(l[0].ini))}: ${rs(
               l.reduce((s, b) => s + bruto(b), 0),
               2,
             )}</h2>${l.map((b) => `<button class="item" data-a="${b.fim ? 'editar' : 'valores'}" data-v="${esc(b.id)}"><span><b>${esc(nReg(b.reg))}</b><br><span class="mut">${hora(b.ini)} a ${b.fim ? hora(b.fim) : 'agora'}${kmDe(b) != null ? ', ' + nm(kmDe(b)) + ' km' : ''}${horasVal(b) > 0.05 ? ', ' + rs(bruto(b) / horasVal(b)) + '/h' : ''}${b.rat ? ', valor dividido pelo tempo' : ''}${b.falha ? ', GPS com falha' : ''}</span></span><strong>${temValor(b) ? rs(bruto(b), 2) : 'Preencher'}</strong></button>`).join('')}`,
         )
         .join('')
     : '<p>Nenhum bloco ainda. Inicie um turno ou adicione um que você já fez.</p>'
 }</div>
 ${T.length > L.length ? `<button data-a="todos">Mostrar os ${T.length} blocos</button>` : ''}
 ${L.length ? '<div class="row"><button data-a="csv">Baixar CSV</button><button data-a="planilha">Copiar tabela</button></div>' : ''}</section>`;
}
let res = null;
const segGanhos = () =>
  `<div class="seg">${[
    ['resumo', 'Resumo'],
    ['historico', 'Blocos lançados'],
  ]
    .map(([k, l]) => `<button data-a="ir" data-v="${k}" aria-pressed="${k === tela}">${l}</button>`)
    .join('')}</div>`;
const APPS = { juntos: 'Juntos', uber: 'Uber', n99: '99' };
const doApp = (d, app) => (app === 'juntos' ? d.uber + d.n99 : d[app]);
function vPorApp() {
  const p = porApp(S.b, Date.now()),
    lin = (nome, k, cor) =>
      `<tr${k === 'total' ? ' class="soma"' : ''}><th>${cor ? `<i class="${cor}"></i>` : ''}${nome}</th>${['hoje', 'sete', 'mes'].map((c) => `<td>${rs(p[c][k], 2).slice(3)}</td>`).join('')}</tr>`;
  return `<div class="card"><h2>Uber, 99 e os dois juntos (R$)</h2><table class="tab apps"><thead><tr><th>App</th><th>Hoje</th><th>7 dias</th><th>Este mês</th></tr></thead><tbody>${lin('Uber', 'uber', 'cu')}${lin('99', 'n99', 'cn')}${lin('Juntos', 'total')}</tbody></table></div>`;
}
function vResumo() {
  const n = S.ui.dias,
    app = APPS[S.ui.app] ? S.ui.app : 'juntos',
    r = (res = resumo(S.b, S.c, Date.now(), n)),
    junto = app === 'juntos',
    total = doApp(r, app),
    antes = junto ? r.anterior : app === 'uber' ? r.antesUber : r.antesN99,
    vals = r.dias.map((d) => doApp(d, app)),
    mx = Math.max(1, ...vals),
    pc = (x) => Math.round((x / r.total) * 100);
  const seg = (ac, sel, ops) =>
    `<div class="seg">${ops.map(([v, l]) => `<button data-a="${ac}" data-v="${v}" aria-pressed="${String(v) === String(sel)}">${l}</button>`).join('')}</div>`;
  const topo = `<h1>Ganhos</h1>${segGanhos()}${vPorApp()}<h2>Detalhe do período</h2>${seg('app', app, Object.entries(APPS))}${seg(
    'dias',
    n,
    [
      [7, '7 dias'],
      [30, '30 dias'],
    ],
  )}`;
  if (!total)
    return `<section class="in">${topo}<p>Nenhum ganho ${junto ? '' : `da ${APPS[app]} `}lançado neste período. Ele aparece aqui assim que você salvar o primeiro.</p></section>`;
  const va = antes > 0 ? total / antes - 1 : null,
    com = vals.filter((v) => v > 0).length,
    melhor = vals.indexOf(Math.max(...vals)),
    fig = (v, t) => `<div><b>${v}</b><span>${t}</span></div>`,
    rot = (d) =>
      d.data
        .toLocaleDateString('pt-BR', n === 7 ? { weekday: 'short' } : { day: '2-digit', month: '2-digit' })
        .replace('.', '');
  const figs = junto
    ? fig(rs(r.sobra), 'depois do custo por km') +
      fig(r.rh == null ? '—' : rs(r.rh, 2), 'por hora') +
      fig(r.rkm == null ? '—' : rs(r.rkm, 2), 'por km') +
      fig(nm(r.h) + ' h', 'trabalhadas') +
      fig(nm(r.km, 0) + ' km', 'rodados') +
      fig(com, (com === 1 ? 'dia' : 'dias') + ' com ganho')
    : fig(pc(total) + '%', 'do total dos dois') +
      fig(rs(total / com), 'em média por dia com ganho') +
      fig(com, (com === 1 ? 'dia' : 'dias') + ' com ganho');
  return `<section class="in">${topo}<div class="card"><div><p class="mut">${junto ? 'Uber + 99' : APPS[app]}, bruto em ${n} dias</p><p class="big">${rs(total)}</p>${va == null ? '' : `<p class="mut">${Math.abs(va) < 0.005 ? 'Igual aos' : `${Math.round(Math.abs(va) * 100)}% ${va > 0 ? 'a mais' : 'a menos'} que nos`} ${n} dias anteriores</p>`}</div>
 <div class="figs est">${figs}</div></div>
 ${junto ? '' : '<p class="mut">Horas e km aparecem em Juntos, porque os dois apps ficam ligados ao mesmo tempo.</p>'}
 <div class="card"><div class="row sb"><h2>Ganho por dia</h2>${junto ? `<span class="leg"><i class="cu"></i>Uber ${pc(r.uber)}% <i class="cn"></i>99 ${100 - pc(r.uber)}%</span>` : ''}</div>
 <p class="mut" id="lido" aria-live="polite">Melhor dia: ${dataL(r.dias[melhor].data)}, ${rs(vals[melhor])}. Toque em um dia para ver o valor.</p>
 <div class="dias">${r.dias
   .map((d, i) => {
     const col = (k, cor) =>
       junto || app === k ? `<i class="${cor}" style="height:${(d[k] / mx) * 100}%"></i>` : '';
     return `<button data-a="dia" data-v="${i}" aria-label="${dataL(d.data)}: ${rs(vals[i])}"><span class="col">${col('n99', 'cn')}${col('uber', 'cu')}</span><small>${n === 7 || (n - 1 - i) % 7 === 0 ? rot(d) : ''}</small></button>`;
   })
   .join('')}</div>
 <details><summary>Ver dia a dia em tabela</summary><table class="tab"><thead><tr><th>Dia</th><th>Uber</th><th>99</th><th>Juntos</th></tr></thead><tbody>${r.dias
   .slice()
   .reverse()
   .filter((d) => d.uber + d.n99)
   .map(
     (d) =>
       `<tr><th>${dataL(d.data)}</th><td>${rs(d.uber)}</td><td>${rs(d.n99)}</td><td>${rs(d.uber + d.n99)}</td></tr>`,
   )
   .join('')}</tbody></table></details></div></section>`;
}
function lerDia(i) {
  const d = res?.dias[i],
    e = $('lido');
  if (!d || !e) return;
  e.textContent =
    d.uber + d.n99
      ? `${dataL(d.data)}: ${rs(d.uber + d.n99)} em ${nm(d.h)} h. Uber ${rs(d.uber)}, 99 ${rs(d.n99)}.`
      : `${dataL(d.data)}: sem ganhos.`;
  for (const b of document.querySelectorAll('.dias button'))
    b.classList.toggle('on', b.dataset.v === String(i));
}
for (const ev of ['pointerover', 'focusin'])
  document.addEventListener(ev, (e) => {
    const b = e.target.closest?.('.dias button');
    if (b) lerDia(+b.dataset.v);
  });
// Traços de 24 × 24, no mesmo peso.
const ICONES = {
  agora: 'M4 18a8 8 0 1 1 16 0M12 18l4-6',
  onde: 'M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  corrida: 'M5 12.5l4.5 4.5L19 7',
  resumo: 'M5 20v-7M12 20V5M19 20v-10',
  carro: 'M4 16v-3.5l2-5.5h12l2 5.5V16zM4 12.5h16M7 16v2.5M17 16v2.5',
  meta: 'M6 21V4M6 5h11l-2.5 3.5L17 12H6',
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
};
const icone = (k) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[k]}"/></svg>`;
const card = (h, c = '') => `<div class="card ${c}">${h}</div>`;
function vMeta() {
  const c = S.c,
    p = planoMeta(c),
    cheio = c.itens.length >= MAX_ITENS,
    limite = p.horasSemana > 60;
  return `<section class="in"><h1>Construir minha meta</h1><p class="mut">Tudo aqui é editável. Crie, renomeie ou remova itens; o app soma e recalcula.</p>
 ${card(`<label for="m-nome">Nome da meta<input id="m-nome" maxlength="40" value="${esc(c.nome)}"></label>
  <div class="itens">${c.itens
    .map(
      (x, i) =>
        `<div class="itm"><input id="i-n-${i}" data-item="${i}" data-campo="n" maxlength="40" aria-label="Nome do item ${i + 1}" placeholder="Nome do item" value="${esc(x.n)}"><input id="i-v-${i}" data-item="${i}" data-campo="v" inputmode="decimal" aria-label="Valor por mês do item ${i + 1}, em reais" placeholder="R$ por mês" value="${x.v ? din(x.v) : ''}"><button class="x" data-a="tirar" data-v="${i}" aria-label="Remover ${esc(x.n || 'item ' + (i + 1))}">×</button></div>`,
    )
    .join('')}</div>
  ${cheio ? `<p class="mut">Limite de ${MAX_ITENS} itens.</p>` : '<button class="w" data-a="somar">Adicionar item</button>'}
  <div class="total"><span>${esc(c.nome || 'Total')}</span><b>${rs(c.meta)}</b><span>por mês, livres</span></div>`)}
 ${card(`<h2>Sua jornada</h2><div class="g2"><label for="a-dias">Dias por semana<input id="a-dias" data-c="dias" inputmode="decimal" value="${txt(c.dias)}"></label><label for="a-horasDia">Horas por dia<input id="a-horasDia" data-c="horasDia" inputmode="decimal" value="${txt(c.horasDia)}"></label></div>`)}
 ${
   c.meta
     ? `${card(
         `<p class="lab">Cada hora precisa render</p><p class="big">${rs(p.porHora, 2)}</p><p>${
           p.cabe
             ? `Cabe na sua previsão de ${rs(c.rh)} por hora. Nesse ritmo, você levaria ${rs(p.sobraria)} por mês.`
             : `Sua previsão é ${rs(c.rh)} por hora. ${isFinite(p.horasDiaPrecisa) ? `Para alcançar a meta nesse ritmo, seriam ${nm(p.horasDiaPrecisa)} horas por dia.` : 'Com os custos atuais, aumentar as horas não resolve.'}`
         }</p>${limite || (!p.cabe && p.horasDiaPrecisa * c.dias > 60) ? '<p>Mais de 60 horas por semana é jornada pesada. Reduza itens ou custos antes de aumentar as horas.</p>' : ''}`,
         'escuro',
       )}
 ${card(`<h2>Quanto fazer, somando Uber e 99</h2><div class="trio"><div><span>Por dia</span><b>${rs(p.dia)}</b></div><div><span>Por semana</span><b>${rs(p.semana)}</b></div><div><span>Por mês</span><b>${rs(p.bruto)}</b></div></div>
  <div class="pilha" role="img" aria-label="${rs(c.meta)} livres e ${rs(p.carro)} do carro"><i class="livre" style="flex:${c.meta}"></i><i class="custo" style="flex:${p.carro}"></i></div>
  <p class="leg"><i class="livre"></i>${rs(c.meta)} livres <i class="custo"></i>${rs(p.carro)} do carro</p><p class="mut">O carro soma custos fixos, combustível e manutenção nessa jornada.</p><button class="w" data-a="ir" data-v="carro">Ver custos do carro</button>`)}`
     : '<p>Coloque um valor em pelo menos um item para ver o plano.</p>'
 }
 <button class="w" data-a="ir" data-v="ajustes">Abrir ajustes</button></section>`;
}
const CATS = {
  proprio: ['Próprio', 'Carro próprio e custos fixos'],
  locadora: ['Alugado', 'Carro de locadora e custos'],
};
const CUSTOS = {
  proprio: [
    [
      'Custos fixos',
      [
        ['seguro', 'Seguro (R$ por ano)'],
        ['ipva', 'IPVA e licenciamento (R$ por ano)'],
        ['parcela', 'Parcela do financiamento (R$ por mês)', 'Zero se o carro está quitado.'],
        ['desval', 'Desvalorização (R$ por mês)', 'Quanto o carro perde de valor por ano ÷ 12.'],
        ['lavagem', 'Lavagem (R$ por mês)'],
        ['outros', 'Outros (R$ por mês)', 'Garagem, celular, internet.'],
      ],
    ],
    [
      'Custos por km',
      [
        ['consumo', 'Consumo (km por litro)'],
        ['prev', 'Manutenção preventiva (R$ por km)', 'Óleo, filtros, pneus e freios.'],
      ],
    ],
  ],
  locadora: [
    [
      'Contrato',
      [
        ['aluguel', 'Aluguel (R$ por semana)'],
        ['protecao', 'Proteção ou taxas (R$ por semana)', 'Zero se já vem no aluguel.'],
        ['franquia', 'Km incluídos por semana'],
        ['excedente', 'Km excedente (R$ por km)', 'Zero se a quilometragem é livre.'],
        ['caucao', 'Caução (R$)', 'Não entra no custo: volta no fim, se não houver débito.'],
      ],
    ],
    [
      'Outros custos',
      [
        ['lavagem', 'Lavagem (R$ por mês)'],
        ['outros', 'Outros (R$ por mês)', 'Garagem, celular, internet.'],
        ['consumo', 'Consumo (km por litro)'],
      ],
    ],
  ],
};
function vCarro() {
  const c = S.c,
    uso = catDe(c),
    cat = CATS[S.ui.ver] ? S.ui.ver : uso,
    x = c.custos[cat],
    R = { proprio: contaCarro(c, 'proprio'), locadora: contaCarro(c, 'locadora') },
    r = R[cat];
  const hs = (h) => (isFinite(h) ? nm(h, 0) + ' h' : 'Não fecha'),
    mx = Math.max(1, ...Object.values(R).map((y) => (isFinite(y.horas) ? y.horas : 0))),
    [a, b] = [R.proprio.horas, R.locadora.horas];
  const fim =
    !isFinite(a) && !isFinite(b)
      ? 'Com estes valores, nenhum dos dois alcança a meta.'
      : Math.abs(a - b) < 0.5
        ? 'Os dois pedem praticamente a mesma jornada.'
        : `O carro ${a < b ? 'próprio' : 'de locadora'} pede ${isFinite(a) && isFinite(b) ? nm(Math.abs(a - b), 0) + ' horas a menos por semana.' : 'menos. O outro não alcança a meta com estes valores.'}`;
  return `<section class="in"><h1>Carro</h1><div class="seg">${[
    ['proprio', 'Carro próprio'],
    ['locadora', 'Carro de locadora'],
  ]
    .map(([k, l]) => `<button data-a="ver" data-v="${k}" aria-pressed="${k === cat}">${l}</button>`)
    .join('')}</div>
 <div class="card"><h2>${CATS[cat][1]}</h2>
 <div class="figs est"><div><b>${rs(r.fixo)}</b><span>fixo por mês</span></div><div><b>${rs(r.porKm, 2)}</b><span>por km rodado</span></div><div><b>${hs(r.paga)}</b><span>por semana só para pagar o carro</span></div></div>
 ${r.extra > 0 ? `<p class="note">Para a sua meta, você rodaria ${isFinite(r.km) ? 'cerca de ' + nm(r.km, 0) + ' km por semana' : 'bem mais que a franquia'}. O excedente soma ${rs(r.extra)} por mês e já entra nas metas.</p>` : ''}
 ${cat === uso ? '<p class="mut">Este é o carro usado nas suas metas.</p>' : `<button class="go" data-a="usar" data-v="${cat}">Usar este carro nas metas</button>`}</div>
 ${CUSTOS[cat].map(([t, l]) => `<div class="card"><h2>${t}</h2><div class="campos">${l.map(([k, n, s]) => `<label for="k-${cat}-${k}">${n}${s ? `<small>${s}</small>` : ''}<input id="k-${cat}-${k}" data-k="${k}" data-cat="${cat}" inputmode="decimal" value="${txt(x[k])}"></label>`).join('')}</div></div>`).join('')}
 <div class="card"><label for="a-comb">Combustível (R$ por litro)<small>Vale para os dois carros.</small><input id="a-comb" data-c="comb" inputmode="decimal" value="${txt(c.comb)}"></label></div>
 <div class="card"><h2>Horas por semana para levar ${rs(c.meta)} por mês</h2>
 <div>${['proprio', 'locadora'].map((k) => `<div class="rank${k === uso ? ' top' : ''}"><b>${k === 'proprio' ? 'Próprio' : 'Locadora'}</b><b>${hs(R[k].horas)}</b><div class="bar"><i style="width:${isFinite(R[k].horas) ? (R[k].horas / mx) * 100 : 100}%"></i></div><span class="mut">${isFinite(R[k].horas) ? `${rs(R[k].bruto)} brutos por mês${R[k].horas > 72 ? ', jornada inviável' : R[k].horas > 60 ? ', jornada pesada' : ''}` : 'O custo por hora passa do ganho'}</span></div>`).join('')}</div>
 <p>${fim}</p><p class="mut">Conta com ${rs(c.rh)} por hora e ${nm(c.kmh)} km por hora, iguais para os dois. Mude em Ajustes.</p></div></section>`;
}
const CAMPOS = [
  ['rh', 'Mínimo por hora (R$)', 'Também é a previsão até você somar 10 horas.'],
  ['minkm', 'Mínimo por km da corrida (R$)'],
  ['kmh', 'Km rodados por hora', 'Usado quando faltam os km.'],
];
function vAjustes() {
  const c = S.c;
  return `<section class="in"><h1>Ajustes</h1><p class="mut">Os valores iniciais são exemplos. Cada campo salva ao sair dele. A meta fica em Meta e os custos, em Carro.</p>
 <div class="card"><div class="campos">  ${CAMPOS.map(([k, l, s]) => `<label for="a-${k}">${l}${s ? `<small>${s}</small>` : ''}<input id="a-${k}" data-c="${k}" inputmode="decimal" value="${txt(c[k])}"></label>`).join('')}
 <label for="a-placa">Final da placa<small>Para avisar do rodízio. Deixe vazio se não quiser.</small><input id="a-placa" data-c="placa" inputmode="numeric" maxlength="1" value="${esc(c.placa)}"></label></div></div>
 <div class="card"> <div><span class="lab">Medir km pelo GPS</span><div class="seg">${[
   ['1', 'Sim'],
   ['', 'Não'],
 ]
   .map(([v, l]) => `<button data-a="gps" data-v="${v}" aria-pressed="${!!v === S.ui.gps}">${l}</button>`)
   .join('')}</div><p class="mut">A tela precisa ficar ligada, com este app à frente.</p></div>
 <details><summary>Nomes das regiões</summary>${c.reg.map((r, i) => `<label for="r-${i}" style="margin-top:12px">Região ${i + 1}<input id="r-${i}" data-r="${i}" maxlength="40" value="${esc(r)}"></label>`).join('')}</details>
 </div><div class="card"><h2>Backup</h2><div class="row"><button data-a="baixar">Baixar backup</button><button data-a="backup">Copiar backup</button></div><label for="arq">Restaurar<small>Escolha o arquivo ou cole o texto do backup. Nada do que já existe é apagado.</small><input id="arq" type="file" accept=".json,application/json"></label><label for="colar">Texto do backup<textarea id="colar" rows="3"></textarea></label><button data-a="restaurar">Restaurar backup</button><p class="err" id="errB" role="alert"></p></div></section>`;
}
function tudo() {
  $('nav').innerHTML = TELAS.map(
    ([k, l]) =>
      `<button data-a="ir" data-v="${k}"${k === tela || (k === 'resumo' && tela === 'historico') ? ' aria-current="page"' : ''}>${icone(k)}<span>${l}</span></button>`,
  ).join('');
  const y = $('tela').scrollTop;
  $('tela').innerHTML = {
    agora: vAgora,
    onde: vOnde,
    corrida: vCorrida,
    resumo: vResumo,
    carro: vCarro,
    historico: vHist,
    meta: vMeta,
    ajustes: vAjustes,
  }[tela]();
  verd();
  $('tela').scrollTop = y;
}
function refazer() {
  const a = document.activeElement;
  if (!$('tela').contains(a) || !/INPUT|TEXTAREA/.test(a.tagName)) tudo();
}
function ir(t) {
  tela = t;
  tudo();
  $('tela').scrollTop = 0;
  try {
    history.replaceState(null, '', '#' + t);
  } catch {}
}
let minuto = Math.floor(Date.now() / MIN);
function pulso() {
  if (tela !== 'agora') return;
  const n = Math.floor(Date.now() / MIN);
  if (n !== minuto) {
    minuto = n;
    refazer();
    return;
  }
  const b = ativo();
  if (!b) return;
  $('gps').textContent = gpsTxt;
  if (b.gps > 0.3) $('km').textContent = nm(metas(S.b, S.c, Date.now()).km);
}
setInterval(pulso, 1000);

// ---------- folhas
let F = null; // {tipo,id,reg}
const inp = (id, l, v, s = '', x = 'inputmode="decimal"') =>
  `<label for="${id}">${l}${s ? `<small>${s}</small>` : ''}<input id="${id}" ${x} value="${esc(v)}"></label>`;
const segModo = () =>
  `<div class="seg">${[
    ['dia', 'Total de hoje no app'],
    ['bloco', 'Só este bloco'],
  ]
    .map(([v, l]) => `<button data-a="modo" data-v="${v}" aria-pressed="${S.ui.modo === v}">${l}</button>`)
    .join('')}</div>`;
function ganhosDe(b) {
  if (S.ui.modo === 'bloco') return [b.uber, b.n99];
  const d = vivos(S.b).filter((x) => chave(x.ini) === chave(b.ini)),
    f = (k) => (d.some((x) => x[k] != null) ? d.reduce((s, x) => s + (x[k] || 0), 0) : null);
  return [f('uber'), f('n99')];
}
const VOLTAR = '<button class="txt w" data-a="fechar">Voltar</button>',
  ERR = '<p class="err" id="errF" role="alert"></p>';
function abrir(f) {
  F = f;
  const b = f.id && S.b.find((x) => x.id === f.id);
  let h = '';
  if (f.tipo === 'iniciar')
    h = `<h2>Em que região você começa?</h2>${chips(f.reg)}${inp('f-odo', 'Hodômetro agora (km)', '', 'Opcional. Com ele, o app calcula os km do turno.')}${ERR}<button class="go" data-a="ok">Começar</button>`;
  if (['valores', 'trocar', 'encerrar'].includes(f.tipo)) {
    const [u, n] = ganhosDe(b),
      tr = vivos(S.b).some((x) => x.turno === b.turno && (x.odo != null || x.odo0 != null));
    h = `<h2>${{ valores: 'Quanto você fez?', trocar: 'Para onde você vai?', encerrar: 'Encerrar turno' }[f.tipo]}</h2>${f.tipo === 'trocar' ? chips(f.reg) + `<h2>Ganhos até aqui</h2>` : ''}${segModo()}<div class="g2">${inp('f-u', 'Uber (R$)', din(u))}${inp('f-n', '99 (R$)', din(n))}</div>${inp('f-odo', 'Hodômetro agora (km)', '', tr ? 'Opcional.' : 'Opcional. Sem leitura no início, conta daqui em diante.')}${f.tipo === 'encerrar' ? inp('f-fim', 'Hora do fim', '', 'Vazio = agora. Preencha se esqueceu de encerrar.', 'type="time"') : ''}${ERR}<button class="go" data-a="ok">${{ valores: 'Salvar ganhos', trocar: 'Salvar e trocar', encerrar: 'Encerrar turno' }[f.tipo]}</button>${f.tipo !== 'valores' ? `<button class="w" data-a="depois">${f.tipo === 'trocar' ? 'Trocar' : 'Encerrar'} e lançar depois</button>` : ''}`;
  }
  if (f.tipo === 'editar') {
    const t = b || { ini: Date.now(), reg: f.reg };
    h = `<h2>${b ? 'Editar bloco' : 'Adicionar bloco'}</h2><label for="f-reg">Região<select id="f-reg">${S.c.reg.map((r, i) => `<option value="${i}"${i === t.reg ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label>${inp('f-dia', 'Dia do início', campoData(t.ini), '', 'type="date"')}<div class="g2">${inp('f-ini', 'Início', b ? hora(t.ini) : '', '', 'type="time"')}${inp('f-fim', 'Fim', b ? hora(t.fim) : '', '', 'type="time"')}${inp('f-u', 'Uber neste bloco (R$)', din(t.uber))}${inp('f-n', '99 neste bloco (R$)', din(t.n99))}</div>${inp('f-km', 'Km rodados no bloco', b ? txt(kmDe(b)) : '', 'Vazio = estimado pela média.')}${ERR}<button class="go" data-a="ok">Salvar</button>${b ? '<button class="danger w" data-a="apagar">Apagar bloco</button>' : ''}`;
  }
  $('folha').innerHTML = `<div class="in">${h}${VOLTAR}</div>`;
  if (!$('folha').open) $('folha').showModal();
}
function fechar() {
  F = null;
  if ($('folha').open) $('folha').close();
}
$('folha').addEventListener('close', () => {
  F = null;
});
const val = (i) => $(i)?.value ?? '';
const hodo = () => num(val('f-odo').replace(/\./g, ''));
function confirmar(semValor) {
  const E = (t) => {
      $('errF').textContent = t;
      $('errF').scrollIntoView({ block: 'nearest' });
    },
    t = Date.now(),
    b = F.id && S.b.find((x) => x.id === F.id);
  const u = num(val('f-u')),
    n = num(val('f-n'));
  if (Number.isNaN(u) || Number.isNaN(n)) return E('Ganhos: use só números, como 123,45.');
  const o = hodo();
  if (Number.isNaN(o)) return E('Hodômetro: use só números.');
  if (F.tipo === 'iniciar') {
    if (ativo()) return E('Já existe um turno aberto.');
    if (sobrepoe(S.b, { ini: t, fim: null })) return E('Já há um bloco lançado neste horário.');
    const x = novo({ ini: t, fim: null, reg: F.reg, odo0: o });
    x.turno = x.id;
    S.b.push(x);
    S.ui.reg = F.reg;
    fechar();
    salvar();
    ligarGPS();
    ir('agora');
    return;
  }
  if (F.tipo === 'editar') {
    const i = val('f-ini'),
      f = val('f-fim'),
      k = num(val('f-km'));
    if (Number.isNaN(k)) return E('Km: use só números.');
    if (!val('f-dia') || !i || !f) return E('Preencha dia, início e fim.');
    let a = new Date(val('f-dia') + 'T' + i).getTime(),
      z = new Date(val('f-dia') + 'T' + f).getTime();
    const mesmo = b && hora(b.ini) === i && campoData(b.ini) === val('f-dia') && hora(b.fim) === f;
    if (mesmo) {
      a = b.ini;
      z = b.fim;
    } else if (z <= a) z = new Date(a + 24 * H).setHours(...f.split(':').map(Number), 0, 0);
    if (z - a > 16 * H) return E('O bloco passa de 16 horas. Confira início e fim.');
    if (z > t + MIN) return E('O fim está no futuro. Confira o dia e a hora.');
    const x = { ini: a, fim: z, reg: +val('f-reg'), uber: u, n99: n, upd: t, valT: z, rat: false };
    if (u == null && n != null) x.uber = 0;
    if (n == null && u != null) x.n99 = 0;
    if (sobrepoe(S.b, { ...x, id: b?.id })) return E('Este horário se sobrepõe a outro bloco.');
    if (k == null) {
      x.km = null;
      x.gps = 0;
    } else if (!b || kmDe(b) == null || k !== cent(kmDe(b))) x.km = k;
    if (b) Object.assign(b, x);
    else {
      const y = novo(x);
      y.turno = y.id;
      S.b.push(y);
    }
    S.ui.reg = x.reg;
    fechar();
    salvar();
    tudo();
    toast('Bloco salvo.');
    return;
  }
  let fim = t;
  if (F.tipo === 'encerrar' && val('f-fim')) {
    fim = new Date(campoData(t) + 'T' + val('f-fim')).getTime();
    if (fim > t) fim -= 24 * H;
    if (fim <= b.ini) return E(`O fim precisa ser depois do início, às ${hora(b.ini)}.`);
  }
  if (F.tipo === 'trocar' && F.reg === b.reg) return E('Escolha uma região diferente da atual.');
  const foto = JSON.stringify(S.b),
    volta = (m) => {
      S.b = JSON.parse(foto);
      E(m);
    };
  let alvo = b;
  if (semValor) alvo = adiar(S.b, b, fim, novo({}).id, t);
  else if (F.tipo !== 'valores') {
    b.fim = fim;
    if (b.valT != null) b.valT = fim;
    b.upd = t;
  }
  if (!semValor) {
    if (u == null && n == null) return volta('Digite ao menos um valor. Sem corridas, digite 0.');
    const r = lancar(S.b, b, { uber: u, n99: n }, S.ui.modo, fim);
    if (r.erro) return volta(r.erro);
  }
  if (o != null) {
    const r = lerHodo(S.b, alvo, o, fim);
    if (r.erro) return volta(r.erro);
  }
  for (const x of S.b) if (x.upd === fim) x.upd = t;
  const tipo = F.tipo,
    reg = F.reg;
  if (tipo === 'trocar') {
    S.b.push(novo({ ini: t, fim: null, reg, turno: b.turno }));
    S.ui.reg = reg;
  }
  if (tipo === 'encerrar') pararGPS();
  fechar();
  salvar();
  tudo();
  toast(
    { valores: 'Ganhos salvos.', trocar: 'Agora em ' + nReg(reg) + '.', encerrar: 'Turno encerrado.' }[tipo],
  );
}
async function copiar(t, ok) {
  try {
    await navigator.clipboard.writeText(t);
    toast(ok);
  } catch {
    F = { tipo: 'texto' };
    $('folha').innerHTML =
      `<div class="in"><h2>Copie o texto abaixo</h2><textarea rows="8" readonly></textarea>${VOLTAR}</div>`;
    $('folha').showModal();
    const a = $('folha').querySelector('textarea');
    a.value = t;
    a.select();
  }
}
// Planilha: uma linha por app. Com Uber e 99 no mesmo bloco, o tempo e os km são divididos pelo ganho, para não contar horas em dobro.
function linhas() {
  const out = [];
  for (const b of vivos(S.b)) {
    if (!b.fim || !temValor(b)) continue;
    const g = bruto(b),
      k = kmOuEst(b, S.c);
    let t = b.ini;
    const ps = [
      ['Uber', b.uber || 0],
      ['99', b.n99 || 0],
    ].filter((p) => p[1] > 0);
    if (!ps.length) ps.push(['Uber', 0]);
    ps.forEach(([a, v], i) => {
      const q = g ? v / g : 1,
        e = i === ps.length - 1 ? b.fim : t + (b.fim - b.ini) * q;
      out.push([
        new Date(t).toLocaleDateString('pt-BR'),
        hora(t),
        hora(e),
        a,
        nReg(b.reg),
        txt(v),
        txt(k * q),
      ]);
      t = e;
    });
  }
  return out;
}
function mudarItens(itens) {
  S.c = aplicarCarro({ ...S.c, itens, meta: somaItens(itens), upd: Date.now() });
  salvar();
  if (tela === 'meta') tudo();
}
const CAB = ['Data', 'Início', 'Fim', 'App', 'Região', 'Bruto (R$)', 'Km'];
const pacote = () => JSON.stringify({ copiloto: 1, b: S.b, c: S.c });
// Aspas protegem o separador; o apóstrofo impede que a planilha leia um nome como fórmula.
const celula = (x) => {
  const s = String(x),
    t = /^[=+\-@\t]/.test(s) ? "'" + s : s;
  return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
};
function baixar(nome, tipo, texto) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  toast('Arquivo ' + nome + ' gerado.');
}
const A = {
  ir: (v) => ir(v),
  iniciar: () => abrir({ tipo: 'iniciar', reg: (aqui && regiaoPerto(aqui)) ?? S.ui.reg }),
  novo: () => abrir({ tipo: 'editar', reg: S.ui.reg }),
  editar: (v) => abrir({ tipo: 'editar', id: v }),
  valores: () => abrir({ tipo: 'valores', id: ativo().id }),
  trocar: () => {
    const b = ativo();
    abrir({ tipo: 'trocar', id: b.id, reg: (aqui && regiaoPerto(aqui)) ?? b.reg });
  },
  encerrar: () => abrir({ tipo: 'encerrar', id: ativo().id }),
  reg: (v) => {
    F.reg = +v;
    for (const b of $('folha').querySelectorAll('[data-a=reg]'))
      b.setAttribute('aria-pressed', b.dataset.v === v);
  },
  modo: (v) => {
    S.ui.modo = v;
    salvar();
    for (const b of $('folha').querySelectorAll('[data-a=modo]'))
      b.setAttribute('aria-pressed', b.dataset.v === v);
    const [u, n] = ganhosDe(S.b.find((x) => x.id === F.id));
    $('f-u').value = din(u);
    $('f-n').value = din(n);
  },
  ok: () => confirmar(false),
  depois: () => confirmar(true),
  fechar,
  todos: () => {
    todos = true;
    tudo();
  },
  apagar: () => {
    const id = F.id,
      m = (d) => {
        const b = S.b.find((x) => x.id === id);
        b.del = d;
        b.upd = Date.now();
        salvar();
        tudo();
      };
    fechar();
    m(true);
    toast('Bloco apagado.', () => m(false));
  },
  ver: (v) => {
    S.ui.ver = v;
    salvar();
    tudo();
  },
  usar: (v) => {
    S.c = aplicarCarro({ ...S.c, carro: CATS[v][0], upd: Date.now() });
    salvar();
    tudo();
    toast('Metas recalculadas para ' + (v === 'proprio' ? 'o carro próprio.' : 'o carro de locadora.'));
  },
  gps: (v) => {
    S.ui.gps = !!v;
    salvar();
    v ? ligarGPS() : pararGPS();
    tudo();
  },
  planilha: () =>
    copiar(
      linhas()
        .map((l) => l.join('\t'))
        .join('\n'),
      'Copiado. Cole em uma planilha.',
    ),
  csv: () =>
    baixar(
      'ganhos.csv',
      'text/csv',
      '\ufeff' + [CAB, ...linhas()].map((l) => l.map(celula).join(';')).join('\r\n'),
    ),
  baixar: () => baixar('copiloto-backup.json', 'application/json', pacote()),
  demo: () => {
    location.search = '?demo';
  },
  sair: () => {
    location.href = location.pathname;
  },
  dias: (v) => {
    S.ui.dias = +v;
    salvar();
    tudo();
  },
  somar: () => {
    mudarItens([...S.c.itens, { n: '', v: 0 }]);
    $('i-n-' + (S.c.itens.length - 1))?.focus();
  },
  tirar: (v) => {
    const antes = S.c.itens;
    mudarItens(antes.filter((_, i) => i !== +v));
    toast('Item removido.', () => mudarItens(antes));
  },
  app: (v) => {
    S.ui.app = v;
    salvar();
    tudo();
  },
  dia: (v) => {
    lerDia(+v);
  },
  backup: () => copiar(pacote(), 'Backup copiado. Guarde em uma nota sua.'),
  restaurar: () => {
    let x;
    try {
      x = JSON.parse($('colar').value);
    } catch {}
    if (!x || !x.copiloto || !Array.isArray(x.b)) {
      $('errB').textContent = 'Este texto não é um backup deste app.';
      return;
    }
    let n = 0;
    for (const y of x.b) {
      const b = validarBloco(y);
      if (b && mesclar(b)) n++;
    }
    const c = validarConfig(x.c);
    if (c && c.upd > S.c.upd) S.c = c;
    salvar();
    tudo();
    toast(n === 1 ? '1 bloco restaurado.' : n + ' blocos restaurados.');
  },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (b) A[b.dataset.a](b.dataset.v);
});
document.addEventListener('input', (e) => {
  const i = e.target.id;
  if (i.startsWith('c-')) {
    calc[i.slice(2)] = e.target.value;
    verd();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'arq') {
    e.target.files[0]?.text().then((t) => {
      $('colar').value = t;
      A.restaurar();
    });
    return;
  }
  const { c, r, k, cat, item, campo } = e.target.dataset;
  if (e.target.id === 'm-nome') S.c.nome = e.target.value.trim();
  else if (item != null) {
    const v = campo === 'n' ? e.target.value.trim() : (num(e.target.value) ?? 0);
    if (Number.isNaN(v)) {
      toast('Use só números, como 1.500 ou 350,50.');
      e.target.value = din(S.c.itens[item].v);
      return;
    }
    S.c.itens = S.c.itens.map((x, i) => (i === +item ? { ...x, [campo]: v } : x));
    S.c.meta = somaItens(S.c.itens);
  } else if (r != null) {
    const v = e.target.value.trim();
    if (!v) {
      e.target.value = S.c.reg[r];
      return;
    }
    S.c.reg = S.c.reg.map((x, i) => (i === +r ? v : x));
  } else if (k) {
    const v = num(e.target.value);
    if (v == null || Number.isNaN(v) || (k === 'consumo' && v <= 0)) {
      toast('Número inválido. Mantive o valor anterior.');
      e.target.value = txt(S.c.custos[cat][k]);
      return;
    }
    S.c.custos = { ...S.c.custos, [cat]: { ...S.c.custos[cat], [k]: v } };
  } else if (c === 'placa') {
    const v = e.target.value.trim();
    if (v && !/^\d$/.test(v)) {
      toast('Final da placa: um número de 0 a 9.');
      e.target.value = S.c.placa;
      return;
    }
    S.c.placa = v;
  } else if (c) {
    const v = num(e.target.value),
      z = c === 'minkm';
    if (
      v == null ||
      Number.isNaN(v) ||
      (!z && v <= 0) ||
      (c === 'dias' && v > 7) ||
      (c === 'horasDia' && v > 16)
    ) {
      toast(
        c === 'dias'
          ? 'Use de 1 a 7 dias. Mantive o valor anterior.'
          : c === 'horasDia'
            ? 'Use até 16 horas. Mantive o valor anterior.'
            : 'Número inválido. Mantive o valor anterior.',
      );
      e.target.value = txt(S.c[c]);
      return;
    }
    S.c[c] = v;
  } else return;
  S.c = aplicarCarro({ ...S.c, upd: Date.now() });
  salvar();
  toast('Ajuste salvo.');
  if (tela === 'carro' || tela === 'meta')
    setTimeout(() => {
      const f = document.activeElement?.id;
      tudo();
      if (f && $(f)) $(f).focus({ preventScroll: true });
    });
});
$('folha').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
    e.preventDefault();
    $('folha').querySelector('[data-a=ok]')?.click();
  }
});
addEventListener('hashchange', () => {
  const h = location.hash.slice(1);
  if (h !== tela && existe(h)) ir(h);
});
addEventListener('storage', (e) => {
  if (!DEMO && e.key === K && e.newValue) {
    try {
      const x = JSON.parse(e.newValue);
      let m = false;
      for (const b of x.b) if (mesclar(b)) m = true;
      if (x.c.upd > S.c.upd) {
        S.c = x.c;
        m = true;
      }
      if (m) refazer();
    } catch {}
  }
});
tudo();
ligarGPS();
if (location.protocol.startsWith('http')) navigator.serviceWorker?.register('sw.js').catch(() => {});
