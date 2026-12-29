/* SoldaCot Pro · lee el texto de la foto de una cotización y propone precio y material por línea.
   No cambia nada solo: el maestro revisa cada línea antes de guardar. */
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
    zinc: [['zincromato', 5], ['zinc cromato', 5]],
    anti: [['anticorrosiv', 5]],
    esm: [['esmalte', 4], ['gloss', 3]],
    thin: [['thinner', 5], ['tinner', 5], ['thiner', 5], ['diluyente', 3]],
    auto: [['autoperforante', 5], ['auto perforante', 5], ['autorroscante', 4], ['autoroscante', 4]],
    torn: [['tornillo', 3]],
    perno: [['perno', 3], ['expansion', 2]],
    apoyo: [['placa', 3]],
    sold: [['soldadura', 4], ['electrodo', 4], ['punto azul', 3], ['cellocord', 3], ['supercito', 3]],
    disc: [['disco', 4]]
  };
  const STOP = new Set(['para', 'con', 'tubo', 'rect', 'barra', 'plancha', 'galon', 'unidad', 'metal', 'negro', 'negra']);
  const SKIP = /\b(sub ?total|total|igv|r\.?u\.?c|fecha|telefono|telf|celular|cel\.|correo|email|cuenta|banco|bcp|interbank|son\s*:|direccion|atencion|validez|vendedor|cliente|senor|sres?)\b/;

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
    let s = 0;
    (KW[p.id] || []).forEach(([k, w]) => { if (t.includes(k)) s += w; });
    norm(p.nombre).split(/[^a-z0-9/.]+/).filter(w => w.length >= 4 && !STOP.has(w)).forEach(w => { if (t.includes(w)) s += 1; });
    return s;
  }

  function linea(line, prices) {
    const t = norm(line);
    if (!/[a-z]{3}/.test(t) || SKIP.test(t)) return null;
    const ns = numeros(t), money = ns.filter(n => n.money && n.val > 0);
    let precio = null, cant = null, dudoso = false, primero;
    const lead = t.match(/^\s*(\d{1,4})\s+[a-z]/);
    if (lead) cant = +lead[1];
    if (money.length >= 2) {
      const tot = money[money.length - 1], pu = money[money.length - 2];
      precio = pu.val; primero = money.length >= 2 ? pu : tot;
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
    if (desc.length < 3) return null;
    let best = null, score = 0;
    prices.forEach(p => { const s = puntaje(desc, p); if (s > score) { score = s; best = p; } });
    return { texto: line.trim(), desc, precio: Math.round(precio * 100) / 100, cant, dudoso, matId: score >= 3 ? best.id : null, score };
  }

  function parse(text, prices) {
    const filas = String(text || '').split(/\r?\n/).map(l => linea(l, prices || [])).filter(Boolean);
    const vistos = new Set();
    filas.forEach(f => { f.usar = !!f.matId && !vistos.has(f.matId); if (f.matId) vistos.add(f.matId); });
    return filas;
  }

  const api = { parse, norm, toNum };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SCOcr = api;
})(typeof window !== 'undefined' ? window : globalThis);
