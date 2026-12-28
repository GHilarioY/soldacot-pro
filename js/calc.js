/* SoldaCot Pro · motor de cálculo. Función pura: datos de la obra + reglas + precios → partidas y totales. */
(function (root) {
  'use strict';

  const ceil = Math.ceil;

  // R: { id: valor }  ·  M: { id: { nombre, unidad, kgm, perim, precio (o null), origen } }
  function calcular(q, R, M) {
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
    const bC = ceil(mCorreas * merma / 6);
    const nVigas = ceil(L / R.sepVigas) + 1;
    const mVigas = nVigas * faldon * aguas + (aguas === 2 ? nVigas * A : 0);
    const bV = ceil(mVigas * merma / 6);
    const nPostes = q.soporte === 'postes' ? +q.postes : 0;
    // Postes: a dos aguas todos van a la altura baja; a una agua la mitad sube lo que cae el techo.
    const altBaja = +R.altPoste || 0, subida = aguas === 1 ? (A + 2 * v) * p : 0;
    const mPostes = aguas === 1 ? Math.ceil(nPostes / 2) * altBaja + Math.floor(nPostes / 2) * (altBaja + subida) : nPostes * altBaja;
    const bP = ceil(mPostes / 6);
    const apoyos = q.soporte === 'columnas' ? nVigas * 2 : 0;

    const mC = M.tubo21 || {}, mV = M.t4080 || {}, mP = M.t50100 || {};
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
    const sold = Math.max(1, ceil(kg / R.kgSold));
    const discos = Math.max(1, ceil((bC + bV + bP) / R.barrasDisco));
    const mD = M.disc || {}, cajas = mD.porCaja ? ceil(discos / mD.porCaja) : discos;
    const cumbM = aguas === 2 ? largoT : 0;
    const canalM = q.canaleta === 'si' ? +q.canalM : 0;

    const fP = [1, R.fPiso2, R.fPiso3][(+q.piso || 1) - 1];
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
    const mat = (grupo, id, cant, cantTxt, detalle) => {
      const m = M[id] || {};
      const costo = m.precio == null ? null : cant * m.precio;
      lines.push({ grupo, id, nombre: m.nombre || id, cant, cantTxt, detalle, unidad: m.unidad, precio: m.precio, costo, origen: m.precio == null ? 'falta' : m.origen, tipo: 'material' });
    };
    const srv = (grupo, nombre, cantTxt, detalle, costo, origen, tipo) => lines.push({ grupo, nombre, cantTxt, detalle, costo, origen, tipo });

    const E = 'Estructura', C = 'Cobertura', F = 'Fijación', PC = 'Pintura y consumibles', MO = 'Mano de obra y traslado';
    mat(E, 'tubo21', bC, bC + ' barras', 'Correas · ' + f2(mCorreas) + ' m · ' + k(kgC) + ' kg · cada ' + R.sepCorreas + ' m');
    mat(E, 't4080', bV, bV + ' barras', 'Vigas y tijerales · ' + nVigas + ' ejes cada ' + R.sepVigas + ' m · ' + k(kgV) + ' kg');
    if (nPostes > 0) mat(E, 't50100', bP, bP + ' barras', nPostes + ' postes · ' + (subida > 0 ? altBaja + ' a ' + f2(altBaja + subida) + ' m de alto' : altBaja + ' m de alto') + ' · ' + k(kgP) + ' kg');
    if (apoyos > 0) mat(E, 'apoyo', apoyos, apoyos + ' placas', 'Apoyo de vigas en columnas existentes');
    const cubId = q.cubierta === 'ondulada' ? 'cal' : 'tr5', mCub = M[cubId] || {};
    if (mCub.anchoHoja) {
      const hojas = ceil(largoT / util.w) * aguas, m2 = hojas * faldon * mCub.anchoHoja * merma;
      mat(C, cubId, m2, hojas + ' hojas de ' + f2(faldon) + ' m (' + f2(m2) + ' m²)', 'A medida · cubre ' + f2(areaCub) + ' m² · ancho útil ' + util.w + ' m · merma ' + R.merma + '%');
    }
    else mat(C, cubId, planchas, planchas + ' planchas', 'Cubre ' + f2(areaCub) + ' m² · ancho útil ' + util.w + ' m · merma ' + R.merma + '%');
    const piezas = (id, m) => { const pz = (M[id] || {}).pieza; return pz ? [ceil(m / pz), ceil(m / pz) + ' piezas de ' + pz + ' m (' + f2(m) + ' m)'] : [m, f2(m) + ' m']; };
    if (cumbM > 0) { const x = piezas('cumb', cumbM); mat(C, 'cumb', x[0], x[1], 'A lo largo de la cumbrera'); }
    if (canalM > 0) { const x = piezas('canal', canalM); mat(C, 'canal', x[0], x[1], 'Medida del croquis'); }
    mat(F, 'auto', cientos, auto + ' und (' + cientos + ' cientos)', porPlancha + ' por plancha');
    if (pernos > 0) mat(F, 'perno', pernos, pernos + ' und', R.pernosApoyo + ' por poste');
    if ((M.zinc || {}).unidad === 'galón') mat(PC, 'zinc', galZinc, f2(galZinc) + ' gal', f2(areaMetal) + ' m² de fierro · ' + R.manosZinc + ' mano · rinde ' + R.rendZinc + ' m²/gal');
    else mat(PC, 'zinc', quarts, quarts + ' × ¼ gal', f2(areaMetal) + ' m² de fierro · ' + R.manosZinc + ' mano · rinde ' + R.rendZinc + ' m²/gal');
    if (galEsm > 0) mat(PC, 'esm', galEsm, f2(galEsm) + ' gal', R.manosEsm + ' manos · rinde ' + R.rendEsm + ' m²/gal');
    mat(PC, 'thin', thinner, f2(thinner) + ' gal', R.thinnerGal + ' gal por galón de pintura');
    mat(PC, 'sold', sold, sold + ' kg', '1 kg por cada ' + R.kgSold + ' kg de fierro · total ' + k(kg) + ' kg');
    mat(PC, 'disc', cajas, mD.porCaja ? cajas + (cajas === 1 ? ' caja' : ' cajas') + ' de ' + mD.porCaja : discos + ' und', discos + ' discos · 1 por cada ' + R.barrasDisco + ' barras');
    srv(MO, 'Mano de obra', f2(areaCub) + ' m² × S/ ' + R.manoM2, 'Piso ×' + f2(fP) + ' · dificultad ×' + f2(fD), mano, 'regla', 'mano');
    if (nPostes > 0) srv(MO, 'Plantado de postes', nPostes + ' postes × S/ ' + R.plantarPoste, 'Excavar, plantar y nivelar', plantado, 'regla', 'mano');
    srv(MO, 'Ayudante', dias + ' días × S/ ' + R.jornal, R.m2Dia + ' m² por día', ayud, 'regla', 'ayudante');
    srv(MO, 'Traslado', trasTxt, zona === 'otro' && traslado == null ? 'Escribe el monto en el paso 1' : 'Ida y vuelta', traslado, traslado == null ? 'falta' : 'regla', 'traslado');

    const sum = (arr) => arr.reduce((t, l) => t + (l.costo || 0), 0);
    const materiales = sum(lines.filter(l => l.tipo === 'material'));
    const conocido = sum(lines);
    const pendientes = lines.filter(l => l.costo == null);
    const margenF = 1 + (R.margen || 0) / 100;
    const subtotal = conocido * margenF;
    const igv = q.factura ? subtotal * (R.igv || 0) / 100 : 0;
    const total = subtotal + igv;

    return {
      aguas, faldon, largoT, areaPlanta, areaCub, planchas, nCorreas, mCorreas, bC, nVigas, bV, nPostes, bP, apoyos,
      kgC, kgV, kgP, kg, areaMetal, quarts, galEsm, thinner, porPlancha, auto, cientos, pernos, sold, discos, cumbM, canalM,
      fP, fD, mano, plantado, mPostes, dias, ayud, traslado, lines, materiales, conocido, pendientes, margenF, subtotal, igv, total,
      porM2: areaPlanta > 0 ? subtotal / areaPlanta : 0
    };
  }

  // Partidas para la proforma (con margen ya aplicado)
  function partidas(c) {
    const g = (fn) => c.lines.filter(fn);
    const s = arr => arr.some(l => l.costo == null) ? null : arr.reduce((t, l) => t + l.costo, 0) * c.margenF;
    const sp = arr => arr.reduce((t, l) => t + (l.costo || 0), 0) * c.margenF;
    const mats = g(l => l.tipo === 'material');
    const out = [
      { n: 'Materiales: estructura metálica, cobertura, fijación, pintura y consumibles', monto: sp(mats), completo: s(mats) != null },
      { n: 'Fabricación e instalación (mano de obra)', monto: sp(g(l => l.tipo === 'mano')), completo: true },
      { n: 'Ayudante', monto: sp(g(l => l.tipo === 'ayudante')), completo: true }
    ];
    const tr = g(l => l.tipo === 'traslado')[0];
    if (tr && (tr.costo || 0) > 0) out.push({ n: 'Traslado', monto: tr.costo * c.margenF, completo: true });
    return out;
  }

  const api = { calcular, partidas };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SCCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
