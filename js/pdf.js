/* SoldaCot Pro · proforma en PDF (jsPDF, todo en el celular). */
(function (root) {
  'use strict';

  // Las fuentes estándar del PDF no traen algunos signos: se reemplazan por equivalentes
  const clean = s => String(s == null ? '' : s)
    .replace(/[″“”]/g, '"').replace(/[‘’′]/g, "'").replace(/≈/g, 'aprox.').replace(/→/g, '->')
    .replace(/[^\x00-\xFF·×²¼½¾—–€]/g, '');
  const money = n => 'S/ ' + (+n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fecha = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }); };

  function descripcion(q, c) {
    const tipo = { una: 'a una agua', dos: 'a dos aguas', tir: 'tipo tirolés' }[q.tipo];
    const cub = q.cubierta === 'ondulada' ? 'calamina ondulada' : 'calaminón TR5';
    const sop = q.soporte === 'postes' ? q.postes + ' postes metálicos nuevos' : 'apoyo sobre columnas existentes';
    return 'Techo metálico ' + tipo + ' de ' + (+q.largo).toFixed(2) + ' × ' + (+q.ancho).toFixed(2) + ' m (' + c.areaPlanta.toFixed(1) +
      ' m² de planta, ' + c.areaCub.toFixed(1) + ' m² de cobertura), pendiente ' + q.pend + '%, vuelo ' + (+q.vuelo).toFixed(2) + ' m. Cobertura de ' + cub +
      ', estructura de tubo rectangular con ' + sop + (q.canaleta === 'si' ? ', canaletas' : '') + ', pintura ' +
      (q.pintura === 'acabado' ? 'anticorrosiva más esmalte de acabado' : 'anticorrosiva') + '.';
  }

  function build(o) {
    const { jsPDF } = root.jspdf;
    const { q, c, partidas, empresa, R, img } = o;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = 210, M = 16, CW = W - 2 * M;
    const ink = [30, 42, 54], soft = [91, 104, 117], blue = [45, 106, 147], line = [220, 226, 232];
    let y = M;
    const txt = (s, x, yy, opt) => doc.text(clean(s), x, yy, opt);
    const color = c3 => doc.setTextColor(c3[0], c3[1], c3[2]);
    const ensure = h => { if (y + h > 297 - M) { doc.addPage(); y = M; } };

    // Encabezado
    doc.setFont('helvetica', 'bold'); doc.setFontSize(17); color(ink); txt(empresa.nombre || 'Mi taller', M, y + 6);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); color(soft);
    const datos = [empresa.ruc ? 'RUC ' + empresa.ruc : '', empresa.telefono ? 'Tel. ' + empresa.telefono : '', empresa.direccion].filter(Boolean);
    datos.forEach((d, i) => txt(d, M, y + 12 + i * 4.5));
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); color(blue); txt('PROFORMA', W - M, y + 6, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); color(soft);
    txt('N.º ' + q.codigo, W - M, y + 12, { align: 'right' });
    txt('Fecha: ' + fecha(q.creado), W - M, y + 16.5, { align: 'right' });
    txt('Válida por ' + (R.validez || 15) + ' días', W - M, y + 21, { align: 'right' });
    y += Math.max(26, 14 + datos.length * 4.5);
    doc.setDrawColor(line[0], line[1], line[2]); doc.setLineWidth(0.4); doc.line(M, y, W - M, y); y += 7;

    if (c.pendientes.length) {
      doc.setFillColor(251, 241, 222); doc.roundedRect(M, y - 4.5, CW, 8, 1.5, 1.5, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(122, 79, 5);
      txt('Proforma referencial: hay precios por confirmar. El monto final puede variar.', M + 3, y + 0.8); y += 9;
    }

    // Cliente
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); color(ink); txt('Cliente', M, y);
    doc.setFont('helvetica', 'normal'); color(ink);
    txt([q.cliente || 'Sin nombre', q.telefono, q.lugar].filter(Boolean).join(' · '), M + 20, y); y += 7;

    // Trabajo
    doc.setFont('helvetica', 'bold'); txt('Trabajo', M, y);
    doc.setFont('helvetica', 'normal');
    const dl = doc.splitTextToSize(clean(descripcion(q, c)), CW - 20); doc.text(dl, M + 20, y); y += dl.length * 4.6 + 4;

    // Imagen 3D
    if (img) {
      const ih = 78, iw = CW;
      ensure(ih + 6);
      try { doc.addImage(img, 'JPEG', M, y, iw, ih, undefined, 'FAST'); y += ih + 2; } catch (e) { /* sin imagen */ }
      doc.setFontSize(8); color(soft); txt('Vista 3D referencial con las medidas de esta proforma.', M, y + 3); y += 8;
    }

    // Partidas
    ensure(30);
    doc.setFillColor(238, 243, 247); doc.rect(M, y - 4.5, CW, 7.5, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); color(ink); txt('Descripción', M + 2, y); txt('Monto', W - M - 2, y, { align: 'right' }); y += 7;
    doc.setFont('helvetica', 'normal');
    partidas.forEach(p => {
      const pl = doc.splitTextToSize(clean(p.n + (p.completo ? '' : ' (incluye precios por confirmar)')), CW - 40);
      ensure(pl.length * 4.6 + 3);
      doc.text(pl, M + 2, y); txt(money(p.monto), W - M - 2, y, { align: 'right' });
      y += pl.length * 4.6 + 1.5; doc.setDrawColor(line[0], line[1], line[2]); doc.line(M, y - 1, W - M, y - 1); y += 3;
    });
    ensure(24);
    const tot = (l, v, b) => { doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.setFontSize(b ? 11.5 : 9.5); txt(l, W - M - 45, y, { align: 'right' }); txt(money(v), W - M - 2, y, { align: 'right' }); y += b ? 7 : 5.5; };
    if (q.factura) { tot('Subtotal', c.subtotal); tot('IGV ' + R.igv + '%', c.igv); }
    color(blue); tot(q.factura ? 'Total' : 'Total (sin IGV)', c.total, true); color(ink);
    if (c.adelanto != null) { color(soft); tot('Adelanto al empezar (' + (Math.round(c.adelantoP * 10) / 10) + '%)', c.adelanto); tot('Saldo al entregar', c.saldo); color(ink); }
    y += 2;

    // Lo que incluye
    const inc = c.lines.filter(l => l.tipo === 'material').map(l => l.cantTxt + ' · ' + l.nombre);
    ensure(12);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); txt('Incluye', M, y); y += 5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); color(soft);
    inc.forEach(s => { const sl = doc.splitTextToSize(clean('• ' + s), CW); ensure(sl.length * 4); doc.text(sl, M, y); y += sl.length * 4; });
    y += 3;

    if (q.notas) {
      ensure(14); color(ink); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); txt('Notas', M, y); y += 5;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); const nl = doc.splitTextToSize(clean(q.notas), CW); ensure(nl.length * 4.4); doc.text(nl, M, y); y += nl.length * 4.4 + 3;
    }
    if (empresa.pie) { ensure(10); doc.setFontSize(9); color(soft); txt(empresa.pie, W / 2, Math.max(y + 4, 297 - M), { align: 'center' }); }
    return doc;
  }

  root.SCPdf = { build, descripcion, clean };
})(window);
