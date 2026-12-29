/* SoldaCot Pro · aplicación. Pantallas: inicio, cotizar (4 pasos), cotización (materiales, cortes, 3D, proforma, obra), trabajos, precios (con lectura de fotos de cotizaciones), ajustes. */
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
  const ORIG = { expediente: ['Expediente', 'amb'], historico: ['Precio histórico', 'amb'], angel: ['Dato de Angel', 'blu'], ejemplo: ['Regla de ejemplo', 'grn'], propio: ['Confirmado', 'blu'], falta: ['Falta precio', ''] };
  const chip = o => { const c = ORIG[o] || [o, '']; return '<span class="chip ' + c[1] + '">' + esc(c[0]) + '</span>'; };
  const ESTADOS = [['borrador', 'Borrador'], ['enviada', 'Enviada'], ['aceptada', 'Aceptada'], ['terminada', 'Terminada'], ['cobrada', 'Cobrada'], ['perdida', 'No se hizo']];
  const estadoTxt = e => (ESTADOS.find(x => x[0] === e) || ['', 'Borrador'])[1];
  const TIPO = { una: 'Una agua', dos: 'Dos aguas', tir: 'Tirolés' };

  // ---------- datos ----------
  const S = { rules: [], R: {}, prices: [], M: {}, empresa: {}, quotes: [] };
  const latest = p => (p.hist || []).slice().sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')).pop() || null;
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
    S.prices = D.PRICES.map(d => { const p = S.prices.find(x => x.id === d.id); return { ...d, hist: d.hist.map(h => ({ ...h })).concat(p ? own(p) : []) }; })
      .concat(S.prices.filter(p => p.custom));
    if (S.empresa.direccion === 'La Merced, Chanchamayo') S.empresa.direccion = D.EMPRESA.direccion;
    await DB.set('rules', S.rules); await DB.set('prices', S.prices); await DB.set('empresa', S.empresa);
    await DB.set('dataVersion', D.DATA_VERSION);
  }
  const saveRules = () => { index(); return DB.set('rules', S.rules); };
  const savePrices = () => { index(); return DB.set('prices', S.prices); };
  const calc = q => CALC.calcular(q, S.R, S.M);
  async function nextCode() {
    const y = new Date().getFullYear(), n = ((await DB.get('seq-' + y)) || 0) + 1;
    await DB.set('seq-' + y, n);
    return 'COT-' + y + '-' + String(n).padStart(3, '0');
  }
  const pendPrices = () => S.prices.filter(p => !latest(p)).length;

  // ---------- fotos ----------
  const urls = new Map();
  async function photoURL(id) {
    if (!id) return null;
    if (urls.has(id)) return urls.get(id);
    const p = await DB.photo(id); if (!p) return null;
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
    const items = [['#/', 'Inicio', ICON.home, 'home'], ['#/nueva', 'Cotizar', ICON.plus, 'quote'], ['#/trabajos', 'Trabajos', ICON.jobs, 'jobs'], ['#/precios', 'Precios', ICON.tag, 'prices'], ['#/ajustes', 'Ajustes', ICON.gear, 'set']];
    return '<nav class="nav" aria-label="Secciones"><div class="in">' + items.map(i => '<a href="' + i[0] + '" class="' + (cur === i[3] ? 'on' : '') + '"' + (cur === i[3] ? ' aria-current="page"' : '') + '>' + svg(i[2]) + i[1] + '</a>').join('') + '</div></nav>';
  }
  const seg = (field, val, opts) => '<div class="seg">' + opts.map(o => '<button type="button" data-set="' + field + '" data-v="' + esc(o.v) + '" class="' + (String(val) === String(o.v) ? 'on' : '') + '" aria-pressed="' + (String(val) === String(o.v)) + '">' +
    (o.icon ? '<svg viewBox="0 0 44 24"><path d="' + o.icon + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>' : '') + esc(o.l) + (o.s ? '<small>' + esc(o.s) + '</small>' : '') + '</button>').join('') + '</div>';
  const stepper = (f, val, t, h, step, min, max, dec, unit) => '<div class="stepper"><div class="grow"><div class="t">' + esc(t) + '</div><div class="h">' + esc(h) + '</div></div><div class="ctl">' +
    '<button type="button" data-step="' + f + '" data-d="-' + step + '" data-min="' + min + '" data-max="' + max + '" aria-label="Menos">−</button>' +
    '<input inputmode="decimal" data-f="' + f + '" data-num="1" data-min="' + min + '" data-max="' + max + '" value="' + (+val).toFixed(dec) + '" aria-label="' + esc(t) + '">' +
    '<button type="button" data-step="' + f + '" data-d="' + step + '" data-min="' + min + '" data-max="' + max + '" aria-label="Más">+</button><span class="u">' + esc(unit) + '</span></div></div>';

  // ---------- estado de pantallas ----------
  let W = null;          // borrador del asistente
  let tab = 'mat';       // pestaña de la cotización
  let viewer = null, v3opt = { luz: 'dia', auto: true, cotas: true };
  let OCR = null;        // lectura de la foto de una cotización de proveedor
  let filtro = { cat: 'Todos', q: '', open: null, estado: 'todas', buscar: '' };
  function closeViewer() { if (viewer) { try { viewer.dispose(); } catch (e) { /* nada */ } viewer = null; } }

  // ---------- INICIO ----------
  function home() {
    const qs = S.quotes.slice(0, 4), pend = pendPrices();
    const abiertas = S.quotes.filter(q => ['enviada', 'aceptada'].includes(q.estado)).length;
    return top(S.empresa.nombre || 'SoldaCot Pro', 'Cotizador de techos metálicos') +
      '<a class="btn primary block" href="#/nueva" style="min-height:56px;font-size:16px;margin-bottom:12px">' + svg(ICON.plus) + 'Nueva cotización</a>' +
      (pend ? '<a class="card" href="#/precios/falta" style="display:block;text-decoration:none;color:inherit;background:var(--amb-b);border-color:#EED9AE"><div class="between"><b>' + pend + ' precios por confirmar</b><span class="small" style="color:var(--amb-f)">Completar</span></div><div class="small" style="color:var(--amb-f);margin-top:4px">Calamina, TR5 y otros. Mientras falten, el total sale parcial.</div></a>' : '') +
      (abiertas ? '<div class="info">' + abiertas + ' cotizaciones enviadas o aceptadas esperan respuesta o cobro.</div>' : '') +
      '<div class="between" style="margin:16px 0 8px"><h2>Últimas cotizaciones</h2>' + (S.quotes.length ? '<a href="#/trabajos" class="small" style="color:var(--blue);font-weight:600">Ver todas</a>' : '') + '</div>' +
      (qs.length ? '<div class="card tight list">' + qs.map(quoteRow).join('') + '</div>'
        : '<div class="card empty">Aún no hay cotizaciones. Toca <b>Nueva cotización</b> y en 4 pasos tendrás materiales, vista 3D y proforma.</div>') +
      nav('home');
  }
  function quoteRow(q) {
    const c = calc(q);
    return '<a class="it tap" href="#/cot/' + q.id + '" style="text-decoration:none;color:inherit"><div class="grow"><div class="nm">' + esc(q.cliente || 'Sin nombre') + '</div><div class="ds">' + esc(q.codigo) + ' · ' + fdate(q.creado) + ' · ' + esc(TIPO[q.tipo]) + ' ' + (+q.largo).toFixed(1) + '×' + (+q.ancho).toFixed(1) + ' m</div></div>' +
      '<div class="rt"><span class="money">' + money(c.total) + '</span><span class="chip">' + estadoTxt(q.estado) + '</span></div></a>';
  }

  // ---------- ASISTENTE ----------
  const stepNames = ['Cliente, fotos y lugar', 'Medidas y forma', 'Estructura y acabados', 'Revisar y calcular'];
  async function wizard() {
    const q = W.q, s = W.step, c = calc(q);
    let body = '';
    if (s === 1) {
      const [u1, u2] = await Promise.all([photoURL(q.fotos && q.fotos.croquis), photoURL(q.fotos && q.fotos.antes)]);
      body = '<div class="card"><label class="field"><span>Cliente</span><input class="input" data-f="cliente" value="' + esc(q.cliente) + '" placeholder="Nombre del cliente" autocomplete="off"></label>' +
        '<label class="field"><span>Celular del cliente</span><input class="input" data-f="telefono" value="' + esc(q.telefono) + '" inputmode="tel" placeholder="9 dígitos, para WhatsApp" autocomplete="off"></label>' +
        '<label class="field" style="margin-bottom:0"><span>Lugar de la obra</span><input class="input" data-f="lugar" value="' + esc(q.lugar) + '" placeholder="Distrito o dirección" autocomplete="off"></label></div>' +
        '<div class="lbl">Fotos</div><div class="photos" style="margin-bottom:12px">' + photoBox('croquis', 'Croquis', 'Foto del dibujo con medidas', q.fotos.croquis, u1) + photoBox('antes', 'Foto del lugar', 'Queda como foto de antes', q.fotos.antes, u2) + '</div>' +
        '<div class="lbl">¿Dónde se apoya el techo?</div>' + seg('soporte', q.soporte, [{ v: 'columnas', l: 'Hay columnas', s: 'se apoya en ellas' }, { v: 'postes', l: 'Sin columnas', s: 'van postes nuevos' }]) +
        '<div class="lbl">Traslado, ida y vuelta</div>' + seg('trasZona', q.trasZona || 'lm', [{ v: 'lm', l: 'La Merced', s: money(S.R.trasLM) }, { v: 'sr', l: 'San Ramón', s: money(S.R.trasSR) }, { v: 'otro', l: 'Otro lugar', s: 'tú pones el monto' }, { v: 'no', l: 'Sin cobro' }]) +
        (q.trasZona === 'otro' ? '<div class="card"><label class="field" style="margin-bottom:0"><span>Monto del traslado (S/)</span><input class="input" data-f="trasMonto" data-num="1" data-min="0" data-max="5000" inputmode="decimal" value="' + (q.trasMonto == null ? '' : q.trasMonto) + '" placeholder="Ej.: 60"></label></div>' : '');
    } else if (s === 2) {
      body = '<div class="lbl">Forma del techo</div>' + seg('tipo', q.tipo, [{ v: 'una', l: 'Una agua', icon: 'M4 20 L4 8 L40 14 L40 20' }, { v: 'dos', l: 'Dos aguas', icon: 'M4 20 L4 14 L22 4 L40 14 L40 20' }, { v: 'tir', l: 'Tirolés', icon: 'M6 20 L6 14 L22 2 L38 14 L38 20' }]) +
        '<div class="card">' + stepper('largo', q.largo, 'Largo', 'Medida del croquis', 0.1, 1, 40, 2, 'm') + stepper('ancho', q.ancho, 'Ancho', 'Medida del croquis', 0.1, 1, 30, 2, 'm') +
        stepper('pend', q.pend, 'Pendiente', 'Caída del techo', 5, 5, 100, 0, '%') + stepper('vuelo', q.vuelo, 'Vuelo', 'Lo que sobresale a cada lado', 0.05, 0, 1.5, 2, 'm') + '</div>' +
        '<div class="info" id="live">' + live(c) + '</div>';
    } else if (s === 3) {
      body = '<div class="lbl">Cobertura</div>' + seg('cubierta', q.cubierta, [{ v: 'ondulada', l: 'Calamina', s: 'ondulada' }, { v: 'tr5', l: 'Calaminón', s: 'TR5' }]) +
        '<div class="lbl">Canaletas</div>' + seg('canaleta', q.canaleta, [{ v: 'si', l: 'Sí lleva' }, { v: 'no', l: 'No lleva' }]) +
        '<div class="lbl">Piso donde se trabaja</div>' + seg('piso', q.piso, [{ v: 1, l: '1.er piso' }, { v: 2, l: '2.º piso' }, { v: 3, l: '3.º o más' }]) +
        '<div class="lbl">Dificultad</div>' + seg('dif', q.dif, [{ v: 'baja', l: 'Baja' }, { v: 'media', l: 'Media' }, { v: 'alta', l: 'Alta' }]) +
        '<div class="lbl">Pintura</div>' + seg('pintura', q.pintura, [{ v: 'normal', l: 'Normal', s: 'solo anticorrosivo' }, { v: 'acabado', l: 'Acabado', s: 'anticorrosivo + esmalte' }]) +
        ((q.canaleta === 'si' || q.soporte === 'postes') ? '<div class="card">' + (q.canaleta === 'si' ? stepper('canalM', q.canalM, 'Metros de canaleta', 'Según el croquis', 0.5, 0, 200, 1, 'm') : '') +
          (q.soporte === 'postes' ? stepper('postes', q.postes, 'Postes nuevos', 'Cantidad total', 1, 2, 40, 0, 'und') : '') + '</div>' : '');
    } else {
      const rv = [
        ['Cliente y lugar', [q.cliente || 'Sin nombre', q.telefono, q.lugar, 'traslado ' + ({ lm: 'La Merced', sr: 'San Ramón', otro: 'otro lugar', no: 'sin cobro' }[q.trasZona || 'lm']), q.fotos.croquis ? 'croquis ✓' : 'sin croquis', q.fotos.antes ? 'foto ✓' : 'sin foto'].filter(Boolean).join(' · '), 1],
        ['Medidas y forma', TIPO[q.tipo] + ' · ' + (+q.largo).toFixed(2) + ' × ' + (+q.ancho).toFixed(2) + ' m · pendiente ' + q.pend + '% · vuelo ' + (+q.vuelo).toFixed(2) + ' m', 2],
        ['Estructura y acabados', (q.soporte === 'postes' ? q.postes + ' postes nuevos' : 'Sobre columnas existentes') + ' · ' + (q.cubierta === 'ondulada' ? 'calamina ondulada' : 'calaminón TR5') + ' · ' + (q.canaleta === 'si' ? q.canalM + ' m de canaleta' : 'sin canaleta') + ' · piso ' + q.piso + ' · dificultad ' + q.dif + ' · pintura ' + q.pintura, 3]];
      body = '<p class="muted" style="margin-bottom:12px">Revisa los datos. Toca una sección para cambiarla.</p><div class="card tight list">' +
        rv.map(r => '<div class="it tap" data-act="goStep" data-n="' + r[2] + '"><div class="grow"><div class="nm">' + r[0] + '</div><div class="ds">' + esc(r[1]) + '</div></div><span class="small" style="color:var(--blue);font-weight:600">Cambiar</span></div>').join('') + '</div>' +
        '<div class="info" id="live">' + live(c) + '</div>';
    }
    return '<div class="top"><button class="back" data-act="wizBack" aria-label="Atrás">' + svg(ICON.back) + '</button><div class="grow"><div class="sub">Paso ' + s + ' de 4' + (W.id ? ' · editando ' + esc(W.q.codigo) : '') + '</div><h1>' + stepNames[s - 1] + '</h1></div></div>' +
      '<div class="bars">' + [1, 2, 3, 4].map(i => '<i class="' + (i <= s ? 'on' : '') + '"></i>').join('') + '</div>' + body +
      '<div class="footsp"></div><div class="foot"><div class="livebar" id="livebar">' + liveBar(c) + '</div><div class="in">' + (s > 1 ? '<button class="btn" data-act="wizPrev">Atrás</button>' : '<button class="btn" data-act="wizCancel">Cancelar</button>') +
      '<button class="btn primary" data-act="' + (s < 4 ? 'wizNext' : 'wizSave') + '">' + (s < 4 ? 'Siguiente' : (W.id ? 'Guardar cambios' : 'Calcular y guardar')) + '</button></div></div>';
  }
  // Barra fija del asistente: cuánto cobra y cuánto le queda mientras llena los datos
  function liveBar(c) {
    return '<div><span class="lb">Cobras</span><b class="money">' + money(c.total) + '</b></div>' +
      '<div><span class="lb">Te queda</span><b class="money ok">' + money(c.queda) + '</b></div>' +
      '<div class="lbn">' + (c.pendientes.length ? 'Faltan ' + c.pendientes.length + (c.pendientes.length === 1 ? ' precio' : ' precios') : 'Tu mano de obra' + (c.plantado ? ' y plantado' : '') + (c.margenS > 0.005 ? ' y margen' : '')) + '</div>';
  }
  function live(c) {
    return 'Planta ' + c.areaPlanta.toFixed(1) + ' m² · cobertura ' + c.areaCub.toFixed(1) + ' m² · ' + c.planchas + ' planchas · ' + Math.round(c.kg) + ' kg de fierro';
  }
  function startWizard(existing) {
    closeViewer();
    if (existing) W = { id: existing.id, step: 4, q: JSON.parse(JSON.stringify(existing)), newPhotos: [] };
    else { const q = D.NEW_QUOTE(); q.id = uid(); q.fotos = { croquis: null, antes: null, despues: null }; W = { id: null, step: 1, q, newPhotos: [] }; }
  }
  async function saveWizard() {
    const q = W.q;
    if (!W.id) { q.codigo = await nextCode(); q.creado = new Date().toISOString(); }
    q.editado = new Date().toISOString();
    await DB.saveQuote(q);
    S.quotes = await DB.quotes();
    const id = q.id; W = null; tab = 'mat';
    location.hash = '#/cot/' + id;
    toast('Cotización ' + q.codigo + ' guardada');
  }
  async function cancelWizard() {
    if (W && W.newPhotos.length) await Promise.all(W.newPhotos.map(id => DB.delPhoto(id)));
    const back = W && W.id ? '#/cot/' + W.id : '#/'; W = null; location.hash = back;
  }

  // ---------- COTIZACIÓN ----------
  function ruleOrig(ids) { return ids.some(id => (S.rules.find(r => r.id === id) || {}).origen === 'ejemplo') ? 'ejemplo' : (ids.every(id => ['angel', 'propio'].includes((S.rules.find(r => r.id === id) || {}).origen)) ? 'propio' : 'expediente'); }
  async function quoteView(id) {
    const q = S.quotes.find(x => x.id === id);
    if (!q) return top('No encontrada', '', '#/') + '<div class="card empty">Esta cotización ya no existe.</div>' + nav('home');
    const c = calc(q);
    const tabs = [['mat', 'Material'], ['cortes', 'Cortes'], ['3d', '3D'], ['pro', 'Proforma'], ['obra', 'Obra']];
    let body = '';
    if (tab === 'mat') {
      const grupos = [...new Set(c.lines.map(l => l.grupo))];
      const relRules = { mano: ['manoM2'].concat(q.piso > 1 ? ['fPiso' + q.piso] : []).concat(q.dif !== 'baja' ? [q.dif === 'media' ? 'fDifMedia' : 'fDifAlta'] : []), ayudante: ['jornal', 'm2Dia'], traslado: [q.trasZona === 'sr' ? 'trasSR' : 'trasLM'] };
      if (q.soporte === 'postes') relRules.mano.push('plantarPoste');
      body = summary(q, c) +
        '<div class="card tight list">' + grupos.map(g => '<div class="gh">' + esc(g) + '</div>' + c.lines.filter(l => l.grupo === g).map(l => {
          const o = l.tipo === 'material' ? l.origen : (l.costo == null ? 'falta' : ruleOrig(relRules[l.tipo] || []));
          const tapTo = l.tipo === 'material' ? '#/precios/' + l.id : '#/ajustes';
          return '<a class="it tap" href="' + tapTo + '" style="text-decoration:none;color:inherit"><div class="grow"><div class="nm">' + esc(l.nombre) + '</div><div class="ds">' + esc(l.cantTxt) + ' · ' + esc(l.detalle) + '</div><div style="margin-top:6px">' + chip(o) + '</div></div>' +
            '<div class="rt">' + (l.costo == null ? '<span class="miss">Falta precio</span>' : '<span class="money">' + money(l.costo) + '</span>') + (l.tipo === 'material' && l.precio != null ? '<span class="small muted">' + money(l.precio) + ' / ' + esc(l.unidad) + '</span>' : '') + '</div></a>';
        }).join('')).join('') + '</div>' +
        '<p class="muted small">Toca un material para ver o cambiar su precio, o una regla para ajustarla. Peso total de fierro: ' + Math.round(c.kg) + ' kg.</p>';
    } else if (tab === 'cortes') {
      body = cortesView(q, c);
    } else if (tab === '3d') {
      const cols = [['galv', '#b9c1c8', 'Galvanizado'], ['rojo', '#9b3a2e', 'Rojo'], ['azul', '#2e5784', 'Azul'], ['verde', '#3d6a4c', 'Verde']];
      body = '<div class="v3"><canvas id="v3c" aria-label="Vista 3D del techo"></canvas><span class="hint">Arrastra para girar · pellizca para acercar</span></div>' +
        '<div id="nogl"></div>' +
        '<div class="between" style="margin:10px 0"><span class="lbl" style="margin:0">Color de la calamina</span><div class="row">' + cols.map(x => '<button class="swatch' + (q.color === x[0] ? ' on' : '') + '" style="background:' + x[1] + '" data-act="color" data-v="' + x[0] + '" aria-label="' + x[2] + '" aria-pressed="' + (q.color === x[0]) + '"></button>').join('') + '</div></div>' +
        '<div class="chips"><button class="pill" data-act="view" data-v="34">3/4</button><button class="pill" data-act="view" data-v="front">Frente</button><button class="pill" data-act="view" data-v="side">Lateral</button>' +
        '<button class="pill' + (v3opt.cotas ? ' on' : '') + '" data-act="cotas">Medidas</button><button class="pill' + (v3opt.luz === 'tarde' ? ' on' : '') + '" data-act="luz">Luz de tarde</button><button class="pill' + (v3opt.auto ? ' on' : '') + '" data-act="auto">Girar solo</button></div>' +
        '<p class="muted small">La vista usa las mismas medidas del cálculo. En la proforma va una imagen fija de 3/4' + (v3opt.cotas ? ' con las medidas.' : ' sin medidas.') + '</p>';
    } else if (tab === 'pro') {
      const parts = CALC.partidas(c);
      body = (c.pendientes.length ? '<div class="warn">Faltan ' + c.pendientes.length + ' precios (' + esc(c.pendientes.map(l => l.nombre).join(', ')) + '). El PDF saldrá marcado como referencial.</div>' : '') +
        '<div class="card"><div class="between"><span class="muted">Proforma</span><span class="chip">' + esc(q.codigo) + '</span></div>' +
        parts.map(p => '<div class="between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span>' + esc(p.n) + (p.completo ? '' : ' <span class="miss">(parcial)</span>') + '</span><span class="money">' + money(p.monto) + '</span></div>').join('') +
        (q.factura ? '<div class="between" style="padding-top:9px"><span class="muted">Subtotal</span><span class="money">' + money(c.subtotal) + '</span></div><div class="between" style="padding-top:4px"><span class="muted">IGV ' + S.R.igv + '%</span><span class="money">' + money(c.igv) + '</span></div>' : '') +
        '<div class="between" style="padding-top:10px"><b>' + (q.factura ? 'Total' : 'Total sin IGV') + '</b><span class="big">' + money(c.total) + '</span></div>' +
        '<div class="between" style="padding-top:8px"><span>Adelanto al empezar (' + fmtP(c.adelantoP) + '%)</span><span class="money">' + money(c.adelanto) + '</span></div>' +
        '<div class="between" style="padding-top:4px"><span>Saldo al entregar</span><span class="money">' + money(c.saldo) + '</span></div>' +
        (S.R.margen ? '<div class="small muted" style="margin-top:6px">Incluye tu margen de ' + S.R.margen + '%.</div>' : '<div class="small muted" style="margin-top:6px">Sin margen de ganancia: tu ganancia es tu mano de obra. Puedes fijar un margen en Ajustes.</div>') + '</div>' +
        ganancia(q, c) +
        '<div class="card"><label class="row" style="justify-content:space-between;cursor:pointer"><span><b>Con factura</b><br><span class="small muted">Suma IGV de ' + S.R.igv + '%</span></span><input type="checkbox" data-qf="factura" ' + (q.factura ? 'checked' : '') + ' style="width:24px;height:24px"></label></div>' +
        '<label class="field"><span>Notas para el cliente</span><textarea class="input" data-qf="notas" placeholder="Forma de pago, plazo de entrega, garantía…">' + esc(q.notas) + '</textarea></label>' +
        '<div class="btns" style="margin-bottom:10px"><button class="btn primary" data-act="pdf">Descargar PDF</button>' + (canShareFiles() ? '<button class="btn" data-act="sharePdf">Compartir PDF</button>' : '') + '</div>' +
        '<button class="btn block" data-act="wa">Enviar resumen por WhatsApp</button>' +
        '<p class="muted small" style="margin-top:8px">WhatsApp se abre con el mensaje listo; tú lo revisas y lo envías. ' + (canShareFiles() ? 'Con “Compartir PDF” puedes mandar el archivo directo por WhatsApp.' : '') + '</p>';
    } else {
      const [u1, u2, u3] = await Promise.all([photoURL(q.fotos && q.fotos.antes), photoURL(q.fotos && q.fotos.despues), photoURL(q.fotos && q.fotos.croquis)]);
      body = '<div class="card"><label class="field"><span>Estado</span><select class="input" data-qf="estado">' + ESTADOS.map(e => '<option value="' + e[0] + '"' + (q.estado === e[0] ? ' selected' : '') + '>' + e[1] + '</option>').join('') + '</select></label>' +
        '<label class="field" style="margin-bottom:0"><span>Monto cobrado (S/)</span><input class="input" data-qf="cobrado" inputmode="decimal" value="' + (q.cobrado == null ? '' : q.cobrado) + '" placeholder="Lo que realmente se cobró"><small>Sirve para comparar con trabajos futuros.</small></label></div>' +
        '<div class="lbl">Fotos de la obra: antes y después</div><div class="photos" style="margin-bottom:12px">' + photoBox('antes', 'Antes', 'Foto del lugar', q.fotos.antes, u1) + photoBox('despues', 'Después', 'Foto del techo terminado', q.fotos.despues, u2) + '</div>' +
        (u3 ? '<div class="lbl">Croquis</div><div class="photos" style="margin-bottom:12px">' + photoBox('croquis', 'Croquis', '', q.fotos.croquis, u3) + '</div>' : '') +
        '<p class="muted small">Las fotos se guardan en este celular. Quedan listas para el módulo de marketing de la segunda etapa.</p>';
    }
    return top(q.cliente || 'Sin nombre', q.codigo + ' · ' + (q.lugar || 'sin lugar') + ' · ' + estadoTxt(q.estado), '#/') +
      '<div class="tabs" role="tablist">' + tabs.map(t => '<button role="tab" data-act="tab" data-v="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + '</button>').join('') + '</div>' + body +
      '<div class="btns" style="margin-top:16px"><a class="btn sm" href="#/editar/' + q.id + '">Editar datos</a><button class="btn sm" data-act="dup">Duplicar</button><button class="btn sm danger" data-act="del">Eliminar</button></div>' + nav('quote');
  }
  function summary(q, c) {
    const ref = 86;
    return '<div class="card"><div class="between"><span class="muted">' + (c.pendientes.length ? 'Total con los precios que ya tienes' : 'Total') + (q.factura ? '' : ' (sin IGV)') + '</span></div>' +
      '<div class="big" style="margin:2px 0 6px">' + money(c.total) + '</div>' +
      '<div class="between queda"><span>Te queda <span class="small muted">(mano de obra' + (c.plantado ? ', plantado' : '') + (c.margenS > 0.005 ? ', margen' : '') + ')</span></span><b class="money ok">' + money(c.queda) + '</b></div>' +
      '<div class="small muted">' + TIPO[q.tipo] + ' · ' + c.areaPlanta.toFixed(1) + ' m² de planta · ' + c.areaCub.toFixed(1) + ' m² de cobertura · ' + money(c.porM2) + ' por m²</div>' +
      (c.pendientes.length ? '<div class="warn" style="margin:10px 0 0">Faltan ' + c.pendientes.length + ' precios. Al registrarlos en Precios, el total se completa solo.</div>' : '') +
      '<div class="small muted" style="margin-top:8px">Para comparar: el alero con canaleta de 18 m² se cobró S/ 1,550, unos S/ ' + ref + ' por m².</div></div>';
  }
  const fmtP = x => (Math.round(x * 10) / 10).toString();
  const fm = x => (+x).toFixed(2) + ' m';
  // Cuánto se va y cuánto le queda (solo para el maestro, no sale en la proforma)
  function ganancia(q, c) {
    const row = (l, v, cls, sub) => '<div class="between" style="padding:7px 0;border-bottom:1px solid var(--line)"><span>' + l + (sub ? '<br><span class="small muted">' + sub + '</span>' : '') + '</span><span class="money' + (cls ? ' ' + cls : '') + '">' + v + '</span></div>';
    const sub = ['mano de obra ' + money(c.mano)].concat(c.plantado ? ['plantado ' + money(c.plantado)] : []).concat(c.margenS > 0.005 ? ['margen ' + money(c.margenS)] : []).join(' + ');
    return '<div class="card"><div class="lbl" style="margin-top:0">Cuánto se va y cuánto te queda</div>' +
      row('Cobras', money(c.total)) +
      row('Material', '− ' + money(c.materiales), 'neg', c.pendientes.some(l => l.tipo === 'material') ? 'Sin contar los materiales que no tienen precio' : '') +
      row('Ayudante', '− ' + money(c.ayud), 'neg', c.dias + (c.dias === 1 ? ' día' : ' días')) +
      (c.traslado ? row('Traslado', '− ' + money(c.traslado), 'neg') : '') +
      (q.factura ? row('IGV', '− ' + money(c.igv), 'neg', 'Se paga a SUNAT') : '') +
      '<div class="between" style="padding-top:10px"><b>Te queda</b><span class="big ok">' + money(c.queda) + '</span></div>' +
      '<div class="small muted" style="margin-top:4px">' + esc(sub) + '. Esto es solo para ti: no sale en la proforma.</div></div>';
  }
  // Lista de cortes pieza por pieza, barra por barra
  function cortesView(q, c) {
    if (!c.cortes.length) return '<div class="card empty">No hay tubos que cortar en esta cotización.</div>';
    const tot = c.cortes.reduce((t, p) => t + p.compra, 0);
    return '<div class="info">Medidas teóricas sacadas del cálculo. Mide en la obra antes de cortar: cada corte de disco se come unos 3 mm.</div>' +
      c.cortes.map(p => '<div class="card">' +
        '<div class="between"><b>' + esc(p.nombre) + '</b><span class="chip blu">' + p.compra + (p.compra === 1 ? ' barra' : ' barras') + ' de 6 m</span></div>' +
        '<div class="lbl">Piezas</div>' + p.piezas.map(z => '<div class="cut"><span class="n">' + z.cant + '</span><span class="l">' + fm(z.largo) + '</span><span class="u">' + esc(z.uso) +
          (z.largo > 6 ? ' · ' + Math.floor(z.largo / 6 + 1e-9) + (Math.floor(z.largo / 6 + 1e-9) === 1 ? ' barra entera' : ' barras enteras') + ' + ' + fm(z.largo - 6 * Math.floor(z.largo / 6 + 1e-9)) + ' soldado' : '') + '</span></div>').join('') +
        '<div class="lbl">Corta en este orden</div>' + p.patrones.map(t => '<div class="cut"><span class="n">' + t.cant + '</span><span class="l">' + (t.cant === 1 ? 'barra' : 'barras') + '</span><span class="u">' +
          (t.cortes.length === 1 && t.cortes[0].largo >= 6 - 1e-6 ? 'entera, sin cortar' : t.cortes.map(x => fm(x.largo)).join(' + ') + (t.sobra >= 0.005 ? ' · sobra ' + fm(t.sobra) : '')) + '</span></div>').join('') +
        '<p class="small muted" style="margin-top:8px">Aprovechas ' + Math.round(p.aprov * 100) + '% del tubo.' +
          (p.retazos.length ? ' Te quedan ' + p.retazos.length + (p.retazos.length === 1 ? ' pedazo' : ' pedazos') + ' de más de 30 cm (el mayor de ' + fm(p.retazos[0]) + ') para refuerzos o tapas.' : '') +
          (p.reserva > 0 ? ' Se compra' + (p.reserva === 1 ? ' 1 barra' : 'n ' + p.reserva + ' barras') + ' de reserva por la merma de ' + S.R.merma + '%.' : '') + '</p></div>').join('') +
      '<p class="muted small">En total: ' + tot + ' barras de 6 m. Con estas barras se calcula el material de la cotización.</p>' +
      '<div class="btns"><button class="btn" data-act="copyCortes">Copiar lista</button><button class="btn primary" data-act="waCortes">Enviar por WhatsApp</button></div>';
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
    catch (e) { document.getElementById('nogl').innerHTML = '<div class="warn">Este celular no pudo abrir la vista 3D. El cálculo y la proforma funcionan igual.</div>'; el.parentNode.style.display = 'none'; return; }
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
  function makePdf(q) {
    const c = calc(q);
    return window.SCPdf.build({ q, c, partidas: CALC.partidas(c), empresa: S.empresa, R: S.R, img: snapshotFor(q) });
  }
  const pdfName = q => (q.codigo + ' ' + (q.cliente || 'cliente')).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') + '.pdf';
  function waLink(q) {
    const c = calc(q), d = String(q.telefono || '').replace(/\D/g, '');
    const phone = d.length === 9 && d[0] === '9' ? '51' + d : (d.length >= 11 ? d : '');
    const txt = 'Hola' + (q.cliente ? ' ' + q.cliente : '') + ', le envío la proforma ' + q.codigo + ' de ' + (S.empresa.nombre || 'nuestro taller') + ':\n\n' +
      window.SCPdf.descripcion(q, c) + '\n\n' + (q.factura ? 'Total con IGV: ' : 'Total: ') + money(c.total) + (q.factura ? '' : ' (sin IGV)') +
      (c.pendientes.length ? '\n(Monto referencial: hay precios por confirmar.)' : '') + '\nAdelanto al empezar (' + fmtP(c.adelantoP) + '%): ' + money(c.adelanto) + '. Saldo al entregar: ' + money(c.saldo) + '.' + '\nVálida por ' + (S.R.validez || 15) + ' días.' + (q.notas ? '\n\n' + q.notas : '');
    return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(txt);
  }

  // ---------- TRABAJOS ----------
  function jobs() {
    const f = filtro, term = f.buscar.toLowerCase();
    const list = S.quotes.filter(q => (f.estado === 'todas' || q.estado === f.estado) && (!term || [q.cliente, q.lugar, q.codigo].join(' ').toLowerCase().includes(term)));
    const cobr = S.quotes.filter(q => q.cobrado != null && q.cobrado !== '');
    const tot = cobr.reduce((t, q) => t + (+q.cobrado || 0), 0);
    return top('Trabajos', (S.quotes.length === 1 ? '1 cotización guardada' : S.quotes.length + ' cotizaciones guardadas') + ' en este celular') +
      (cobr.length ? '<div class="card"><div class="between"><span class="muted">Cobrado en ' + cobr.length + ' trabajos</span><span class="money">' + money(tot) + '</span></div></div>' : '') +
      '<input class="input" data-filter="buscar" value="' + esc(f.buscar) + '" placeholder="Buscar por cliente, lugar o código" style="margin-bottom:10px" aria-label="Buscar">' +
      '<div class="chips">' + [['todas', 'Todas']].concat(ESTADOS).map(e => '<button class="pill' + (f.estado === e[0] ? ' on' : '') + '" data-act="festado" data-v="' + e[0] + '">' + e[1] + '</button>').join('') + '</div>' +
      (list.length ? '<div class="card tight list">' + list.map(quoteRow).join('') + '</div>' : '<div class="card empty">No hay cotizaciones con ese filtro.</div>') +
      '<h2 style="margin-top:18px">Trabajos de referencia</h2><p class="muted small" style="margin-bottom:8px">Del expediente de Multiservicios Angel, para comparar precios.</p>' +
      '<div class="card tight list">' + D.REF_JOBS.map(j => '<div class="it"><div class="grow"><div class="nm">' + esc(j.n) + '</div><div class="ds">' + esc(j.d) + ' · ' + esc(j.u) + '</div></div><div class="rt"><span class="money">' + money(j.p) + '</span></div></div>').join('') + '</div>' +
      nav('jobs');
  }

  // ---------- PRECIOS ----------
  function prices(openId) {
    const f = filtro;
    if (openId === 'falta') { f.cat = 'Faltan'; openId = null; }
    if (openId) { f.open = openId; const p = S.prices.find(x => x.id === openId); if (p) f.cat = 'Todos'; }
    const cats = ['Todos', 'Faltan'].concat([...new Set(S.prices.map(p => p.cat))]);
    const term = f.q.toLowerCase();
    const list = S.prices.filter(p => (f.cat === 'Todos' || (f.cat === 'Faltan' ? !latest(p) : p.cat === f.cat)) && (!term || p.nombre.toLowerCase().includes(term)));
    return top('Precios', 'Cada precio nuevo se suma al historial') +
      '<label class="card ocrbtn"><div class="grow"><b>Leer cotización de proveedor</b><div class="small muted">Toma o elige una foto. Te muestro los precios que leo y tú confirmas antes de guardar.</div></div>' +
      '<span class="btn sm primary" aria-hidden="true">Foto</span><input type="file" accept="image/*" data-act-file="ocr" class="sr" aria-label="Foto de la cotización del proveedor"></label>' +
      '<input class="input" data-filter="q" value="' + esc(f.q) + '" placeholder="Buscar material" style="margin-bottom:10px" aria-label="Buscar material">' +
      '<div class="chips">' + cats.map(c => '<button class="pill' + (f.cat === c ? ' on' : '') + '" data-act="cat" data-v="' + esc(c) + '">' + esc(c) + (c === 'Faltan' ? ' (' + pendPrices() + ')' : '') + '</button>').join('') + '</div>' +
      '<div class="card tight list">' + (list.length ? list.map(priceRow).join('') : '<div class="empty">Nada con ese filtro.</div>') + '</div>' +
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
    return '<div class="it tap" data-act="openPrice" data-id="' + p.id + '" aria-expanded="' + open + '"><div class="grow"><div class="nm">' + esc(p.nombre) + '</div><div class="ds">' + esc(p.unidad) + (l ? ' · ' + esc(l.proveedor || '') + ' · ' + fdate(l.fecha) : '') + '</div>' +
      '<div style="margin-top:6px">' + chip(l ? (l.estado || 'propio') : 'falta') + (hist.length > 1 ? ' <span class="chip">' + hist.length + ' precios</span>' : '') + '</div></div>' +
      '<div class="rt">' + (l ? '<span class="money">' + money(l.precio) + '</span>' : '<span class="miss">Falta</span>') + '</div></div>' +
      (open ? '<div style="padding:0 14px 14px">' + (p.nota ? '<div class="info">' + esc(p.nota) + '</div>' : '') +
        (hist.length ? '<div class="hist" style="margin-bottom:10px">' + hist.map(h => '<div class="h1"><span>' + fdate(h.fecha) + ' · ' + esc(h.proveedor || 'sin proveedor') + ' ' + chip(h.estado || 'propio') + (h.foto ? ' <button class="linkb" data-act="verFoto" data-id="' + esc(h.foto) + '">ver foto</button>' : '') + '</span><span class="row"><b class="money">' + money(h.precio) + '</b><button class="x" data-act="delHist" data-id="' + p.id + '" data-i="' + p.hist.indexOf(h) + '" aria-label="Borrar este precio">×</button></span></div>').join('') + '</div>' : '') +
        '<div class="grid2"><label class="field"><span>Precio nuevo (S/)</span><input class="input" id="np-p" inputmode="decimal" placeholder="0.00"></label><label class="field"><span>Fecha</span><input class="input" id="np-f" type="date" value="' + today() + '"></label></div>' +
        '<label class="field"><span>Proveedor y sede</span><input class="input" id="np-v" placeholder="Ej.: Texas City La Merced"></label>' +
        '<button class="btn primary block" data-act="addPrice" data-id="' + p.id + '">Guardar precio</button>' +
        (p.custom ? '<button class="btn block danger" style="margin-top:8px" data-act="delMat" data-id="' + p.id + '">Quitar material</button>' : '') + '</div>' : '');
  }

  // ---------- LEER COTIZACIÓN DE PROVEEDOR ----------
  const OCR_BASE = 'js/vendor/ocr/';
  function loadScript(src) {
    return new Promise((res, rej) => { if (window.Tesseract) return res(); const e = document.createElement('script'); e.src = src; e.onload = res; e.onerror = () => rej(new Error('script')); document.head.appendChild(e); });
  }
  async function leerFoto(file) {
    OCR = { fase: 'leyendo', pct: 0, msg: 'Preparando la foto…', proveedor: '', fecha: today(), filas: [] };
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
      const { data } = await worker.recognize(blob);
      await worker.terminate();
      if (!OCR || OCR.fase !== 'leyendo') return;
      OCR.texto = data.text || '';
      OCR.filas = OCRP.parse(OCR.texto, S.prices);
      OCR.fase = 'revisar';
    } catch (err) {
      console.error(err);
      if (!OCR) return;
      OCR.fase = 'error';
    }
    if (location.hash === '#/leer') render();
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
      body = foto + '<div class="card" id="ocrprog"><div class="prog"><i style="width:' + Math.round((OCR.pct || 0) * 100) + '%"></i></div><span class="small muted">' + esc(OCR.msg) + '</span></div>' +
        '<p class="muted small">La foto se lee en este celular, no se envía a ningún lado.</p>';
    } else if (OCR.fase === 'error') {
      body = foto + '<div class="warn">No pude leer la foto. Revisa que tengas internet la primera vez, o vuelve a intentarlo.</div>' +
        '<label class="btn block primary">Probar con otra foto<input type="file" accept="image/*" data-act-file="ocr" class="sr"></label>';
    } else {
      const opts = sel => '<option value="">No guardar esta línea</option>' + S.prices.map(p => '<option value="' + p.id + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.nombre) + '</option>').join('');
      const n = OCR.filas.filter(f => f.usar && f.matId && f.precio > 0).length;
      body = '<div class="info">Revisa cada línea: el material, el precio y que sea el precio por la unidad que dice. Solo se guardan las líneas marcadas.</div>' +
        '<div class="card"><label class="field"><span>Proveedor y sede</span><input class="input" data-ocrf="proveedor" value="' + esc(OCR.proveedor) + '" placeholder="Ej.: Texas City La Merced"></label>' +
        '<label class="field" style="margin-bottom:0"><span>Fecha de la cotización</span><input class="input" type="date" data-ocrf="fecha" value="' + esc(OCR.fecha) + '"></label></div>' +
        (OCR.filas.length ? OCR.filas.map((f, i) => {
          const m = S.M[f.matId], ahora = m && m.precio != null ? money(m.precio) : null;
          return '<div class="card ocrrow' + (f.usar ? ' on' : '') + '"><label class="row" style="gap:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" data-ocr="' + i + ':usar"' + (f.usar ? ' checked' : '') + ' style="width:22px;height:22px;margin-top:2px">' +
            '<span class="grow"><span class="small muted">Leí: “' + esc(f.texto) + '”</span>' + (f.dudoso ? '<br><span class="miss small">Revisa el precio: puede ser el importe total y no el precio por unidad.</span>' : '') + '</span></label>' +
            '<label class="field" style="margin:10px 0 8px"><span>Material</span><select class="input" data-ocr="' + i + ':matId">' + opts(f.matId) + '</select></label>' +
            '<div class="grid2"><label class="field" style="margin:0"><span>Precio (S/)' + (m ? ' por ' + esc(m.unidad) : '') + '</span><input class="input" inputmode="decimal" data-ocr="' + i + ':precio" value="' + (f.precio == null ? '' : f.precio) + '"></label>' +
            '<div class="small muted" style="align-self:end;padding-bottom:10px">' + (ahora ? 'Ahora: ' + ahora : (m ? 'Sin precio aún' : '')) + '</div></div></div>';
        }).join('') : '<div class="warn">No encontré precios en la foto. Prueba con una foto más cerca, derecha y con buena luz, o anota los precios en cada material.</div>') +
        '<details class="card"><summary class="small" style="cursor:pointer">Ver todo el texto que leí</summary><pre class="ocrtxt">' + esc(OCR.texto || '') + '</pre></details>' +
        foto +
        '<div class="footsp"></div><div class="foot"><div class="in"><button class="btn" data-act="ocrCancel">Cancelar</button><button class="btn primary" data-act="ocrSave"' + (n ? '' : ' disabled') + '>Guardar ' + n + (n === 1 ? ' precio' : ' precios') + '</button></div></div>';
    }
    return top('Leer cotización', 'Foto de la cotización de tu proveedor', '#/precios') + body + (OCR.fase === 'revisar' ? '' : nav('prices'));
  }
  async function guardarOcr() {
    const filas = OCR.filas.filter(f => f.usar && f.matId && f.precio > 0);
    if (!filas.length) { toast('Marca al menos una línea con material y precio'); return; }
    const fotoId = 'proveedor-cotizacion-' + Date.now();
    await DB.savePhoto({ id: fotoId, quote: 'proveedor', kind: 'cotizacion', blob: OCR.foto, fecha: new Date().toISOString() });
    filas.forEach(f => {
      const p = S.prices.find(x => x.id === f.matId); if (!p) return;
      p.hist = p.hist || [];
      p.hist.push({ precio: Math.round(f.precio * 100) / 100, fecha: OCR.fecha || today(), proveedor: OCR.proveedor.trim() || 'Cotización en foto', estado: 'propio', foto: fotoId });
    });
    await savePrices();
    if (OCR.fotoURL) URL.revokeObjectURL(OCR.fotoURL);
    OCR = null; filtro.cat = 'Todos'; filtro.open = null;
    location.hash = '#/precios'; toast(filas.length + (filas.length === 1 ? ' precio guardado' : ' precios guardados'));
  }

  // ---------- AJUSTES ----------
  function settings() {
    const e = S.empresa, grupos = [...new Set(S.rules.map(r => r.grupo))];
    const ej = S.rules.filter(r => r.origen === 'ejemplo').length;
    return top('Ajustes', 'Datos del taller y reglas de cálculo') +
      '<h2>Tu taller</h2><div class="card">' +
      [['nombre', 'Nombre comercial'], ['ruc', 'RUC'], ['telefono', 'Teléfono'], ['direccion', 'Dirección'], ['pie', 'Frase al pie de la proforma']].map(f => '<label class="field"><span>' + f[1] + '</span><input class="input" data-emp="' + f[0] + '" value="' + esc(e[f[0]]) + '"></label>').join('') +
      '<p class="muted small">Se guardan solos y salen en cada proforma.</p></div>' +
      '<h2 style="margin-top:18px">Reglas de cálculo</h2>' + (ej ? '<div class="warn">' + ej + ' reglas siguen con valores de ejemplo. Cámbialas por las tuyas y quedarán como confirmadas.</div>' : '') +
      grupos.map(g => '<div class="card"><div class="lbl" style="margin-top:0">' + esc(g) + '</div>' + S.rules.filter(r => r.grupo === g).map(r =>
        '<div class="rule"><div class="grow"><div>' + esc(r.label) + '</div><div style="margin-top:4px">' + chip(r.origen) + '</div></div><input inputmode="decimal" data-rule="' + r.id + '" value="' + (r.value == null ? '' : r.value) + '" placeholder="—" aria-label="' + esc(r.label) + '"><span class="u">' + esc(r.unit) + '</span></div>').join('') + '</div>').join('') +
      '<button class="btn block" data-act="resetRules" style="margin-bottom:18px">Volver a los valores iniciales</button>' +
      '<h2>Copia de seguridad</h2><div class="card"><p class="muted" style="margin-bottom:10px">Todo se guarda solo en este celular. Haz una copia de vez en cuando, o para pasar los datos a otro equipo.</p>' +
      '<div class="btns"><button class="btn" data-act="export">Guardar copia</button><label class="btn">Restaurar copia<input type="file" accept="application/json,.json" data-act-file="import" class="sr"></label></div></div>' +
      '<button class="btn block danger" data-act="wipe" style="margin-top:6px">Borrar todos los datos de este celular</button>' +
      '<p class="muted small" style="margin:14px 0">SoldaCot Pro v1.2 · funciona sin internet una vez abierto. Para tenerlo como app: menú del navegador › Agregar a la pantalla principal.</p>' +
      nav('set');
  }

  // ---------- enrutador ----------
  async function render() {
    const h = location.hash.replace(/^#\/?/, '').split('/');
    const r = h[0] || '';
    if (r !== 'cot' || tab !== '3d') closeViewer();
    let html;
    if (r === 'nueva') { if (!W || W.id) startWizard(); html = await wizard(); }
    else if (r === 'editar') { const q = S.quotes.find(x => x.id === h[1]); if (!q) { location.hash = '#/'; return; } if (!W || W.id !== q.id) startWizard(q); html = await wizard(); }
    else if (r === 'cot') html = await quoteView(h[1]);
    else if (r === 'trabajos') html = jobs();
    else if (r === 'precios') html = prices(h[1]);
    else if (r === 'leer') html = leerView();
    else if (r === 'ajustes') html = settings();
    else html = home();
    closeViewer();
    $app.innerHTML = html;
    if (r === 'cot' && tab === '3d') { const q = S.quotes.find(x => x.id === h[1]); if (q) mount3d(q); }
    if (r === 'precios' && h[1] && h[1] !== 'falta') { const el = document.querySelector('[data-id="' + CSS.escape(h[1]) + '"]'); if (el) el.scrollIntoView({ block: 'center' }); }
  }
  const curQuote = () => { const h = location.hash.split('/'); return h[1] === 'cot' ? S.quotes.find(x => x.id === h[2]) : null; };
  async function saveQ(q, rerender) { q.editado = new Date().toISOString(); await DB.saveQuote(q); S.quotes = await DB.quotes(); if (rerender) render(); }

  // ---------- eventos ----------
  $app.addEventListener('click', async e => {
    const t = e.target.closest('[data-act],[data-set],[data-step]');
    if (!t) return;
    if (t.dataset.set && W) {
      let v = t.dataset.v; if (['piso'].includes(t.dataset.set)) v = +v;
      W.q[t.dataset.set] = v; render(); return;
    }
    if (t.dataset.step && W) {
      const f = t.dataset.step, d = num(t.dataset.d, 0), min = num(t.dataset.min, 0), max = num(t.dataset.max, 1e9);
      W.q[f] = Math.min(max, Math.max(min, Math.round((num(W.q[f], 0) + d) * 100) / 100));
      const inp = $app.querySelector('input[data-f="' + f + '"]'); if (inp) { const dec = (inp.value.split('.')[1] || '').length; inp.value = W.q[f].toFixed(dec); }
      updateLive(); return;
    }
    const a = t.dataset.act, q = curQuote();
    switch (a) {
      case 'wizNext': W.step = Math.min(4, W.step + 1); render(); window.scrollTo(0, 0); break;
      case 'wizPrev': W.step = Math.max(1, W.step - 1); render(); window.scrollTo(0, 0); break;
      case 'wizBack': if (W.step > 1) { W.step--; render(); } else cancelWizard(); break;
      case 'wizCancel': cancelWizard(); break;
      case 'goStep': W.step = +t.dataset.n; render(); window.scrollTo(0, 0); break;
      case 'wizSave': t.disabled = true; await saveWizard(); break;
      case 'tab': tab = t.dataset.v; render(); break;
      case 'color': q.color = t.dataset.v; await saveQ(q); if (viewer) viewer.build(v3data(q));
        $app.querySelectorAll('.swatch').forEach(s => { const on = s.dataset.v === q.color; s.classList.toggle('on', on); s.setAttribute('aria-pressed', on); }); break;
      case 'view': if (viewer) viewer.setView(t.dataset.v); break;
      case 'luz': v3opt.luz = v3opt.luz === 'dia' ? 'tarde' : 'dia'; if (viewer) viewer.setLight(v3opt.luz); t.classList.toggle('on', v3opt.luz === 'tarde'); break;
      case 'cotas': v3opt.cotas = !v3opt.cotas; t.classList.toggle('on', v3opt.cotas); if (viewer) viewer.build(v3data(q)); break;
      case 'copyCortes': try { await navigator.clipboard.writeText(cortesTxt(q, calc(q))); toast('Lista de cortes copiada'); } catch (err) { toast('No se pudo copiar; usa Enviar por WhatsApp'); } break;
      case 'waCortes': window.open('https://wa.me/?text=' + encodeURIComponent(cortesTxt(q, calc(q))), '_blank', 'noopener'); break;
      case 'auto': v3opt.auto = !v3opt.auto; if (viewer) viewer.autoRot = v3opt.auto; t.classList.toggle('on', v3opt.auto); break;
      case 'pdf': try { makePdf(q).save(pdfName(q)); toast('PDF descargado'); } catch (err) { toast('No se pudo crear el PDF'); console.error(err); } break;
      case 'sharePdf': try {
        const blob = makePdf(q).output('blob'), file = new File([blob], pdfName(q), { type: 'application/pdf' });
        await navigator.share({ files: [file], title: 'Proforma ' + q.codigo });
      } catch (err) { if (err && err.name !== 'AbortError') toast('No se pudo compartir; usa Descargar PDF'); } break;
      case 'wa': window.open(waLink(q), '_blank', 'noopener'); if (q.estado === 'borrador') { q.estado = 'enviada'; await saveQ(q); } break;
      case 'dup': { const n = JSON.parse(JSON.stringify(q)); n.id = uid(); n.codigo = await nextCode(); n.creado = new Date().toISOString(); n.estado = 'borrador'; n.cobrado = null; n.fotos = { croquis: null, antes: null, despues: null };
        await saveQ(n); location.hash = '#/cot/' + n.id; toast('Copia ' + n.codigo + ' creada'); break; }
      case 'del': if (confirm('¿Eliminar la cotización ' + q.codigo + ' y sus fotos? No se puede deshacer.')) {
        await Promise.all(Object.values(q.fotos || {}).filter(Boolean).map(id => DB.delPhoto(id)));
        await DB.delQuote(q.id); S.quotes = await DB.quotes(); location.hash = '#/'; toast('Cotización eliminada'); } break;
      case 'festado': filtro.estado = t.dataset.v; render(); break;
      case 'cat': filtro.cat = t.dataset.v; filtro.open = null; if (location.hash !== '#/precios') location.hash = '#/precios'; else render(); break;
      case 'openPrice': if (e.target.closest('button,input,label')) break; filtro.open = filtro.open === t.dataset.id ? null : t.dataset.id; render(); break;
      case 'addPrice': {
        const p = S.prices.find(x => x.id === t.dataset.id), v = num(document.getElementById('np-p').value, NaN);
        if (!(v > 0)) { toast('Escribe un precio mayor que cero'); break; }
        p.hist = p.hist || []; p.hist.push({ precio: Math.round(v * 100) / 100, fecha: document.getElementById('np-f').value || today(), proveedor: document.getElementById('np-v').value.trim(), estado: 'propio' });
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
      case 'wipe': if (confirm('¿Borrar cotizaciones, fotos, precios y ajustes de este celular? Haz antes una copia si la necesitas.')) { await DB.clearAll(); urls.clear(); await load(); location.hash = '#/'; render(); toast('Datos borrados'); } break;
    }
  });

  $app.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.f && W) { W.q[t.dataset.f] = t.dataset.num ? num(t.value, W.q[t.dataset.f]) : t.value; if (t.dataset.num) updateLive(); return; }
    if (t.dataset.filter) { filtro[t.dataset.filter] = t.value; clearTimeout(t._d); t._d = setTimeout(() => { const pos = t.selectionStart; render().then(() => { const n = $app.querySelector('[data-filter="' + t.dataset.filter + '"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); }, 250); return; }
    if (t.dataset.ocrf && OCR) { OCR[t.dataset.ocrf] = t.value; return; }
    if (t.dataset.ocr && OCR) { const [i, f] = t.dataset.ocr.split(':'), row = OCR.filas[+i]; if (!row) return;
      if (f === 'precio') { row.precio = num(t.value, null); refreshOcrBtn(); }
      return; }
    if (t.dataset.emp) { S.empresa[t.dataset.emp] = t.value; clearTimeout(t._d); t._d = setTimeout(() => DB.set('empresa', S.empresa), 300); return; }
  });
  $app.addEventListener('change', async e => {
    const t = e.target;
    if (t.dataset.f && t.dataset.num && W) { const v = Math.min(num(t.dataset.max, 1e9), Math.max(num(t.dataset.min, 0), num(t.value, W.q[t.dataset.f]))); W.q[t.dataset.f] = v; const dec = (t.value.split('.')[1] || '').length; t.value = v.toFixed(dec); updateLive(); return; }
    if (t.dataset.qf) { const q = curQuote(); if (!q) return; const f = t.dataset.qf;
      q[f] = t.type === 'checkbox' ? t.checked : (f === 'cobrado' ? (t.value.trim() === '' ? null : num(t.value, null)) : t.value);
      await saveQ(q, f === 'factura' || f === 'estado'); if (f === 'cobrado') toast('Monto guardado'); return; }
    if (t.dataset.rule) { const r = S.rules.find(x => x.id === t.dataset.rule), v = t.value.trim() === '' ? null : num(t.value, r.value);
      if (v === r.value) return; if (v == null) { t.value = r.value; return; }
      r.value = v; r.origen = 'propio'; await saveRules(); render(); toast('Regla guardada'); return; }
    if (t.dataset.photo) { const file = t.files && t.files[0]; if (!file) return;
      try {
        const kind = t.dataset.photo;
        if (W && location.hash.match(/^#\/(nueva|editar)/)) { const id = await storePhoto(W.q.id, kind, file); W.newPhotos.push(id); W.q.fotos[kind] = id; }
        else { const q = curQuote(); if (!q) return; const old = q.fotos[kind]; q.fotos[kind] = await storePhoto(q.id, kind, file); await saveQ(q); if (old) DB.delPhoto(old); }
        toast('Foto guardada'); render();
      } catch (err) { toast('No se pudo leer la foto'); }
      return; }
    if (t.dataset.ocr && OCR) { const [i, f] = t.dataset.ocr.split(':'), row = OCR.filas[+i]; if (!row) return;
      if (f === 'usar') row.usar = t.checked;
      if (f === 'matId') { row.matId = t.value || null; row.usar = !!row.matId; }
      render(); return; }
    if (t.dataset.actFile === 'ocr') { const file = t.files && t.files[0]; if (file) leerFoto(file); t.value = ''; return; }
    if (t.dataset.actFile === 'import') { const file = t.files && t.files[0]; if (file) importData(file); }
  });
  function refreshOcrBtn() {
    const b = $app.querySelector('[data-act="ocrSave"]'); if (!b || !OCR) return;
    const n = OCR.filas.filter(f => f.usar && f.matId && f.precio > 0).length;
    b.disabled = !n; b.textContent = 'Guardar ' + n + (n === 1 ? ' precio' : ' precios');
  }
  function updateLive() {
    if (!W) return;
    const c = calc(W.q), el = document.getElementById('live'), lb = document.getElementById('livebar');
    if (el) el.textContent = live(c);
    if (lb) lb.innerHTML = liveBar(c);
  }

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
      if (!confirm('Restaurar reemplaza los datos de este celular por los de la copia del ' + fdate(d.fecha) + '. ¿Seguir?')) return;
      await DB.clearAll(); urls.clear();
      await DB.set('empresa', d.empresa); await DB.set('rules', d.rules); await DB.set('prices', d.prices);
      for (const q of d.quotes || []) await DB.saveQuote(q);
      for (const p of d.photos || []) { const b = await (await fetch(p.data)).blob(); await DB.savePhoto({ id: p.id, quote: p.quote, kind: p.kind, fecha: p.fecha, blob: b }); }
      for (const y in (d.seqs || {})) await DB.set('seq-' + y, d.seqs[y]);
      await load(); location.hash = '#/'; render(); toast('Copia restaurada');
    } catch (e) { toast('Ese archivo no es una copia de SoldaCot Pro'); }
  }

  // ---------- inicio ----------
  window.addEventListener('hashchange', () => { render(); });
  load().then(render).catch(err => { $app.innerHTML = '<div class="card" style="margin-top:20px">No se pudo abrir el almacenamiento del navegador. Prueba en Chrome sin modo incógnito.<br><small>' + esc(err && err.message) + '</small></div>'; });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
