/* SoldaCot Pro · almacenamiento en el propio celular (IndexedDB). Nada sale del equipo. */
(function (root) {
  'use strict';
  const NAME = 'soldacot-pro', VER = 1;
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(NAME, VER);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('quotes')) db.createObjectStore('quotes', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos', { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }

  function tx(store, mode, fn) {
    return open().then(db => new Promise((res, rej) => {
      const t = db.transaction(store, mode), s = t.objectStore(store);
      let out;
      const r = fn(s);
      if (r) r.onsuccess = () => { out = r.result; };
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    }));
  }

  const DB = {
    get: (k) => tx('kv', 'readonly', s => s.get(k)),
    set: (k, v) => tx('kv', 'readwrite', s => s.put(v, k)),
    quotes: () => tx('quotes', 'readonly', s => s.getAll()).then(a => (a || []).sort((x, y) => (y.creado || '').localeCompare(x.creado || ''))),
    quote: (id) => tx('quotes', 'readonly', s => s.get(id)),
    saveQuote: (q) => tx('quotes', 'readwrite', s => s.put(q)),
    delQuote: (id) => tx('quotes', 'readwrite', s => s.delete(id)),
    photo: (id) => tx('photos', 'readonly', s => s.get(id)),
    savePhoto: (p) => tx('photos', 'readwrite', s => s.put(p)),
    delPhoto: (id) => tx('photos', 'readwrite', s => s.delete(id)),
    allPhotos: () => tx('photos', 'readonly', s => s.getAll()),
    clearAll: () => open().then(db => Promise.all(['kv', 'quotes', 'photos'].map(n => new Promise((res, rej) => {
      const t = db.transaction(n, 'readwrite'); t.objectStore(n).clear(); t.oncomplete = res; t.onerror = () => rej(t.error);
    }))))
  };
  root.SCDB = DB;
})(window);
