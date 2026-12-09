/* =====================================================================
   Football Intelligence AI — Informe interactivo v2
   Lee window.FI_DATA = { dossier, analisis, meta } y arma la página.
   Todo se calcula con los datos del informe; nada se inventa.
   ===================================================================== */
(function () {
  const D = window.FI_DATA || {};
  const d = D.dossier || {}, a = D.analisis || {}, meta = D.meta || {};
  const P = d.partido || {}, NL = P.local?.nombre || 'Local', NV = P.visitante?.nombre || 'Visitante';
  const ST = d.estadisticas || {}, SL = ST.local || {}, SV = ST.visitante || {};
  const JUG = d.jugadores || [];
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => { if (v === null || v === undefined || v === '') return null; const n = parseFloat(String(v).replace('%', '')); return isNaN(n) ? null : n; };
  const ronda = (r) => String(r || '').replace('Regular Season - ', 'Fecha ');
  const ape = (n) => String(n || '').split(' ').slice(-1)[0];
  const fecha = (iso) => new Intl.DateTimeFormat('es-AR', { timeZone: 'Europe/Madrid', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) + ' (hora de España)';
  const sideCls = (e) => (e === 'visitante' ? 'vis' : 'loc');
  const teamName = (e) => (e === 'visitante' ? NV : NL);
  const fmt = (v, dec = 2) => (v === null || v === undefined ? '–' : (Number.isInteger(+v) ? String(v) : Number(v).toFixed(dec)));

  /* ---------- estructura ---------- */
  const SIN_IA = meta.modelo === 'reglas';
  const SECCIONES = [
    ['resumen', 'Resumen'], ['analitica', 'Analítica'], ['jugadores', 'Jugadores'],
    ['modelo', 'Modelo previo'], ['ia', 'Análisis IA'], ['fuentes', 'Fuentes'],
  ];
  document.title = `${a.titulo || `${NL} ${P.goles_local}-${P.goles_visitante} ${NV}`} · Football Intelligence`;
  function fiNav(active, pre) {
    const it = [['inicio', 'Inicio', 'index.html'], ['proxima', 'Próxima fecha', 'proxima.html'], ['informes', 'Informes', 'informes.html'], ['jugadores', 'Jugadores y equipos', 'explorador.html']];
    return `<header class="fi-nav"><a class="brand" href="${pre}index.html">⚽ Football Intelligence</a><nav>${it.map(([k, t, h]) => `<a href="${pre}${h}" class="${k === active ? 'on' : ''}">${t}</a>`).join('')}</nav></header>`;
  }
  const LIGA_K = (({ 'premier league': 'premier', 'serie a': 'seriea', 'bundesliga': 'bundesliga', 'ligue 1': 'ligue1' })[String(P.liga || '').toLowerCase()] || 'laliga');
  const root = $('#app');
  root.innerHTML = `
  ${fiNav('informes', '../')}<div class="top"><a href="../informes.html#liga=${LIGA_K}&fecha=${(String(P.ronda || '').match(/(\d+)\s*$/) || [0, ''])[1]}">← ${esc(P.liga)} · ${esc(ronda(P.ronda))}</a><span></span></div>
  <div class="card"><div class="score">
    <div class="team"><img src="${esc(P.local?.logo)}" alt=""><div class="n loc">${esc(NL)}</div></div>
    <div><div class="res">${P.goles_local} – ${P.goles_visitante}</div><div class="ht">Descanso ${esc(P.descanso || '')}</div></div>
    <div class="team"><img src="${esc(P.visitante?.logo)}" alt=""><div class="n vis">${esc(NV)}</div></div></div>
    <p class="mut small center">${esc(fecha(P.fecha))} · ${esc(P.estadio || '')} · Árbitro: ${esc(P.arbitro || '–')}</p></div>
  <h1>${esc(a.titulo || '')}</h1><p class="mut">${esc(a.bajada || '')}</p>
  <nav class="tabs">${SECCIONES.filter(([id]) => !(SIN_IA && id === 'ia')).map(([id, t], i) => `<button data-t="${id}" class="${i ? '' : 'on'}">${t}</button>`).join('')}</nav>
  ${SECCIONES.map(([id], i) => `<section id="s-${id}" class="${i ? 'hide' : ''}"></section>`).join('')}`;
  root.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => {
    root.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
    SECCIONES.forEach(([id]) => $('#s-' + id).classList.toggle('hide', id !== b.dataset.t));
    if (b.dataset.t === 'jugadores' && !window.__radarDone) { drawRadar(); window.__radarDone = true; }
    history.replaceState(null, '', '#' + b.dataset.t);
  }));

  /* ---------- 1. Resumen ---------- */
  const kpi = (l, x, y) => `<div class="kpi"><div class="v"><span class="loc">${x ?? '–'}</span> · <span class="vis">${y ?? '–'}</span></div><div class="l">${l}</div></div>`;
  $('#s-resumen').innerHTML = `
  <div class="card"><h2>Resumen ejecutivo <span class="badge">${SIN_IA ? 'Resumen automático' : 'Match Analyst'}</span></h2><p>${esc(a.resumen || '')}</p>
   <div class="grid3">${kpi('xG (goles esperados)', SL.expected_goals, SV.expected_goals)}${kpi('Posesión', SL['Ball Possession'], SV['Ball Possession'])}${kpi('Tiros (al arco)', `${SL['Total Shots'] ?? '–'} (${SL['Shots on Goal'] ?? '–'})`, `${SV['Total Shots'] ?? '–'} (${SV['Shots on Goal'] ?? '–'})`)}</div></div>
  <div class="card"><h2>Línea de tiempo <span class="mut small">· tocá un evento para ver el detalle</span></h2><div id="tl"></div><div id="tl-det" class="det mut">Elegí un evento.</div></div>
  <div class="grid2"><div class="card"><h2>Figuras</h2>${(a.figuras || []).map((f) => `<div class="key"><h3 class="${sideCls(f.equipo)}">${esc(f.nombre)}</h3><div>${esc(f.motivo)}</div></div>`).join('')}</div>
  <div class="card"><h2>Lo que preocupa</h2>${(a.preocupaciones || []).map((f) => `<div class="key"><h3 class="${sideCls(f.equipo)}">${esc(teamName(f.equipo))}</h3><div>${esc(f.texto)}</div></div>`).join('')}</div></div>`;
  timeline();

  function timeline() {
    const ev = d.eventos || [];
    const W = 960, H = 170, x0 = 30, x1 = 930, mid = 85;
    const maxMin = Math.max(95, ...ev.map((e) => (e.minuto || 0) + (e.extra || 0)));
    const X = (m) => x0 + ((x1 - x0) * Math.min(m, maxMin)) / maxMin;
    const icon = (e) => e.tipo === 'Goal' ? (e.detalle === 'Missed Penalty' ? '✗' : '⚽') : e.tipo === 'Card' ? (String(e.detalle).includes('Red') ? '🟥' : '🟨') : e.tipo === 'subst' ? '⇄' : e.tipo === 'Var' ? 'VAR' : '•';
    const used = {};
    let gl = 0, gv = 0;
    const marks = ev.map((e, i) => {
      const m = (e.minuto || 0) + (e.extra || 0), up = e.equipo !== 'visitante';
      if (e.tipo === 'Goal' && e.detalle !== 'Missed Penalty') { if ((e.detalle === 'Own Goal') ? !up : up) gl++; else gv++; }
      e._marcador = `${gl}-${gv}`;
      const k = `${up}-${Math.round(m / 4)}`; used[k] = (used[k] || 0) + 1;
      const y = up ? mid - 22 - (used[k] - 1) * 18 : mid + 30 + (used[k] - 1) * 18, big = e.tipo === 'Goal';
      return `<g class="ev" data-i="${i}"><line x1="${X(m)}" x2="${X(m)}" y1="${mid}" y2="${up ? y + 6 : y - 14}" stroke="${up ? 'var(--loc)' : 'var(--vis)'}" stroke-opacity=".5"/>
        <circle cx="${X(m)}" cy="${y - 5}" r="11" fill="transparent"/><text x="${X(m)}" y="${y}" text-anchor="middle" font-size="${big ? 16 : 12}">${esc(icon(e))}</text>
        ${big ? `<text x="${X(m)}" y="${up ? y - 16 : y + 14}" text-anchor="middle" font-size="11" fill="var(--mut)">${esc(ape(e.jugador))} ${m}'</text>` : ''}</g>`;
    }).join('');
    const ticks = [0, 15, 30, 45, 60, 75, 90].map((t) => `<text x="${X(t)}" y="${mid - 2}" text-anchor="middle" font-size="10" fill="var(--mut)">${t}'</text>`).join('');
    $('#tl').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%"><line x1="${x0}" x2="${x1}" y1="${mid}" y2="${mid}" stroke="var(--line)" stroke-width="2"/>${ticks}${marks}
      <text x="${x0}" y="16" font-size="11" fill="var(--loc)">▲ ${esc(NL)}</text><text x="${x0}" y="${H - 4}" font-size="11" fill="var(--vis)">▼ ${esc(NV)}</text></svg>`;
    const TIPOS = { Goal: 'Gol', Card: 'Tarjeta', subst: 'Cambio', Var: 'VAR' };
    $('#tl').querySelectorAll('.ev').forEach((g) => (g.onclick = () => {
      const e = ev[+g.dataset.i], m = (e.minuto || 0) + (e.extra || 0);
      const j = JUG.find((x) => x.nombre === e.jugador);
      const pj = j?.partido;
      $('#tl-det').classList.remove('mut');
      $('#tl-det').innerHTML = `<b>${m}' · ${esc(TIPOS[e.tipo] || e.tipo)}</b> (${esc(e.detalle || '')}) · <span class="${sideCls(e.equipo)}">${esc(teamName(e.equipo))}</span><br>
        ${esc(e.tipo === 'subst' ? 'Entra/sale' : 'Jugador')}: <b>${esc(e.jugador || '–')}</b>${e.asistencia ? ` · ${e.tipo === 'subst' ? 'Cambio por' : 'Asistencia'}: <b>${esc(e.asistencia)}</b>` : ''}${e.comentario ? ` · ${esc(e.comentario)}` : ''}<br>
        Marcador después del evento: <b>${e._marcador}</b>${pj ? `<br><span class="small mut">Partido de ${esc(ape(e.jugador))}: ${pj.minutos}' · nota ${pj.nota ?? '–'} · ${pj.tiros} tiros (${pj.tiros_arco} al arco) · ${pj.pases_clave} pases clave · ${pj.duelos_ganados}/${pj.duelos} duelos</span>` : ''}`;
    }));
  }

  /* ---------- 2. Analítica ---------- */
  const STATS = {
    'Ataque': [['expected_goals', 'xG'], ['Total Shots', 'Tiros'], ['Shots on Goal', 'Tiros al arco'], ['Shots insidebox', 'Tiros en el área'], ['Shots outsidebox', 'Tiros de afuera'], ['Blocked Shots', 'Tiros bloqueados'], ['Corner Kicks', 'Córners'], ['Offsides', 'Fueras de juego']],
    'Posesión': [['Ball Possession', 'Posesión', 1], ['Total passes', 'Pases'], ['Passes accurate', 'Pases precisos'], ['Passes %', 'Precisión de pase', 1]],
    'Defensa': [['Goalkeeper Saves', 'Atajadas'], ['goals_prevented', 'Goles evitados (arquero)']],
    'Disciplina': [['Fouls', 'Faltas'], ['Yellow Cards', 'Amarillas'], ['Red Cards', 'Rojas']],
  };
  $('#s-analitica').innerHTML = `
  <div class="card"><h2>Estadísticas comparadas</h2><div class="pills" id="cat">${['Todas', ...Object.keys(STATS)].map((c, i) => `<button class="${i ? '' : 'on'}" data-c="${c}">${c}</button>`).join('')}</div><div id="cmp"></div></div>
  <div class="card"><h2>Alineaciones y notas <span class="mut small">· pasá el mouse por un jugador</span></h2>${pitch()}<p class="small mut">Nota de API-Football: <span style="color:#22c55e">■</span> 7.5+ · <span style="color:#eab308">■</span> 6.8–7.4 · <span style="color:#ef4444">■</span> menos de 6.8</p></div>
  <div class="card"><h2>Forma reciente: xG a favor y en contra, últimos 5</h2><div class="grid2">${forma('local')}${forma('visitante')}</div></div>
  <div class="card"><h2>Contexto de temporada (antes del partido)</h2>${tablaTemporada()}</div>`;
  const drawCmp = (cat) => {
    const rows = cat === 'Todas' ? Object.values(STATS).flat() : STATS[cat];
    $('#cmp').innerHTML = rows.map(([k, l, pct]) => {
      const x = num(SL[k]), y = num(SV[k]); if (x === null && y === null) return '';
      const A = x ?? 0, B = y ?? 0, t = Math.abs(A) + Math.abs(B) || 1, fa = pct ? A : (Math.abs(A) / t) * 100, fb = pct ? B : (Math.abs(B) / t) * 100;
      const sh = (v, raw) => v === null ? '–' : pct ? `${v}%` : String(raw).includes('.') ? (+v).toFixed(2) : v;
      return `<div class="cmp"><div class="vl ${A > B ? 'win' : ''}">${sh(x, SL[k])}</div><div class="bar l"><span style="width:${Math.min(100, fa).toFixed(0)}%"></span></div><div class="lab">${l}</div><div class="bar r"><span style="width:${Math.min(100, fb).toFixed(0)}%"></span></div><div class="vr ${B > A ? 'win' : ''}">${sh(y, SV[k])}</div></div>`;
    }).join('') || '<p class="mut">Sin datos para esta categoría.</p>';
  };
  drawCmp('Todas');
  $('#cat').querySelectorAll('button').forEach((b) => (b.onclick = () => { $('#cat').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); drawCmp(b.dataset.c); }));
  ['local', 'visitante'].forEach((s) => {
    const lst = (d.forma || {})[s] || [], el = document.getElementById('f-' + s);
    if (el && window.Chart && lst.length) new Chart(el, { type: 'bar', data: { labels: lst.map((f) => f.rival), datasets: [{ label: 'xG a favor', data: lst.map((f) => num(f.xg_favor)), backgroundColor: '#22c55e' }, { label: 'xG en contra', data: lst.map((f) => num(f.xg_contra)), backgroundColor: '#ef4444' }] }, options: chartOpts() });
  });

  function chartOpts() { return { plugins: { legend: { labels: { color: '#94a3bd' } }, tooltip: { mode: 'index' } }, scales: { x: { ticks: { color: '#94a3bd' }, grid: { display: false } }, y: { beginAtZero: true, ticks: { color: '#94a3bd' }, grid: { color: '#24324d' } } } }; }
  function forma(s) {
    const lst = (d.forma || {})[s] || [], n = teamName(s), c = sideCls(s);
    if (!lst.length) return `<div><h3 class="${c}">${esc(n)}</h3><p class="mut small">Sin partidos previos esta temporada.</p></div>`;
    return `<div><h3 class="${c}">${esc(n)}</h3><div>${lst.map((f) => `<span class="chip ${f.resultado}" title="${esc(`${f.fecha} ${f.condicion} vs ${f.rival} ${f.goles}`)}">${f.resultado}</span>`).join('')}</div><canvas id="f-${s}" height="170"></canvas>
     <table><tr><th>Rival</th><th></th><th>Res.</th><th class="n">xG</th><th class="n">xGC</th></tr>${lst.slice().reverse().map((f) => `<tr><td>${esc(f.rival)}</td><td class="mut">${f.condicion}</td><td>${esc(f.goles)}</td><td class="n">${f.xg_favor ?? '–'}</td><td class="n">${f.xg_contra ?? '–'}</td></tr>`).join('')}</table></div>`;
  }
  function tablaTemporada() {
    const t = d.temporada || {};
    const row = (x, s) => `<tr><td class="${sideCls(s)}">${esc(teamName(s))}</td>${x ? `<td>${x.puesto_previo ?? '–'}º</td><td class="n">${x.puntos_previos ?? '–'}</td><td class="n">${x.puntos_por_partido ?? '–'}</td><td class="n">${x.goles_favor ?? '–'} / ${x.goles_contra ?? '–'}</td><td class="n">${x.xg_favor ?? '–'} / ${x.xg_contra ?? '–'}</td><td class="n">${x.posesion ?? '–'}%</td>` : '<td colspan="6">–</td>'}</tr>`;
    return `<div class="scroll"><table><tr><th>Equipo</th><th>Puesto</th><th class="n">Pts</th><th class="n">Pts/PJ</th><th class="n">GF / GC por PJ</th><th class="n">xG / xGC por PJ</th><th class="n">Posesión</th></tr>${row(t.local, 'local')}${row(t.visitante, 'visitante')}</table></div>`;
  }
  function pitch() {
    const al = d.alineaciones || {}, W = 960, H = 560, pad = 30;
    const side = (lst, home) => {
      const pl = (lst || []).filter((p) => p.grid); if (!pl.length) return '';
      const rows = Math.max(...pl.map((p) => +p.grid.split(':')[0]), 1), cols = {};
      pl.forEach((p) => { const [r, c] = p.grid.split(':').map(Number); cols[r] = Math.max(cols[r] || 0, c); });
      return pl.map((p) => {
        const [r, c] = p.grid.split(':').map(Number), span = W / 2 - pad - 110, xr = rows === 1 ? 0 : (r - 1) / (rows - 1);
        const x = home ? pad + 40 + xr * span : W - pad - 40 - xr * span, y = pad + (home ? 1 - (c - 0.5) / cols[r] : (c - 0.5) / cols[r]) * (H - 2 * pad);
        const nt = num(p.nota), col = nt === null ? '#64748b' : nt >= 7.5 ? '#22c55e' : nt >= 6.8 ? '#eab308' : '#ef4444';
        return `<g><circle cx="${x}" cy="${y}" r="17" fill="${home ? 'var(--loc)' : 'var(--vis)'}"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="#0b1220">${esc(p.numero ?? '')}</text>
          <text x="${x}" y="${y + 33}" text-anchor="middle" font-size="12" fill="#fff">${esc(ape(p.nombre))}</text>
          ${nt !== null ? `<rect x="${x + 11}" y="${y - 25}" width="28" height="15" rx="4" fill="${col}"/><text x="${x + 25}" y="${y - 14}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0b1220">${nt.toFixed(1)}</text>` : ''}
          <title>${esc(`${p.nombre} · ${p.pos} · ${p.minutos ?? 0}' · nota ${nt ?? '–'}`)}</title></g>`;
      }).join('');
    };
    return `<svg viewBox="0 0 ${W} ${H}" width="100%"><rect x="${pad}" y="${pad}" width="${W - 2 * pad}" height="${H - 2 * pad}" rx="6" fill="#14532d" stroke="#3f7f55" stroke-width="2"/>
      <line x1="${W / 2}" x2="${W / 2}" y1="${pad}" y2="${H - pad}" stroke="#3f7f55" stroke-width="2"/><circle cx="${W / 2}" cy="${H / 2}" r="60" fill="none" stroke="#3f7f55" stroke-width="2"/>
      <rect x="${pad}" y="${H / 2 - 110}" width="110" height="220" fill="none" stroke="#3f7f55" stroke-width="2"/><rect x="${W - pad - 110}" y="${H / 2 - 110}" width="110" height="220" fill="none" stroke="#3f7f55" stroke-width="2"/>
      ${side(al.local?.titulares, true)}${side(al.visitante?.titulares, false)}
      <text x="${pad + 8}" y="${pad - 10}" font-size="12" fill="var(--loc)">${esc(NL)} · ${esc(al.local?.formacion || '')} · DT ${esc(al.local?.dt || '–')}</text>
      <text x="${W - pad - 8}" y="${pad - 10}" text-anchor="end" font-size="12" fill="var(--vis)">${esc(NV)} · ${esc(al.visitante?.formacion || '')} · DT ${esc(al.visitante?.dt || '–')}</text></svg>`;
  }

  /* ---------- 3. Jugadores: tabla ordenable + radar de percentiles ---------- */
  const COLS = [['nombre', 'Jugador'], ['pos', 'Pos'], ['minutos', 'Min'], ['nota', 'Nota'], ['goles', 'G'], ['asistencias', 'A'], ['tiros', 'Tiros'], ['tiros_arco', 'Al arco'], ['pases_clave', 'P. clave'], ['pases', 'Pases'], ['precision_pases', '% pase'], ['regates', 'Regates'], ['duelos_ganados', 'Duelos G'], ['rec', 'Recup.']];
  const RADAR = [['goles90', 'Goles/90'], ['asist90', 'Asist./90'], ['tiros90', 'Tiros/90'], ['pases_clave90', 'P. clave/90'], ['pases90', 'Pases/90'], ['precision_pases', '% pase'], ['regates90', 'Regates/90'], ['duelos_pct', '% duelos'], ['recuperaciones90', 'Recup./90'], ['nota_media', 'Nota media']];
  const RADAR_GK = [['atajadas90', 'Atajadas/90'], ['pases90', 'Pases/90'], ['precision_pases', '% pase'], ['duelos_pct', '% duelos'], ['nota_media', 'Nota media']];
  const POS = { G: 'arqueros', D: 'defensores', M: 'mediocampistas', F: 'delanteros' };
  let filtro = 'todos', orden = ['nota', -1], sel = [];
  const val = (j, k) => k === 'nombre' ? j.nombre : k === 'pos' ? j.pos : k === 'rec' ? (j.partido.entradas || 0) + (j.partido.intercepciones || 0) : num(j.partido[k]);
  $('#s-jugadores').innerHTML = `
  <div class="card"><h2>Todos los jugadores del partido <span class="mut small">· tocá una columna para ordenar, tocá jugadores para compararlos (hasta 2)</span></h2>
   <div class="pills" id="eq"><button class="on" data-e="todos">Todos</button><button data-e="local">${esc(NL)}</button><button data-e="visitante">${esc(NV)}</button></div>
   <div class="scroll"><table id="tj"></table></div></div>
  <div class="card"><h2>Perfil de temporada: percentiles por posición</h2><p class="small mut" id="rad-txt"></p><div class="radar"><canvas id="rad"></canvas></div><div id="rad-tab"></div>
   <p class="small mut">Percentil = qué porcentaje de jugadores de la misma posición, liga y temporada (mínimo 270 minutos) tiene un valor menor. 100 = el mejor de la muestra. Métricas por 90 minutos calculadas con las estadísticas de API-Football.</p></div>`;
  const drawTable = () => {
    let rows = JUG.filter((j) => filtro === 'todos' || j.equipo === filtro);
    rows = rows.slice().sort((x, y) => { const A = val(x, orden[0]), B = val(y, orden[0]); if (A === B) return 0; if (A === null) return 1; if (B === null) return -1; return (A > B ? 1 : -1) * orden[1]; });
    $('#tj').innerHTML = `<tr>${COLS.map(([k, l]) => `<th data-k="${k}" class="${k === 'nombre' || k === 'pos' ? '' : 'n'} sort">${l}${orden[0] === k ? (orden[1] > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr>` +
      rows.map((j) => `<tr data-id="${j.id}" class="${sel.includes(j.id) ? 'sel' : ''}"><td><span class="${sideCls(j.equipo)}">●</span> ${esc(j.nombre)}${j.titular ? '' : ' <span class="mut small">(s)</span>'}</td><td class="mut">${esc(j.pos || '')}</td>${COLS.slice(2).map(([k]) => `<td class="n">${k === 'precision_pases' ? (val(j, k) ?? '–') + (val(j, k) !== null ? '%' : '') : fmt(val(j, k), 1)}</td>`).join('')}</tr>`).join('');
    $('#tj').querySelectorAll('th').forEach((th) => (th.onclick = () => { orden = [th.dataset.k, orden[0] === th.dataset.k ? -orden[1] : -1]; drawTable(); }));
    $('#tj').querySelectorAll('tr[data-id]').forEach((tr) => (tr.onclick = () => { const id = +tr.dataset.id; sel = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id].slice(-2); drawTable(); drawRadar(); }));
  };
  $('#eq').querySelectorAll('button').forEach((b) => (b.onclick = () => { $('#eq').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); filtro = b.dataset.e; drawTable(); }));
  const top = JUG.filter((j) => j.percentiles).sort((x, y) => (num(y.partido.nota) || 0) - (num(x.partido.nota) || 0))[0];
  if (top) sel = [top.id];
  drawTable();
  let radarChart = null;
  function drawRadar() {
    const js = sel.map((id) => JUG.find((j) => j.id === id)).filter(Boolean);
    const el = $('#rad'); if (!el) return;
    if (!js.length) { $('#rad-txt').textContent = 'Elegí un jugador en la tabla.'; return; }
    const gk = js.every((j) => j.pos === 'G'), M = gk ? RADAR_GK : RADAR;
    const noP = js.filter((j) => !j.percentiles);
    $('#rad-txt').innerHTML = js.map((j) => `<b class="${sideCls(j.equipo)}">${esc(j.nombre)}</b> (${esc(POS[j.pos] || j.pos)}, ${j.temporada?.pj ?? 0} PJ, ${j.temporada?.minutos ?? 0}')${j.percentiles ? ` · comparado con ${j.percentiles.muestra} ${esc(POS[j.pos] || '')}` : ' · menos de 270 minutos: sin percentiles'}`).join('<br>');
    const colors = ['#a78bfa', '#22c55e'];
    const ds = js.filter((j) => j.percentiles).map((j, i) => ({ label: j.nombre, data: M.map(([k]) => j.percentiles[k] ?? 0), borderColor: colors[i], backgroundColor: colors[i] + '33', pointBackgroundColor: colors[i] }));
    if (radarChart) radarChart.destroy();
    if (window.Chart && ds.length) radarChart = new Chart(el, { type: 'radar', data: { labels: M.map(([, l]) => l), datasets: ds }, options: { scales: { r: { min: 0, max: 100, ticks: { display: false, stepSize: 25 }, grid: { color: '#24324d' }, angleLines: { color: '#24324d' }, pointLabels: { color: '#cbd5e1', font: { size: 12 } } } }, plugins: { legend: { labels: { color: '#cbd5e1' } }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: percentil ${c.raw}` } } } } });
    $('#rad-tab').innerHTML = `<div class="scroll"><table><tr><th>Métrica (temporada)</th>${js.map((j) => `<th class="n ${sideCls(j.equipo)}">${esc(ape(j.nombre))}</th>`).join('')}</tr>${M.map(([k, l]) => `<tr><td>${l}</td>${js.map((j) => `<td class="n">${fmt(j.temporada?.[k])}${j.percentiles ? ` <span class="mut small">(p${j.percentiles[k] ?? '–'})</span>` : ''}</td>`).join('')}</tr>`).join('')}</table></div>`;
    if (noP.length && !ds.length) $('#rad-txt').innerHTML += '<br>No hay percentiles para mostrar en el radar.';
  }

  /* ---------- 4. Modelo previo ---------- */
  const m = d.modelo_previo;
  $('#s-modelo').innerHTML = m ? `
  <div class="card"><h2>Lo que esperaba el modelo <span class="badge">Prediction Analyst · ${esc(m.modelo)}</span></h2>
   ${probBar(m.prob_local, m.prob_empate, m.prob_visita)}
   <p class="small mut">Goles esperados antes del partido: <b class="loc">${m.goles_esperados_local}</b> – <b class="vis">${m.goles_esperados_visitante}</b> · Marcador más probable: <b>${esc(m.marcador_mas_probable)}</b> · Probabilidad del resultado real (${P.goles_local}-${P.goles_visitante}): <b>${m.prob_resultado_real}%</b></p>
   <p>${esc(a.modelo || '')}</p></div>` : `<div class="card"><h2>Modelo previo</h2><p class="mut">Sin datos suficientes de temporada (mínimo 3 partidos por equipo) para calcular el modelo.</p></div>`;
  function probBar(l, e, v) { return `<div class="prob"><div style="width:${l}%;background:var(--loc)">${(+l).toFixed(1)}%</div><div style="width:${e}%;background:#cbd5e1">${(+e).toFixed(1)}%</div><div style="width:${v}%;background:var(--vis)">${(+v).toFixed(1)}%</div></div><p class="small mut center">${esc(NL)} gana · Empate · ${esc(NV)} gana</p>`; }
  /* ---------- 5. Análisis IA y recomendaciones ---------- */
  $('#s-ia').innerHTML = `
  <div class="card"><h2>Claves tácticas</h2>${(a.claves || []).map((k) => `<div class="key"><h3>${esc(k.titulo)}</h3><div>${esc(k.texto)}</div></div>`).join('')}
   <p class="small mut">Lectura construida con formaciones, cambios, estadísticas y eventos. API-Football no trae la ubicación de cada pase o tiro: las conclusiones espaciales son inferencias.</p></div>
  <div class="card opinion"><h2>Opinión del analista</h2><p>${esc(a.opinion || '')}</p><p class="small mut">Opinión generada por IA a partir de los datos de este informe; no es un hecho verificado.</p></div>
  <div class="card"><h2>Recomendaciones: qué mirar en los próximos partidos</h2><ul>${(a.a_seguir || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;

  /* ---------- 6. Fuentes y metodología ---------- */
  $('#s-fuentes').innerHTML = `<div class="card"><h2>Fuentes y metodología</h2><ul class="small">
   <li><b>Datos crudos:</b> ${esc(d.fuentes?.datos || 'API-Football')}, actualizados ${esc(String(d.fuentes?.detalle_actualizado || '').slice(0, 16).replace('T', ' '))} UTC.</li>
   <li><b>Métricas calculadas</b> (por 90, percentiles, promedios de temporada, tabla previa): en la base de datos de Football Intelligence con esos mismos datos. Percentiles por posición, liga y temporada, mínimo 270 minutos.</li>
   <li><b>Modelo previo:</b> ${esc(m?.modelo || 'Poisson sobre xG')}. Goles esperados = ataque del local × defensa del visitante × promedio de la liga (y viceversa), con datos anteriores al partido.</li>
   ${SIN_IA ? '<li><b>Resumen:</b> armado automáticamente por reglas con los datos de este informe, sin IA.</li>' : `<li><b>Interpretación:</b> IA (${esc(meta.modelo || '')}) con instrucciones de usar solo estos datos. Las secciones marcadas como IA son interpretación, no datos.</li>`}
   <li><b>Límites:</b> sin datos de eventos con coordenadas no hay mapas de tiros, de calor ni de pases; sin xA ni pases progresivos.</li>
   <li>Informe generado ${esc(String(meta.generado || '').slice(0, 16).replace('T', ' '))} UTC.</li></ul></div>`;

  if (location.hash) { const b = root.querySelector(`.tabs button[data-t="${location.hash.slice(1)}"]`); if (b) b.click(); }
})();
