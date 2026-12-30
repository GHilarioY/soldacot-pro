/* SoldaCot Pro · motor de cálculo. Función pura: datos de la obra + reglas + precios → partidas y totales. */
(function (root) {
  'use strict';

  const ceil = Math.ceil;
  const BARRA = 6, DISCO = 0.003; // barra comercial de 6 m · lo que se come cada corte de disco

  // Lista de cortes: reparte las piezas en barras de 6 m (las más largas primero).
  // Una pieza de más de 6 m se arma con barras enteras y un tramo soldado.
  function cortar(piezas) {
    const r3 = x => Math.round(x * 1000) / 1000;
    const enteras = [], tramos = [];
    piezas.forEach(p => {
      let l = r3(p.largo);
      while (l > BARRA + 1e-6) { enteras.push({ largo: BARRA, uso: p.uso + ' (barra entera para empalmar)' }); l = r3(l - BARRA); }
      if (l > 0.005) tramos.push({ largo: l, uso: p.uso });
    });
    tramos.sort((a, b) => b.largo - a.largo);
    const barras = enteras.map(e => ({ cortes: [e], sobra: 0 }));
    const nuevas = [];
    tramos.forEach(t => {
      let b = nuevas.find(x => x.sobra + 1e-6 >= t.largo);
      if (!b) { b = { cortes: [], sobra: BARRA }; nuevas.push(b); }
      b.cortes.push(t); b.sobra = r3(b.sobra - t.largo); b.sobra = r3(Math.max(0, b.sobra - Math.min(DISCO, b.sobra)));
    });
    const todas = barras.concat(nuevas);
    const pat = new Map();
    todas.forEach(b => {
      const key = b.cortes.map(c => c.largo.toFixed(3)).join('+');
      if (!pat.has(key)) pat.set(key, { cant: 0, cortes: b.cortes.map(c => ({ ...c })), sobra: b.sobra });
      pat.get(key).cant++;
    });
    const usado = piezas.reduce((t, p) => t + p.largo, 0);
    return {
      nBarras: todas.length,
      patrones: [...pat.values()],
      aprov: todas.length ? usado / (todas.length * BARRA) : 0,
      retazos: todas.map(b => b.sobra).filter(x => x >= 0.3).sort((a, b) => b - a)
    };
  }
  // Agrupa piezas iguales para mostrarlas: [{ largo, cant, uso }]
  function agrupar(piezas) {
    const m = new Map();
    piezas.forEach(p => { const k = p.uso + '|' + p.largo.toFixed(3); if (!m.has(k)) m.set(k, { largo: p.largo, cant: 0, uso: p.uso }); m.get(k).cant++; });
    return [...m.values()].sort((a, b) => b.largo - a.largo);
  }

  // R: { id: valor }  ·  M: { id: { nombre, unidad, kgm, perim, precio (o null), origen } }
  // Tubo elegido para cada parte del techo (si el elegido ya no existe, el de siempre)
  const TUBOS = { correas: 'tubo21', vigas: 't4080', postes: 't50100' };
  const tubosDe = (q, M) => { const t = {}; Object.keys(TUBOS).forEach(k => { const id = (q.tubos || {})[k]; t[k] = id && M[id] ? id : TUBOS[k]; }); return t; };

  // Datos de Ajustes que la cotización necesita y que todavía están vacíos
  const NOMBRES = { merma: 'Merma de fierro y calamina', pernosApoyo: 'Pernos de expansión por apoyo', manosZinc: 'Manos de zincromato',
    manosEsm: 'Manos de esmalte de acabado', thinnerGal: 'Thinner por galón de pintura', kgSold: 'Fierro por kg de soldadura',
    barrasDisco: 'Barras por disco de corte', fPiso2: 'Factor 2.º piso', fPiso3: 'Factor 3.er piso o más', fDifMedia: 'Factor dificultad media',
    fDifAlta: 'Factor dificultad alta', adelanto: 'Adelanto al empezar', validez: 'Validez de la proforma', margen: 'Margen de ganancia' };
  const vacio = x => x == null || x === '' || isNaN(+x);
  function faltanDatos(q, R) {
    const ids = ['merma', 'thinnerGal', 'kgSold', 'barrasDisco', 'manosZinc', 'adelanto', 'validez', 'margen'];
    if (q.soporte === 'postes') ids.push('pernosApoyo');
    if (q.pintura === 'acabado') ids.push('manosEsm');
    if (+q.piso === 2) ids.push('fPiso2'); if (+q.piso >= 3) ids.push('fPiso3');
    if (q.dif === 'media') ids.push('fDifMedia'); if (q.dif === 'alta') ids.push('fDifAlta');
    return ids.filter(id => vacio(R[id])).map(id => ({ id, nombre: NOMBRES[id] || id }));
  }

  function calcular(q, R0, M) {
    const reglasFaltan = faltanDatos(q, R0), sinDato = new Set(reglasFaltan.map(x => x.id));
    // Lo vacío se calcula como 0 y la línea que depende de ello queda marcada "falta dato"
    const R = { ...R0 }; sinDato.forEach(id => { R[id] = 0; });
    const TB = tubosDe(q, M);
    const L = +q.largo, A = +q.ancho, v = +q.vuelo, p = (+q.pend) / 100;
    const merma = 1 + (R.merma || 0) / 100;
    const aguas = q.tipo === 'una' ? 1 : 2;
    const run = aguas === 1 ? A + 2 * v : A / 2 + v;
    const faldon = run * Math.sqrt(1 + p * p);
    const largoT = L + 2 * v;
    const areaPlanta = L * A;
    const areaCub = largoT * faldon * aguas;

    const util = { w: q.cubierta === 'ondulada' ? R.utilOndW : R.utilTR5W, l: R.utilL };
    const planchas = ceil(ceil(faldon / util.l) * ceil(largoT / util.w) * aguas * merma);

    const nCorreas = (ceil(faldon / R.sepCorreas) + 1) * aguas;
    const mCorreas = nCorreas * largoT;
    const nVigas = ceil(L / R.sepVigas) + 1;
    const mVigas = nVigas * faldon * aguas + (aguas === 2 ? nVigas * A : 0);
    const nPostes = q.soporte === 'postes' ? +q.postes : 0;
    // Postes: a dos aguas todos van a la altura baja; a una agua la mitad sube lo que cae el techo.
    const altBaja = +R.altPoste || 0, subida = aguas === 1 ? (A + 2 * v) * p : 0;
    const mPostes = aguas === 1 ? Math.ceil(nPostes / 2) * altBaja + Math.floor(nPostes / 2) * (altBaja + subida) : nPostes * altBaja;

    // Piezas por perfil → barras de 6 m. Se compra lo que pide el corte o, si es más, lo que pide la merma.
    const rep = (n, largo, uso) => Array.from({ length: n }, () => ({ largo, uso }));
    const pzC = rep(nCorreas, largoT, 'Correa');
    const pzV = rep(nVigas * aguas, faldon, aguas === 2 ? 'Viga de faldón (tijeral)' : 'Viga').concat(aguas === 2 ? rep(nVigas, A, 'Tirante del tijeral') : []);
    const pzP = aguas === 1 ? rep(Math.ceil(nPostes / 2), altBaja, 'Poste lado bajo').concat(rep(Math.floor(nPostes / 2), altBaja + subida, 'Poste lado alto')) : rep(nPostes, altBaja, 'Poste');
    const perfiles = [[TB.correas, pzC, true], [TB.vigas, pzV, true], [TB.postes, pzP, false]].map(([id, pz, conMerma]) => {
      const c = cortar(pz), m = pz.reduce((t, p) => t + p.largo, 0);
      const compra = pz.length ? Math.max(c.nBarras, conMerma ? ceil(m * merma / BARRA) : 0) : 0;
      return { id, piezas: agrupar(pz), metros: m, ...c, compra, reserva: compra - c.nBarras };
    });
    const bC = perfiles[0].compra, bV = perfiles[1].compra, bP = perfiles[2].compra;
    const apoyos = q.soporte === 'columnas' ? nVigas * 2 : 0;

    const mC = M[TB.correas] || {}, mV = M[TB.vigas] || {}, mP = M[TB.postes] || {};
    const kgC = bC * 6 * (mC.kgm || 0), kgV = bV * 6 * (mV.kgm || 0), kgP = bP * 6 * (mP.kgm || 0);
    const kg = kgC + kgV + kgP;
    const areaMetal = bC * 6 * (mC.perim || 0) + bV * 6 * (mV.perim || 0) + bP * 6 * (mP.perim || 0);

    const quarts = ceil(areaMetal * R.manosZinc / R.rendZinc * 4);
    const galZinc = quarts / 4;
    const galEsm = q.pintura === 'acabado' ? ceil(areaMetal * R.manosEsm / R.rendEsm * 4) / 4 : 0;
    const thinner = ceil((quarts / 4 + galEsm) * R.thinnerGal * 4) / 4;

    const porPlancha = q.cubierta === 'ondulada' ? R.porPlanchaOnd : R.porPlanchaTR5;
    const auto = planchas * porPlancha, cientos = ceil(auto / 100);
    const pernos = q.soporte === 'postes' ? nPostes * R.pernosApoyo : 0;
    const sold = R.kgSold ? Math.max(1, ceil(kg / R.kgSold)) : 0;
    const discos = R.barrasDisco ? Math.max(1, ceil((bC + bV + bP) / R.barrasDisco)) : 0;
    const mD = M.disc || {}, cajas = mD.porCaja ? ceil(discos / mD.porCaja) : discos;
    const cumbM = aguas === 2 ? largoT : 0;
    const canalM = q.canaleta === 'si' ? +q.canalM : 0;

    const fP = [1, R.fPiso2, R.fPiso3][Math.min(3, +q.piso || 1) - 1];
    const fD = { baja: 1, media: R.fDifMedia, alta: R.fDifAlta }[q.dif] || 1;
    const mano = areaCub * R.manoM2 * fP * fD;
    const dias = ceil(areaCub / R.m2Dia);
    const ayud = dias * R.jornal;
    const plantado = nPostes * (R.plantarPoste || 0);
    const zona = q.trasZona || 'lm';
    const traslado = zona === 'lm' ? (R.trasLM == null ? null : +R.trasLM) : zona === 'sr' ? (R.trasSR == null ? null : +R.trasSR)
      : zona === 'no' ? 0 : (q.trasMonto == null || q.trasMonto === '' ? null : +q.trasMonto);
    const trasTxt = { lm: 'La Merced', sr: 'San Ramón', no: 'Sin traslado', otro: 'Otro lugar' }[zona] || 'La Merced';

    const lines = [];
    const k = x => Math.round(x);
    const f2 = x => (+x).toFixed(2);
    // necesita: datos de Ajustes de los que depende la línea; si alguno está vacío, la línea no tiene monto
    const falta = ids => ids.filter(id => sinDato.has(id)).map(id => NOMBRES[id]);
    const mat = (grupo, id, cant, cantTxt, detalle, necesita) => {
      const m = M[id] || {}, fd = falta(necesita || []);
      if (fd.length) { lines.push({ grupo, id, nombre: m.nombre || id, cant: 0, cantTxt: 'Falta llenar en Ajustes: ' + fd.join(', '), detalle: '', unidad: m.unidad, precio: m.precio, costo: null, origen: 'vacio', tipo: 'material', sinDato: fd }); return; }
      const costo = m.precio == null ? null : cant * m.precio;
      lines.push({ grupo, id, nombre: m.nombre || id, cant, cantTxt, detalle, unidad: m.unidad, precio: m.precio, costo, origen: m.precio == null ? 'falta' : m.origen, tipo: 'material' });
    };
    const srv = (grupo, nombre, cantTxt, detalle, costo, origen, tipo, necesita) => {
      const fd = falta(necesita || []);
      lines.push(fd.length ? { grupo, nombre, cantTxt: 'Falta llenar en Ajustes: ' + fd.join(', '), detalle: '', costo: null, origen: 'vacio', tipo, sinDato: fd } : { grupo, nombre, cantTxt, detalle, costo, origen, tipo });
    };
    const M_ = ['merma'];

    const E = 'Estructura', C = 'Cobertura', F = 'Fijación', PC = 'Pintura y consumibles', MO = 'Mano de obra y traslado';
    mat(E, TB.correas, bC, bC + ' barras', 'Correas · ' + f2(mCorreas) + ' m · ' + k(kgC) + ' kg · cada ' + R.sepCorreas + ' m', M_);
    mat(E, TB.vigas, bV, bV + ' barras', 'Vigas y tijerales · ' + nVigas + ' ejes cada ' + R.sepVigas + ' m · ' + k(kgV) + ' kg', M_);
    if (nPostes > 0) mat(E, TB.postes, bP, bP + ' barras', nPostes + ' postes · ' + (subida > 0 ? altBaja + ' a ' + f2(altBaja + subida) + ' m de alto' : altBaja + ' m de alto') + ' · ' + k(kgP) + ' kg', M_);
    if (apoyos > 0) mat(E, 'apoyo', apoyos, apoyos + ' placas', 'Apoyo de vigas en columnas existentes');
    const cubId = q.cubierta === 'ondulada' ? 'cal' : 'tr5', mCub = M[cubId] || {};
    if (mCub.anchoHoja) {
      const hojas = ceil(largoT / util.w) * aguas, m2 = hojas * faldon * mCub.anchoHoja * merma;
      mat(C, cubId, m2, hojas + ' hojas de ' + f2(faldon) + ' m (' + f2(m2) + ' m²)', 'A medida · cubre ' + f2(areaCub) + ' m² · ancho útil ' + util.w + ' m · merma ' + R.merma + '%', M_);
    }
    else mat(C, cubId, planchas, planchas + ' planchas', 'Cubre ' + f2(areaCub) + ' m² · ancho útil ' + util.w + ' m · merma ' + R.merma + '%', M_);
    const piezas = (id, m) => { const pz = (M[id] || {}).pieza; return pz ? [ceil(m / pz), ceil(m / pz) + ' piezas de ' + pz + ' m (' + f2(m) + ' m)'] : [m, f2(m) + ' m']; };
    if (cumbM > 0) { const x = piezas('cumb', cumbM); mat(C, 'cumb', x[0], x[1], 'A lo largo de la cumbrera'); }
    if (canalM > 0) { const x = piezas('canal', canalM); mat(C, 'canal', x[0], x[1], 'Medida del croquis'); }
    mat(F, 'auto', cientos, auto + ' und (' + cientos + ' cientos)', porPlancha + ' por plancha');
    if (pernos > 0 || sinDato.has('pernosApoyo') && q.soporte === 'postes') mat(F, 'perno', pernos, pernos + ' und', R.pernosApoyo + ' por poste', ['pernosApoyo']);
    if ((M.zinc || {}).unidad === 'galón') mat(PC, 'zinc', galZinc, f2(galZinc) + ' gal', f2(areaMetal) + ' m² de fierro · ' + R.manosZinc + ' mano · rinde ' + R.rendZinc + ' m²/gal', ['manosZinc']);
    else mat(PC, 'zinc', quarts, quarts + ' × ¼ gal', f2(areaMetal) + ' m² de fierro · ' + R.manosZinc + ' mano · rinde ' + R.rendZinc + ' m²/gal', ['manosZinc']);
    if (galEsm > 0 || sinDato.has('manosEsm')) mat(PC, 'esm', galEsm, f2(galEsm) + ' gal', R.manosEsm + ' manos · rinde ' + R.rendEsm + ' m²/gal', ['manosEsm']);
    mat(PC, 'thin', thinner, f2(thinner) + ' gal', R.thinnerGal + ' gal por galón de pintura', ['thinnerGal', 'manosZinc']);
    mat(PC, 'sold', sold, sold + ' kg', '1 kg por cada ' + R.kgSold + ' kg de fierro · total ' + k(kg) + ' kg', ['kgSold']);
    mat(PC, 'disc', cajas, mD.porCaja ? cajas + (cajas === 1 ? ' caja' : ' cajas') + ' de ' + mD.porCaja : discos + ' und', discos + ' discos · 1 por cada ' + R.barrasDisco + ' barras', ['barrasDisco']);
    srv(MO, 'Mano de obra', f2(areaCub) + ' m² × S/ ' + R.manoM2, 'Piso ×' + f2(fP) + ' · dificultad ×' + f2(fD), mano, 'regla', 'mano', ['fPiso2', 'fPiso3', 'fDifMedia', 'fDifAlta']);
    if (nPostes > 0) srv(MO, 'Plantado de postes', nPostes + ' postes × S/ ' + R.plantarPoste, 'Excavar, plantar y nivelar', plantado, 'regla', 'mano');
    srv(MO, 'Ayudante', dias + ' días × S/ ' + R.jornal, R.m2Dia + ' m² por día', ayud, 'regla', 'ayudante');
    srv(MO, 'Traslado', trasTxt, zona === 'otro' && traslado == null ? 'Escribe el monto en el paso 1' : 'Ida y vuelta', traslado, traslado == null ? 'falta' : 'regla', 'traslado');

    // Solo mano de obra: el cliente compra los materiales; se listan, pero no se cobran
    const soloMano = q.alcance === 'mano';
    if (soloMano) lines.forEach(l => { if (l.tipo === 'material') l.cliente = true; });
    const cobra = l => !l.cliente;
    const sum = (arr) => arr.reduce((t, l) => t + (l.costo || 0), 0);
    const materiales = sum(lines.filter(l => l.tipo === 'material' && cobra(l)));
    const matCliente = sum(lines.filter(l => l.cliente));
    const conocido = sum(lines.filter(cobra));
    const pendientes = lines.filter(l => l.costo == null && !l.sinDato && cobra(l));
    const sinDatoL = lines.filter(l => l.sinDato && cobra(l));
    const incompleto = pendientes.length > 0 || reglasFaltan.length > 0;
    const margenF = 1 + (R.margen || 0) / 100;
    const subtotal = conocido * margenF;
    const igv = q.factura ? subtotal * (R.igv || 0) / 100 : 0;
    const total = subtotal + igv;
    // Lo que le queda al maestro: su mano de obra, el plantado y el margen. Lo demás se va en material, ayudante, traslado e IGV.
    const margenS = subtotal - conocido;
    const queda = mano + plantado + margenS;
    const adelantoP = sinDato.has('adelanto') ? null : +R.adelanto;
    const adelanto = adelantoP == null ? null : total * adelantoP / 100, saldo = adelanto == null ? null : total - adelanto;
    const validez = sinDato.has('validez') ? null : +R.validez;
    const cortes = perfiles.filter(p => p.piezas.length).map(p => ({ ...p, nombre: (M[p.id] || {}).nombre || p.id }));

    return {
      aguas, faldon, largoT, areaPlanta, areaCub, planchas, nCorreas, mCorreas, bC, nVigas, bV, nPostes, bP, apoyos,
      kgC, kgV, kgP, kg, areaMetal, quarts, galEsm, thinner, porPlancha, auto, cientos, pernos, sold, discos, cumbM, canalM,
      fP, fD, mano, plantado, mPostes, dias, ayud, traslado, lines, materiales, conocido, pendientes, margenF, subtotal, igv, total,
      margenS, queda, adelantoP, adelanto, saldo, validez, cortes, soloMano, matCliente, reglasFaltan, sinDatoL, incompleto,
      porM2: areaPlanta > 0 ? subtotal / areaPlanta : 0
    };
  }

  // Partidas para la proforma (con margen ya aplicado)
  function partidas(c) {
    const g = (fn) => c.lines.filter(fn);
    const s = arr => arr.some(l => l.costo == null) ? null : arr.reduce((t, l) => t + l.costo, 0) * c.margenF;
    const sp = arr => arr.reduce((t, l) => t + (l.costo || 0), 0) * c.margenF;
    const mats = g(l => l.tipo === 'material' && !l.cliente);
    const out = (c.soloMano ? [] : [{ n: 'Materiales: estructura metálica, cobertura, fijación, pintura y consumibles', monto: sp(mats), completo: s(mats) != null }]).concat([
      { n: 'Fabricación e instalación (mano de obra)', monto: sp(g(l => l.tipo === 'mano')), completo: s(g(l => l.tipo === 'mano')) != null },
      { n: 'Ayudante', monto: sp(g(l => l.tipo === 'ayudante')), completo: true }
    ]);
    const tr = g(l => l.tipo === 'traslado')[0];
    if (tr && (tr.costo || 0) > 0) out.push({ n: 'Traslado', monto: tr.costo * c.margenF, completo: true });
    return out;
  }

  // Lo que ve el cliente: un solo monto (el detalle queda para el maestro)
  function resumenCliente(c) {
    const n = c.soloMano ? 'Fabricación e instalación del techo (mano de obra), con ayudante y traslado. Los materiales los compra el cliente.'
      : 'Techo completo a todo costo: materiales, fabricación e instalación, con ayudante y traslado.';
    return [{ n, monto: c.subtotal, completo: !c.incompleto }];
  }

  const api = { calcular, partidas, resumenCliente, cortar, tubosDe, faltanDatos, NOMBRES, TUBOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SCCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
