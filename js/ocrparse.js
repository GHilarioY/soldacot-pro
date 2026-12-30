/* SoldaCot Pro · lee el texto de la foto de una cotización o boleta y propone precio y material por línea.
   No cambia nada solo: el maestro revisa cada línea antes de guardar.
   Entiende dos formas:
   - una línea por producto: "10 TUBO RECT 2X1 42.50 425.00"
   - boletas tipo ferretería grande: "[06393] RECT LAC 50*100*1.8" y abajo "13.00 UND 91.10 1184.30"
   Además prepara la foto antes de leerla (recorta el papel y lo pasa a blanco y negro). */
(function (root) {
  'use strict';

  const norm = s => {
    let t = String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').replace(/¾/g, ' 3/4')
      .replace(/[″“”]/g, '"').replace(/[×*]/g, 'x').replace(/\s+/g, ' ');
    for (let i = 0; i < 3; i++) t = t.replace(/(\d)\s*["']?\s*x\s*(\d)/g, '$1x$2');
    return t.trim();
  };

  // Palabras que delatan cada material de fábrica [texto, peso]
  const KW = {
    tubo21: [['2x1', 4], ['50x25', 4], ['25x50', 4]],
    t4080: [['40x80', 4], ['80x40', 4]],
    t50100: [['50x100', 4], ['100x50', 4]],
    t4060: [['40x60', 3], ['60x40', 3], ['x2.0', 1], ['x2mm', 1], ['2 mm', 1], ['2mm', 1]],
    t4060b: [['40x60', 3], ['60x40', 3], ['1.5', 1]],
    tred: [['redondo', 3], ['1 1/2', 1]],
    ang2: [['angulo', 4]],
    cal: [['calamina', 3], ['ondulada', 2]],
    tr5: [['tr5', 4], ['tr-5', 4], ['tr 5', 4], ['calaminon', 4], ['trapezoidal', 2]],
    cumb: [['cumbrera', 5]],
    canal: [['canaleta', 5], ['canal ', 2]],
    plan: [['acanalada', 3], ['1/27', 2]],
    zinc: [['zincromato', 5], ['zinc cromato', 5], ['zincromat', 4]],
    anti: [['anticorrosiv', 5]],
    esm: [['esmalte', 4], ['gloss', 3], ['gldss', 3], ['gl.dss', 3], ['anypsa', 3]],
    thin: [['thinner', 5], ['tinner', 5], ['thiner', 5], ['triner', 4], ['diluyente', 3]],
    auto: [['autoperforante', 5], ['auto perforante', 5], ['autoperfor', 4], ['autorroscante', 4], ['autoroscante', 4]],
    torn: [['tornillo', 3]],
    perno: [['perno', 3], ['expansion', 2]],
    apoyo: [['placa', 3]],
    sold: [['soldadura', 4], ['electrodo', 4], ['punto azul', 3], ['cellocord', 3], ['supercito', 3]],
    disc: [['disco', 4], ['cort rap', 3], ['cortrap', 3]]
  };
  // Lo que descarta un material aunque se parezca (otra medida de disco, por ejemplo)
  const NEG = {
    disc: [/\b(7|9|14)\s*"/, /\b(7|9|14)\s*pulg/, /\b14\b/, /\b180\s*mm/, /\b230\s*mm/, /\b355/],
    apoyo: [/tornillo/, /p\/?\s*placa/]
  };
  // Medidas que el lector suele leer mal ("2*1*1.5" sale "24141.5", "50*100" sale "$0*100")
  const RX = {
    tubo21: [/\b2\s*[x4+]\s*1\s*[x4+]\s*1[.,]5\b/],
    t50100: [/[5s$]0\s*[x4+]\s*100\b/],
    t4080: [/\b40\s*[4+]\s*80\b/]
  };
  const STOP = new Set(['para', 'con', 'tubo', 'rect', 'barra', 'plancha', 'galon', 'unidad', 'metal', 'negro', 'negra']);
  const SKIP = /\b(sub ?total|total|igv|r\.?u\.?c|fecha|telefono|telf|celular|cel\.|correo|email|cuenta|banco|bcp|interbank|son\s*:|direccion|atencion|validez|vendedor|cliente|senor|sres?)\b/;
  // Datos del cliente: nunca se muestran ni se usan
  const PERSONA = /\b(s[nñ]r|sres?|senor(es)?|cliente|razon social|iden|ident|dni|doc\.?|documento|direccion|direcc|vendedor|cajero|atendido)\b/;
  const CABECERA = /\b(producto|descripcion|detalle|articulo)\b.*\b(cant|cantidad|precio|p\.?\s*unit|importe|total)\b|\bcant(idad)?\b.*\b(descripcion|producto|precio|importe)\b/;
  const FIN = /\b(son\s*:|sub ?total|op\.?\s*(gratuita|exonerada|gravada|inafecta)|total\s*(s\/|\$|5\/|:))/;

  // "1,250.50" "1.250,50" "30.00" "30,5" "80" → número
  function toNum(raw) {
    let r = raw.replace(/\s/g, '');
    const lc = r.lastIndexOf(','), ld = r.lastIndexOf('.');
    if (lc >= 0 && ld >= 0) { const dec = lc > ld ? ',' : '.'; r = r.split(dec === ',' ? '.' : ',').join(''); r = r.replace(dec, '.'); }
    else if (lc >= 0) r = /,\d{3}$/.test(r) && r.length > 4 ? r.replace(/,/g, '') : r.replace(',', '.');
    else if (ld >= 0 && /\.\d{3}$/.test(r) && (r.match(/\./g) || []).length >= 1 && r.split('.')[0].length <= 3 && r.length > 4) r = r.replace(/\./g, '');
    return parseFloat(r);
  }

  function numeros(line) {
    const out = [], re = /(s\/\.?\s*)?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)/gi;
    let m;
    while ((m = re.exec(line))) {
      const raw = m[2], i = m.index, end = i + m[0].length;
      const prev = line.slice(Math.max(0, i - 2), i), next = line.slice(end, end + 4);
      const medida = /x\s*$/.test(prev) || /^\s*(x|mm|cm|m\b|mt|mts|"|\/|pulg)/.test(next) || /^\//.test(next) || /\/$/.test(prev);
      const dec = (raw.match(/[.,](\d+)$/) || [])[1];
      const money = !!m[1] || (dec && dec.length === 2 && !medida);
      out.push({ raw, val: toNum(raw), i, end, money: !!money && !medida, medida, entero: !dec });
    }
    return out;
  }

  function puntaje(desc, p) {
    const t = ' ' + norm(desc) + ' ';
    if ((NEG[p.id] || []).some(r => r.test(t))) return 0;
    let s = 0;
    (KW[p.id] || []).forEach(([k, w]) => { if (t.includes(k)) s += w; });
    if (!s && (RX[p.id] || []).some(r => r.test(t))) s += 4;
    norm(p.nombre).split(/[^a-z0-9/.]+/).filter(w => w.length >= 4 && !STOP.has(w)).forEach(w => { if (t.includes(w)) s += 1; });
    return s;
  }
  function elegir(desc, prices) {
    const tb = tubo(desc, prices);
    if (tb) return tb;
    let best = null, score = 0;
    prices.forEach(p => { const s = puntaje(desc, p); if (s > score) { score = s; best = p; } });
    return score >= 3 ? { p: best, score } : { p: null, score };
  }

  // ---- Medidas de tubo "AxBxE" ----
  // El lector confunde la x (o el *) con un 4 o un +: "50*100*1.8" sale "504100x1.8" o "54 100x1.8",
  // "40*80*1.8" sale "40480x1.8" y "2*1*1.5" sale "24141.5". Se reparan solo si dan una medida conocida.
  const PARES = [[2, 1], [1, 1], [3, 1], [3, 2], [4, 2], [2, 2], [3, 3], [4, 4], [1.5, 1.5], [40, 80], [50, 100], [40, 60], [20, 40], [25, 50], [30, 60],
    [60, 120], [50, 150], [100, 200], [20, 20], [25, 25], [30, 30], [40, 40], [50, 50], [60, 60], [75, 75], [80, 80], [100, 100]];
  const parOk = (a, b) => PARES.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const LADOS = [...new Set(PARES.flat().map(String))].sort((a, b) => b.length - a.length);
  const SIN_CERO = { 5: '50', 4: '40', 6: '60', 8: '80', 2: '20', 3: '30' }; // "54100": se perdió el 0 de 50
  function leerMedida(c) {
    c = c.replace(/\$(?=\d)/g, '5').replace(/,/g, '.').replace(/[.]+$/, '');
    if (!/^\d[\dx+.]*$/.test(c)) return null;
    const hall = [];
    const opcionesA = LADOS.map(a => [a, a, 0]).concat(Object.keys(SIN_CERO).map(k => [k, SIN_CERO[k], 1]));
    for (const [leeA, A, perdido] of opcionesA) {
      if (!c.startsWith(leeA)) continue;
      let r = c.slice(leeA.length); const j1 = r[0];
      if (!/[x4+]/.test(j1 || '')) continue;
      r = r.slice(1);
      for (const B of LADOS) {
        if (!r.startsWith(B) || !parOk(+A, +B)) continue;
        const r2 = r.slice(B.length), j2 = r2[0];
        const conX = j1 === 'x' || j2 === 'x';
        if (!r2) { if (j1 === 'x' && !perdido) hall.push({ a: +A, b: +B, e: null, pena: 0 }); continue; }
        if (!/[x4+]/.test(j2)) continue;
        const E = r2.slice(1);
        if (!/^\d(\.\d{1,2})?$/.test(E) || +E < 0.4 || +E > 6) continue;
        if (!conX && !/\./.test(E)) continue;
        hall.push({ a: +A, b: +B, e: +E, pena: perdido + (conX ? 0 : 1) });
      }
    }
    hall.sort((x, y) => x.pena - y.pena);
    return hall[0] || null;
  }
  const txtMedida = m => m.a + 'x' + m.b + (m.e != null ? 'x' + m.e : '');
  // Repara las medidas dentro de un texto ya normalizado
  function medidas(t) {
    const tk = String(t || '').replace(/([a-z])(?=[\d$]+[x4+]\d)/g, '$1 ').split(' ');
    const numerico = x => /^[\d$][\dx+.,$]*$/.test(x);
    const out = [];
    for (let i = 0; i < tk.length; i++) {
      let hecho = false;
      for (let n = 3; n >= 1 && !hecho; n--) {
        if (i + n > tk.length) continue;
        const parte = tk.slice(i, i + n);
        if (!parte.every(numerico)) continue;
        const m = leerMedida(parte.join(''));
        if (m && (n > 1 || txtMedida(m) !== parte[0].replace(/,/g, '.'))) { out.push(txtMedida(m)); i += n - 1; hecho = true; }
        else if (m && n === 1) { out.push(parte[0]); hecho = true; }
      }
      if (!hecho) out.push(tk[i]);
    }
    return out.join(' ');
  }

  // Tubo por su medida exacta: cada espesor es un material distinto
  const PULG = 25.4;
  const aMm = v => (v <= 6 ? v * PULG : v);
  const ES_TUBO = /\b(rect|rectangular|tubo|tub|lac|rectlac|cuadrado|cuad)\b|rect\s*lac/;
  function tubo(desc, prices) {
    const t = norm(desc);
    const m = t.match(/(?:^|[^\d/.])(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)(?:x(\d+(?:\.\d+)?))?(?![\d/])/);
    if (!m) return null;
    const a = +m[1], b = +m[2], e = m[3] != null ? +m[3] : null;
    if (!ES_TUBO.test(t) && !parOk(a, b)) return null;
    const A = aMm(a), B = aMm(b);
    const lados = prices.filter(p => p.med && ((Math.abs(p.med[0] - A) < 2 && Math.abs(p.med[1] - B) < 2) || (Math.abs(p.med[0] - B) < 2 && Math.abs(p.med[1] - A) < 2)));
    if (e != null) {
      const exacto = lados.find(p => Math.abs(p.med[2] - e) < 0.05);
      if (exacto) return { p: exacto, score: 10 };
      if (!ES_TUBO.test(t)) return null;
      const pulg = a <= 6 && b <= 6;
      const nombre = 'Tubo rect. ' + (pulg ? a + '″×' + b + '″' : a + '×' + b) + '×' + e + ' mm';
      return { p: null, score: 0, nuevo: { nombre, med: [Math.round(A * 10) / 10, Math.round(B * 10) / 10, e] } };
    }
    if (!lados.length) return null;
    const base = ['tubo21', 't4080', 't50100'];
    return { p: lados.find(p => base.includes(p.id)) || lados[0], score: 8 };
  }

  const espesor = s => { const m = norm(s).match(/\d+(?:\.\d+)?x\d+(?:\.\d+)?x(\d+(?:\.\d+)?)/); return m ? +m[1] : null; };

  // Unidad de venta del proveedor
  function unidadProv(t) {
    const pq = t.match(/\b(caja|cja|paquete|paq|pqt|bolsa|bls|blister)\s*x\s*([0-9s]{1,4})\s*(kl|kg|kgs|k|und|unid|u)?\b/);
    if (pq) { const n = parseInt(pq[2].replace(/s/g, '5'), 10); return { u: /k/.test(pq[3] || '') ? 'pkg' : 'paq', n, txt: pq[0] }; }
    const tests = [['mil', /\b(mil|millar|mll)\b/], ['ciento', /\b(ciento|cto|cien)\b/], ['gl', /\b(gl|gln|gal|galon|g1|6l)\b/], ['kg', /\b(kg|kgs|kl|ks|kilo)\b/],
      ['m2', /\bm2\b/], ['m', /\b(mt|mts|ml|metro)\b/], ['par', /\bpar\b/], ['und', /\b(und|unid|unidad|pza|uni)\b/]];
    for (const [u, re] of tests) { const m = t.match(re); if (m) return { u, n: 1, txt: m[0] }; }
    return null;
  }
  const UTXT = { und: 'unidad', gl: 'galón', kg: 'kg', m: 'metro', m2: 'm²', par: 'par', mil: 'millar', ciento: 'ciento' };
  const r2 = v => Math.round(v * 100) / 100;
  const fmt = v => 'S/ ' + r2(v).toFixed(2);

  // Pasa el precio de la boleta a la unidad del material. ok=false: no se puede pasar solo, hay que revisar.
  function convertir(precio, up, unidad) {
    if (precio == null || !up) return { precio, nota: '', ok: true };
    const a = norm(unidad || ''), P = precio, n = up.n || 1;
    const de = up.u === 'paq' ? 'caja o paquete de ' + n : up.u === 'pkg' ? 'paquete de ' + n + ' kg' : UTXT[up.u];
    const igual = { precio: P, nota: '', ok: true };
    const conv = (v, que) => ({ precio: r2(v), nota: 'La boleta lo vende por ' + de + ' a ' + fmt(P) + '. Lo pasé a ' + fmt(v) + ' ' + que + '.', ok: true });
    if (/ciento/.test(a)) {
      if (up.u === 'paq' && n >= 50) return conv(P * 100 / n, 'el ciento');
      if (up.u === 'mil') return conv(P / 10, 'el ciento');
      if (up.u === 'ciento') return igual;
    } else if (/millar/.test(a)) {
      if (up.u === 'mil') return igual;
      if (up.u === 'paq' && n >= 50) return conv(P * 1000 / n, 'el millar');
      if (up.u === 'ciento') return conv(P * 10, 'el millar');
    } else if (/^kg$|\bkg\b/.test(a)) {
      if (up.u === 'kg') return igual;
      if (up.u === 'pkg' && n > 0) return conv(P / n, 'el kg');
    } else if (/caja de \d+/.test(a)) {
      const c = +a.match(/caja de (\d+)/)[1];
      if (up.u === 'paq' && n === c) return igual;
      if (up.u === 'paq' && n > 0) return conv(P * c / n, 'la caja de ' + c);
    } else if (/galon/.test(a)) {
      if (up.u === 'gl') return igual;
    } else if (/m2|m²/.test(unidad || '')) {
      if (up.u === 'm2') return igual;
    } else if (/barra|placa|plancha|pieza|und|media/.test(a)) {
      if (up.u === 'und') return igual;
    }
    return { precio: P, nota: 'La boleta lo vende por ' + de + ' y tu material es por ' + unidad + ': revisa que el precio sea por la misma unidad.', ok: false };
  }

  // ---- Presentaciones: un material puede venderse por ciento, por caja de 500, por millar... cada una con su precio ----
  // Cuántas unidades sueltas trae la unidad del material (null si no se vende por cantidad)
  function cuenta(unidad) {
    const a = norm(unidad || '');
    if (/ciento/.test(a)) return 100;
    if (/millar/.test(a)) return 1000;
    const c = a.match(/(?:caja|paquete|bolsa) de (\d+)/); if (c) return +c[1];
    if (/^(und|unidad|unid|pieza|placa)\b/.test(a)) return 1;
    return null;
  }
  const cuentaProv = up => !up ? null : up.u === 'paq' ? up.n : up.u === 'mil' ? 1000 : up.u === 'ciento' ? 100 : up.u === 'und' ? 1 : null;
  const nombrePres = (up, n) => up.u === 'mil' ? 'Millar' : up.u === 'ciento' ? 'Ciento' : up.u === 'und' ? 'Unidad' : 'Caja de ' + n;
  // ¿La boleta lo vende en otra presentación? Devuelve { n, q } (q = cuántas unidades del material trae)
  function presentacion(up, p) {
    const base = cuenta(p.unidad), lleva = cuentaProv(up);
    if (!base || !lleva || lleva === base) return null;
    const q = Math.round(lleva / base * 10000) / 10000;
    const ya = (p.pres || []).find(x => Math.abs(x.q - q) < 1e-6);
    return ya ? { n: ya.n, q: ya.q } : { n: nombrePres(up, lleva), q, nueva: true };
  }

  // Revisa la fila contra el material elegido: unidad y presentación
  function ajustar(f, p) {
    f.avisos = []; f.notas = []; f.revisar = false; f.pres = null;
    if (!p) {
      f.precio = f.precioProv;
      if (f.nuevo && f.matId === NUEVO) f.notas.push('No tienes este tubo en tu lista: se agrega como «' + f.nuevo.nombre + '» con este precio.');
      else if (f.nuevo) f.notas.push('Este tubo no está en tu lista. Elige «Agregar ' + f.nuevo.nombre + '» para guardarlo.');
      if (f.dudoso) f.avisos.push(f.leidos ? 'Revisa el precio: en esta línea leí «' + f.leidos + '» y no me cuadra cantidad × precio = total.' : 'Revisa el precio: puede ser el importe total y no el precio por unidad.');
      return f;
    }
    const pz = presentacion(f.up, p);
    if (pz) {
      f.pres = pz; f.precio = f.precioProv;
      f.notas.push('Se guarda como precio por ' + pz.n.toLowerCase() + (pz.nueva ? ' (presentación nueva)' : '') + '. Sale a ' + fmt(f.precioProv / pz.q) + ' ' + (/ciento|millar/.test(norm(p.unidad)) ? 'el ' : 'la ') + p.unidad + '; tu precio por ' + p.unidad + ' no cambia.');
    } else {
      const c = convertir(f.precioProv, f.up, p.unidad);
      f.precio = c.precio == null ? null : r2(c.precio);
      if (c.nota) (c.ok ? f.notas : f.avisos).push(c.nota);
      if (!c.ok) f.revisar = true;
    }
    if (f.dudoso) f.avisos.push(f.leidos ? 'Revisa el precio: en esta línea leí «' + f.leidos + '» y no me cuadra cantidad × precio = total.' : 'Revisa el precio: puede ser el importe total y no el precio por unidad.');
    return f;
  }
  const NUEVO = '+nuevo';

  // Una línea suelta, en el formato "cant descripción precio total"
  function linea(line, prices) {
    const t = norm(line);
    if (!/[a-z]{3}/.test(t) || SKIP.test(t) || PERSONA.test(t)) return null;
    const ns = numeros(t), money = ns.filter(n => n.money && n.val > 0);
    let precio = null, cant = null, dudoso = false, primero;
    const lead = t.match(/^\s*(\d{1,4})\s+[a-z]/);
    if (lead) cant = +lead[1];
    if (money.length >= 2) {
      const tot = money[money.length - 1], pu = money[money.length - 2];
      precio = pu.val; primero = pu;
      if (cant && Math.abs(pu.val * cant - tot.val) > Math.max(0.05, tot.val * 0.02)) {
        const k = tot.val / pu.val;
        if (Math.abs(k - Math.round(k)) < 0.02 && Math.round(k) >= 1) cant = Math.round(k); else dudoso = true;
      }
    } else if (money.length === 1) {
      precio = money[0].val; primero = money[0];
      if (cant && cant > 1) dudoso = true; // puede ser el importe y no el precio unitario
    } else {
      const libres = ns.filter(n => !n.medida && n.val >= 0.5 && !(lead && n.i === 0));
      if (!libres.length) return null;
      primero = libres[libres.length - 1]; precio = primero.val; dudoso = true;
    }
    let desc = t.slice(0, primero.i).replace(/s\/\.?\s*$/, '');
    if (lead) desc = desc.replace(/^\s*\d{1,4}\s+/, '');
    desc = desc.replace(/\b(und|unid|unidad|pza|pzas|pieza|piezas|uni)\b\.?/g, ' ').replace(/[|_]+/g, ' ').replace(/\s+/g, ' ').trim();
    desc = medidas(desc);
    if (desc.length < 3) return null;
    const m = elegir(desc, prices);
    const texto = [desc.toUpperCase(), cant != null ? 'cant. ' + cant : '', 'precio ' + (+precio).toFixed(2)].filter(Boolean).join(' · ');
    return { texto, desc, precioProv: r2(precio), precio: r2(precio), cant, dudoso, up: null, matId: m.p ? m.p.id : null, score: m.score, nuevo: m.nuevo || null };
  }

  // Boleta con código entre corchetes: "[06393] RECT LAC 50*100*1.8" y la cantidad y precios en la línea de abajo
  const CODIGO = /(?:^|[^A-Za-z0-9])[\[(“"'|]?\s*([0-9oODQsS]{4,6})\s*[\])|]\s*(?=[A-Za-zÁÉÍÓÚÑ])/;
  const esCodigo = l => { const m = String(l).match(CODIGO); return m && (m[1].match(/\d/g) || []).length >= 3 ? m : null; };

  // Variantes de un número leído: "100" pudo ser 1.00 (el lector a veces pierde el punto)
  function variantes(raw) {
    const r = raw.replace(/:/g, '.');
    if (/^\d+\.\d{3}$/.test(r)) return [parseFloat(r), toNum(r)];
    if (/[.,]/.test(r)) return [toNum(r)];
    const v = +r;
    return r.length >= 3 ? [v / 100, v] : r.length === 2 && v % 10 === 0 ? [v, v / 10] : [v];
  }
  const cerca = (a, b) => Math.abs(a - b) <= Math.max(0.06, Math.abs(b) * 0.01);
  const dosDec = v => Math.abs(v * 100 - Math.round(v * 100)) < 0.001;

  function cuadrar(tokens) {
    let T = tokens.map(variantes);
    // un número suelto de una cifra al final suele ser una mancha
    while (T.length > 3 && tokens[T.length - 1].length === 1) T = T.slice(0, -1);
    const n = T.length;
    if (!n) return null;
    // con cantidad 1 el precio es el total; si los dos no coinciden, se avisa
    const ok = (q, p, t) => ({ cant: q, precio: r2(q === 1 ? t : p), total: t, dudoso: Math.abs(q * p - t) > 0.1 });
    const uno = T[0].some(q => cerca(q, 1));
    if (n >= 3) {
      for (let j = n - 1; j >= 2; j--) for (const q of T[0]) for (const p of T[j - 1]) for (const t of T[j]) if (q > 0 && p > 0 && cerca(q * p, t)) return ok(q, p, t);
      if (uno) { const t = T[n - 1][0]; return { cant: 1, precio: r2(t), total: t, dudoso: !T[n - 2].some(p => cerca(p, t)) }; }
      for (const p of T[n - 2]) for (const t of T[n - 1]) { const k = t / p; if (p > 0 && k >= 1.5 && k <= 5000 && Math.abs(k - Math.round(k)) < 0.01) return ok(Math.round(k), p, t); }
      for (const q of T[0]) for (const t of T[n - 1]) { const p = t / q; if (q > 1 && q <= 5000 && Number.isInteger(q) && dosDec(p) && p > 0.1) return { cant: q, precio: r2(p), total: t, dudoso: true }; }
      return { cant: T[0][0], precio: T[n - 2][0], total: null, dudoso: true };
    }
    if (n === 2) {
      for (const q of T[0]) for (const t of T[1]) {
        if (cerca(q, 1) && t > 0) return { cant: 1, precio: t, total: t };
        const p = t / q; if (q > 1 && q <= 5000 && Number.isInteger(q) && dosDec(p)) return { cant: q, precio: r2(p), total: t };
      }
      return { cant: null, precio: T[0][0], total: null, dudoso: true };
    }
    return { cant: null, precio: T[0][0], total: null, dudoso: true };
  }

  function bloque(lines, prices) {
    const m = esCodigo(lines[0]);
    let desc = norm(m ? lines[0].slice(m.index + m[0].length) : lines[0]).replace(/\$(?=\d)/g, '5').replace(/[|_—–]+/g, ' ').replace(/\s+/g, ' ').trim();
    // lo de abajo: cantidad, unidad, precio y total
    let resto = norm(lines.slice(1).join(' '));
    const up = unidadProv(resto);
    if (up) resto = resto.replace(up.txt, ' ');
    let tokens = (resto.match(/\d[\d.,:]*\d|\d/g) || []);
    // si abajo no hubo números, quizás todo vino en la misma línea
    if (tokens.length < 2) {
      const ns = numeros(desc).filter(x => x.money);
      if (ns.length) { tokens = tokens.concat(ns.map(x => x.raw)); desc = desc.slice(0, ns[0].i).trim(); }
    }
    desc = desc.replace(/^([^a-z0-9\s]*\S{0,1}[^a-z0-9\s]*\s+)+/, '').replace(/^[^a-z0-9]+/, '');
    // basura suelta al final de la línea (letras sueltas que deja una foto con fondo)
    desc = desc.replace(/(\s+\S{1,2})+\s*$/, '').trim();
    desc = medidas(desc);
    if (!/[a-z]{3}/.test(desc) || !tokens.length) return null;
    const c = cuadrar(tokens);
    if (!c || !(c.precio > 0)) return null;
    c.leidos = tokens.join(' ');
    const mm = elegir(desc, prices);
    const leido = [desc.toUpperCase(), c.cant != null ? 'cant. ' + (+c.cant).toFixed(2) : '', up ? up.txt.toUpperCase() : '', 'precio ' + c.precio.toFixed(2), c.total != null ? 'total ' + c.total.toFixed(2) : ''].filter(Boolean).join(' · ');
    return { texto: leido, desc, precioProv: r2(c.precio), precio: r2(c.precio), cant: c.cant, total: c.total, dudoso: !!c.dudoso, leidos: c.leidos, up, matId: mm.p ? mm.p.id : null, score: mm.score, nuevo: mm.nuevo || null };
  }

  // Línea con solo cantidad, unidad y precios (sin descripción)
  function soloNumeros(l) {
    let t = norm(l);
    const up = unidadProv(t); if (up) t = t.replace(up.txt, ' ');
    const nums = (t.match(/\d[\d.,:]*\d|\d/g) || []).length + (up ? 1 : 0);
    const letras = t.replace(/\b(und|unid|gl|gal|kg|mt|par|mil|s\/|soles)\b/g, ' ').replace(/[^a-z]/g, '').length;
    return nums >= 2 && letras <= 3;
  }

  // Parte la lista: desde el encabezado de la tabla hasta los totales
  function tramo(text) {
    const L = String(text || '').split(/\r?\n/);
    const ini = L.findIndex(l => CABECERA.test(norm(l)));
    let fin = L.length;
    if (ini >= 0) { for (let i = ini + 1; i < L.length; i++) if (FIN.test(norm(L[i]))) { fin = i; break; } }
    return { lineas: ini >= 0 ? L.slice(ini + 1, fin) : L, cabecera: ini >= 0 };
  }

  function parse(text, prices) {
    prices = prices || [];
    const { lineas } = tramo(text);
    let filas = [];
    if (lineas.some(esCodigo)) {
      // boleta con código de producto: cada código abre un producto
      let cur = null;
      const cerrar = () => { if (cur) { const f = bloque(cur, prices); if (f) filas.push(f); } cur = null; };
      lineas.forEach(l => {
        const t = norm(l);
        if (esCodigo(l)) { cerrar(); cur = [l]; }
        else if (cur) { if (FIN.test(t) || PERSONA.test(t)) cerrar(); else if (cur.length < 4) cur.push(l); }
      });
      cerrar();
    } else {
      // cualquier otro formato: una línea por producto, o la descripción arriba y los números abajo
      for (let i = 0; i < lineas.length; i++) {
        const l = lineas[i], f = linea(l, prices);
        if (f && !f.dudoso) { filas.push(f); continue; }
        const sig = [];
        for (let j = i + 1; j < lineas.length && sig.length < 2 && soloNumeros(lineas[j]); j++) sig.push(lineas[j]);
        const t = norm(l);
        if (sig.length && /[a-z]{3}/.test(t) && !/^\W*(sub ?total|total|igv|son|op\.)/.test(t) && !FIN.test(t) && !PERSONA.test(t) && !soloNumeros(l)) {
          const b = bloque([l].concat(sig), prices);
          if (b) { filas.push(b); i += sig.length; continue; }
        }
        if (f) filas.push(f);
      }
    }
    filas.forEach(f => { if (!f.matId && f.nuevo) f.matId = NUEVO; ajustar(f, prices.find(p => p.id === f.matId)); });
    // por cada material (y presentación) se marca una sola línea: la más clara
    const vistos = new Set(), peso = f => (f.dudoso ? 2 : 0) + (f.revisar ? 1 : 0);
    const clave = f => f.matId === NUEVO ? 'n:' + f.nuevo.nombre : f.matId + '|' + (f.pres ? f.pres.n : '');
    filas.map((f, i) => [f, i]).filter(([f]) => f.matId).sort((a, b) => peso(a[0]) - peso(b[0]) || a[1] - b[1])
      .forEach(([f]) => { if (!vistos.has(clave(f))) { f.usar = true; vistos.add(clave(f)); } });
    filas.forEach(f => { f.usar = !!f.usar; });
    return filas;
  }

  // Texto para "ver todo lo que leí": solo la lista de productos, sin los datos del cliente
  function textoVisible(text) {
    const { lineas, cabecera } = tramo(text);
    return (cabecera ? lineas : String(text || '').split(/\r?\n/))
      .filter(l => !PERSONA.test(norm(l)) && !/(^|[^\d.,])(\d{8}|\d{11})(?![\d.,])/.test(l))
      .join('\n').trim();
  }

  // Fecha de la boleta, si se lee: "28/12/2026" → "2026-12-28"
  function fecha(text) {
    const m = String(text || '').match(/\b([0-3]?\d)[\/\-.]([01]?\d)[\/\-.](20\d\d)\b/);
    if (!m) return null;
    const d = +m[1], mo = +m[2];
    if (d < 1 || d > 31 || mo < 1 || mo > 12) return null;
    return m[3] + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }

  // ---- Preparar la foto antes de leerla ----
  // Columnas donde está el papel (la boleta es más clara que el fondo). Devuelve [x0, x1] o null.
  function recorte(px, w, h) {
    const paso = Math.max(1, Math.floor(h / 400)), col = new Float32Array(w);
    let filas = 0;
    for (let y = 0; y < h; y += paso) {
      filas++;
      for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2] > 150) col[x]++; }
    }
    let best = [0, -1], a = -1, hueco = 0;
    const gap = Math.max(2, Math.round(w * 0.02));
    for (let x = 0; x <= w; x++) {
      const ok = x < w && col[x] / filas > 0.5;
      if (ok) { if (a < 0) a = x; hueco = 0; continue; }
      if (a < 0) continue;
      hueco++;
      if (hueco > gap || x === w) { const b = x - hueco + 1; if (b - a > best[1] - best[0]) best = [a, b]; a = -1; hueco = 0; }
    }
    if (best[1] - best[0] < w * 0.2) return null;
    const m = Math.round(w * 0.02);
    return [Math.max(0, best[0] - m), Math.min(w, best[1] + m)];
  }
  // Blanco y negro según la luz de cada zona (aguanta sombras y arrugas)
  function binarizar(px, w, h) {
    const g = new Float32Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2];
    const W = w + 1, I = new Float64Array(W * (h + 1));
    for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + s; } }
    const r = Math.max(12, Math.round(w / 40));
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        const media = (I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / ((x1 - x0) * (y1 - y0));
        const v = g[y * w + x] < media - 18 ? 0 : 255, j = (y * w + x) * 4;
        px[j] = px[j + 1] = px[j + 2] = v; px[j + 3] = 255;
      }
    }
    return px;
  }

  const api = { parse, norm, toNum, convertir, ajustar, textoVisible, fecha, recorte, binarizar, espesor, medidas, leerMedida, tubo, presentacion, cuenta, NUEVO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SCOcr = api;
})(typeof window !== 'undefined' ? window : globalThis);
