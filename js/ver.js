/* SoldaCot Pro · página que ve el cliente: su techo en 3D y el monto de la proforma. */
(function () {
  'use strict';
  const app = document.getElementById('ver');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (x, lo, hi, def) => { const n = +x; return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
  const money = n => 'S/ ' + (+n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const one = (v, ok, def) => ok.includes(v) ? v : def;
  const fecha = f => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || ''); return m ? +m[3] + ' de ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'][+m[2] - 1] + ' de ' + m[1] : ''; };
  let viewer = null;

  function escena(s) {
    s = s || {};
    return {
      largo: num(s.largo, 0.5, 60, 6), ancho: num(s.ancho, 0.5, 40, 4), vuelo: num(s.vuelo, 0, 2, 0.3), pend: num(s.pend, 0, 100, 20),
      tipo: one(s.tipo, ['una', 'dos', 'tir'], 'dos'), soporte: one(s.soporte, ['postes', 'columnas'], 'postes'), postes: num(s.postes, 2, 40, 4),
      cubierta: one(s.cubierta, ['ondulada', 'tr5'], 'ondulada'), color: one(s.color, ['galv', 'rojo', 'azul', 'verde'], 'galv'),
      pintura: one(s.pintura, ['normal', 'acabado'], 'normal'), canaleta: one(s.canaleta, ['si', 'no'], 'no'),
      alto: s.alto == null ? null : num(s.alto, 1.5, 8, 2.8), sepCorreas: num(s.sepCorreas, 0.4, 3, 0.9), sepVigas: num(s.sepVigas, 1, 8, 3), cotas: true
    };
  }

  function pintar(p) {
    const e = p.e || {}, sc = escena(p.s), ig = +p.ig > 0, ref = !!p.r;
    document.title = 'Proforma ' + (p.k || '') + ' · ' + (e.n || 'Vista 3D');
    const fila = (n, m, cls) => '<div class="between' + (cls ? ' ' + cls : '') + '"><span>' + n + '</span><span class="money">' + money(m) + '</span></div>';
    const tel = String(e.t || '').replace(/\D/g, '');
    const wa = tel.length === 9 && tel[0] === '9' ? '51' + tel : (tel.length >= 11 ? tel : '');
    app.innerHTML =
      '<header><div><div class="emp">' + esc(e.n || 'Proforma') + '</div>' + (e.d ? '<div class="sub">' + esc(e.d) + '</div>' : '') + '</div>' +
      '<div class="cod"><span class="sub">Proforma</span><b>' + esc(p.k || '') + '</b>' + (fecha(p.f) ? '<span class="sub">' + esc(fecha(p.f)) + '</span>' : '') + '</div></header>' +
      '<div class="v3"><canvas id="v3c" aria-label="Vista 3D del techo"></canvas><span class="hint" id="hint">Arrastra para girar · pellizca para acercar</span></div>' +
      '<div id="nogl"></div>' +
      '<div class="ctl" role="group" aria-label="Controles de la vista">' +
        '<button class="pill on" data-v="iso">3/4</button><button class="pill" data-v="front">Frente</button><button class="pill" data-v="side">Lado</button>' +
        '<button class="pill" data-luz="1">Luz de tarde</button><button class="pill on" data-cotas="1">Medidas</button><button class="pill on" data-giro="1">Girar solo</button></div>' +
      '<div class="ref">Vista 3D referencial con las medidas de esta proforma.</div>' +
      '<div class="grid"><div class="card"><h2>El trabajo</h2>' +
        ((p.cl || p.lu) ? '<p class="muted" style="margin:0 0 8px">' + [p.cl ? 'Para ' + esc(p.cl) : '', p.lu ? esc(p.lu) : ''].filter(Boolean).join(' · ') + '</p>' : '') +
        '<p style="margin:0">' + esc(p.d || '') + '</p>' +
        (p.n ? '<h2 style="margin-top:16px">Notas</h2><p class="notas" style="margin:0">' + esc(p.n) + '</p>' : '') + '</div>' +
      '<div class="card"><h2>' + (p.al === 'mano' ? 'Solo mano de obra' : 'A todo costo') + '</h2>' +
        (ig ? fila('Subtotal', p.st) + fila('IGV ' + (+p.ig) + '%', p.iv) : '') +
        '<div class="between tot"><b>' + (ig ? 'Total' : 'Total sin IGV') + '</b><span class="big money">' + money(p.m) + '</span></div>' +
        (p.ad != null ? '<p class="muted" style="margin:6px 0 0">Adelanto ' + (p.ap != null ? '(' + esc(p.ap) + '%) ' : '') + money(p.ad) + ' al empezar y saldo ' + money(p.sa) + ' al entregar.</p>' : '') +
        (p.va ? '<p class="muted" style="margin:4px 0 0">Válida por ' + esc(p.va) + ' días.</p>' : '') +
        (p.al === 'mano' ? '<p class="muted" style="margin:4px 0 0">Los materiales los compra el cliente.</p>' : '') +
        (ref ? '<div class="warn">Monto referencial: hay datos por confirmar.</div>' : '') + '</div></div>' +
      '<footer>' + esc(e.n || '') + (wa ? ' · <a href="https://wa.me/' + wa + '" rel="noopener">Escribir por WhatsApp</a>' : '') + '</footer>';

    const el = document.getElementById('v3c');
    try { viewer = new window.SCViewer(el); viewer.build(sc); }
    catch (err) {
      el.parentNode.style.display = 'none'; document.querySelector('.ctl').style.display = 'none'; document.querySelector('.ref').style.display = 'none';
      document.getElementById('nogl').innerHTML = '<div class="warn" style="margin:0 0 12px">Este equipo no pudo abrir la vista 3D. La proforma está completa abajo.</div>';
      return;
    }
    document.querySelector('.ctl').addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b || !viewer) return;
      if (b.dataset.v) { viewer.setView(b.dataset.v); document.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x === b)); }
      if (b.dataset.luz) { const t = !b.classList.contains('on'); b.classList.toggle('on', t); viewer.setLight(t ? 'tarde' : 'dia'); }
      if (b.dataset.cotas) { sc.cotas = !b.classList.contains('on'); b.classList.toggle('on', sc.cotas); viewer.build(sc); }
      if (b.dataset.giro) { viewer.autoRot = !b.classList.contains('on'); b.classList.toggle('on', viewer.autoRot); }
    });
  }

  // Enlace corto (#c=código): la proforma se lee de la nube del taller, solo ese documento.
  async function deLaNube(id) {
    const C = window.SC_FIREBASE; if (!C || !/^[A-Za-z0-9]{6,24}$/.test(id)) return null;
    const url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(C.projectId) + '/databases/(default)/documents/enlaces/' + id + '?key=' + encodeURIComponent(C.apiKey);
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(url, { cache: 'no-store' });
        if (r.status === 404 || r.status === 403) return null;
        if (r.ok) { const d = await r.json(), f = d.fields || {}; const j = f.j && f.j.stringValue; return j ? JSON.parse(j) : null; }
      } catch (e) { /* sin señal: se intenta de nuevo */ }
      await new Promise(res => setTimeout(res, 1500));
    }
    return undefined;
  }
  let vuelta = 0;
  async function iniciar() {
    const mia = ++vuelta;
    if (viewer) { try { viewer.dispose(); } catch (e) { /* nada */ } viewer = null; }
    const h = location.hash.replace(/^#/, '');
    let p;
    if (h.slice(0, 2) === 'c=') {
      p = await deLaNube(h.slice(2));
      if (mia !== vuelta) return;
      if (p === undefined) { app.innerHTML = '<p class="vacio">No se pudo cargar la proforma. Revisa tu conexión a internet y vuelve a abrir el enlace.</p>'; return; }
      if (!p) { app.innerHTML = '<p class="vacio">Esta proforma ya no está disponible. Pide que te la envíen de nuevo.</p>'; return; }
    } else p = window.SCLink.decode(h);
    if (!p) { app.innerHTML = '<p class="vacio">Este enlace está incompleto. Pide que te lo envíen de nuevo.</p>'; return; }
    pintar(p);
  }
  window.addEventListener('hashchange', iniciar);
  iniciar();
})();
