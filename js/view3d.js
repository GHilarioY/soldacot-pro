/* SoldaCot Pro · vista 3D del techo terminado (three.js r149). */
(function (root) {
  'use strict';

  const COLORS = { galv: ['#b9c1c8', 0.9, 0.3], rojo: ['#9b3a2e', 0.35, 0.42], azul: ['#2e5784', 0.35, 0.42], verde: ['#3d6a4c', 0.35, 0.42] };

  class Viewer {
    constructor(el) {
      const T = root.THREE;
      if (!T) throw new Error('sin three');
      const r = new T.WebGLRenderer({ canvas: el, antialias: true, preserveDrawingBuffer: true });
      this.T = T; this.r = r; this.el = el; this.luz = 'dia'; this.autoRot = true;
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
      r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
      const scene = new T.Scene(); this.scene = scene;
      this.cam = new T.PerspectiveCamera(36, 1, 0.1, 300);

      // Cielo de fondo como entorno para los reflejos del metal
      const pm = new T.PMREMGenerator(r), env = new T.Scene();
      const sky = new T.SphereGeometry(50, 32, 16), cols = [], pos = sky.attributes.position;
      const top = new T.Color('#8fb7de'), hor = new T.Color('#f4f1ec'), bot = new T.Color('#6f6a60');
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) / 50;
        const c = y > 0 ? hor.clone().lerp(top, Math.min(1, y * 1.4)) : hor.clone().lerp(bot, Math.min(1, -y * 3));
        cols.push(c.r, c.g, c.b);
      }
      sky.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      env.add(new T.Mesh(sky, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
      const patch = new T.Mesh(new T.SphereGeometry(5, 16, 8), new T.MeshBasicMaterial({ color: new T.Color(8, 7.6, 7) }));
      patch.position.set(-22, 28, 18); env.add(patch);
      scene.environment = pm.fromScene(env, 0.03).texture; pm.dispose();
      env.traverse(o => { if (o.geometry) o.geometry.dispose(); });

      this.hemi = new T.HemisphereLight('#dfeaf5', '#7a705f', 0.35); scene.add(this.hemi);
      const sun = new T.DirectionalLight('#fff4e2', 1.8); this.sun = sun;
      sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
      const sc = sun.shadow.camera; sc.near = 1; sc.far = 60;
      scene.add(sun); scene.add(sun.target);
      const ground = new T.Mesh(new T.CircleGeometry(40, 64), new T.MeshStandardMaterial({ color: '#cbc4b5', roughness: 1 }));
      ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
      this.group = new T.Group(); scene.add(this.group);
      this.o = { yaw: 35 * Math.PI / 180, pitch: 0.42, dist: 10, zoom: 1 };
      this.target = new T.Vector3(0, 1.6, 0);
      this.reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
      this.applyLight();
      this.bind();
    }

    bind() {
      const el = this.el, ptrs = new Map(); let pinch = 0; this.idle = 0;
      const down = e => { el.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.drag = true; };
      const move = e => {
        if (!ptrs.has(e.pointerId)) return;
        const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (ptrs.size === 1) { this.o.yaw -= (e.clientX - prev.x) * 0.009; this.o.pitch = Math.min(1.35, Math.max(0.06, this.o.pitch + (e.clientY - prev.y) * 0.006)); }
        else { const a = [...ptrs.values()], d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); if (pinch) this.o.zoom = Math.min(2.2, Math.max(0.45, this.o.zoom * pinch / d)); pinch = d; }
        this.dirty = true;
      };
      const up = e => { ptrs.delete(e.pointerId); pinch = 0; if (!ptrs.size) { this.drag = false; this.idle = performance.now(); } };
      const wheel = e => { e.preventDefault(); this.o.zoom = Math.min(2.2, Math.max(0.45, this.o.zoom * (1 + e.deltaY * 0.001))); this.dirty = true; };
      this.ev = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, wheel };
      Object.keys(this.ev).forEach(k => el.addEventListener(k, this.ev[k], k === 'wheel' ? { passive: false } : undefined));
      const resize = () => { const w = el.clientWidth || 340, h = el.clientHeight || 320; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.dirty = true; };
      if (window.ResizeObserver) { this.ro = new ResizeObserver(resize); this.ro.observe(el); }
      resize();
      let last = performance.now();
      const loop = t => {
        this.raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (t - last) / 1000); last = t;
        if (this.autoRot && !this.reduce && !this.drag && t - this.idle > 1500) { this.o.yaw += dt * 0.35; this.dirty = true; }
        if (this.dirty) this.render();
      };
      this.raf = requestAnimationFrame(loop);
    }

    render() {
      this.dirty = false;
      const o = this.o, d = o.dist * o.zoom, tg = this.target;
      this.cam.position.set(tg.x + d * Math.sin(o.yaw) * Math.cos(o.pitch), tg.y + d * Math.sin(o.pitch), tg.z + d * Math.cos(o.yaw) * Math.cos(o.pitch));
      this.cam.lookAt(tg); this.r.render(this.scene, this.cam);
    }

    setView(v) {
      if (v === 'front') { this.o.yaw = 0; this.o.pitch = 0.25; }
      else if (v === 'side') { this.o.yaw = Math.PI / 2; this.o.pitch = 0.25; }
      else { this.o.yaw = 35 * Math.PI / 180; this.o.pitch = 0.42; }
      this.o.zoom = 1; this.dirty = true;
    }

    setLight(luz) { this.luz = luz; this.applyLight(); }

    applyLight() {
      const T = this.T, dia = this.luz === 'dia';
      this.sun.color.set(dia ? '#fff4e2' : '#ffb27a'); this.sun.intensity = dia ? 1.8 : 1.5;
      this.sun.position.set(dia ? -7 : -12, dia ? 14 : 4.5, dia ? 6 : 9);
      this.hemi.color.set(dia ? '#dfeaf5' : '#f2c9a8'); this.hemi.intensity = dia ? 0.35 : 0.25;
      const bg = new T.Color(dia ? '#dce6ef' : '#e9cdb6'); this.scene.background = bg; this.scene.fog = new T.Fog(bg, 30, 70);
      this.r.toneMappingExposure = dia ? 1.05 : 0.9; this.dirty = true;
    }

    build(s) {
      const T = this.T, g = this.group;
      g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } }); g.clear();
      const L = +s.largo, A = +s.ancho, v = +s.vuelo, p = (+s.pend) / 100, H = +s.alto > 1 ? +s.alto : 2.6, dos = s.tipo !== 'una';
      const sepC = s.sepCorreas || 0.9, sepV = s.sepVigas || 3;
      const S = z => dos ? H + (A / 2 - Math.abs(z)) * p : H + (A / 2 - z) * p;
      const xe = L / 2 + v, ze = A / 2 + v, largoT = L + 2 * v;
      const steel = s.pintura === 'acabado'
        ? new T.MeshStandardMaterial({ color: '#2b3540', metalness: 0.45, roughness: 0.32 })
        : new T.MeshStandardMaterial({ color: '#a39443', metalness: 0.15, roughness: 0.65 });
      const COL = COLORS[s.color] || COLORS.galv;
      const cover = new T.MeshStandardMaterial({ color: COL[0], metalness: COL[1], roughness: COL[2], side: T.DoubleSide });
      const add = (m, sh) => { m.castShadow = sh !== false; m.receiveShadow = true; g.add(m); return m; };
      const box = (w, h, d, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m); };
      const beam = (a, b, w, h, mat) => {
        const va = new T.Vector3(...a), vb = new T.Vector3(...b);
        const m = new T.Mesh(new T.BoxGeometry(w, h, va.distanceTo(vb)), mat);
        m.position.copy(va.clone().add(vb).multiplyScalar(0.5)); m.lookAt(vb); return add(m);
      };
      box(L + 1.6, 0.12, A + 1.6, new T.MeshStandardMaterial({ color: '#c3c6c6', roughness: 0.92 }), 0, 0.06, 0);
      const nV = Math.ceil(L / sepV) + 1, xs = n => Array.from({ length: n }, (_, i) => -L / 2 + (L * i) / (n - 1));
      const eaves = [-A / 2, A / 2];
      if (s.soporte === 'postes') {
        const n = Math.max(2, Math.ceil((+s.postes || 2) / 2));
        xs(n).forEach(x => eaves.forEach(z => {
          const topY = S(z) - 0.13;
          box(0.05, topY - 0.12, 0.1, steel, x, 0.12 + (topY - 0.12) / 2, z);
          box(0.22, 0.012, 0.22, steel, x, 0.126, z);
        }));
        eaves.forEach(z => beam([-L / 2, S(z) - 0.09, z], [L / 2, S(z) - 0.09, z], 0.04, 0.08, steel));
      } else {
        const conc = new T.MeshStandardMaterial({ color: '#cfcbc2', roughness: 0.95 });
        xs(nV).forEach(x => eaves.forEach(z => { const topY = S(z) - 0.13; box(0.25, topY - 0.12, 0.25, conc, x, 0.12 + (topY - 0.12) / 2, z); }));
        eaves.forEach(z => box(L + 0.25, 0.2, 0.25, conc, 0, S(z) - 0.23, z));
      }
      xs(nV).forEach(x => {
        if (dos) {
          [-1, 1].forEach(sg => beam([x, S(sg * ze) - 0.085, sg * ze], [x, S(0) - 0.085, 0], 0.04, 0.08, steel));
          beam([x, H - 0.09, -A / 2], [x, H - 0.09, A / 2], 0.04, 0.06, steel);
          [-1, 1].forEach(sg => beam([x, H - 0.09, sg * A / 4], [x, S(sg * A / 4) - 0.1, sg * A / 4 * 0.2], 0.03, 0.03, steel));
        } else beam([x, S(-ze) - 0.085, -ze], [x, S(ze) - 0.085, ze], 0.04, 0.08, steel);
      });
      const faldones = dos ? [[0, -ze], [0, ze]] : [[-ze, ze]];
      faldones.forEach(([z0, z1]) => {
        const run = Math.abs(z1 - z0), n = Math.ceil(run / sepC) + 1;
        for (let k = 0; k < n; k++) {
          const z = z0 + (z1 - z0) * (k / (n - 1)) * 0.97 + (z1 - z0) * 0.015;
          beam([-xe, S(z) - 0.033, z], [xe, S(z) - 0.033, z], 0.05, 0.025, steel);
        }
        const ond = s.cubierta === 'ondulada', pitch = ond ? 0.076 : 0.2, segPer = ond ? 8 : 20, seg = Math.ceil(largoT / pitch * segPer);
        const prof = x => {
          if (ond) return 0.009 * (1 + Math.sin(2 * Math.PI * x / pitch));
          const u = ((x % pitch) + pitch) % pitch, d = Math.abs(u - 0.1);
          return d < 0.02 ? 0.03 : d < 0.045 ? 0.03 * (0.045 - d) / 0.025 : 0;
        };
        const a0 = new T.Vector3(0, S(z0), z0), a1 = new T.Vector3(0, S(z1), z1), dir = a1.clone().sub(a0);
        const nrm = new T.Vector3(1, 0, 0).cross(dir).normalize(); if (nrm.y < 0) nrm.negate();
        const vtx = [], idx = [];
        for (let i = 0; i <= seg; i++) {
          const x = -xe + (largoT * i) / seg, h = prof(x + xe);
          [a0, a1].forEach(a => { const q = a.clone().add(nrm.clone().multiplyScalar(h)); vtx.push(x, q.y, q.z); });
        }
        for (let i = 0; i < seg; i++) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(vtx, 3)); geo.setIndex(idx); geo.computeVertexNormals();
        add(new T.Mesh(geo, cover));
      });
      if (dos) {
        const cap = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, largoT, 24, 1, true, 0, Math.PI), cover);
        cap.rotation.z = Math.PI / 2; cap.scale.set(0.35, 1, 1); cap.position.set(0, S(0) + 0.025, 0); add(cap);
      }
      if (s.canaleta === 'si') {
        const gm = new T.MeshStandardMaterial({ color: s.color === 'galv' ? '#c3cad0' : COL[0], metalness: 0.7, roughness: 0.35 });
        (dos ? [-1, 1] : [1]).forEach(sg => {
          const z = sg * (ze + 0.07), y = S(sg * ze) - 0.1;
          box(largoT, 0.006, 0.13, gm, 0, y - 0.05, z); box(largoT, 0.1, 0.006, gm, 0, y, z - 0.065); box(largoT, 0.1, 0.006, gm, 0, y, z + 0.065);
          const dp = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, y - 0.12, 16), gm); dp.position.set(xe - 0.15, (y - 0.12) / 2 + 0.12, z); add(dp);
        });
      }
      if (s.cotas) this.cotas(s, L, A, H, xe, ze);
      this.target = new T.Vector3(0, H * 0.62, 0);
      this.o.dist = Math.max(L + 2 * v, A + 2 * v, 4) * 1.35 + 3;
      const sc = this.sun.shadow.camera, ext = Math.max(L, A) / 2 + 3;
      sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.updateProjectionMatrix();
      this.dirty = true;
    }

    // Medidas escritas sobre el modelo: largo, ancho y, con postes, la altura del lado bajo
    cotas(s, L, A, H, xe, ze) {
      const T = this.T, g = this.group, sz = Math.max(xe, ze) * 2;
      const mat = new T.LineBasicMaterial({ color: '#1e2a36', depthTest: false, transparent: true, toneMapped: false });
      const seg = pts => { const l = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts.map(q => new T.Vector3(q[0], q[1], q[2]))), mat); l.renderOrder = 10; g.add(l); };
      const label = (txt, pos) => {
        const cv = document.createElement('canvas'), fs = 54, ctx = cv.getContext('2d');
        ctx.font = '600 ' + fs + 'px system-ui, -apple-system, Roboto, sans-serif';
        cv.width = Math.ceil(ctx.measureText(txt).width) + 40; cv.height = fs + 30;
        ctx.font = '600 ' + fs + 'px system-ui, -apple-system, Roboto, sans-serif';
        const w = cv.width, h = cv.height, r = 18;
        ctx.fillStyle = 'rgba(255,255,255,0.93)'; ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(w - r, 0); ctx.quadraticCurveTo(w, 0, w, r); ctx.lineTo(w, h - r); ctx.quadraticCurveTo(w, h, w - r, h);
        ctx.lineTo(r, h); ctx.quadraticCurveTo(0, h, 0, h - r); ctx.lineTo(0, r); ctx.quadraticCurveTo(0, 0, r, 0); ctx.fill();
        ctx.fillStyle = '#1e2a36'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 20, h / 2 + 2);
        const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
        const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }));
        const hh = 0.2 + sz * 0.028; sp.scale.set(hh * w / h, hh, 1); sp.position.set(pos[0], pos[1], pos[2]); sp.renderOrder = 11; g.add(sp);
      };
      const y = 0.15, tk = 0.14, zf = ze + 0.55, xr = xe + 0.55;
      seg([[-L / 2, y, zf], [L / 2, y, zf], [-L / 2, y, zf - tk], [-L / 2, y, zf + tk], [L / 2, y, zf - tk], [L / 2, y, zf + tk]]);
      label('Largo ' + L.toFixed(2) + ' m', [0, y + 0.05, zf + 0.42]);
      seg([[xr, y, -A / 2], [xr, y, A / 2], [xr - tk, y, -A / 2], [xr + tk, y, -A / 2], [xr - tk, y, A / 2], [xr + tk, y, A / 2]]);
      label('Ancho ' + A.toFixed(2) + ' m', [xr + 0.5, y + 0.05, 0]);
      if (+s.alto > 1) {
        const x = L / 2 + 0.4, z = A / 2;
        seg([[x, 0.12, z], [x, H, z], [x - tk, 0.12, z], [x + tk, 0.12, z], [x - tk, H, z], [x + tk, H, z]]);
        label('Poste ' + H.toFixed(2) + ' m', [x + 0.25, H * 0.5, z + 0.15]);
      }
    }

    // Imagen fija para la proforma: vista 3/4 sin girar
    snapshot() {
      const keep = { ...this.o };
      this.o.yaw = 35 * Math.PI / 180; this.o.pitch = 0.42; this.o.zoom = 1;
      this.render();
      const url = this.el.toDataURL('image/jpeg', 0.88);
      Object.assign(this.o, keep); this.dirty = true;
      return url;
    }

    dispose() {
      cancelAnimationFrame(this.raf);
      if (this.ro) this.ro.disconnect();
      Object.keys(this.ev || {}).forEach(k => this.el.removeEventListener(k, this.ev[k]));
      this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      this.r.dispose();
    }
  }

  root.SCViewer = Viewer;
})(window);
