/* SoldaCot Pro · aplicación. Pantallas: cotizaciones, cotización en una sola pantalla (dibujo en vivo y pestañas Medidas, Material, Cortes, Ganancia, Enviar), precios (con lectura de fotos de cotizaciones), ajustes. */
(function () {
  'use strict';
  const D = window.SCData, DB = window.SCDB, CALC = window.SCCalc, OCRP = window.SCOcr;
  const $app = document.getElementById('app');

  // ---------- utilidades ----------
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => 'S/ ' + (+n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const today = () => new Date().toISOString().slice(0, 10);
  const fdate = iso => { if (!iso) return ''; const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso); return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }); };
  const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'id' + Date.now() + Math.random().toString(16).slice(2);
  const num = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? d : n; };
  let toastT;
  function toast(t) {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2800);
  }
  const ICON = {
    home: 'M3 11 12 4l9 7M5 10v10h14V10', plus: 'M12 5v14M5 12h14', jobs: 'M4 7h16v12H4zM9 7V5h6v2', tag: 'M20 12 12 20 4 12V4h8zM8.5 8.5h.01',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z',
    back: 'M15 18l-6-6 6-6'
  };
  const svg = (d, w) => '<svg viewBox="0 0 24 24" width="' + (w || 22) + '" height="' + (w || 22) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const ORIG = { expediente: ['Expediente', 'amb'], historico: ['Precio histórico', 'amb'], angel: ['Dato de Angel', 'blu'], vacio: ['Falta llenar', ''], ejemplo: ['Regla de ejemplo', 'grn'], propio: ['Confirmado', 'blu'], falta: ['Falta precio', ''] };
  const chip = o => { const c = ORIG[o] || [o, '']; return '<span class="chip ' + c[1] + '">' + esc(c[0]) + '</span>'; };
  const ESTADOS = [['borrador', 'Borrador'], ['enviada', 'Enviada'], ['aceptada', 'Aceptada'], ['terminada', 'Terminada'], ['cobrada', 'Cobrada'], ['perdida', 'No se hizo']];
  const estadoTxt = e => (ESTADOS.find(x => x[0] === e) || ['', 'Borrador'])[1];
  const TIPO = { una: 'Una agua', dos: 'Dos aguas', tir: 'Tirolés' };

  // ---------- datos ----------
  const S = { rules: [], R: {}, prices: [], M: {}, empresa: {}, quotes: [] };
  // Precio vigente: el más reciente de la unidad del material (las otras presentaciones van aparte)
  const ultimo = hs => hs.slice().sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')).pop() || null;
  const latest = p => ultimo((p.hist || []).filter(h => !h.pres));
  const latestPres = (p, n) => ultimo((p.hist || []).filter(h => h.pres === n));
  const falta = p => !latest(p) && !p.opcional;
  function index() {
    S.R = {}; S.rules.forEach(r => { S.R[r.id] = r.value; });
    S.M = {}; S.prices.forEach(p => { const l = latest(p); S.M[p.id] = { ...p, precio: l ? l.precio : null, origen: l ? (l.estado || 'propio') : 'falta' }; });
  }
  async function load() {
    let rules = await DB.get('rules'), prices = await DB.get('prices'), empresa = await DB.get('empresa');
    if (!rules) rules = D.RULES.map(r => ({ ...r }));
    else D.RULES.forEach(d => { if (!rules.find(r => r.id === d.id)) rules.push({ ...d }); });
    if (!prices) prices = D.PRICES.map(p => ({ ...p, hist: p.hist.map(h => ({ ...h })) }));
    else D.PRICES.forEach(d => { if (!prices.find(p => p.id === d.id)) prices.push({ ...d, hist: d.hist.map(h => ({ ...h })) }); });
    S.rules = rules; S.prices = prices; S.empresa = empresa || { ...D.EMPRESA };
    if (((await DB.get('dataVersion')) || 1) < D.DATA_VERSION) await migrate();
    S.quotes = await DB.quotes();
    index();
  }
  // Datos nuevos de Angel (v2): reemplaza lo que vino de fábrica y respeta lo que el usuario cambió o agregó.
  async function migrate() {
    S.rules = D.RULES.map(d => { const r = S.rules.find(x => x.id === d.id); return r && r.origen === 'propio' ? { ...d, value: r.value, origen: 'propio' } : { ...d }; });
    const own = p => (p.hist || []).filter(h => h.estado === 'propio');
    const presJunta = (d, p) => { const r = (d.pres || []).map(x => ({ ...x })); ((p && p.pres) || []).forEach(x => { if (!r.some(y => y.n === x.n)) r.push({ ...x }); }); return r.length ? { pres: r } : {}; };
    S.prices = D.PRICES.map(d => { const p = S.prices.find(x => x.id === d.id); return { ...d, ...presJunta(d, p), hist: d.hist.map(h => ({ ...h })).concat(p ? own(p) : []) }; })
      .concat(S.prices.filter(p => p.custom));
    if (S.empresa.direccion === 'La Merced, Chanchamayo') S.empresa.direccion = D.EMPRESA.direccion;
    if (S.empresa.pie === 'Gracias por su confianza.') S.empresa.pie = ''; // frase de ejemplo: solo se quita si nadie la cambió
    await DB.set('rules', S.rules); await DB.set('prices', S.prices); await DB.set('empresa', S.empresa);
    await DB.set('dataVersion', D.DATA_VERSION);
  }
  const saveRules = () => { index(); return DB.set('rules', S.rules); };
  const savePrices = () => { index(); return DB.set('prices', S.prices); };
  const calc = q => CALC.calcular(q, S.R, S.M);
  async function nextCode() {
    const y = new Date().getFullYear(), local = (await DB.get('seq-' + y)) || 0;
    const nube = window.SCSync ? await SCSync.codigo(y, local) : null, n = nube || local + 1;
    await DB.set('seq-' + y, n);
    return 'COT-' + y + '-' + String(n).padStart(3, '0');
  }
  const pendPrices = () => S.prices.filter(falta).length;

  // ---------- fotos ----------
  const urls = new Map();
  async function photoURL(id) {
    if (!id) return null;
    if (urls.has(id)) return urls.get(id);
    let p = await DB.photo(id);
    if (!p && window.SCSync) p = await SCSync.foto(id);
    if (!p) return null;
    const u = URL.createObjectURL(p.blob); urls.set(id, u); return u;
  }
  function resize(file, maxSide) {
    return new Promise((res, rej) => {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => {
        const max = maxSide || 1600, k = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(u);
        cv.toBlob(b => b ? res(b) : rej(new Error('foto')), 'image/jpeg', 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('foto')); };
      img.src = u;
    });
  }
  async function storePhoto(quoteId, kind, file) {
    const blob = await resize(file), id = quoteId + '-' + kind + '-' + Date.now();
    await DB.savePhoto({ id, quote: quoteId, kind, blob, fecha: new Date().toISOString() });
    return id;
  }
  function photoBox(kind, label, sub, id, url) {
    return '<label class="ph' + (url ? ' has' : '') + '">' +
      (url ? '<img src="' + url + '" alt="' + esc(label) + '"><span class="cap">' + esc(label) + ' · cambiar</span>'
        : '<b>' + esc(label) + '</b><span>' + esc(sub) + '</span>') +
      '<input type="file" accept="image/*" data-photo="' + kind + '"></label>';
  }

  // ---------- piezas de interfaz ----------
  const top = (title, sub, backTo) => '<div class="top">' + (backTo ? '<a class="back" href="' + backTo + '" aria-label="Volver">' + svg(ICON.back) + '</a>' : '') +
    '<div class="grow"><h1>' + esc(title) + '</h1>' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div></div>';
  function nav(cur) {
    const items = [['#/', 'Cotizaciones', ICON.jobs, 'home'], ['#/precios', 'Precios', ICON.tag, 'prices'], ['#/ajustes', 'Ajustes', ICON.gear, 'set']];
    return '<nav class="nav" aria-label="Secciones"><div class="in">' + items.map(i => '<a href="' + i[0] + '" class="' + (cur === i[3] ? 'on' : '') + '"' + (cur === i[3] ? ' aria-current="page"' : '') + '>' + svg(i[2]) + i[1] + '</a>').join('') + '</div></nav>';
  }
  const seg = (field, val, opts) => '<div class="seg">' + opts.map(o => '<button type="button" data-set="' + field + '" data-v="' + esc(o.v) + '" class="' + (String(val) === String(o.v) ? 'on' : '') + '" aria-pressed="' + (String(val) === String(o.v)) + '">' +
    (o.icon ? '<svg viewBox="0 0 44 24"><path d="' + o.icon + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>' : '') + esc(o.l) + (o.s ? '<small>' + esc(o.s) + '</small>' : '') + '</button>').join('') + '</div>';
  const field = (f, label, val, o) => '<label class="field' + (o && o.cls ? ' ' + o.cls : '') + '"><span>' + esc(label) + '</span><input class="input" data-q="' + f + '"' +
    (o && o.num ? ' data-num="1" data-min="' + o.min + '" data-max="' + o.max + '" data-dec="' + (o.dec || 0) + '" inputmode="decimal"' : '') + (o && o.type ? ' inputmode="' + o.type + '"' : '') +
    ' value="' + esc(val == null ? '' : (o && o.num ? (+val).toFixed(o.dec || 0) : val)) + '"' + (o && o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + ' autocomplete="off"></label>';

  // ---------- estado de pantallas ----------
  let cur = null;        // cotización abierta (si no tiene código, aún no se guardó)
  let tab = 'medidas';   // pestaña de la cotización
  let verDet = false;    // ver cómo se calculó cada material
  const abiertos = {};   // secciones desplegadas
  let viewer = null, v3on = false, v3opt = { luz: 'dia', auto: true, cotas: true };
  let OCR = null;        // lectura de la foto de una cotización de proveedor
  let filtro = { cat: 'Todos', q: '', open: null, estado: 'todas', buscar: '' };
  function closeViewer() { if (viewer) { try { viewer.dispose(); } catch (e) { /* nada */ } viewer = null; } }
  const det = (key, title, sub, inner) => '<details class="more" data-det="' + key + '"' + (abiertos[key] ? ' open' : '') + '><summary><span class="grow"><b>' + esc(title) + '</b>' + (sub ? '<span class="ds">' + esc(sub) + '</span>' : '') + '</span></summary><div class="mbody">' + inner + '</div></details>';

  // ---------- INICIO ----------
  function home() {
    const pend = pendPrices(), f = filtro, term = f.buscar.toLowerCase();
    const list = S.quotes.filter(q => (f.estado === 'todas' || q.estado === f.estado) && (!term || [q.cliente, q.lugar, q.codigo].join(' ').toLowerCase().includes(term)));
    const cobr = S.quotes.filter(q => q.cobrado != null && q.cobrado !== '');
    const muchas = S.quotes.length > 4;
    return top(S.empresa.nombre || 'SoldaCot Pro', 'Cotizador de techos metálicos') + '<div class="cols"><div class="cmain">' +
      '<a class="btn primary block" href="#/nueva" style="min-height:58px;font-size:17px;margin-bottom:12px">' + svg(ICON.plus) + 'Nueva cotización</a>' +
      (pend ? '<a class="warn link" href="#/precios/falta">' + (pend === 1 ? 'Falta 1 precio' : 'Faltan ' + pend + ' precios') + ' por poner. Mientras falten, el total sale parcial. <b>Completar</b></a>' : '') +
      nubeAviso() + (S.quotes.length ? '<h2 style="margin:16px 0 8px">Tus cotizaciones</h2>' : '') +
      (muchas ? '<input class="input" data-filter="buscar" value="' + esc(f.buscar) + '" placeholder="Buscar por cliente, lugar o código" style="margin-bottom:10px" aria-label="Buscar">' +
        '<div class="chips">' + [['todas', 'Todas']].concat(ESTADOS).map(e => '<button class="pill' + (f.estado === e[0] ? ' on' : '') + '" data-act="festado" data-v="' + e[0] + '">' + e[1] + '</button>').join('') + '</div>' : '') +
      (S.quotes.length ? (list.length ? '<div class="card tight list">' + list.map(quoteRow).join('') + '</div>' : '<div class="card empty">No hay cotizaciones con ese filtro.</div>')
        : '<div class="card empty">Aún no hay cotizaciones. Toca <b>Nueva cotización</b>, pon el largo y el ancho, y ya ves cuánto cobrar.</div>') +
      '</div><div class="cside">' + (cobr.length ? '<p class="muted small" style="margin-bottom:12px">Cobrado en ' + cobr.length + (cobr.length === 1 ? ' trabajo: ' : ' trabajos: ') + money(cobr.reduce((t, q) => t + (+q.cobrado || 0), 0)) + '</p>' : '') +
      det('ref', 'Trabajos de referencia', 'Precios cobrados antes, para comparar',
        '<div class="list">' + D.REF_JOBS.map(j => '<div class="it"><div class="grow"><div class="nm">' + esc(j.n) + '</div><div class="ds">' + esc(j.d) + ' · ' + esc(j.u) + '</div></div><div class="rt"><span class="money">' + money(j.p) + '</span></div></div>').join('') + '</div>') +
      '</div></div>' +
      nav('home');
  }
  function quoteRow(q) {
    const c = calc(q);
    return '<a class="it tap" href="#/cot/' + q.id + '" style="text-decoration:none;color:inherit"><div class="grow"><div class="nm">' + esc(q.cliente || 'Sin nombre') + '</div><div class="ds">' + esc(TIPO[q.tipo]) + ' ' + (+q.largo).toFixed(1) + ' × ' + (+q.ancho).toFixed(1) + ' m · ' + fdate(q.creado) + '</div></div>' +
      '<div class="rt"><span class="money">' + money(c.total) + '</span><span class="chip">' + estadoTxt(q.estado) + '</span></div></a>';
  }

  // ---------- COTIZACIÓN: una sola pantalla ----------
  function nuevaCot() {
    closeViewer();
    const q = D.NEW_QUOTE(); q.id = uid(); q.fotos = { croquis: null, antes: null, despues: null }; q.codigo = null;
    cur = q; tab = 'medidas'; v3on = false;
  }
  let persisting = null, saveT = null;
  // La cotización nueva se guarda (y recibe su código) con el primer cambio
  function ensureSaved() {
    const q = cur; if (!q || q.codigo) return Promise.resolve();
    if (!persisting) persisting = (async () => {
      q.codigo = await nextCode(); q.creado = new Date().toISOString(); q.editado = q.creado;
      await DB.saveQuote(q); S.quotes.unshift(q);
      if (cur === q && location.hash === '#/nueva') history.replaceState(null, '', '#/cot/' + q.id);
      const s = document.getElementById('hsub'); if (s && cur === q) s.textContent = sub(q);
    })().finally(() => { persisting = null; });
    return persisting;
  }
  function touch() {
    const q = cur; if (!q) return;
    q.editado = new Date().toISOString();
    if (!q.codigo) { ensureSaved(); return; }
    clearTimeout(saveT); saveT = setTimeout(() => DB.saveQuote(q), 300);
  }
  const sub = q => (q.codigo || 'Se guarda sola al escribir') + (q.lugar ? ' · ' + q.lugar : '') + (q.codigo ? ' · ' + estadoTxt(q.estado) : '');

  // Dibujo en vivo: frente y planta, con sus medidas
  function dibujo(q, c) {
    const A = Math.max(0.5, +q.ancho || 0), L = Math.max(0.5, +q.largo || 0), v = +q.vuelo || 0, p = (+q.pend || 0) / 100;
    const H = +S.R.altPoste || 2.6, una = q.tipo === 'una', postes = q.soporte === 'postes';
    const Wt = A + 2 * v, rise = una ? Wt * p : (A / 2 + v) * p;
    // Frente: caja 150 × 112 en x 10..160
    const k = Math.min(118 / Wt, 92 / (H + rise)), x0 = 46 + (118 - Wt * k) / 2, g = 122;
    const yE = g - H * k;   // alero en la parte baja
    const X = m => x0 + m * k, roofY = m => una ? yE - (m * p) * k : yE - (Math.min(m, Wt - m) * p) * k;
    const pts = una ? [[0, roofY(0)], [Wt, roofY(Wt)]] : [[0, roofY(0)], [Wt / 2, roofY(Wt / 2)], [Wt, roofY(Wt)]];
    let s = '<svg viewBox="0 0 340 150" role="img" aria-label="Dibujo del techo con sus medidas"><g class="dw">';
    s += '<text x="100" y="12" class="tt">Frente</text><text x="244" y="12" class="tt">Planta</text>';
    s += '<line x1="30" y1="' + g + '" x2="168" y2="' + g + '" class="gr"/>';
    s += '<polyline class="roof" points="' + pts.map(t => X(t[0]).toFixed(1) + ',' + t[1].toFixed(1)).join(' ') + '"/>';
    [v, v + A].forEach(m => { s += '<line class="' + (postes ? 'post' : 'col') + '" x1="' + X(m).toFixed(1) + '" y1="' + roofY(m).toFixed(1) + '" x2="' + X(m).toFixed(1) + '" y2="' + g + '"/>'; });
    // cotas del frente
    s += '<g class="ct"><line x1="' + X(v) + '" y1="' + (g + 9) + '" x2="' + X(v + A) + '" y2="' + (g + 9) + '"/><line x1="' + X(v) + '" y1="' + (g + 5) + '" x2="' + X(v) + '" y2="' + (g + 13) + '"/><line x1="' + X(v + A) + '" y1="' + (g + 5) + '" x2="' + X(v + A) + '" y2="' + (g + 13) + '"/>' +
      '<text x="' + X(v + A / 2) + '" y="' + (g + 22) + '">' + (+q.ancho).toFixed(2) + ' m</text>';
    const xa = X(v) - 8;
    s += '<line x1="' + xa + '" y1="' + roofY(v).toFixed(1) + '" x2="' + xa + '" y2="' + g + '"/><text class="v" x="' + (xa - 3) + '" y="' + ((roofY(v) + g) / 2 + 3).toFixed(1) + '">' + (postes ? H.toFixed(2) + ' m' : 'col.') + '</text>';
    s += '<text class="pd" x="' + X(una ? Wt * 0.62 : Wt * 0.27).toFixed(1) + '" y="' + (roofY(una ? Wt * 0.62 : Wt * 0.27) - 6).toFixed(1) + '">' + Math.round(p * 100) + '%</text></g>';
    // Planta: caja en x 185..335, y 22..118
    const kp = Math.min(112 / (L + 2 * v), 88 / Wt), pw = (L + 2 * v) * kp, ph = Wt * kp, px = 188 + (112 - pw) / 2, py = 24 + (88 - ph) / 2;
    s += '<rect class="pl" x="' + px.toFixed(1) + '" y="' + py.toFixed(1) + '" width="' + pw.toFixed(1) + '" height="' + ph.toFixed(1) + '"/>';
    const nc = Math.max(2, Math.round(c.nCorreas / c.aguas));
    for (let i = 1; i < nc - 1; i++) { const yy = una ? py + ph * i / (nc - 1) : py + (ph / 2) * i / (nc - 1); s += '<line class="cor" x1="' + px.toFixed(1) + '" y1="' + yy.toFixed(1) + '" x2="' + (px + pw).toFixed(1) + '" y2="' + yy.toFixed(1) + '"/>'; if (!una) s += '<line class="cor" x1="' + px.toFixed(1) + '" y1="' + (2 * py + ph - yy).toFixed(1) + '" x2="' + (px + pw).toFixed(1) + '" y2="' + (2 * py + ph - yy).toFixed(1) + '"/>'; }
    if (!una) s += '<line class="rid" x1="' + px.toFixed(1) + '" y1="' + (py + ph / 2).toFixed(1) + '" x2="' + (px + pw).toFixed(1) + '" y2="' + (py + ph / 2).toFixed(1) + '"/>';
    for (let i = 0; i < c.nVigas; i++) { const xx = px + v * kp + (L * kp) * (c.nVigas > 1 ? i / (c.nVigas - 1) : 0.5); s += '<line class="vig" x1="' + xx.toFixed(1) + '" y1="' + py.toFixed(1) + '" x2="' + xx.toFixed(1) + '" y2="' + (py + ph).toFixed(1) + '"/>'; }
    s += '<g class="ct"><line x1="' + (px + v * kp).toFixed(1) + '" y1="' + (py + ph + 9) + '" x2="' + (px + pw - v * kp).toFixed(1) + '" y2="' + (py + ph + 9) + '"/><text x="' + (px + pw / 2).toFixed(1) + '" y="' + (py + ph + 21).toFixed(1) + '">' + (+q.largo).toFixed(2) + ' m</text>' +
      '<line x1="' + (px + pw + 7).toFixed(1) + '" y1="' + (py + v * kp).toFixed(1) + '" x2="' + (px + pw + 7).toFixed(1) + '" y2="' + (py + ph - v * kp).toFixed(1) + '"/><text class="v" x="' + (px + pw + 10).toFixed(1) + '" y="' + (py + ph / 2 + 3).toFixed(1) + '" style="text-anchor:start">' + (+q.ancho).toFixed(2) + '</text></g>';
    s += '</g></svg>';
    s += '<div class="dlg"><span>' + TIPO[q.tipo] + '</span><span>' + c.areaPlanta.toFixed(1) + ' m²</span><span>' + c.nVigas + (c.aguas === 2 ? ' tijerales' : ' vigas') + '</span><span>' + c.nCorreas + ' correas</span>' + (c.nPostes ? '<span>' + c.nPostes + ' postes</span>' : '') + '</div>';
    return s;
  }
  function barra(c, q) {
    const parcial = c.incompleto;
    return '<div><span class="lb">Cobras' + (parcial ? ' (parcial)' : '') + '</span><b class="money">' + money(c.total) + '</b></div>' +
      '<div><span class="lb">Te queda</span><b class="money ok">' + money(c.queda) + '</b></div>' +
      (tab === 'enviar' ? '<button class="btn primary" data-act="pdf">PDF</button>' : '<button class="btn primary" data-act="tab" data-v="enviar">Proforma</button>') +
      resumenPC(c);
  }
  // resumen que solo se ve en la versión de computadora (al lado del 3D)
  function resumenPC(c) {
    const cli = CALC.resumenCliente(c)[0], row = (n, m, ok) => '<div class="rr"><span>' + esc(n) + (ok === false ? ' <i>(incompleto)</i>' : '') + '</span><b class="money">' + money(m) + '</b></div>';
    return '<div class="dres"><div class="rh">Lo que ve el cliente</div>' + row(c.soloMano ? 'Solo mano de obra' : 'A todo costo', cli.monto, cli.completo) +
      '<div class="rh">Solo para ti</div>' + CALC.partidas(c).map(x => row(x.n.split(':')[0], x.monto, x.completo)).join('') +
      (c.matCliente ? row('Materiales que compra el cliente', c.matCliente) : '') + '</div>';
  }
  async function editor() {
    const q = cur, c = calc(q);
    const tabs = [['medidas', 'Medidas'], ['material', 'Material'], ['cortes', 'Cortes'], ['ganancia', 'Ganancia'], ['enviar', 'Enviar']];
    const cols = [['galv', '#b9c1c8', 'Galvanizado'], ['rojo', '#9b3a2e', 'Rojo'], ['azul', '#2e5784', 'Azul'], ['verde', '#3d6a4c', 'Verde']];
    const fig = '<div class="fig"><div class="tog" role="group" aria-label="Vista"><button data-act="fig" data-v="0" class="' + (v3on ? '' : 'on') + '" aria-pressed="' + !v3on + '">Dibujo</button><button data-act="fig" data-v="1" class="' + (v3on ? 'on' : '') + '" aria-pressed="' + v3on + '">3D</button></div>' +
      (v3on ? '<div class="v3"><canvas id="v3c" aria-label="Vista 3D del techo"></canvas><span class="hint">Arrastra para girar</span></div><div id="nogl"></div>' +
        '<div class="between" style="padding:8px 10px 10px"><div class="row">' + cols.map(x => '<button class="swatch' + (q.color === x[0] ? ' on' : '') + '" style="background:' + x[1] + '" data-act="color" data-v="' + x[0] + '" aria-label="' + x[2] + '" aria-pressed="' + (q.color === x[0]) + '"></button>').join('') + '</div>' +
        '<button class="pill' + (v3opt.cotas ? ' on' : '') + '" data-act="cotas">Medidas</button></div>'
        : '<div id="dib">' + dibujo(q, c) + '</div>') + '</div>';
    let body = '';
    if (tab === 'medidas') body = await tabMedidas(q, c);
    else if (tab === 'material') body = tabMaterial(q, c);
    else if (tab === 'cortes') body = cortesView(q, c);
    else if (tab === 'ganancia') body = tabGanancia(q, c);
    else body = await tabEnviar(q, c);
    return '<div class="top"><a class="back" href="#/" aria-label="Volver">' + svg(ICON.back) + '</a><div class="grow"><h1 id="htit">' + esc(q.cliente || (q.codigo ? 'Sin nombre' : 'Nueva cotización')) + '</h1><div class="sub" id="hsub">' + esc(sub(q)) + '</div></div></div>' +
      '<div class="ed"><aside class="eside">' + fig + '<div class="barra"><div class="in" id="barra">' + barra(c, q) + '</div></div></aside><section class="emain">' +
      '<div class="tabs" role="tablist">' + tabs.map(t => '<button role="tab" data-act="tab" data-v="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + '</button>').join('') + '</div>' +
      body + '<div class="barsp"></div></section></div>';
  }
  async function tabMedidas(q, c) {
    const u = await Promise.all([photoURL(q.fotos && q.fotos.croquis), photoURL(q.fotos && q.fotos.antes)]);
    const zona = { lm: 'La Merced', sr: 'San Ramón', otro: 'otro lugar', no: 'sin cobro' }[q.trasZona || 'lm'];
    const resumen = 'Pendiente ' + q.pend + '% · vuelo ' + (+q.vuelo).toFixed(2) + ' m · ' + ['', '1.er piso', '2.º piso', '3.º piso o más'][q.piso] + ' · dificultad ' + q.dif + ' · pintura ' + q.pintura + ' · traslado ' + zona;
    return '<div class="lbl">Forma del techo</div>' + seg('tipo', q.tipo, [{ v: 'una', l: 'Una agua', icon: 'M4 20 L4 8 L40 14 L40 20' }, { v: 'dos', l: 'Dos aguas', icon: 'M4 20 L4 14 L22 4 L40 14 L40 20' }, { v: 'tir', l: 'Tirolés', icon: 'M6 20 L6 14 L22 2 L38 14 L38 20' }]) +
      '<div class="grid2">' + field('largo', 'Largo (m)', q.largo, { num: 1, min: 1, max: 40, dec: 2 }) + field('ancho', 'Ancho (m)', q.ancho, { num: 1, min: 1, max: 30, dec: 2 }) + '</div>' +
      '<p class="muted small" style="margin:-4px 0 14px">Medidas del área a techar, sin contar el vuelo.</p>' +
      '<div class="lbl">Cobertura</div>' + seg('cubierta', q.cubierta, [{ v: 'ondulada', l: 'Calamina', s: 'ondulada' }, { v: 'tr5', l: 'Calaminón', s: 'TR5' }]) +
      '<div class="lbl">¿Dónde se apoya?</div>' + seg('soporte', q.soporte, [{ v: 'columnas', l: 'En columnas', s: 'que ya existen' }, { v: 'postes', l: 'Postes nuevos', s: 'los ponemos' }]) +
      (q.soporte === 'postes' ? field('postes', 'Cuántos postes', q.postes, { num: 1, min: 2, max: 40, dec: 0 }) : '') +
      '<div class="lbl">Canaleta</div>' + seg('canaleta', q.canaleta, [{ v: 'no', l: 'No lleva' }, { v: 'si', l: 'Sí lleva' }]) +
      (q.canaleta === 'si' ? field('canalM', 'Metros de canaleta', q.canalM, { num: 1, min: 0, max: 200, dec: 1 }) : '') +
      det('mas', 'Más detalles', resumen,
        '<div class="grid2">' + field('pend', 'Pendiente (%)', q.pend, { num: 1, min: 5, max: 100, dec: 0 }) + field('vuelo', 'Vuelo (m)', q.vuelo, { num: 1, min: 0, max: 1.5, dec: 2 }) + '</div>' +
        '<div class="lbl">Piso donde se trabaja</div>' + seg('piso', q.piso, [{ v: 1, l: '1.er piso' }, { v: 2, l: '2.º piso' }, { v: 3, l: '3.º o más' }]) +
        '<div class="lbl">Dificultad</div>' + seg('dif', q.dif, [{ v: 'baja', l: 'Baja' }, { v: 'media', l: 'Media' }, { v: 'alta', l: 'Alta' }]) +
        '<div class="lbl">Pintura</div>' + seg('pintura', q.pintura, [{ v: 'normal', l: 'Normal', s: 'anticorrosivo' }, { v: 'acabado', l: 'Acabado', s: '+ esmalte' }]) +
        '<div class="lbl">Traslado, ida y vuelta</div>' + seg('trasZona', q.trasZona || 'lm', [{ v: 'lm', l: 'La Merced', s: money(S.R.trasLM) }, { v: 'sr', l: 'San Ramón', s: money(S.R.trasSR) }, { v: 'otro', l: 'Otro', s: 'tú pones' }, { v: 'no', l: 'Sin cobro' }]) +
        (q.trasZona === 'otro' ? field('trasMonto', 'Monto del traslado (S/)', q.trasMonto == null ? 0 : q.trasMonto, { num: 1, min: 0, max: 5000, dec: 0 }) : '')) +
      det('fotos', 'Fotos', (q.fotos.croquis ? 'croquis ✓' : 'sin croquis') + ' · ' + (q.fotos.antes ? 'foto del lugar ✓' : 'sin foto del lugar'),
        '<div class="photos">' + photoBox('croquis', 'Croquis', 'Foto del dibujo con medidas', q.fotos.croquis, u[0]) + photoBox('antes', 'Foto del lugar', 'Queda como foto de antes', q.fotos.antes, u[1]) + '</div>');
  }
  function ruleOrig(ids) { return ids.some(id => (S.rules.find(r => r.id === id) || {}).origen === 'vacio') ? 'vacio' : (ids.every(id => ['angel', 'propio'].includes((S.rules.find(r => r.id === id) || {}).origen)) ? 'propio' : 'expediente'); }
  function tabMaterial(q, c) {
    const grupos = [...new Set(c.lines.map(l => l.grupo))];
    const relRules = { mano: ['manoM2'].concat(q.piso > 1 ? ['fPiso' + q.piso] : []).concat(q.dif !== 'baja' ? [q.dif === 'media' ? 'fDifMedia' : 'fDifAlta'] : []), ayudante: ['jornal', 'm2Dia'], traslado: [q.trasZona === 'sr' ? 'trasSR' : 'trasLM'] };
    if (q.soporte === 'postes') relRules.mano.push('plantarPoste');
    const falt = c.pendientes;
    // Qué tubo (medida y espesor) va en cada parte: cada espesor es un material con su propio precio
    const TB = CALC.tubosDe(q, S.M), tubos = S.prices.filter(p => p.med);
    const corto = id => ((S.M[id] || {}).nombre || id).replace(/^Tubo rect\.\s*/, '');
    const selTubo = (k, label) => '<label class="field"><span>' + label + '</span><select class="input" data-tubo="' + k + '">' +
      tubos.map(p => '<option value="' + p.id + '"' + (p.id === TB[k] ? ' selected' : '') + '>' + esc(corto(p.id)) + (latest(p) ? ' · ' + money(latest(p).precio) : ' · sin precio') + '</option>').join('') + '</select></label>';
    const partes = [['correas', 'Correas'], ['vigas', 'Vigas y tijerales']].concat(q.soporte === 'postes' ? [['postes', 'Postes']] : []);
    const tubosBox = det('tubos', 'Tubos de esta cotización', partes.map(([k, l]) => l + ' ' + corto(TB[k])).join(' · '),
      partes.map(([k, l]) => selTubo(k, l)).join('') + '<p class="muted small" style="margin:0">Elige la medida y el espesor que vas a usar. Cada uno tiene su precio.</p>');
    return tubosBox + (c.reglasFaltan.length ? '<a class="warn" href="#/ajustes" style="display:block;text-decoration:none;color:inherit">Falta llenar en Ajustes: ' + esc(c.reglasFaltan.map(x => x.nombre).join(', ')) + '. Tócalo para ponerlo.</a>' : '') + (falt.length ? '<div class="warn">Falta' + (falt.length === 1 ? '' : 'n') + ' el precio de ' + esc(falt.map(l => l.nombre).join(', ')) + '. Tócalo para ponerlo.</div>' : '') +
      '<div class="between" style="margin:2px 0 8px"><span class="muted">Material ' + money(c.materiales) + ' · ' + Math.round(c.kg) + ' kg de fierro</span><button class="linkb" data-act="verDet">' + (verDet ? 'Ocultar detalle' : 'Ver detalle') + '</button></div>' +
      '<div class="card tight list">' + grupos.map(g => '<div class="gh">' + esc(g) + '</div>' + c.lines.filter(l => l.grupo === g).map(l => {
        const o = l.sinDato ? 'vacio' : l.tipo === 'material' ? l.origen : (l.costo == null ? 'falta' : ruleOrig(relRules[l.tipo] || []));
        const tapTo = l.tipo === 'material' && !l.sinDato ? '#/precios/' + l.id : '#/ajustes';
        return '<a class="it tap" href="' + tapTo + '" style="text-decoration:none;color:inherit"><div class="grow"><div class="nm">' + esc(l.nombre) + '</div><div class="ds">' + esc(l.cantTxt) + (verDet ? ' · ' + esc(l.detalle) : '') + '</div>' + (verDet ? '<div style="margin-top:6px">' + chip(o) + '</div>' : '') + '</div>' +
          '<div class="rt">' + (l.costo == null ? '<span class="miss">' + (l.sinDato ? 'Falta dato' : 'Falta precio') + '</span>' : '<span class="money">' + money(l.costo) + '</span>') + (verDet && l.tipo === 'material' && l.precio != null ? '<span class="small muted">' + money(l.precio) + ' / ' + esc(l.unidad) + '</span>' : '') + '</div></a>';
      }).join('')).join('') + '</div>' +
      '<p class="muted small">Toca un material para cambiar su precio.</p>';
  }
  const fmtP = x => (Math.round(x * 10) / 10).toString();
  const fm = x => (+x).toFixed(2) + ' m';
  // Cuánto se va y cuánto le queda (solo para el maestro, no sale en la proforma)
  function tabGanancia(q, c) {
    const row = (l, v, cls, s) => '<div class="between gr1"><span>' + l + (s ? '<br><span class="small muted">' + s + '</span>' : '') + '</span><span class="money' + (cls ? ' ' + cls : '') + '">' + v + '</span></div>';
    const de = ['mano de obra ' + money(c.mano)].concat(c.plantado ? ['plantado ' + money(c.plantado)] : []).concat(c.margenS > 0.005 ? ['margen ' + money(c.margenS)] : []).join(' + ');
    return '<div class="card">' +
      row('<b>Cobras</b>', '<b>' + money(c.total) + '</b>') +
      row('Material', '− ' + money(c.materiales), 'neg', c.lines.some(l => l.tipo === 'material' && l.costo == null && !l.cliente) ? 'Sin los materiales que no tienen precio o dato' : '') +
      row('Ayudante', '− ' + money(c.ayud), 'neg', c.dias + (c.dias === 1 ? ' día' : ' días')) +
      (c.traslado ? row('Traslado', '− ' + money(c.traslado), 'neg') : '') +
      (q.factura ? row('IGV', '− ' + money(c.igv), 'neg', 'Se paga a SUNAT') : '') +
      '<div class="between" style="padding-top:10px"><b>Te queda</b><span class="big ok">' + money(c.queda) + '</span></div>' +
      '<div class="small muted" style="margin-top:4px">' + esc(de) + '. Solo lo ves tú: no sale en la proforma.</div></div>' +
      '<div class="card">' + (c.adelanto == null ? row('Adelanto al empezar', '—', '', 'Falta llenar el adelanto en Ajustes') : row('Adelanto al empezar (' + fmtP(c.adelantoP) + '%)', money(c.adelanto)) + row('Saldo al entregar', money(c.saldo))) +
      '<label class="row" style="justify-content:space-between;cursor:pointer;padding-top:10px"><span><b>Con factura</b><br><span class="small muted">Suma IGV de ' + S.R.igv + '%</span></span><input type="checkbox" data-q="factura" ' + (q.factura ? 'checked' : '') + ' style="width:24px;height:24px"></label></div>' +
      '<p class="muted small">' + money(c.porM2) + ' por m² de planta. ' + (S.R.margen ? 'Incluye tu margen de ' + S.R.margen + '%.' : 'Sin margen: tu ganancia es tu mano de obra.') + ' El adelanto y el margen se cambian en Ajustes.</p>';
  }
  // Lista de cortes: primero qué comprar y cómo cortar; las piezas se ven si se piden
  function cortesView(q, c) {
    if (!c.cortes.length) return '<div class="card empty">No hay tubos que cortar en esta cotización.</div>';
    const tot = c.cortes.reduce((t, p) => t + p.compra, 0);
    return '<p class="muted small" style="margin-bottom:10px">' + tot + ' barras de 6 m en total. Medidas teóricas: mide en la obra antes de cortar.</p>' +
      c.cortes.map((p, i) => '<div class="card">' +
        '<div class="between"><b>' + esc(p.nombre) + '</b><span class="chip blu">' + p.compra + (p.compra === 1 ? ' barra' : ' barras') + '</span></div>' +
        '<div class="lbl">Corta en este orden</div>' + p.patrones.map(t => '<div class="cut"><span class="n">' + t.cant + '</span><span class="l">' + (t.cant === 1 ? 'barra' : 'barras') + '</span><span class="u">' +
          (t.cortes.length === 1 && t.cortes[0].largo >= 6 - 1e-6 ? 'entera, sin cortar' : t.cortes.map(x => fm(x.largo)).join(' + ') + (t.sobra >= 0.005 ? ' · sobra ' + fm(t.sobra) : '')) + '</span></div>').join('') +
        (p.reserva > 0 ? '<div class="cut"><span class="n">' + p.reserva + '</span><span class="l">de reserva</span><span class="u">por la merma de ' + S.R.merma + '%</span></div>' : '') +
        det('pz' + i, 'Piezas y retazos', 'Aprovechas ' + Math.round(p.aprov * 100) + '% del tubo',
          p.piezas.map(z => '<div class="cut"><span class="n">' + z.cant + '</span><span class="l">' + fm(z.largo) + '</span><span class="u">' + esc(z.uso) +
            (z.largo > 6 ? ' · ' + Math.floor(z.largo / 6 + 1e-9) + (Math.floor(z.largo / 6 + 1e-9) === 1 ? ' barra entera' : ' barras enteras') + ' + ' + fm(z.largo - 6 * Math.floor(z.largo / 6 + 1e-9)) + ' soldado' : '') + '</span></div>').join('') +
          (p.retazos.length ? '<p class="small muted" style="margin-top:6px">Te quedan ' + p.retazos.length + (p.retazos.length === 1 ? ' pedazo' : ' pedazos') + ' de más de 30 cm (el mayor de ' + fm(p.retazos[0]) + ') para refuerzos o tapas.</p>' : '')) +
        '</div>').join('') +
      '<div class="btns"><button class="btn" data-act="copyCortes">Copiar lista</button><button class="btn" data-act="waCortes">Mandar por WhatsApp</button></div>';
  }
  async function tabEnviar(q, c) {
    const parts = CALC.partidas(c), cli = CALC.resumenCliente(c)[0];
    const u = await photoURL(q.fotos && q.fotos.despues);
    return '<div class="card">' + field('cliente', 'Cliente', q.cliente, { ph: 'Nombre del cliente' }) + field('telefono', 'Celular del cliente', q.telefono, { ph: '9 dígitos, para WhatsApp', type: 'tel' }) +
      field('lugar', 'Lugar de la obra', q.lugar, { ph: 'Distrito o dirección', cls: 'last' }) + '</div>' +
      '<div class="lbl">Tipo de cotización</div>' + seg('alcance', q.alcance || 'todo', [{ v: 'todo', l: 'A todo costo', s: 'con materiales' }, { v: 'mano', l: 'Solo mano de obra', s: 'el cliente compra' }]) +
      (c.incompleto ? '<div class="warn">' + [c.pendientes.length ? (c.pendientes.length === 1 ? 'Falta 1 precio' : 'Faltan ' + c.pendientes.length + ' precios') : '', c.reglasFaltan.length ? (c.reglasFaltan.length === 1 ? 'falta 1 dato en Ajustes' : 'faltan ' + c.reglasFaltan.length + ' datos en Ajustes') : ''].filter(Boolean).join(' y ').replace(/^f/, 'F') + '. La proforma saldrá como referencial.</div>' : '') +
      '<div class="card"><div class="between" style="margin-bottom:4px"><span class="muted">Lo que ve el cliente</span><span class="chip">' + esc(q.codigo || 'nueva') + '</span></div>' +
      '<div class="between gr1"><span>' + esc(cli.n) + (cli.completo ? '' : ' <span class="miss">(parcial)</span>') + '</span><span class="money">' + money(cli.monto) + '</span></div>' +
      (q.factura ? '<div class="between" style="padding-top:8px"><span class="muted">IGV ' + S.R.igv + '%</span><span class="money">' + money(c.igv) + '</span></div>' : '') +
      '<div class="between" style="padding-top:10px"><b>' + (q.factura ? 'Total' : 'Total sin IGV') + '</b><span class="big">' + money(c.total) + '</span></div>' +
      (c.adelanto == null ? '' : '<div class="small muted" style="margin-top:4px">Adelanto ' + money(c.adelanto) + ' al empezar y saldo ' + money(c.saldo) + ' al entregar.</div>') + '</div>' +
      '<button class="btn primary block" data-act="wa" style="margin-bottom:10px">Enviar por WhatsApp</button>' +
      '<div class="lbl">Enlace con el techo en 3D</div><div class="btns" style="margin-bottom:6px"><button class="btn" data-act="wa3d">Enviar enlace 3D</button><button class="btn" data-act="copy3d">Copiar enlace</button><button class="btn" data-act="ver3d">Ver como el cliente</button></div>' +
      '<div class="small muted" style="margin-bottom:12px">El cliente lo abre en su celular, gira el techo y ve el monto, sin entrar a ninguna cuenta.</div>' +
      '<div class="btns" style="margin-bottom:12px"><button class="btn" data-act="pdf">PDF para el cliente</button>' + (canShareFiles() ? '<button class="btn" data-act="sharePdf">Compartir PDF</button>' : '') + '</div>' +
      det('interno', 'Solo para ti', 'Costo desglosado y lista de compra', parts.map(p => '<div class="between gr1"><span>' + esc(p.n) + (p.completo ? '' : ' <span class="miss">(parcial)</span>') + '</span><span class="money">' + money(p.monto) + '</span></div>').join('') +
        (c.soloMano ? '<div class="small muted" style="margin:6px 0">Materiales que compra el cliente: ' + money(c.matCliente) + ' aprox. (no se cobran).</div>' : '') +
        '<button class="btn block" data-act="pdfInt" style="margin-top:10px">Costo desglosado (PDF)</button>' +
        '<div class="lbl" style="margin-top:12px">Lista de compra para el proveedor</div><div class="btns"><button class="btn" data-act="copyCompra">Copiar lista</button><button class="btn" data-act="waCompra">Mandar por WhatsApp</button></div>') +
      det('notas', 'Notas para el cliente', q.notas ? q.notas.slice(0, 60) : 'Forma de pago, plazo, garantía', '<textarea class="input" data-q="notas" placeholder="Forma de pago, plazo de entrega, garantía…">' + esc(q.notas) + '</textarea>') +
      det('seg', 'Seguimiento del trabajo', estadoTxt(q.estado) + (q.cobrado != null && q.cobrado !== '' ? ' · cobrado ' + money(q.cobrado) : ''),
        '<label class="field"><span>Estado</span><select class="input" data-q="estado">' + ESTADOS.map(e => '<option value="' + e[0] + '"' + (q.estado === e[0] ? ' selected' : '') + '>' + e[1] + '</option>').join('') + '</select></label>' +
        '<label class="field"><span>Monto cobrado (S/)</span><input class="input" data-q="cobrado" inputmode="decimal" value="' + (q.cobrado == null ? '' : q.cobrado) + '" placeholder="Lo que realmente se cobró"></label>' +
        '<div class="photos">' + photoBox('despues', 'Foto de después', 'El techo terminado', q.fotos.despues, u) + '</div>') +
      '<div class="btns" style="margin-top:4px"><button class="btn sm" data-act="dup">Duplicar</button><button class="btn sm danger" data-act="del">Eliminar</button></div>';
  }

  // Lo que hay que comprar para este trabajo: medida, espesor y cantidad, sin precios
  function compraTxt(q, c) {
    let t = 'Lista de compra ' + (q.codigo || '') + (q.lugar ? ' · ' + q.lugar : '') + '\n', g = '';
    c.lines.filter(l => l.tipo === 'material' && l.cant > 0).forEach(l => {
      if (l.grupo !== g) { g = l.grupo; t += '\n*' + g + '*\n'; }
      t += '- ' + l.cantTxt + ' · ' + l.nombre + '\n';
    });
    return t;
  }
  function cortesTxt(q, c) {
    let t = 'Lista de cortes ' + q.codigo + (q.cliente ? ' · ' + q.cliente : '') + '\n' + TIPO[q.tipo] + ' ' + (+q.largo).toFixed(2) + ' × ' + (+q.ancho).toFixed(2) + ' m\n';
    c.cortes.forEach(p => {
      t += '\n*' + p.nombre + '*: ' + p.compra + ' barras de 6 m\n';
      p.piezas.forEach(z => { t += '  ' + z.cant + ' × ' + fm(z.largo) + ' ' + z.uso.toLowerCase() + '\n'; });
      t += ' Corta así:\n';
      p.patrones.forEach(x => { t += '  ' + x.cant + (x.cant === 1 ? ' barra: ' : ' barras: ') + (x.cortes.length === 1 && x.cortes[0].largo >= 6 - 1e-6 ? 'entera' : x.cortes.map(y => fm(y.largo)).join(' + ') + (x.sobra >= 0.005 ? ' (sobra ' + fm(x.sobra) + ')' : '')) + '\n'; });
    });
    return t + '\nMedidas teóricas: medir en obra antes de cortar.';
  }
  const v3data = q => ({ ...q, sepCorreas: S.R.sepCorreas, sepVigas: S.R.sepVigas, alto: q.soporte === 'postes' ? S.R.altPoste : null, cotas: v3opt.cotas });
  function mount3d(q) {
    closeViewer();
    const el = document.getElementById('v3c'); if (!el) return;
    try { viewer = new window.SCViewer(el); }
    catch (e) { document.getElementById('nogl').innerHTML = '<div class="warn">Este equipo no pudo abrir la vista 3D. El cálculo y la proforma funcionan igual.</div>'; el.parentNode.style.display = 'none'; return; }
    viewer.autoRot = v3opt.auto; viewer.setLight(v3opt.luz);
    viewer.build(v3data(q));
  }
  function canShareFiles() {
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] })); } catch (e) { return false; }
  }
  function snapshotFor(q) {
    if (viewer) return viewer.snapshot();
    const cv = document.createElement('canvas');
    cv.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:520px';
    document.body.appendChild(cv);
    let url = null;
    try { const v = new window.SCViewer(cv); v.autoRot = false; v.build(v3data(q)); url = v.snapshot(); v.dispose(); } catch (e) { url = null; }
    cv.remove();
    return url;
  }
  function makePdf(q, vista) {
    const c = calc(q), interna = vista === 'interna';
    return window.SCPdf.build({ q, c, vista: interna ? 'interna' : 'cliente', partidas: interna ? CALC.partidas(c) : CALC.resumenCliente(c), empresa: S.empresa, R: S.R, img: interna ? null : snapshotFor(q) });
  }
  const pdfName = q => (q.codigo + ' ' + (q.cliente || 'cliente')).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') + '.pdf';
  function waLink(q) {
    const c = calc(q), d = String(q.telefono || '').replace(/\D/g, '');
    const phone = d.length === 9 && d[0] === '9' ? '51' + d : (d.length >= 11 ? d : '');
    const txt = 'Hola' + (q.cliente ? ' ' + q.cliente : '') + ', le envío la proforma ' + q.codigo + ' de ' + (S.empresa.nombre || 'nuestro taller') + ':\n\n' +
      window.SCPdf.descripcion(q, c) + '\n\n' + (q.factura ? 'Total con IGV: ' : 'Total: ') + money(c.total) + (q.factura ? '' : ' (sin IGV)') +
      (c.incompleto ? '\n(Monto referencial: hay datos por confirmar.)' : '') + (c.adelanto == null ? '' : '\nAdelanto al empezar (' + fmtP(c.adelantoP) + '%): ' + money(c.adelanto) + '. Saldo al entregar: ' + money(c.saldo) + '.') + (c.validez ? '\nVálida por ' + c.validez + ' días.' : '') + (q.notas ? '\n\n' + q.notas : '');
    return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(txt);
  }

  // Enlace para el cliente: solo lo que ve en la proforma (sin costos internos)
  function datosCliente(q) {
    const c = calc(q), e = S.empresa || {};
    return {
      v: 1, e: { n: e.nombre || '', d: e.direccion || '', t: e.telefono || '' }, k: q.codigo || '', cl: q.cliente || '', lu: q.lugar || '',
      f: String(q.editado || q.creado || new Date().toISOString()).slice(0, 10),
      s: { largo: +q.largo, ancho: +q.ancho, vuelo: +q.vuelo, pend: +q.pend, tipo: q.tipo, soporte: q.soporte, postes: +q.postes, cubierta: q.cubierta, color: q.color,
        pintura: q.pintura, canaleta: q.canaleta, alto: q.soporte === 'postes' ? S.R.altPoste : null, sepCorreas: S.R.sepCorreas, sepVigas: S.R.sepVigas },
      d: window.SCPdf.descripcion(q, c), al: q.alcance === 'mano' ? 'mano' : 'todo', m: c.total,
      ig: q.factura ? S.R.igv : 0, st: q.factura ? c.subtotal : null, iv: q.factura ? c.igv : null,
      ad: c.adelanto, sa: c.adelanto == null ? null : c.saldo, ap: c.adelanto == null ? null : fmtP(c.adelantoP), va: c.validez || null, n: q.notas || '', r: c.incompleto ? 1 : 0
    };
  }
  const verURL = () => new URL('ver.html', location.href.split('#')[0]).href;
  // Enlace corto (la proforma se guarda en la nube con un código). Sin señal o sin la regla en Firestore: enlace largo.
  async function enlace3d(q) {
    const p = datosCliente(q);
    if (window.SCSync && SCSync.publicar) {
      if (!q.enlace) { q.enlace = window.SCLink.id(); touch(); }
      if (await SCSync.publicar(q.enlace, p)) return verURL() + '#c=' + q.enlace;
    }
    toast('No se pudo guardar en la nube: va el enlace largo');
    return verURL() + '#' + window.SCLink.encode(p);
  }
  async function wa3dLink(q) {
    const d = String(q.telefono || '').replace(/\D/g, '');
    const phone = d.length === 9 && d[0] === '9' ? '51' + d : (d.length >= 11 ? d : '');
    const txt = 'Hola' + (q.cliente ? ' ' + q.cliente : '') + ', le envío la proforma ' + q.codigo + ' de ' + (S.empresa.nombre || 'nuestro taller') +
      '. En este enlace puede ver su techo en 3D, girarlo y ver el monto:\n' + await enlace3d(q);
    return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(txt);
  }
  // La ventana se abre al tocar (si no, el celular la bloquea) y recibe la dirección cuando el enlace está listo
  async function abrirLuego(hacer) {
    let win = null; try { win = window.open('', '_blank'); } catch (e) { win = null; }
    if (win) { try { win.document.title = 'Abriendo…'; win.document.body.innerHTML = '<p style="font:16px system-ui;padding:24px;color:#5B6875">Preparando el enlace…</p>'; } catch (e) { /* nada */ } }
    let url = null;
    try { url = await hacer(); } catch (e) { url = null; }
    if (!url) { if (win) win.close(); return; }
    if (win) { try { win.opener = null; } catch (e) { /* nada */ } win.location.replace(url); } else location.href = url;
  }

  // ---------- PRECIOS ----------
  function prices(openId) {
    const f = filtro;
    if (openId === 'falta') { f.cat = 'Faltan'; openId = null; }
    if (openId) { f.open = openId; const p = S.prices.find(x => x.id === openId); if (p) f.cat = 'Todos'; }
    const cats = ['Todos', 'Faltan'].concat([...new Set(S.prices.map(p => p.cat))]);
    const term = f.q.toLowerCase();
    const list = S.prices.filter(p => (f.cat === 'Todos' || (f.cat === 'Faltan' ? falta(p) : p.cat === f.cat)) && (!term || p.nombre.toLowerCase().includes(term)));
    return top('Precios', 'Toca un material para ver o cambiar su precio') +
      '<label class="card ocrbtn"><div class="grow"><b>Leer cotización de proveedor</b><div class="small muted">Toma o elige una foto. Te muestro los precios que leo y tú confirmas antes de guardar.</div></div>' +
      '<span class="btn sm primary" aria-hidden="true">Foto</span><input type="file" accept="image/*" data-act-file="ocr" class="sr" aria-label="Foto de la cotización del proveedor"></label>' +
      '<input class="input" data-filter="q" value="' + esc(f.q) + '" placeholder="Buscar material" style="margin-bottom:10px" aria-label="Buscar material">' +
      '<div class="chips">' + cats.map(c => '<button class="pill' + (f.cat === c ? ' on' : '') + '" data-act="cat" data-v="' + esc(c) + '">' + esc(c) + (c === 'Faltan' ? ' (' + pendPrices() + ')' : '') + '</button>').join('') + '</div>' +
      '<div class="card tight list plist">' + (list.length ? list.map(priceRow).join('') : '<div class="empty">Nada con ese filtro.</div>') + '</div>' +
      '<details class="card"><summary style="cursor:pointer;font-weight:600">Agregar otro material</summary><div style="margin-top:12px">' +
      '<label class="field"><span>Nombre</span><input class="input" id="nm-n" placeholder="Ej.: Platina 1″ × 1/8″"></label>' +
      '<div class="grid2"><label class="field"><span>Categoría</span><select class="input" id="nm-c">' + [...new Set(S.prices.map(p => p.cat))].map(c => '<option>' + esc(c) + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Unidad</span><input class="input" id="nm-u" placeholder="barra 6 m, und, galón"></label></div>' +
      '<button class="btn block" data-act="newMat">Agregar a la lista</button><p class="muted small" style="margin-top:8px">Queda en tu lista de precios. El cálculo del techo usa los materiales del techo.</p></div></details>' +
      nav('prices');
  }
  function priceRow(p) {
    const l = latest(p), open = filtro.open === p.id;
    const hist = (p.hist || []).slice().sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
    // otras presentaciones (caja de 500, millar…), cada una con su último precio
    const pres = (p.pres || []).map(x => ({ ...x, h: latestPres(p, x.n) }));
    const presTxt = pres.filter(x => x.h).map(x => x.n.toLowerCase() + ' ' + money(x.h.precio)).join(' · ');
    return '<div class="it tap" data-act="openPrice" data-id="' + p.id + '" aria-expanded="' + open + '"><div class="grow"><div class="nm">' + esc(p.nombre) + '</div><div class="ds">' + esc(p.unidad) + (l ? ' · ' + esc(l.proveedor || '') + ' · ' + fdate(l.fecha) : '') + '</div>' + (presTxt ? '<div class="ds">También: ' + esc(presTxt) + '</div>' : '') +
      (l ? '' : '<div style="margin-top:6px">' + chip('falta') + '</div>') + '</div>' +
      '<div class="rt">' + (l ? '<span class="money">' + money(l.precio) + '</span>' : '<span class="miss">Falta</span>') + '</div></div>' +
      (open ? '<div style="padding:0 14px 14px">' + (p.nota ? '<div class="info">' + esc(p.nota) + '</div>' : '') +
        (pres.length ? '<div class="hist" style="margin-bottom:10px">' + pres.map(x => '<div class="h1"><span><b>' + esc(x.n) + '</b>' + (x.h ? ' · ' + fdate(x.h.fecha) + ' · ' + esc(x.h.proveedor || '') : ' · sin precio aún') + '</span><span>' + (x.h ? '<b class="money">' + money(x.h.precio) + '</b> <span class="small muted">(' + money(x.h.precio / x.q) + ' por ' + esc(p.unidad) + ')</span>' : '') + '</span></div>').join('') + '</div>' : '') +
        (hist.length ? '<div class="hist" style="margin-bottom:10px">' + hist.map(h => '<div class="h1"><span>' + fdate(h.fecha) + ' · ' + esc(h.proveedor || 'sin proveedor') + ' ' + (h.pres ? '<b>' + esc(h.pres) + '</b> ' : '') + chip(h.estado || 'propio') + (h.foto ? ' <button class="linkb" data-act="verFoto" data-id="' + esc(h.foto) + '">ver foto</button>' : '') + '</span><span class="row"><b class="money">' + money(h.precio) + '</b><button class="x" data-act="delHist" data-id="' + p.id + '" data-i="' + p.hist.indexOf(h) + '" aria-label="Borrar este precio">×</button></span></div>').join('') + '</div>' : '') +
        '<div class="grid2"><label class="field"><span>Precio nuevo (S/)</span><input class="input" id="np-p" inputmode="decimal" placeholder="0.00"></label><label class="field"><span>Fecha</span><input class="input" id="np-f" type="date" value="' + today() + '"></label></div>' +
        (pres.length ? '<label class="field"><span>Se vende por</span><select class="input" id="np-u"><option value="">' + esc(p.unidad) + '</option>' + pres.map(x => '<option value="' + esc(x.n) + '">' + esc(x.n) + '</option>').join('') + '</select></label>' : '') +
        '<label class="field"><span>Proveedor y sede</span><input class="input" id="np-v" placeholder="Ej.: nombre de la ferretería"></label>' +
        '<button class="btn primary block" data-act="addPrice" data-id="' + p.id + '">Guardar precio</button>' +
        (p.custom ? '<button class="btn block danger" style="margin-top:8px" data-act="delMat" data-id="' + p.id + '">Quitar material</button>' : '') + '</div>' : '');
  }

  // ---------- LEER COTIZACIÓN DE PROVEEDOR ----------
  const OCR_BASE = 'js/vendor/ocr/';
  function loadScript(src) {
    return new Promise((res, rej) => { if (window.Tesseract) return res(); const e = document.createElement('script'); e.src = src; e.onload = res; e.onerror = () => rej(new Error('script')); document.head.appendChild(e); });
  }
  async function leerFoto(file) {
    let ultimo = ''; try { ultimo = localStorage.getItem('sc-proveedor') || ''; } catch (e) {}
    OCR = { fase: 'leyendo', pct: 0, msg: 'Preparando la foto…', proveedor: ultimo, fecha: today(), filas: [] };
    if (location.hash !== '#/leer') location.hash = '#/leer'; else render();
    try {
      const blob = await resize(file, 2000);
      OCR.foto = blob; OCR.fotoURL = URL.createObjectURL(blob); OCR.msg = 'Abriendo el lector (la primera vez descarga unos 6 MB)…'; paintOcr();
      await loadScript(OCR_BASE + 'tesseract.min.js');
      const base = new URL(OCR_BASE, location.href).href;
      const worker = await window.Tesseract.createWorker('spa', 1, {
        workerPath: base + 'worker.min.js', corePath: base, langPath: base, gzip: true,
        logger: m => { if (OCR && m.status === 'recognizing text') { OCR.pct = m.progress; OCR.msg = 'Leyendo la foto…'; paintOcr(); } }
      });
      let img = blob;
      try { img = await prepararFoto(blob); } catch (e) { console.warn('sin preparar', e); }
      const { data } = await worker.recognize(img);
      await worker.terminate();
      if (!OCR || OCR.fase !== 'leyendo') return;
      OCR.texto = data.text || '';
      OCR.filas = OCRP.parse(OCR.texto, S.prices);
      OCR.fecha = OCRP.fecha(OCR.texto) || OCR.fecha;
      OCR.fase = 'revisar';
    } catch (err) {
      console.error(err);
      if (!OCR) return;
      OCR.fase = 'error';
    }
    if (location.hash === '#/leer') render();
  }
  // Recorta el papel, lo agranda y lo pasa a blanco y negro: así el lector se equivoca mucho menos
  function prepararFoto(blob) {
    return new Promise((res, rej) => {
      const im = new Image(), u = URL.createObjectURL(blob);
      im.onload = () => {
        URL.revokeObjectURL(u);
        const w = im.naturalWidth, h = im.naturalHeight, a = document.createElement('canvas');
        a.width = w; a.height = h; const ca = a.getContext('2d'); ca.drawImage(im, 0, 0);
        const r = OCRP.recorte(ca.getImageData(0, 0, w, h).data, w, h) || [0, w];
        const cw = r[1] - r[0], k = Math.max(1, Math.min(3, 1200 / cw, Math.sqrt(9e6 / (cw * h))));
        const b = document.createElement('canvas'); b.width = Math.round(cw * k); b.height = Math.round(h * k);
        const cb = b.getContext('2d'); cb.imageSmoothingQuality = 'high'; cb.drawImage(a, r[0], 0, cw, h, 0, 0, b.width, b.height);
        const d = cb.getImageData(0, 0, b.width, b.height); OCRP.binarizar(d.data, b.width, b.height); cb.putImageData(d, 0, 0);
        b.toBlob(x => x ? res(x) : rej(new Error('foto')), 'image/png');
      };
      im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('foto')); };
      im.src = u;
    });
  }
  function paintOcr() {
    const el = document.getElementById('ocrprog'); if (!el || !OCR) return;
    el.querySelector('i').style.width = Math.round((OCR.pct || 0) * 100) + '%';
    el.querySelector('span').textContent = OCR.msg + (OCR.pct ? ' ' + Math.round(OCR.pct * 100) + '%' : '');
  }
  function leerView() {
    if (!OCR) { location.hash = '#/precios'; return ''; }
    const foto = OCR.fotoURL ? '<img class="ocrimg" src="' + OCR.fotoURL + '" alt="Foto de la cotización">' : '';
    let body;
    if (OCR.fase === 'leyendo') {
      body = '<div class="card" id="ocrprog"><div class="prog"><i style="width:' + Math.round((OCR.pct || 0) * 100) + '%"></i></div><span class="small muted">' + esc(OCR.msg) + '</span></div>' +
        '<p class="muted small">La foto se lee en este celular, no se envía a ningún lado.</p>';
    } else if (OCR.fase === 'error') {
      body = '<div class="warn">No pude leer la foto. Revisa que tengas internet la primera vez, o vuelve a intentarlo.</div>' +
        '<label class="btn block primary">Probar con otra foto<input type="file" accept="image/*" data-act-file="ocr" class="sr"></label>';
    } else {
      const opts = (sel, f) => '<option value="">No guardar esta línea</option>' + (f.nuevo ? '<option value="' + OCRP.NUEVO + '"' + (sel === OCRP.NUEVO ? ' selected' : '') + '>Agregar ' + esc(f.nuevo.nombre) + '</option>' : '') +
        S.prices.map(p => '<option value="' + p.id + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.nombre) + '</option>').join('');
      const n = OCR.filas.filter(f => f.usar && f.matId && f.precio > 0).length;
      const avis = OCR.filas.filter(f => f.matId && (f.avisos || []).length).length;
      body = '<div class="info">Leí ' + OCR.filas.length + (OCR.filas.length === 1 ? ' línea' : ' líneas') + ' y reconocí ' + OCR.filas.filter(f => f.matId).length + ' de tus materiales. Solo se guardan las marcadas.' + (avis ? ' Mira las que tienen nota en rojo antes de guardar.' : '') + '</div>' +
        '<div class="card"><label class="field"><span>Proveedor y sede</span><input class="input" data-ocrf="proveedor" value="' + esc(OCR.proveedor) + '" placeholder="Ej.: nombre de la ferretería"></label>' +
        '<label class="field" style="margin-bottom:0"><span>Fecha de la cotización</span><input class="input" type="date" data-ocrf="fecha" value="' + esc(OCR.fecha) + '"></label></div>' +
        (OCR.filas.length ? OCR.filas.map((f, i) => {
          const m = S.M[f.matId], hp = m && f.pres ? latestPres(m, f.pres.n) : null;
          const ahora = f.pres ? (hp ? money(hp.precio) : null) : (m && m.precio != null ? money(m.precio) : null);
          const porQue = f.pres ? ' por ' + f.pres.n.toLowerCase() : m ? ' por ' + m.unidad : f.matId === OCRP.NUEVO ? ' por barra 6 m' : '';
          return '<div class="card ocrrow' + (f.usar ? ' on' : '') + '"><label class="row" style="gap:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" data-ocr="' + i + ':usar"' + (f.usar ? ' checked' : '') + ' style="width:22px;height:22px;margin-top:2px">' +
            '<span class="grow"><span class="small muted">Leí: ' + esc(f.texto) + '</span>' + (f.notas || []).map(a => '<br><span class="small">' + esc(a) + '</span>').join('') + (f.avisos || []).map(a => '<br><span class="miss small">' + esc(a) + '</span>').join('') + '</span></label>' +
            '<label class="field" style="margin:10px 0 8px"><span>Material</span><select class="input" data-ocr="' + i + ':matId">' + opts(f.matId, f) + '</select></label>' +
            '<div class="grid2"><label class="field" style="margin:0"><span>Precio (S/)' + esc(porQue) + '</span><input class="input" inputmode="decimal" data-ocr="' + i + ':precio" value="' + (f.precio == null ? '' : f.precio) + '"></label>' +
            '<div class="small muted" style="align-self:end;padding-bottom:10px">' + (ahora ? 'Ahora: ' + ahora : (m ? 'Sin precio aún' : '')) + '</div></div></div>';
        }).join('') : '<div class="warn">No encontré precios en la foto. Prueba con una foto más cerca, derecha y con buena luz, o anota los precios en cada material.</div>') +
        '<details class="card"><summary class="small" style="cursor:pointer">Ver la lista tal como la leí</summary><pre class="ocrtxt">' + esc(OCRP.textoVisible(OCR.texto) || '') + '</pre></details>' +
        (foto ? '<details class="card"><summary class="small" style="cursor:pointer">Ver la foto</summary>' + foto + '</details>' : '') +
        '<p class="muted small">La foto no se guarda: solo los precios que marques. Los datos del comprador que trae la boleta no se guardan.</p>' +
        '<div class="footsp"></div><div class="foot"><div class="in"><button class="btn" data-act="ocrCancel">Cancelar</button><button class="btn primary" data-act="ocrSave"' + (n ? '' : ' disabled') + '>Guardar ' + n + (n === 1 ? ' precio' : ' precios') + '</button></div></div>';
    }
    return top('Leer cotización', 'Foto de la cotización de tu proveedor', '#/precios') + body + (OCR.fase === 'revisar' ? '' : nav('prices'));
  }
  async function guardarOcr() {
    const filas = OCR.filas.filter(f => f.usar && f.matId && f.precio > 0);
    if (!filas.length) { toast('Marca al menos una línea con material y precio'); return; }
    try { if (OCR.proveedor.trim()) localStorage.setItem('sc-proveedor', OCR.proveedor.trim()); } catch (e) {}
    filas.forEach((f, i) => {
      let p = S.prices.find(x => x.id === f.matId);
      if (f.matId === OCRP.NUEVO && f.nuevo) {
        // tubo de otra medida o espesor: se agrega como material propio
        p = S.prices.find(x => x.nombre === f.nuevo.nombre);
        if (!p) { p = { id: 'm' + Date.now() + i, cat: 'Tubos', nombre: f.nuevo.nombre, unidad: 'barra 6 m', med: f.nuevo.med, ...D.tuboDatos(f.nuevo.med), hist: [], custom: true }; S.prices.push(p); }
      }
      if (!p) return;
      p.hist = p.hist || [];
      const h = { precio: Math.round(f.precio * 100) / 100, fecha: OCR.fecha || today(), proveedor: OCR.proveedor.trim() || 'Cotización en foto', estado: 'propio' };
      if (f.pres) {
        p.pres = p.pres || [];
        if (!p.pres.some(x => x.n === f.pres.n)) p.pres.push({ n: f.pres.n, q: f.pres.q });
        h.pres = f.pres.n;
      }
      p.hist.push(h);
    });
    await savePrices();
    if (OCR.fotoURL) URL.revokeObjectURL(OCR.fotoURL);
    OCR = null; filtro.cat = 'Todos'; filtro.open = null;
    location.hash = '#/precios'; toast(filas.length + (filas.length === 1 ? ' precio guardado' : ' precios guardados'));
  }

  // ---------- AJUSTES ----------
  function settings() {
    const e = S.empresa, grupos = [...new Set(S.rules.map(r => r.grupo))];
    const ej = S.rules.filter(r => r.origen === 'vacio' && (r.value == null || r.value === '')).length;
    const vp = vistaPref();
    return top('Ajustes', 'Tu taller y cómo se calcula') + '<div class="cols"><div class="cmain">' +
      '<div class="card">' + [['nombre', 'Nombre comercial'], ['telefono', 'Teléfono'], ['direccion', 'Dirección']].map(f => '<label class="field"><span>' + f[1] + '</span><input class="input" data-emp="' + f[0] + '" value="' + esc(e[f[0]]) + '"></label>').join('') +
      det('emp', 'Más datos del taller', 'RUC y frase al pie de la proforma', [['ruc', 'RUC'], ['pie', 'Frase al pie de la proforma']].map(f => '<label class="field"><span>' + f[1] + '</span><input class="input" data-emp="' + f[0] + '" value="' + esc(e[f[0]]) + '"></label>').join('')) +
      '<p class="muted small">Se guardan solos y salen en cada proforma.</p></div>' +
      '<h2 style="margin-top:18px">Reglas de cálculo</h2>' + (ej ? '<div class="warn" style="margin-bottom:8px">' + (ej === 1 ? 'Falta llenar 1 dato' : 'Faltan llenar ' + ej + ' datos') + ' (marcados). Mientras estén vacíos, la proforma sale como referencial.</div>' : '') +
      grupos.map(g => { const rs = S.rules.filter(r => r.grupo === g), n = rs.filter(r => r.origen === 'vacio' && (r.value == null || r.value === '')).length;
        return det('g-' + g, g, rs.length + (rs.length === 1 ? ' regla' : ' reglas') + (n ? ' · ' + n + ' por llenar' : ''), rs.map(r =>
          '<div class="rule"><div class="grow"><div>' + esc(r.label) + '</div>' + (r.origen === 'vacio' && (r.value == null || r.value === '') ? '<div style="margin-top:4px">' + chip('vacio') + '</div>' : '') + '</div><input inputmode="decimal" data-rule="' + r.id + '" value="' + (r.value == null ? '' : r.value) + '" placeholder="—" aria-label="' + esc(r.label) + '"><span class="u">' + esc(r.unit) + '</span></div>').join('')); }).join('') +
      '</div><div class="cside">' + nubeCard() +
      '<div class="card"><b>Vista</b><p class="muted small" style="margin:2px 0 10px">Automática usa la versión de computadora en pantallas grandes y la de celular en el teléfono.</p>' +
      '<div class="seg">' + [['auto', 'Automática'], ['cel', 'Celular'], ['pc', 'Computadora']].map(o => '<button type="button" data-act="vista" data-v="' + o[0] + '" class="' + (vp === o[0] ? 'on' : '') + '" aria-pressed="' + (vp === o[0]) + '">' + o[1] + '</button>').join('') + '</div></div>' +
      det('opc', 'Copia de seguridad y más', 'Guardar o restaurar tus datos',
        '<p class="muted" style="margin-bottom:10px">Todo se guarda solo en este equipo (celular o computadora). Haz una copia de vez en cuando, o para pasar los datos a otro equipo.</p>' +
        '<div class="btns" style="margin-bottom:10px"><button class="btn" data-act="export">Guardar copia</button><label class="btn">Restaurar copia<input type="file" accept="application/json,.json" data-act-file="import" class="sr"></label></div>' +
        '<button class="btn block" data-act="resetRules" style="margin-bottom:10px">Volver las reglas a los valores iniciales</button>' +
        '<button class="btn block danger" data-act="wipe">Borrar todos los datos de este equipo</button>') +
      '<p class="muted small" style="margin:14px 0">SoldaCot Pro v2.6.2 · funciona sin internet una vez abierto. Para tenerlo como app: menú del navegador › Agregar a la pantalla principal.</p>' +
      '</div></div>' +
      nav('set');
  }

  // ---------- versión celular / computadora ----------
  const MQ = window.matchMedia ? window.matchMedia('(min-width: 1000px)') : { matches: false };
  function vistaPref() { try { return localStorage.getItem('sc-vista') || 'auto'; } catch (e) { return 'auto'; } }
  const esPC = () => vistaPref() === 'pc' || (vistaPref() === 'auto' && MQ.matches);
  function aplicarVista() { document.documentElement.classList.toggle('desk', esPC()); }
  if (MQ.addEventListener) MQ.addEventListener('change', () => { aplicarVista(); render(); });

  // ---------- enrutador ----------
  async function render() {
    aplicarVista();
    const h = location.hash.replace(/^#\/?/, '').split('/');
    const r = h[0] || '';
    let html;
    if (puerta()) { cur = null; html = entrada(); }
    else if (r === 'nueva') { if (!cur || cur.codigo) nuevaCot(); html = await editor(); }
    else if (r === 'cot' || r === 'editar') {
      const q = S.quotes.find(x => x.id === h[1]);
      if (!q) html = top('No encontrada', '', '#/') + '<div class="card empty">Esta cotización ya no existe.</div>' + nav('home');
      else { if (cur !== q) { cur = q; tab = 'medidas'; v3on = false; } else if (r === 'editar') tab = 'medidas'; html = await editor(); }
    }
    else if (r === 'precios') html = prices(h[1]);
    else if (r === 'leer') html = leerView();
    else if (r === 'ajustes') html = settings();
    else { cur = null; tab = 'medidas'; v3on = false; html = home(); }
    // en computadora el menú lateral está siempre a mano
    if (!puerta() && esPC() && html.indexOf('<nav class="nav"') < 0) html += nav(r === 'precios' || r === 'leer' ? 'prices' : r === 'ajustes' ? 'set' : 'home');
    closeViewer();
    $app.innerHTML = html;
    if ((r === 'cot' || r === 'nueva') && v3on && cur) mount3d(cur);
    if (r === 'precios' && h[1] && h[1] !== 'falta') { const el = document.querySelector('[data-id="' + CSS.escape(h[1]) + '"]'); if (el) el.scrollIntoView({ block: 'center' }); }
  }
  const curQuote = () => cur;
  // Cambio en vivo: dibujo (o 3D), barra de abajo y título, sin redibujar la pantalla
  let v3T;
  function vivo() {
    const q = cur; if (!q) return;
    const c = calc(q), d = document.getElementById('dib'), b = document.getElementById('barra');
    if (d) d.innerHTML = dibujo(q, c);
    if (b) b.innerHTML = barra(c, q);
    if (viewer) { clearTimeout(v3T); v3T = setTimeout(() => { if (viewer) viewer.build(v3data(q)); }, 250); }
  }

  // ---------- eventos ----------
  $app.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.det) abiertos[d.dataset.det] = d.open; }, true);
  $app.addEventListener('click', async e => {
    const t = e.target.closest('[data-act],[data-set]');
    if (!t) return;
    if (t.dataset.set && cur) {
      let v = t.dataset.v; if (t.dataset.set === 'piso') v = +v;
      cur[t.dataset.set] = v; touch(); render(); return;
    }
    const a = t.dataset.act, q = cur;
    switch (a) {
      case 'tab': tab = t.dataset.v; await render(); { const tb = $app.querySelector('.tabs'); if (tb && tb.getBoundingClientRect().top < 0) tb.scrollIntoView(); } break;
      case 'fig': v3on = t.dataset.v === '1'; render(); break;
      case 'vista': try { localStorage.setItem('sc-vista', t.dataset.v); } catch (e2) { /* nada */ } render(); toast(t.dataset.v === 'auto' ? 'Vista automática' : t.dataset.v === 'pc' ? 'Vista de computadora' : 'Vista de celular'); break;
      case 'verDet': verDet = !verDet; render(); break;
      case 'color': q.color = t.dataset.v; touch(); if (viewer) viewer.build(v3data(q));
        $app.querySelectorAll('.swatch').forEach(s => { const on = s.dataset.v === q.color; s.classList.toggle('on', on); s.setAttribute('aria-pressed', on); }); break;
      case 'cotas': v3opt.cotas = !v3opt.cotas; t.classList.toggle('on', v3opt.cotas); if (viewer) viewer.build(v3data(q)); break;
      case 'copyCortes': try { await navigator.clipboard.writeText(cortesTxt(q, calc(q))); toast('Lista de cortes copiada'); } catch (err) { toast('No se pudo copiar; usa Mandar por WhatsApp'); } break;
      case 'copyCompra': try { await navigator.clipboard.writeText(compraTxt(q, calc(q))); toast('Lista de compra copiada'); } catch (err) { toast('No se pudo copiar; usa Mandar por WhatsApp'); } break;
      case 'waCompra': window.open('https://wa.me/?text=' + encodeURIComponent(compraTxt(q, calc(q))), '_blank', 'noopener'); break;
      case 'waCortes': window.open('https://wa.me/?text=' + encodeURIComponent(cortesTxt(q, calc(q))), '_blank', 'noopener'); break;
      case 'pdf': await ensureSaved(); try { makePdf(q).save(pdfName(q)); toast('PDF descargado'); } catch (err) { toast('No se pudo crear el PDF'); console.error(err); } break;
      case 'pdfInt': await ensureSaved(); try { makePdf(q, 'interna').save(pdfName(q).replace(/\.pdf$/, '_interna.pdf')); toast('Hoja interna descargada'); } catch (err) { toast('No se pudo crear el PDF'); console.error(err); } break;
      case 'sharePdf': await ensureSaved(); try {
        const blob = makePdf(q).output('blob'), file = new File([blob], pdfName(q), { type: 'application/pdf' });
        await navigator.share({ files: [file], title: 'Proforma ' + q.codigo });
      } catch (err) { if (err && err.name !== 'AbortError') toast('No se pudo compartir; usa Descargar PDF'); } break;
      case 'wa': await ensureSaved(); window.open(waLink(q), '_blank', 'noopener'); if (q.estado === 'borrador') { q.estado = 'enviada'; touch(); const s = document.getElementById('hsub'); if (s) s.textContent = sub(q); } break;
      case 'wa3d': await abrirLuego(async () => { await ensureSaved(); return wa3dLink(q); }); if (q.estado === 'borrador') { q.estado = 'enviada'; touch(); const s = document.getElementById('hsub'); if (s) s.textContent = sub(q); } break;
      case 'copy3d': {
        const listo = (async () => { await ensureSaved(); return enlace3d(q); })();
        try {
          if (window.ClipboardItem && navigator.clipboard.write) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': listo.then(u => new Blob([u], { type: 'text/plain' })) })]);
          else await navigator.clipboard.writeText(await listo);
          toast('Enlace 3D copiado');
        } catch (err) { try { await navigator.clipboard.writeText(await listo); toast('Enlace 3D copiado'); } catch (err2) { toast('No se pudo copiar; usa Enviar enlace 3D'); } }
        break; }
      case 'ver3d': await abrirLuego(async () => { await ensureSaved(); return enlace3d(q); }); break;
      case 'dup': { await ensureSaved(); const n = JSON.parse(JSON.stringify(q)); n.id = uid(); n.codigo = await nextCode(); n.creado = new Date().toISOString(); n.editado = n.creado; n.estado = 'borrador'; n.cobrado = null; n.enlace = null; n.fotos = { croquis: null, antes: null, despues: null };
        await DB.saveQuote(n); S.quotes.unshift(n); tab = 'medidas'; location.hash = '#/cot/' + n.id; toast('Copia ' + n.codigo + ' creada'); break; }
      case 'del': if (!q.codigo) { cur = null; location.hash = '#/'; break; }
        if (confirm('¿Eliminar la cotización ' + q.codigo + ' y sus fotos? No se puede deshacer.')) {
          clearTimeout(saveT); await Promise.all(Object.values(q.fotos || {}).filter(Boolean).map(id => DB.delPhoto(id)));
          if (q.enlace && window.SCSync && SCSync.retirar) SCSync.retirar(q.enlace); await DB.delQuote(q.id); S.quotes = S.quotes.filter(x => x !== q); cur = null; location.hash = '#/'; toast('Cotización eliminada'); } break;
      case 'festado': filtro.estado = t.dataset.v; render(); break;
      case 'cat': filtro.cat = t.dataset.v; filtro.open = null; if (location.hash !== '#/precios') location.hash = '#/precios'; else render(); break;
      case 'openPrice': if (e.target.closest('button,input,label')) break; filtro.open = filtro.open === t.dataset.id ? null : t.dataset.id; render(); break;
      case 'addPrice': {
        const p = S.prices.find(x => x.id === t.dataset.id), v = num(document.getElementById('np-p').value, NaN);
        if (!(v > 0)) { toast('Escribe un precio mayor que cero'); break; }
        const pu = document.getElementById('np-u'), presN = pu ? pu.value : '';
        p.hist = p.hist || []; p.hist.push({ precio: Math.round(v * 100) / 100, fecha: document.getElementById('np-f').value || today(), proveedor: document.getElementById('np-v').value.trim(), estado: 'propio', ...(presN ? { pres: presN } : {}) });
        await savePrices(); toast('Precio guardado: ' + money(v)); render(); break; }
      case 'delHist': { const p = S.prices.find(x => x.id === t.dataset.id), i = +t.dataset.i;
        if (confirm('¿Borrar el precio de ' + money(p.hist[i].precio) + ' del ' + fdate(p.hist[i].fecha) + '?')) { p.hist.splice(i, 1); await savePrices(); render(); } break; }
      case 'newMat': {
        const n = document.getElementById('nm-n').value.trim(); if (!n) { toast('Escribe el nombre del material'); break; }
        const id = 'm' + Date.now(); S.prices.push({ id, cat: document.getElementById('nm-c').value, nombre: n, unidad: document.getElementById('nm-u').value.trim() || 'und', hist: [], custom: true });
        await savePrices(); filtro.open = id; filtro.cat = 'Todos'; toast('Material agregado'); render(); break; }
      case 'delMat': if (confirm('¿Quitar este material de la lista?')) { S.prices = S.prices.filter(x => x.id !== t.dataset.id); await savePrices(); render(); } break;
      case 'ocrCancel': if (OCR && OCR.fotoURL) URL.revokeObjectURL(OCR.fotoURL); OCR = null; location.hash = '#/precios'; break;
      case 'ocrSave': t.disabled = true; try { await guardarOcr(); } catch (err) { console.error(err); toast('No se pudo guardar'); t.disabled = false; } break;
      case 'verFoto': { const u = await photoURL(t.dataset.id); if (u) window.open(u, '_blank', 'noopener'); else toast('No encontré esa foto en este celular'); break; }
      case 'resetRules': if (confirm('¿Volver todas las reglas a sus valores iniciales?')) { S.rules = D.RULES.map(r => ({ ...r })); await saveRules(); render(); toast('Reglas restauradas'); } break;
      case 'export': exportData(); break;
      case 'login': if (window.SCSync) SCSync.entrar(); break;
      case 'logout': if (window.SCSync && confirm('¿Cerrar sesión en este equipo? Tus datos se quedan en la nube. Para volver a trabajar aquí tendrás que entrar con Google.')) await SCSync.salir(); break;
      case 'wipe': if (confirm('¿Borrar cotizaciones, fotos, precios y ajustes de este equipo? Haz antes una copia si la necesitas. Si entraste con Google, lo que está en la nube se queda y vuelve a bajar.')) { await DB.clearAll(); urls.clear(); cur = null; await load(); location.hash = '#/'; render(); toast('Datos borrados'); if (window.SCSync) SCSync.arrancar(); } break;
    }
  });

  $app.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.q && cur && t.type !== 'checkbox' && t.tagName !== 'SELECT') {
      const f = t.dataset.q;
      if (t.dataset.num) { const v = num(t.value, NaN); if (isNaN(v) || v < num(t.dataset.min, 0) || v > num(t.dataset.max, 1e9)) return; cur[f] = v; touch(); vivo(); return; }
      if (f === 'cobrado') return;
      cur[f] = t.value; touch();
      if (f === 'cliente') { const h = document.getElementById('htit'); if (h) h.textContent = t.value || 'Sin nombre'; }
      if (f === 'lugar') { const s = document.getElementById('hsub'); if (s) s.textContent = sub(cur); }
      return;
    }
    if (t.dataset.filter) { filtro[t.dataset.filter] = t.value; clearTimeout(t._d); t._d = setTimeout(() => { const pos = t.selectionStart; render().then(() => { const n = $app.querySelector('[data-filter="' + t.dataset.filter + '"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); }, 250); return; }
    if (t.dataset.ocrf && OCR) { OCR[t.dataset.ocrf] = t.value; return; }
    if (t.dataset.ocr && OCR) { const [i, f] = t.dataset.ocr.split(':'), row = OCR.filas[+i]; if (!row) return;
      if (f === 'precio') { row.precio = num(t.value, null); refreshOcrBtn(); }
      return; }
    if (t.dataset.emp) { S.empresa[t.dataset.emp] = t.value; clearTimeout(t._d); t._d = setTimeout(() => DB.set('empresa', S.empresa), 300); return; }
  });
  $app.addEventListener('change', async e => {
    const t = e.target;
    if (t.dataset.q && cur) {
      const f = t.dataset.q;
      if (t.dataset.num) { const v = Math.min(num(t.dataset.max, 1e9), Math.max(num(t.dataset.min, 0), num(t.value, cur[f]))); cur[f] = v; t.value = v.toFixed(+t.dataset.dec || 0); touch(); vivo(); return; }
      if (t.type === 'checkbox') { cur[f] = t.checked; touch(); render(); return; }
      if (f === 'cobrado') { cur.cobrado = t.value.trim() === '' ? null : num(t.value, null); touch(); toast('Monto guardado'); return; }
      cur[f] = t.value; touch(); if (f === 'estado') { const s = document.getElementById('hsub'); if (s) s.textContent = sub(cur); }
      return;
    }
    if (t.dataset.tubo && cur) { cur.tubos = { ...(cur.tubos || {}), [t.dataset.tubo]: t.value }; touch(); render(); return; }
    if (t.dataset.rule) { const r = S.rules.find(x => x.id === t.dataset.rule), v = t.value.trim() === '' ? null : num(t.value, r.value);
      if (v === r.value) return; if (v == null) { t.value = r.value; return; }
      r.value = v; r.origen = 'propio'; await saveRules(); render(); toast('Regla guardada'); return; }
    if (t.dataset.photo) { const file = t.files && t.files[0]; if (!file || !cur) return;
      try {
        const q = cur, kind = t.dataset.photo; await ensureSaved();
        const old = q.fotos[kind]; q.fotos[kind] = await storePhoto(q.id, kind, file); touch(); if (old) DB.delPhoto(old);
        toast('Foto guardada'); render();
      } catch (err) { toast('No se pudo leer la foto'); }
      return; }
    if (t.dataset.ocr && OCR) { const [i, f] = t.dataset.ocr.split(':'), row = OCR.filas[+i]; if (!row) return;
      if (f === 'usar') row.usar = t.checked;
      if (f === 'matId') { row.matId = t.value || null; OCRP.ajustar(row, S.prices.find(p => p.id === row.matId)); row.usar = !!row.matId; }
      render(); return; }
    if (t.dataset.actFile === 'ocr') { const file = t.files && t.files[0]; if (file) leerFoto(file); t.value = ''; return; }
    if (t.dataset.actFile === 'import') { const file = t.files && t.files[0]; if (file) importData(file); }
  });
  function refreshOcrBtn() {
    const b = $app.querySelector('[data-act="ocrSave"]'); if (!b || !OCR) return;
    const n = OCR.filas.filter(f => f.usar && f.matId && f.precio > 0).length;
    b.disabled = !n; b.textContent = 'Guardar ' + n + (n === 1 ? ' precio' : ' precios');
  }
  // Guarda lo pendiente si se cierra la app justo después de escribir
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && cur && cur.codigo) { clearTimeout(saveT); DB.saveQuote(cur); } });

  // ---------- copia de seguridad ----------
  const blobToData = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
  async function exportData() {
    toast('Preparando copia…');
    const photos = await DB.allPhotos();
    const data = { app: 'soldacot-pro', version: 1, fecha: new Date().toISOString(), empresa: S.empresa, rules: S.rules, prices: S.prices, quotes: S.quotes,
      photos: await Promise.all(photos.map(async p => ({ id: p.id, quote: p.quote, kind: p.kind, fecha: p.fecha, data: await blobToData(p.blob) }))) };
    const seqs = {}; for (let y = 2025; y <= new Date().getFullYear() + 1; y++) { const v = await DB.get('seq-' + y); if (v) seqs[y] = v; }
    data.seqs = seqs;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = 'soldacot-copia-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Copia guardada en Descargas');
  }
  async function importData(file) {
    try {
      const d = JSON.parse(await file.text());
      if (d.app !== 'soldacot-pro') throw new Error('archivo');
      if (!confirm('Restaurar reemplaza los datos de este equipo por los de la copia del ' + fdate(d.fecha) + '. ¿Seguir?')) return;
      await DB.clearAll(); urls.clear();
      await DB.set('empresa', d.empresa); await DB.set('rules', d.rules); await DB.set('prices', d.prices);
      for (const q of d.quotes || []) await DB.saveQuote(q);
      for (const p of d.photos || []) { const b = await (await fetch(p.data)).blob(); await DB.savePhoto({ id: p.id, quote: p.quote, kind: p.kind, fecha: p.fecha, blob: b }); }
      for (const y in (d.seqs || {})) await DB.set('seq-' + y, d.seqs[y]);
      await load(); location.hash = '#/'; render(); toast('Copia restaurada'); if (window.SCSync) SCSync.arrancar();
    } catch (e) { toast('Ese archivo no es una copia de SoldaCot Pro'); }
  }

  // ---------- nube: los mismos datos en todos los equipos ----------
  let nube = window.SCSync ? SCSync.info() : { configurado: false }, pintarLuego = false;
  const hora = iso => iso ? new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : '';
  function nubeCard() {
    const n = nube; if (!n.configurado) return '';
    const btnIn = '<button class="btn primary block" data-act="login">Entrar con Google</button>';
    let txt, btn = '';
    if (n.estado === 'ok') { txt = 'Conectado como <b>' + esc(n.email) + '</b>. ' + (n.pendientes ? n.pendientes + (n.pendientes === 1 ? ' cambio' : ' cambios') + ' por subir; se suben solos con señal.' : 'Todo al día' + (n.ultima ? ' (' + hora(n.ultima) + ')' : '') + '.'); btn = '<button class="btn block" data-act="logout">Cerrar sesión</button>'; }
    else if (n.estado === 'sincronizando') txt = 'Sincronizando con la nube…';
    else if (n.estado === 'denegado') { txt = 'La cuenta <b>' + esc(n.error) + '</b> no tiene permiso. Entra con la cuenta de Gustavo o de Angel.'; btn = btnIn; }
    else if (n.estado === 'sinred') { txt = 'Sin internet. Sigues trabajando en este equipo y se sincroniza cuando vuelva la señal.'; btn = n.email ? '' : btnIn; }
    else if (n.estado === 'error') { txt = 'No se pudo sincronizar (' + esc(n.error) + '). Tus datos siguen en este equipo.'; btn = '<button class="btn block" data-act="login">Intentar de nuevo</button>'; }
    else if (n.estado === 'cargando') txt = 'Conectando…';
    else { txt = 'Entra con tu cuenta de Google para tener las mismas cotizaciones y precios en el celular y la computadora.'; btn = btnIn; }
    return '<div class="card"><b>Tus datos en todos tus equipos</b><p class="muted small" style="margin:4px 0 10px">' + txt + '</p>' + btn + '</div>';
  }
  // Con la nube configurada, nadie trabaja sin haber entrado con Google al menos una vez en este equipo
  const puerta = () => !!(window.SC_FIREBASE && window.SCSync) && !SCSync.info().sesion;
  function errorEntrada(c) {
    const m = {
      'listo-de-nuevo': 'Listo. Toca otra vez <b>Entrar con Google</b>.',
      'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes para este sitio (ícono a la derecha de la barra de direcciones) y vuelve a tocar <b>Entrar con Google</b>.',
      'auth/network-request-failed': 'No hay conexión con Google. Revisa tu internet y vuelve a intentar.',
      'auth/unauthorized-domain': 'Este sitio no está autorizado en Firebase. En Authentication › Configuración › Dominios autorizados agrega ghilarioy.github.io.',
      'auth/operation-not-allowed': 'El ingreso con Google no está activado en Firebase (Authentication › Método de acceso › Google).',
      'auth/web-storage-unsupported': 'El navegador no deja guardar la sesión. Prueba en Chrome normal, no en modo incógnito.',
      'auth/operation-not-supported-in-environment': 'Este navegador no permite entrar con Google. Prueba en Chrome.'
    };
    return m[c] || 'No se pudo entrar (' + esc(c) + '). Recarga la página y vuelve a intentar. Si sigue, prueba en Chrome sin modo incógnito.';
  }
  function entrada() {
    const n = nube;
    let msg = '';
    if (n.estado === 'denegado') msg = '<div class="warn">La cuenta <b>' + esc(n.error) + '</b> no tiene permiso para usar SoldaCot Pro. Entra con la cuenta de Gustavo o de Angel.</div>';
    else if (n.estado === 'sinred' || (typeof navigator !== 'undefined' && navigator.onLine === false)) msg = '<div class="warn">Sin internet. La primera vez que entras en este equipo necesitas señal. Después funciona sin internet.</div>';
    else if (n.estado === 'sincronizando') msg = '<p class="muted">Entrando y juntando tus datos…</p>';
    else if (n.estado === 'cargando') msg = '<p class="muted">Preparando el ingreso…</p>';
    else if (n.error) msg = '<div class="warn">' + errorEntrada(n.error) + '</div>';
    return '<div class="entrada"><div class="card" style="max-width:420px;margin:12vh auto 0;text-align:center;padding:28px 22px">' +
      '<h1 style="margin:0 0 6px">SoldaCot Pro</h1><p class="muted" style="margin:0 0 18px">' + esc(S.empresa.nombre || 'Tu taller') + '</p>' +
      '<p style="margin:0 0 18px">Entra con tu cuenta de Google para empezar. Así tus cotizaciones se guardan en la nube y las ves en el celular y la computadora.</p>' +
      msg + '<button class="btn primary block" data-act="login"' + (n.estado === 'sincronizando' || n.estado === 'cargando' ? ' disabled' : '') + '>Entrar con Google</button>' +
      '<p class="muted small" style="margin:14px 0 0">Solo pueden entrar las cuentas autorizadas del taller.</p></div></div>';
  }
  const nubeAviso = () => nube.configurado && (nube.estado === 'fuera' || nube.estado === 'denegado') ? '<a class="warn link" href="#/ajustes">Entra con Google para ver tus datos en el celular y la computadora. <b>Entrar</b></a>' : '';
  // llegó un cambio de otro equipo
  async function remoto(rutas) {
    if (rutas.indexOf('todo') >= 0) {
      const id = cur && cur.id; await load();
      if (id) { const n = S.quotes.find(x => x.id === id); if (n) cur = n; else if (cur.codigo) { cur = null; location.hash = '#/'; } }
      return repintar();
    }
    let kv = false;
    for (const r of rutas) {
      const i = r.indexOf('/'), c = r.slice(0, i), id = r.slice(i + 1);
      if (c === 'kv') { kv = true; continue; }
      const q = await DB.quote(id), k = S.quotes.findIndex(x => x.id === id);
      if (q) { if (k >= 0) S.quotes[k] = q; else S.quotes.push(q); } else if (k >= 0) S.quotes.splice(k, 1);
      if (cur && cur.id === id) {
        if (q) { cur = q; toast('Esta cotización se actualizó desde otro equipo'); }
        else { cur = null; location.hash = '#/'; toast('Esa cotización se borró en otro equipo'); }
      }
    }
    if (kv) { S.rules = (await DB.get('rules')) || S.rules; S.prices = (await DB.get('prices')) || S.prices; S.empresa = (await DB.get('empresa')) || S.empresa; }
    S.quotes.sort((x, y) => (y.creado || '').localeCompare(x.creado || ''));
    index(); repintar();
  }
  // no se redibuja mientras se escribe en un campo: se hace al salir de él
  function repintar() {
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && $app.contains(a)) { pintarLuego = true; return; }
    pintarLuego = false; render();
  }
  document.addEventListener('focusout', () => { if (pintarLuego) setTimeout(() => { if (pintarLuego) repintar(); }, 50); });

  // ---------- inicio ----------
  window.addEventListener('hashchange', () => { render(); });
  load().then(render).then(() => {
    if (window.SCSync) SCSync.conectar({ cambio: remoto, estado: n => {
      const antes = nube; nube = n;
      const h = location.hash;
      if (!!antes.sesion !== !!n.sesion || (puerta() && (antes.estado !== n.estado || antes.error !== n.error))) return repintar();
      if ((h === '#/ajustes' || h === '' || h === '#/' || h === '#') && (antes.estado !== n.estado || antes.pendientes !== n.pendientes || antes.email !== n.email)) repintar();
    } });
  }).catch(err => { $app.innerHTML = '<div class="card" style="margin-top:20px">No se pudo abrir el almacenamiento del navegador. Prueba en Chrome sin modo incógnito.<br><small>' + esc(err && err.message) + '</small></div>'; });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
