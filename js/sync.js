/* SoldaCot Pro · sincronización entre equipos con Firebase (opcional).
   Los datos se siguen guardando en el equipo, así la app funciona sin señal. Con una cuenta de Google permitida,
   cada cambio se copia a la nube y llega a los demás equipos del taller.
   - Ajustes, reglas, precios y numeración: talleres/{taller}/kv/{clave}
   - Cotizaciones: talleres/{taller}/quotes/{id}
   - Fotos (se bajan solo cuando se necesitan): talleres/{taller}/photos/{id}
   Si dos equipos cambian lo mismo, queda el cambio más reciente. Antes de la primera sincronización
   de cada equipo se guarda un respaldo local de sus datos. */
(function (root) {
  'use strict';
  const DB = root.SCDB, CFG = root.SC_FIREBASE, T = root.SC_TALLER || 'taller';
  const raw = { set: DB.set, saveQuote: DB.saveQuote, delQuote: DB.delQuote, savePhoto: DB.savePhoto, delPhoto: DB.delPhoto, clearAll: DB.clearAll };
  const KV = ['rules', 'prices', 'empresa'];
  const esKV = k => KV.indexOf(k) >= 0 || /^seq-\d{4}$/.test(k);
  const st = { estado: CFG ? 'cargando' : 'sinconfig', email: '', error: '', ultima: null };
  let F = null, fs = null, auth = null, meta = null, subs = [], denegado = '', sesion = 0;
  let onCambio = () => {}, onEstado = () => {};
  const timers = {};

  const vacio = () => ({ items: {}, init: {} });
  const metaP = DB.get('_sync').then(m => { meta = m && m.items ? m : vacio(); if (!meta.init) meta.init = {}; return meta; }).catch(() => { meta = vacio(); return meta; });
  let metaT = null;
  const guardarMeta = () => { clearTimeout(metaT); metaT = setTimeout(() => raw.set('_sync', meta).catch(() => {}), 400); };
  const listo = () => !!(fs && st.email && meta && meta.init[T] && st.estado !== 'denegado');
  const pendientes = () => meta ? Object.keys(meta.items).filter(k => !meta.items[k].up).length : 0;
  let estT = null;
  // Sesión verificada en este equipo: se guarda para abrir sin internet la próxima vez
  const CLAVE = 'sc-sesion';
  const sesionGuardada = () => { try { return localStorage.getItem(CLAVE) || ''; } catch (e) { return ''; } };
  const marcarSesion = () => { try {
    if (st.estado === 'ok' && st.email) localStorage.setItem(CLAVE, st.email);
    else if (st.estado === 'fuera' || st.estado === 'denegado') localStorage.removeItem(CLAVE);
  } catch (e) { /* sin almacenamiento */ } };
  const avisar = () => { marcarSesion(); clearTimeout(estT); estT = setTimeout(() => { try { onEstado(info()); } catch (e) { /* nada */ } }, 120); };
  const info = () => ({ estado: st.estado, email: st.email, error: st.error, ultima: st.ultima, pendientes: pendientes(), configurado: !!CFG, sesion: sesionGuardada() });
  const ref = (col, id) => F.doc(fs, 'talleres', T, col, id);
  const col = c => F.collection(fs, 'talleres', T, c);

  // ---------- cada cambio local queda marcado para subir ----------
  function marcar(path) {
    metaP.then(() => {
      if (!meta.init[T]) return; // este equipo aún no se sincronizó: todo se junta en la primera sincronización
      meta.items[path] = { t: Date.now(), up: false }; guardarMeta(); avisar();
      clearTimeout(timers[path]); timers[path] = setTimeout(() => subir(path), 1200);
    });
  }
  DB.set = (k, v) => raw.set(k, v).then(r => { if (esKV(k)) marcar('kv/' + k); return r; });
  DB.saveQuote = q => raw.saveQuote(q).then(r => { marcar('quotes/' + q.id); return r; });
  DB.delQuote = id => raw.delQuote(id).then(r => { marcar('quotes/' + id); return r; });
  DB.savePhoto = p => raw.savePhoto(p).then(r => { marcar('photos/' + p.id); return r; });
  DB.delPhoto = id => raw.delPhoto(id).then(r => { marcar('photos/' + id); return r; });
  // Borrar o restaurar en este equipo: queda como equipo nuevo y se vuelve a juntar con la nube al entrar.
  DB.clearAll = () => { parar(); return raw.clearAll().then(() => { meta = vacio(); return raw.set('_sync', meta); }); };

  // ---------- fotos: se suben livianas (una foto por documento, menos de 1 MB) ----------
  const aData = b => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = rej; f.readAsDataURL(b); });
  async function achicar(blob) {
    if (blob.size <= 650000 || !root.createImageBitmap) return blob;
    const img = await createImageBitmap(blob), k = Math.min(1, 1280 / Math.max(img.width, img.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return new Promise(r => cv.toBlob(b => r(b || blob), 'image/jpeg', 0.72));
  }

  async function subir(path) {
    if (!listo()) return;
    const item = meta.items[path]; if (!item || item.up) return;
    const t = item.t, i = path.indexOf('/'), c = path.slice(0, i), id = path.slice(i + 1);
    try {
      if (c === 'kv' && /^seq-/.test(id)) {
        const local = (await DB.get(id)) || 0;
        await F.runTransaction(fs, async tx => {
          const s = await tx.get(ref('kv', id)), r = s.exists() && !s.data().del ? JSON.parse(s.data().j) : 0;
          tx.set(ref('kv', id), { j: JSON.stringify(Math.max(local, r)), t, por: st.email });
        });
      } else {
        let data;
        if (c === 'kv') { const v = await DB.get(id); data = v === undefined ? { del: true } : { j: JSON.stringify(v) }; }
        else if (c === 'quotes') { const q = await DB.quote(id); data = q ? { j: JSON.stringify(q) } : { del: true }; }
        else if (c === 'photos') {
          const p = await DB.photo(id);
          if (p) {
            const d = await aData(await achicar(p.blob));
            data = d.length < 1000000 ? { j: JSON.stringify({ quote: p.quote, kind: p.kind, fecha: p.fecha }), d } : null;
          } else data = { del: true };
          if (!data) { meta.items[path].up = true; meta.items[path].grande = true; guardarMeta(); avisar(); return; }
        }
        data.t = t; data.por = st.email;
        await F.setDoc(ref(c, id), data);
      }
      if (meta.items[path] && meta.items[path].t === t) { meta.items[path].up = true; guardarMeta(); }
      st.ultima = new Date().toISOString(); avisar();
    } catch (e) { fallo(e); }
  }
  function subirPendientes() { Object.keys(meta.items).filter(k => !meta.items[k].up).forEach(k => subir(k)); }
  function fallo(e) {
    if (e && e.code === 'permission-denied') { denegado = st.email; st.estado = 'denegado'; st.error = st.email; parar(); avisar(); if (auth) F.signOut(auth).catch(() => {}); }
  }

  // ---------- primera sincronización de este equipo: junta lo local con la nube sin perder nada ----------
  const claveH = h => [h.fecha, h.precio, h.proveedor || '', h.estado || '', h.pres || ''].join('|');
  function juntarPrecios(L, R) {
    if (!R) return L; if (!L) return R;
    const out = R.map(r => {
      const l = L.find(x => x.id === r.id); if (!l) return r;
      const hist = (r.hist || []).slice(); (l.hist || []).forEach(h => { if (!hist.some(x => claveH(x) === claveH(h))) hist.push(h); });
      const pres = (r.pres || []).slice(); (l.pres || []).forEach(p => { if (!pres.some(x => x.n === p.n)) pres.push(p); });
      return Object.assign({}, l, r, { hist }, pres.length ? { pres } : {});
    });
    L.forEach(l => { if (!R.some(r => r.id === l.id)) out.push(l); });
    return out;
  }
  function juntarReglas(L, R) {
    if (!R) return L; if (!L) return R;
    const out = R.map(r => { const l = L.find(x => x.id === r.id); return l && l.origen === 'propio' && r.origen !== 'propio' ? l : r; });
    L.forEach(l => { if (!R.some(r => r.id === l.id)) out.push(l); });
    return out;
  }
  function juntarEmpresa(L, R) {
    if (!R) return L; if (!L) return R;
    const o = Object.assign({}, L); Object.keys(R).forEach(k => { if (R[k] !== '' && R[k] != null) o[k] = R[k]; }); return o;
  }
  async function primera() {
    const [kvS, qS] = await Promise.all([F.getDocsFromServer(col('kv')), F.getDocsFromServer(col('quotes'))]);
    const R = {}, RQ = {}; kvS.forEach(d => { R[d.id] = d.data(); }); qS.forEach(d => { RQ[d.id] = d.data(); });
    const val = d => d && !d.del ? JSON.parse(d.j) : undefined;
    // respaldo local de este equipo, por si acaso
    const L = {}; for (const k of KV) L[k] = await DB.get(k);
    const seqs = {}; for (let y = 2024; y <= new Date().getFullYear() + 1; y++) { const v = await DB.get('seq-' + y); if (v) seqs[y] = v; }
    const LQ = await DB.quotes();
    await raw.set('_respaldoAntesDeSincronizar', { fecha: new Date().toISOString(), kv: L, seqs, quotes: LQ });

    const now = Date.now(), sube = [], marca = (p, t, up) => { meta.items[p] = { t, up }; };
    const kvFinal = { rules: juntarReglas(L.rules, val(R.rules)), prices: juntarPrecios(L.prices, val(R.prices)), empresa: juntarEmpresa(L.empresa, val(R.empresa)) };
    Object.keys(R).forEach(k => { if (/^seq-\d{4}$/.test(k)) { const y = k.slice(4); seqs[y] = Math.max(seqs[y] || 0, val(R[k]) || 0); } });
    Object.keys(seqs).forEach(y => { kvFinal['seq-' + y] = seqs[y]; });
    for (const k of Object.keys(kvFinal)) {
      const v = kvFinal[k]; if (v === undefined) continue;
      await raw.set(k, v);
      if (JSON.stringify(v) !== JSON.stringify(val(R[k]))) { sube.push(['kv', k, { j: JSON.stringify(v) }]); marca('kv/' + k, now, true); }
      else marca('kv/' + k, R[k].t || now, true);
    }
    const ids = new Set(LQ.map(q => q.id).concat(Object.keys(RQ)));
    for (const id of ids) {
      const l = LQ.find(q => q.id === id), rd = RQ[id], r = val(rd);
      if (rd && rd.del) {
        if (l && Date.parse(l.editado || l.creado || 0) > (rd.t || 0)) { sube.push(['quotes', id, { j: JSON.stringify(l) }]); marca('quotes/' + id, now, true); }
        else { if (l) await raw.delQuote(id); marca('quotes/' + id, rd.t || now, true); }
      } else if (l && r) {
        if ((l.editado || '') > (r.editado || '')) { sube.push(['quotes', id, { j: JSON.stringify(l) }]); marca('quotes/' + id, now, true); }
        else { await raw.saveQuote(r); marca('quotes/' + id, rd.t || now, true); }
      } else if (l) { sube.push(['quotes', id, { j: JSON.stringify(l) }]); marca('quotes/' + id, now, true); }
      else { await raw.saveQuote(r); marca('quotes/' + id, rd.t || now, true); }
    }
    for (let i = 0; i < sube.length; i += 300) {
      const b = F.writeBatch(fs);
      sube.slice(i, i + 300).forEach(x => b.set(ref(x[0], x[1]), Object.assign(x[2], { t: now, por: st.email })));
      await b.commit();
    }
    // las fotos de este equipo suben de a una, sin apuro
    (await DB.allPhotos()).forEach(p => marca('photos/' + p.id, now, false));
    meta.init[T] = true; await raw.set('_sync', meta);
    st.ultima = new Date().toISOString();
  }

  // ---------- cambios que llegan de otros equipos ----------
  function escuchar() {
    parar();
    ['kv', 'quotes'].forEach(c => {
      subs.push(F.onSnapshot(col(c), snap => {
        const tareas = [], rutas = [];
        snap.docChanges().forEach(ch => {
          if (ch.type === 'removed' || ch.doc.metadata.hasPendingWrites) return;
          const d = ch.doc.data(), id = ch.doc.id, path = c + '/' + id, it = meta.items[path];
          if (it && it.t >= (d.t || 0)) return;
          if (c === 'kv' && !esKV(id)) return;
          rutas.push(path); meta.items[path] = { t: d.t || Date.now(), up: true };
          if (c === 'kv') {
            if (d.del) return;
            const v = JSON.parse(d.j);
            tareas.push(/^seq-/.test(id) ? DB.get(id).then(l => raw.set(id, Math.max(l || 0, v))) : raw.set(id, v));
          } else tareas.push(d.del ? raw.delQuote(id) : raw.saveQuote(JSON.parse(d.j)));
        });
        if (!rutas.length) return;
        guardarMeta();
        Promise.all(tareas).then(() => { st.ultima = new Date().toISOString(); avisar(); try { onCambio(rutas); } catch (e) { /* nada */ } });
      }, fallo));
    });
  }
  function parar() { subs.forEach(u => { try { u(); } catch (e) { /* nada */ } }); subs = []; }

  async function alEntrar(u) {
    const mia = ++sesion;
    st.email = u.email || ''; st.error = '';
    if (denegado && denegado === st.email) return;
    st.estado = 'sincronizando'; avisar();
    await metaP;
    try {
      if (!meta.init[T]) {
        if (!navigator.onLine) { st.estado = 'sinred'; avisar(); return; }
        await primera();
        if (mia !== sesion) return;
        try { onCambio(['todo']); } catch (e) { /* nada */ }
      }
      st.estado = 'ok'; avisar();
      escuchar(); subirPendientes();
    } catch (e) {
      if (e && e.code === 'permission-denied') fallo(e);
      else { st.estado = navigator.onLine ? 'error' : 'sinred'; st.error = (e && (e.code || e.message)) || ''; avisar(); }
    }
  }

  // ---------- arranque ----------
  let sdkP = null;
  function sdk() {
    if (sdkP) return sdkP;
    sdkP = new Promise((res, rej) => {
      if (root.SCFirebase) return res(root.SCFirebase);
      const s = document.createElement('script'); s.src = 'js/vendor/firebase-11.10.0.js';
      s.onload = () => res(root.SCFirebase); s.onerror = () => { sdkP = null; rej(new Error('sin conexión')); };
      document.head.appendChild(s);
    });
    return sdkP;
  }
  let conP = null;
  function conectar(cb) {
    onCambio = cb.cambio || onCambio; onEstado = cb.estado || onEstado;
    if (!conP) conP = iniciar();
    return conP;
  }
  async function iniciar() {
    if (!CFG) { st.estado = 'sinconfig'; avisar(); return; }
    try {
      F = await sdk();
      const app = F.initializeApp(CFG);
      auth = F.getAuth(app);
      try { fs = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
      catch (e) { fs = F.initializeFirestore(app, {}); }
      F.onAuthStateChanged(auth, u => {
        if (u) alEntrar(u);
        else { sesion++; parar(); st.email = ''; if (st.estado !== 'denegado') st.estado = 'fuera'; avisar(); }
      });
    } catch (e) { conP = null; st.estado = 'sinred'; st.error = e && e.message || ''; avisar(); return; }
    root.addEventListener('online', () => { if (auth && auth.currentUser && st.estado !== 'ok') alEntrar(auth.currentUser); else if (listo()) subirPendientes(); });
  }
  // Se entra con la ventana de Google (popup). El ingreso por redirección no funciona en este sitio:
  // el navegador separa el almacenamiento de github.io y de firebaseapp.com y se pierde el estado.
  async function entrar() {
    if (!CFG) return;
    if (!auth) {
      // la primera vez la librería aún carga: se espera y se pide tocar de nuevo (el navegador bloquea la ventana si no viene del toque)
      await conectar({});
      if (!auth) return;
      st.error = 'listo-de-nuevo'; avisar(); return;
    }
    denegado = ''; st.error = '';
    if (st.estado === 'denegado') st.estado = 'fuera';
    const p = new F.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    try { await F.signInWithPopup(auth, p); }
    catch (e) {
      const c = (e && e.code) || 'error';
      if (c !== 'auth/popup-closed-by-user' && c !== 'auth/cancelled-popup-request') { st.error = c; avisar(); }
    }
  }
  async function salir() { if (auth) await F.signOut(auth); denegado = ''; st.estado = 'fuera'; avisar(); }
  // Después de borrar o restaurar en este equipo: se vuelve a juntar con la nube.
  function arrancar() { if (auth && auth.currentUser) alEntrar(auth.currentUser); }
  // Foto que se tomó en otro equipo: se baja solo cuando se va a mostrar.
  async function foto(id) {
    if (!listo()) return null;
    try {
      const s = await F.getDoc(ref('photos', id)); if (!s.exists() || s.data().del) return null;
      const d = s.data(), m = JSON.parse(d.j), blob = await (await fetch(d.d)).blob();
      const p = { id, quote: m.quote, kind: m.kind, fecha: m.fecha, blob };
      await raw.savePhoto(p); meta.items['photos/' + id] = { t: d.t, up: true }; guardarMeta();
      return p;
    } catch (e) { return null; }
  }
  // Número de cotización sin repetir entre equipos (sin señal, cada equipo sigue su propia cuenta).
  async function codigo(y, local) {
    if (!listo() || !navigator.onLine) return null;
    try {
      return await F.runTransaction(fs, async tx => {
        const r = ref('kv', 'seq-' + y), s = await tx.get(r), n = Math.max(local || 0, s.exists() && !s.data().del ? JSON.parse(s.data().j) : 0) + 1;
        tx.set(r, { j: JSON.stringify(n), t: Date.now(), por: st.email });
        return n;
      });
    } catch (e) { return null; }
  }
  // Enlace corto para el cliente: lo que ve en la proforma, en enlaces/{id}. Cualquiera con el enlace lo abre,
  // pero nadie puede listar los enlaces ni ver los datos del taller. Sin señal o sin sesión devuelve false.
  async function publicar(id, obj) {
    if (!listo() || !navigator.onLine) return false;
    const plazo = new Promise(r => setTimeout(() => r(false), 9000));
    const subida = F.setDoc(F.doc(fs, 'enlaces', id), { j: JSON.stringify(obj), t: Date.now(), por: st.email, taller: T }).then(() => true, () => false);
    return Promise.race([subida, plazo]);
  }
  // Al borrar la cotización, su enlace deja de mostrar la proforma.
  async function retirar(id) {
    if (!listo() || !id) return;
    try { await F.setDoc(F.doc(fs, 'enlaces', id), { j: '', del: true, t: Date.now(), por: st.email, taller: T }); } catch (e) { /* nada */ }
  }
  root.SCSync = { conectar, entrar, salir, arrancar, foto, codigo, info, publicar, retirar, _juntar: { juntarPrecios, juntarReglas, juntarEmpresa } };
})(window);
