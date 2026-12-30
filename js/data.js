/* SoldaCot Pro · datos iniciales.
   Precios: del expediente de Multiservicios Angel (ago–nov 2026), guardados como históricos.
   Reglas: cada una dice de dónde sale (expediente o dato de Angel). Lo que Angel no ha dicho queda vacío para que lo llene.
   v2 (27 dic 2026): precios y reglas que dio Angel. */
(function (root) {
  'use strict';

  const DATA_VERSION = 5;

  // origen: 'expediente' (archivo MD), 'angel' (lo dijo Angel), 'vacio' (falta que Angel lo llene), 'propio' (lo cambió el usuario en la app)
  const RULES = [
    { id: 'manoM2', grupo: 'Mano de obra', label: 'Mano de obra por m² de techo', unit: 'S/', value: 20, origen: 'expediente', step: 1 },
    { id: 'fPiso2', grupo: 'Mano de obra', label: 'Factor 2.º piso', unit: '×', value: null, origen: 'vacio', step: 0.05 },
    { id: 'fPiso3', grupo: 'Mano de obra', label: 'Factor 3.er piso o más', unit: '×', value: null, origen: 'vacio', step: 0.05 },
    { id: 'fDifMedia', grupo: 'Mano de obra', label: 'Factor dificultad media', unit: '×', value: null, origen: 'vacio', step: 0.05 },
    { id: 'fDifAlta', grupo: 'Mano de obra', label: 'Factor dificultad alta', unit: '×', value: null, origen: 'vacio', step: 0.05 },
    { id: 'plantarPoste', grupo: 'Mano de obra', label: 'Plantado de cada poste nuevo', unit: 'S/', value: 40, origen: 'angel', step: 5 },
    { id: 'jornal', grupo: 'Mano de obra', label: 'Jornal del ayudante por día', unit: 'S/', value: 90, origen: 'angel', step: 5 },
    { id: 'm2Dia', grupo: 'Mano de obra', label: 'm² de techo que avanzan por día', unit: 'm²', value: 10, origen: 'angel', step: 1 },

    { id: 'sepCorreas', grupo: 'Estructura', label: 'Separación entre correas', unit: 'm', value: 1.7, origen: 'angel', step: 0.05 },
    { id: 'sepVigas', grupo: 'Estructura', label: 'Separación entre vigas / tijerales', unit: 'm', value: 3, origen: 'angel', step: 0.25 },
    { id: 'altPoste', grupo: 'Estructura', label: 'Altura del poste en la parte más baja', unit: 'm', value: 2.8, origen: 'angel', step: 0.1 },
    { id: 'merma', grupo: 'Estructura', label: 'Merma de fierro y calamina', unit: '%', value: null, origen: 'vacio', step: 1 },
    { id: 'pernosApoyo', grupo: 'Estructura', label: 'Pernos de expansión por apoyo', unit: 'und', value: null, origen: 'vacio', step: 1 },

    { id: 'porPlanchaOnd', grupo: 'Cobertura', label: 'Autoperforantes por plancha ondulada', unit: 'und', value: 10, origen: 'angel', step: 1 },
    { id: 'porPlanchaTR5', grupo: 'Cobertura', label: 'Autoperforantes por plancha TR5', unit: 'und', value: 15, origen: 'angel', step: 1 },
    { id: 'utilOndW', grupo: 'Cobertura', label: 'Ancho útil calamina ondulada', unit: 'm', value: 0.7, origen: 'angel', step: 0.01 },
    { id: 'utilTR5W', grupo: 'Cobertura', label: 'Ancho útil calaminón TR5 (1.10 m total)', unit: 'm', value: 1.0, origen: 'angel', step: 0.01 },
    { id: 'utilL', grupo: 'Cobertura', label: 'Largo útil de plancha (3.60 m menos 15 cm de traslape)', unit: 'm', value: 3.45, origen: 'angel', step: 0.05 },

    { id: 'rendZinc', grupo: 'Pintura', label: 'Rendimiento zincromato', unit: 'm²/gal', value: 25, origen: 'expediente', step: 1 },
    { id: 'manosZinc', grupo: 'Pintura', label: 'Manos de zincromato', unit: 'manos', value: null, origen: 'vacio', step: 1 },
    { id: 'rendEsm', grupo: 'Pintura', label: 'Rendimiento esmalte / gloss', unit: 'm²/gal', value: 50, origen: 'expediente', step: 1 },
    { id: 'manosEsm', grupo: 'Pintura', label: 'Manos de esmalte de acabado', unit: 'manos', value: null, origen: 'vacio', step: 1 },
    { id: 'thinnerGal', grupo: 'Pintura', label: 'Thinner por galón de pintura', unit: 'gal', value: null, origen: 'vacio', step: 0.05 },

    { id: 'kgSold', grupo: 'Consumibles', label: 'kg de fierro por cada kg de soldadura', unit: 'kg', value: null, origen: 'vacio', step: 5 },
    { id: 'barrasDisco', grupo: 'Consumibles', label: 'Barras por cada disco de corte', unit: 'barras', value: null, origen: 'vacio', step: 1 },

    { id: 'trasLM', grupo: 'Traslado y precio final', label: 'Traslado en La Merced, ida y vuelta', unit: 'S/', value: 25, origen: 'angel', step: 5 },
    { id: 'trasSR', grupo: 'Traslado y precio final', label: 'Traslado a San Ramón, ida y vuelta', unit: 'S/', value: 35, origen: 'angel', step: 5 },
    { id: 'margen', grupo: 'Traslado y precio final', label: 'Margen de ganancia', unit: '%', value: 0, origen: 'angel', step: 1 },
    { id: 'adelanto', grupo: 'Traslado y precio final', label: 'Adelanto al empezar (el resto se cobra al entregar)', unit: '%', value: null, origen: 'vacio', step: 5 },
    { id: 'igv', grupo: 'Traslado y precio final', label: 'IGV cuando hay factura', unit: '%', value: 18, origen: 'expediente', step: 1 },
    { id: 'validez', grupo: 'Traslado y precio final', label: 'Validez de la proforma', unit: 'días', value: null, origen: 'vacio', step: 1 }
  ];

  // kgm = kg por metro, perim = metros de superficie a pintar por metro de perfil
  const h = (precio, fecha, proveedor) => ({ precio, fecha, proveedor, estado: 'historico' });
  const a = (precio, nota) => ({ precio, fecha: '2026-12-27', proveedor: nota ? 'Dato de Angel · ' + nota : 'Dato de Angel', estado: 'angel' });
  const PRICES = [
    { id: 'tubo21', cat: 'Tubos', nombre: 'Tubo rect. 2″×1″×1.5 mm', unidad: 'barra 6 m', med: [50.8, 25.4, 1.5],
      hist: [h(40.2, '2026-09-07', 'Texas City Homecenter Chanchamayo'), h(55.2, '2026-10-06', 'Texas City Selva')],
      nota: 'Dos sedes con S/ 15 de diferencia; se usa el precio más reciente.' },
    { id: 't4080a', cat: 'Tubos', nombre: 'Tubo rect. 40×80×1.5 mm', unidad: 'barra 6 m', med: [40, 80, 1.5], opcional: true, hist: [] },
    { id: 't4080b', cat: 'Tubos', nombre: 'Tubo rect. 40×80×1.8 mm', unidad: 'barra 6 m', med: [40, 80, 1.8], opcional: true, hist: [] },
    { id: 't4080', cat: 'Tubos', nombre: 'Tubo rect. 40×80×2 mm', unidad: 'barra 6 m', med: [40, 80, 2], hist: [h(84.2, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 't50100b', cat: 'Tubos', nombre: 'Tubo rect. 50×100×1.8 mm', unidad: 'barra 6 m', med: [50, 100, 1.8], opcional: true, hist: [] },
    { id: 't50100', cat: 'Tubos', nombre: 'Tubo rect. 50×100×2 mm', unidad: 'barra 6 m', med: [50, 100, 2], hist: [h(100.4, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 't4060', cat: 'Tubos', nombre: 'Tubo rect. 40×60×2 mm', unidad: 'barra 6 m', med: [40, 60, 2], hist: [h(69.8, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 't4060b', cat: 'Tubos', nombre: 'Tubo rect. 40×60×1.5 mm', unidad: 'barra 6 m', med: [40, 60, 1.5], hist: [h(48.8, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 'tred', cat: 'Tubos', nombre: 'Tubo redondo 1½″ × 1.8 mm', unidad: 'barra 6 m', hist: [h(48, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 'ang2', cat: 'Tubos', nombre: 'Ángulo 2″ × 1/8″', unidad: 'media barra', hist: [h(30.5, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 'cal', cat: 'Coberturas', nombre: 'Calamina ondulada 0.80×3.60×0.30 mm', unidad: 'plancha', hist: [a(30)], nota: 'Ancho útil 0.70 m y traslape de 15 cm (en Ajustes).' },
    { id: 'tr5', cat: 'Coberturas', nombre: 'Calaminón TR5 1.10×3.60×0.30 mm', unidad: 'm²', anchoHoja: 1.1, hist: [a(15)], nota: 'Se vende por m² y se corta a la medida del techo: cada hoja mide 1.10 m de ancho (1.00 m útil) por el largo del faldón.' },
    { id: 'cumb', cat: 'Coberturas', nombre: 'Cumbrera 15 × 15 cm', unidad: 'pieza de 3 m', pieza: 3, hist: [{ precio: 30, fecha: '2026-12-27', proveedor: 'Dato de Angel', estado: 'angel' }] },
    { id: 'canal', cat: 'Coberturas', nombre: 'Canaleta', unidad: 'pieza de 3 m', pieza: 3, hist: [a(35)] },
    { id: 'plan', cat: 'Coberturas', nombre: 'Plancha acanalada negra 1/27″', unidad: 'plancha', hist: [h(105, '2026-11-01', 'Materiales Bastidas')] },
    { id: 'zinc', cat: 'Pintura', nombre: 'Zincromato', unidad: 'galón', hist: [h(56.4, '2026-11-01', 'Expediente: S/ 14.10 el ¼ gal'), a(40)] },
    { id: 'anti', cat: 'Pintura', nombre: 'Anticorrosivo', unidad: 'galón', hist: [h(40.9, '2026-11-01', 'Expediente ago–nov 2026'), a(40)] },
    { id: 'esm', cat: 'Pintura', nombre: 'Esmalte / gloss Anypsa X3', unidad: 'galón', hist: [], nota: 'Angel dice que casi no se usa: solo para pintura de acabado.' },
    { id: 'thin', cat: 'Pintura', nombre: 'Thinner', unidad: 'galón', hist: [a(30)] },
    { id: 'auto', cat: 'Fijación', nombre: 'Autoperforante 10 × 1″', unidad: 'ciento', pres: [{ n: 'Caja de 500', q: 5 }, { n: 'Millar', q: 10 }], hist: [h(9, '2026-11-01', 'R&A E.I.R.L.')] },
    { id: 'torn', cat: 'Fijación', nombre: 'Tornillo para placa', unidad: 'millar', hist: [h(16.7, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 'perno', cat: 'Fijación', nombre: 'Perno de expansión ½″ × 4″', unidad: 'und', hist: [a(0.8, 'S/ 80 el ciento')] },
    { id: 'apoyo', cat: 'Fijación', nombre: 'Placa de anclaje ¼″', unidad: 'placa', hist: [a(20)] },
    { id: 'sold', cat: 'Soldadura', nombre: 'Soldadura Punto Azul', unidad: 'kg', hist: [h(18, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 'disc', cat: 'Soldadura', nombre: 'Disco de corte metal 4½″', unidad: 'caja de 10', porCaja: 10, hist: [a(20)] }
  ];

  const REF_JOBS = [
    { n: 'Alero con canaleta', d: '1.20 × 15 m · 18 m²', p: 1550, u: '≈ S/ 86 por m²' },
    { n: 'Baranda', d: '3 m lineales', p: 400, u: '≈ S/ 133 por m' },
    { n: 'Reja de ventana', d: '0.70 × 3.40 m', p: 350, u: '2.38 m²' },
    { n: 'Cielo raso', d: '7.5 m²', p: 150, u: 'S/ 20 por m²' },
    { n: 'Rejilla de rampa', d: '0.80 × 0.70 m', p: 110, u: '0.56 m²' }
  ];

  const EMPRESA = { nombre: 'Multiservicios Angel', ruc: '', telefono: '', direccion: 'San Carlos, La Merced, Chanchamayo', pie: '' };

  const NEW_QUOTE = () => ({
    cliente: '', telefono: '', lugar: '', trasZona: 'lm', trasMonto: null, alcance: 'todo',
    soporte: 'postes', postes: 4, tipo: 'dos', largo: 6, ancho: 4, pend: 20, vuelo: 0.3,
    cubierta: 'ondulada', canaleta: 'si', canalM: 12, piso: 1, dif: 'media', pintura: 'normal',
    color: 'galv', factura: false, notas: '', estado: 'borrador', cobrado: null
  });

  // Peso y superficie de un tubo rectangular a partir de sus medidas [lado, lado, espesor] en mm
  const tuboDatos = med => {
    const [a, b, e] = med;
    return { kgm: Math.round((2 * (a + b) - 4 * e) * e * 7.85) / 1000, perim: Math.round(20 * (a + b)) / 10000 };
  };
  PRICES.forEach(p => { if (p.med) Object.assign(p, tuboDatos(p.med)); });
  // Qué tubo va en cada parte del techo, si la cotización no dice otro
  const TUBOS = { correas: 'tubo21', vigas: 't4080', postes: 't50100' };

  const api = { DATA_VERSION, TUBOS, tuboDatos, RULES, PRICES, REF_JOBS, EMPRESA, NEW_QUOTE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SCData = api;
})(typeof window !== 'undefined' ? window : globalThis);
