/* SoldaCot Pro · datos iniciales.
   Precios: del expediente de Multiservicios Angel (ago–nov 2026), guardados como históricos.
   Reglas: cada una dice de dónde sale (expediente, dato de Angel o ejemplo para confirmar). */
(function (root) {
  'use strict';

  // origen: 'expediente' (archivo MD), 'angel' (lo dijo Angel), 'ejemplo' (falta confirmar), 'propio' (lo cambió el usuario en la app)
  const RULES = [
    { id: 'manoM2', grupo: 'Mano de obra', label: 'Mano de obra por m² de techo', unit: 'S/', value: 20, origen: 'expediente', step: 1 },
    { id: 'fPiso2', grupo: 'Mano de obra', label: 'Factor 2.º piso', unit: '×', value: 1.15, origen: 'ejemplo', step: 0.05 },
    { id: 'fPiso3', grupo: 'Mano de obra', label: 'Factor 3.er piso o más', unit: '×', value: 1.3, origen: 'ejemplo', step: 0.05 },
    { id: 'fDifMedia', grupo: 'Mano de obra', label: 'Factor dificultad media', unit: '×', value: 1.15, origen: 'ejemplo', step: 0.05 },
    { id: 'fDifAlta', grupo: 'Mano de obra', label: 'Factor dificultad alta', unit: '×', value: 1.3, origen: 'ejemplo', step: 0.05 },
    { id: 'jornal', grupo: 'Mano de obra', label: 'Jornal del ayudante por día', unit: 'S/', value: 90, origen: 'angel', step: 5 },
    { id: 'm2Dia', grupo: 'Mano de obra', label: 'm² de techo que avanzan por día', unit: 'm²', value: 10, origen: 'ejemplo', step: 1 },

    { id: 'sepCorreas', grupo: 'Estructura', label: 'Separación entre correas', unit: 'm', value: 0.9, origen: 'ejemplo', step: 0.05 },
    { id: 'sepVigas', grupo: 'Estructura', label: 'Separación entre vigas / tijerales', unit: 'm', value: 3, origen: 'ejemplo', step: 0.25 },
    { id: 'altPoste', grupo: 'Estructura', label: 'Altura de cada poste nuevo', unit: 'm', value: 3, origen: 'ejemplo', step: 0.1 },
    { id: 'merma', grupo: 'Estructura', label: 'Merma de fierro y calamina', unit: '%', value: 5, origen: 'ejemplo', step: 1 },
    { id: 'pernosApoyo', grupo: 'Estructura', label: 'Pernos de expansión por apoyo', unit: 'und', value: 4, origen: 'ejemplo', step: 1 },

    { id: 'porPlanchaOnd', grupo: 'Cobertura', label: 'Autoperforantes por plancha ondulada', unit: 'und', value: 10, origen: 'angel', step: 1 },
    { id: 'porPlanchaTR5', grupo: 'Cobertura', label: 'Autoperforantes por plancha TR5', unit: 'und', value: 15, origen: 'angel', step: 1 },
    { id: 'utilOndW', grupo: 'Cobertura', label: 'Ancho útil calamina ondulada', unit: 'm', value: 0.72, origen: 'ejemplo', step: 0.01 },
    { id: 'utilTR5W', grupo: 'Cobertura', label: 'Ancho útil calaminón TR5', unit: 'm', value: 1.0, origen: 'ejemplo', step: 0.01 },
    { id: 'utilL', grupo: 'Cobertura', label: 'Largo útil de plancha (3.60 m menos traslape)', unit: 'm', value: 3.4, origen: 'ejemplo', step: 0.05 },

    { id: 'rendZinc', grupo: 'Pintura', label: 'Rendimiento zincromato', unit: 'm²/gal', value: 25, origen: 'expediente', step: 1 },
    { id: 'manosZinc', grupo: 'Pintura', label: 'Manos de zincromato', unit: 'manos', value: 1, origen: 'ejemplo', step: 1 },
    { id: 'rendEsm', grupo: 'Pintura', label: 'Rendimiento esmalte / gloss', unit: 'm²/gal', value: 50, origen: 'expediente', step: 1 },
    { id: 'manosEsm', grupo: 'Pintura', label: 'Manos de esmalte de acabado', unit: 'manos', value: 2, origen: 'ejemplo', step: 1 },
    { id: 'thinnerGal', grupo: 'Pintura', label: 'Thinner por galón de pintura', unit: 'gal', value: 0.25, origen: 'ejemplo', step: 0.05 },

    { id: 'kgSold', grupo: 'Consumibles', label: 'kg de fierro por cada kg de soldadura', unit: 'kg', value: 50, origen: 'ejemplo', step: 5 },
    { id: 'barrasDisco', grupo: 'Consumibles', label: 'Barras por cada disco de corte', unit: 'barras', value: 6, origen: 'ejemplo', step: 1 },

    { id: 'costoKm', grupo: 'Traslado y precio final', label: 'Costo de traslado por km', unit: 'S/', value: null, origen: 'ejemplo', step: 0.5 },
    { id: 'kmLibres', grupo: 'Traslado y precio final', label: 'km sin cobro de traslado', unit: 'km', value: 0, origen: 'ejemplo', step: 1 },
    { id: 'margen', grupo: 'Traslado y precio final', label: 'Margen de ganancia', unit: '%', value: 0, origen: 'ejemplo', step: 1 },
    { id: 'igv', grupo: 'Traslado y precio final', label: 'IGV cuando hay factura', unit: '%', value: 18, origen: 'expediente', step: 1 },
    { id: 'validez', grupo: 'Traslado y precio final', label: 'Validez de la proforma', unit: 'días', value: 15, origen: 'ejemplo', step: 1 }
  ];

  // kgm = kg por metro, perim = metros de superficie a pintar por metro de perfil
  const h = (precio, fecha, proveedor) => ({ precio, fecha, proveedor, estado: 'historico' });
  const PRICES = [
    { id: 'tubo21', cat: 'Tubos', nombre: 'Tubo rect. 2″×1″×1.5 mm', unidad: 'barra 6 m', kgm: 1.724, perim: 0.1524,
      hist: [h(40.2, '2026-09-07', 'Texas City Homecenter Chanchamayo'), h(55.2, '2026-10-06', 'Texas City Selva')],
      nota: 'Dos sedes con S/ 15 de diferencia; se usa el precio más reciente.' },
    { id: 't4080', cat: 'Tubos', nombre: 'Tubo rect. 40×80×2 mm', unidad: 'barra 6 m', kgm: 3.642, perim: 0.24, hist: [h(84.2, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 't50100', cat: 'Tubos', nombre: 'Tubo rect. 50×100×2 mm', unidad: 'barra 6 m', kgm: 4.584, perim: 0.30, hist: [h(100.4, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 't4060', cat: 'Tubos', nombre: 'Tubo rect. 40×60×2 mm', unidad: 'barra 6 m', hist: [h(69.8, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 't4060b', cat: 'Tubos', nombre: 'Tubo rect. 40×60×1.5 mm', unidad: 'barra 6 m', hist: [h(48.8, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 'tred', cat: 'Tubos', nombre: 'Tubo redondo 1½″ × 1.8 mm', unidad: 'barra 6 m', hist: [h(48, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 'ang2', cat: 'Tubos', nombre: 'Ángulo 2″ × 1/8″', unidad: 'media barra', hist: [h(30.5, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 'cal', cat: 'Coberturas', nombre: 'Calamina ondulada 0.80×3.60×0.30 mm', unidad: 'plancha', hist: [], nota: 'Falta precio, ancho útil y traslape.' },
    { id: 'tr5', cat: 'Coberturas', nombre: 'Calaminón TR5 1.10×3.60×0.30 mm', unidad: 'plancha', hist: [], nota: 'Falta precio y confirmar si 1.10 m es ancho total o útil.' },
    { id: 'cumb', cat: 'Coberturas', nombre: 'Cumbrera', unidad: 'm', hist: [] },
    { id: 'canal', cat: 'Coberturas', nombre: 'Canaleta', unidad: 'm', hist: [] },
    { id: 'plan', cat: 'Coberturas', nombre: 'Plancha acanalada negra 1/27″', unidad: 'plancha', hist: [h(105, '2026-11-01', 'Materiales Bastidas')] },
    { id: 'zinc', cat: 'Pintura', nombre: 'Zincromato', unidad: '¼ gal', hist: [h(14.1, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 'anti', cat: 'Pintura', nombre: 'Anticorrosivo', unidad: 'galón', hist: [h(40.9, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 'esm', cat: 'Pintura', nombre: 'Esmalte / gloss Anypsa X3', unidad: 'galón', hist: [] },
    { id: 'thin', cat: 'Pintura', nombre: 'Thinner', unidad: 'galón', hist: [] },
    { id: 'auto', cat: 'Fijación', nombre: 'Autoperforante 1″ × 10', unidad: 'ciento', hist: [h(9, '2026-11-01', 'R&A E.I.R.L.')] },
    { id: 'torn', cat: 'Fijación', nombre: 'Tornillo para placa', unidad: 'millar', hist: [h(16.7, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 'perno', cat: 'Fijación', nombre: 'Perno de expansión ½″', unidad: 'und', hist: [] },
    { id: 'apoyo', cat: 'Fijación', nombre: 'Placa y anclaje a columna existente', unidad: 'apoyo', hist: [] },
    { id: 'sold', cat: 'Soldadura', nombre: 'Soldadura Punto Azul', unidad: 'kg', hist: [h(18, '2026-11-01', 'Expediente ago–nov 2026')] },
    { id: 'disc', cat: 'Soldadura', nombre: 'Disco de corte / desbaste', unidad: 'und', hist: [] }
  ];

  const REF_JOBS = [
    { n: 'Alero con canaleta', d: '1.20 × 15 m · 18 m²', p: 1550, u: '≈ S/ 86 por m²' },
    { n: 'Baranda', d: '3 m lineales', p: 400, u: '≈ S/ 133 por m' },
    { n: 'Reja de ventana', d: '0.70 × 3.40 m', p: 350, u: '2.38 m²' },
    { n: 'Cielo raso', d: '7.5 m²', p: 150, u: 'S/ 20 por m²' },
    { n: 'Rejilla de rampa', d: '0.80 × 0.70 m', p: 110, u: '0.56 m²' }
  ];

  const EMPRESA = { nombre: 'Multiservicios Angel', ruc: '', telefono: '', direccion: 'La Merced, Chanchamayo', pie: 'Gracias por su confianza.' };

  const NEW_QUOTE = () => ({
    cliente: '', telefono: '', lugar: '', km: 0,
    soporte: 'postes', postes: 4, tipo: 'dos', largo: 6, ancho: 4, pend: 20, vuelo: 0.3,
    cubierta: 'ondulada', canaleta: 'si', canalM: 12, piso: 1, dif: 'media', pintura: 'acabado',
    color: 'galv', factura: false, notas: '', estado: 'borrador', cobrado: null
  });

  const api = { RULES, PRICES, REF_JOBS, EMPRESA, NEW_QUOTE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SCData = api;
})(typeof window !== 'undefined' ? window : globalThis);
