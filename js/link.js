/* SoldaCot Pro · enlace de proforma para el cliente.
   Los datos viajan dentro del enlace (después del #), así que el navegador no los manda a ningún servidor
   y la nube del taller sigue cerrada. Solo va lo que ve el cliente: nada de costos internos. */
(function (root) {
  'use strict';
  const b64u = bytes => { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = t => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4)); return Uint8Array.from(s, ch => ch.charCodeAt(0)); };
  function encode(obj) { return 'p1.' + b64u(new TextEncoder().encode(JSON.stringify(obj))); }
  function decode(h) {
    const t = String(h || '').replace(/^#/, '');
    if (t.slice(0, 3) !== 'p1.') return null;
    try { return JSON.parse(new TextDecoder().decode(unb64u(t.slice(3)))); } catch (e) { return null; }
  }
  // Código corto al azar para el enlace (10 letras y números: imposible de adivinar)
  function id() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', b = new Uint8Array(10);
    crypto.getRandomValues(b); return Array.from(b, x => A[x % A.length]).join('');
  }
  root.SCLink = { encode, decode, id };
})(window);
