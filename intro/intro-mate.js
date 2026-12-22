/* Intro del hero: el termo ceba el mate, la cámara sube, mira desde arriba,
   acelera hacia el agua y al entrar se abre la página.
   Todo es código (Three.js): no usa fotos, videos ni modelos.

   Para verla de nuevo: agregá ?intro=1 a la dirección. */
(function () {
  'use strict';

  /* ---------- Lo que más vas a querer tocar ---------- */
  var AJUSTES = {
    velocidad: 1,            // 1 = normal, 1.3 = más rápida, 0.8 = más lenta
    subeDesde: 1.25,         // segundo en que la cámara empieza a subir
    subeHasta: 4.0,          // segundo en que ya mira desde arriba
    zoomDesde: 3.7,          // segundo en que empieza a acercarse
    zoomHasta: 5.5,          // segundo en que entra al agua
    abrir: 1.15,             // cuánto tarda en abrirse la página
    cuero: '#5a3019',        // cuero del mate
    cueroTermo: '#4a2c1a',   // funda del termo
    fondo: '#0c0b09'
  };

  var T = window.THREE, raiz = document.documentElement;
  var fin = window.__finIntro || function () {};
  if (!T) return fin();

  /* ---------- Utilidades ---------- */
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var tramo = function (t, a, b) { return clamp((t - a) / (b - a), 0, 1); };
  var suave = function (p) { return p * p * p * (p * (p * 6 - 15) + 10); };
  var mix = function (a, b, p) { return a + (b - a) * p; };
  var semilla = 7;
  var azar = function () { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  var entre = function (a, b) { return a + (b - a) * azar(); };
  var v3 = function (x, y, z) { return new T.Vector3(x, y, z); };

  var chico = Math.min(innerWidth, innerHeight) < 600;

  /* ---------- Capa, canvas y botón ---------- */
  var capa = document.createElement('div');
  capa.id = 'intro-mate';
  var lienzo = document.createElement('canvas');
  lienzo.setAttribute('aria-hidden', 'true');
  var saltar = document.createElement('button');
  saltar.type = 'button'; saltar.textContent = 'Saltar';
  capa.appendChild(lienzo); capa.appendChild(saltar);

  var renderer;
  try { renderer = new T.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return fin(); }
  document.body.appendChild(capa);
  var dpr = Math.min(window.devicePixelRatio || 1, chico ? 1.75 : 1.5);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.setClearColor(AJUSTES.fondo, 1);

  var escena = new T.Scene();
  var camara = new T.PerspectiveCamera(30, 1, 0.02, 60);

  /* ---------- Reflejos: un estudio oscuro con paneles de luz ---------- */
  (function () {
    var s = new T.Scene();
    s.add(new T.Mesh(new T.SphereGeometry(20, 16, 12), new T.MeshBasicMaterial({ color: 0x0d0a08, side: T.BackSide })));
    var panel = function (color, f, w, h, x, y, z) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(f), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    panel('#ffe2bd', 9, 3, 11, -9, 4, 5);
    panel('#ffb46b', 6, 2.2, 10, 10, 3, -3);
    panel('#fff1dd', 5, 9, 4, 1, 11, 2);
    panel('#c98a4e', 1.6, 14, 3, 0, -2, 12);
    var g = new T.PMREMGenerator(renderer);
    escena.environment = g.fromScene(s, 0.02).texture;
    escena.environmentIntensity = 0.75;
    g.dispose();
  })();

  var foco = new T.SpotLight('#ffe4c2', 420, 30, 0.42, 0.7, 2);
  foco.position.set(-5, 9.5, 6); foco.target.position.set(0.2, 1.6, 0);
  foco.castShadow = true;
  foco.shadow.mapSize.set(chico ? 1024 : 2048, chico ? 1024 : 2048);
  foco.shadow.camera.near = 5; foco.shadow.camera.far = 20;
  foco.shadow.bias = -0.0006; foco.shadow.normalBias = 0.015; foco.shadow.radius = 5;
  escena.add(foco, foco.target);
  var contra = new T.SpotLight('#ffb878', 190, 30, 0.6, 1, 2);
  contra.position.set(4.5, 6.5, -7.5); contra.target.position.set(0, 2.2, 0);
  escena.add(contra, contra.target);
  escena.add(new T.HemisphereLight('#ffe9cf', '#20130a', 0.28));

  /* ---------- Texturas dibujadas por código ---------- */
  var textura = function (w, h, dibujar, rx, ry, color) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    dibujar(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 8;
    if (color) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  // Grano del cuero: celdas irregulares que se repiten sin costura
  var grano = function (rx, ry) {
    return textura(256, 256, function (g, w, h) {
      var n = 26, pts = [], im = g.createImageData(w, h), d = im.data, i, j, x, y;
      for (i = 0; i < n * n; i++) pts.push([azar(), azar()]);
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        var u = x / w * n, v = y / h * n, cu = u | 0, cv = v | 0, a = 9, b = 9;
        for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) {
          var p = pts[((cv + j + n) % n) * n + (cu + i + n) % n], dx = cu + i + p[0] - u, dy = cv + j + p[1] - v, q = dx * dx + dy * dy;
          if (q < a) { b = a; a = q; } else if (q < b) b = q;
        }
        var k = clamp((Math.sqrt(b) - Math.sqrt(a)) * 2.6, 0, 1) * 200 + 40, o = (y * w + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = k; d[o + 3] = 255;
      }
      g.putImageData(im, 0, 0);
    }, rx, ry);
  };
  // Virola: guarda pampa, rombos escalonados
  var guarda = function (color) {
    return textura(2048, 160, function (g, w, h) {
      g.fillStyle = color ? '#efe6d6' : '#fff'; g.fillRect(0, 0, w, h);
      var oscuro = color ? '#33291d' : '#222', n = 16, paso = w / n, p = 8, k, i;
      var rombo = function (cx, r, col) {
        g.fillStyle = col;
        for (i = -r; i <= r; i++) { var a = (r - Math.abs(i) + 1) * p * 1.5; g.fillRect(cx - a, h / 2 + i * p - p / 2, a * 2, p); }
      };
      g.fillStyle = oscuro; g.fillRect(0, 10, w, 5); g.fillRect(0, h - 15, w, 5);
      for (k = 0; k < n; k++) {
        var c = (k + 0.5) * paso;
        rombo(c, 5, oscuro); rombo(c, 3, color ? '#efe6d6' : '#fff'); rombo(c, 1, oscuro);
        g.fillStyle = oscuro;
        [[0, 28], [0, h - 36]].forEach(function (q) { g.fillRect(k * paso - 18, q[1], 36, 8); g.fillRect(k * paso - 9, q[1] + (q[1] < 80 ? 8 : -8), 18, 8); });
      }
    }, 1, 1, color);
  };
  var madera = textura(1024, 1024, function (g, w, h) {
    g.fillStyle = '#2a1a10'; g.fillRect(0, 0, w, h);
    var tablas = 5, a = h / tablas, i, k;
    for (k = 0; k < tablas; k++) {
      g.save(); g.beginPath(); g.rect(0, k * a, w, a); g.clip();
      g.fillStyle = 'rgba(' + (k % 2 ? '70,42,22' : '20,11,6') + ',.3)'; g.fillRect(0, k * a, w, a);
      for (i = 0; i < 90; i++) {
        var y = k * a + azar() * a, am = entre(1, 7), f = 1 + (azar() * 2 | 0), fa = azar() * 6.28;
        g.strokeStyle = azar() < 0.6 ? 'rgba(8,4,2,' + entre(0.08, 0.35) + ')' : 'rgba(130,82,44,' + entre(0.04, 0.16) + ')';
        g.lineWidth = entre(0.6, 2.6); g.beginPath();
        for (var x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / w * 6.2832 * f + fa) * am);
        g.stroke();
      }
      g.restore(); g.fillStyle = '#080402'; g.fillRect(0, k * a - 2, w, 4);
    }
  }, 2.2, 2.2, true);

  /* ---------- Materiales ---------- */
  var alpaca = new T.MeshStandardMaterial({ color: '#e9dfcf', metalness: 1, roughness: 0.2 });
  var bronce = new T.MeshStandardMaterial({ color: '#d9a65c', metalness: 1, roughness: 0.24 });
  var acero = new T.MeshStandardMaterial({ color: '#cfcac3', metalness: 1, roughness: 0.27 });
  var goma = new T.MeshStandardMaterial({ color: '#15110e', roughness: 0.5 });
  var cuero = function (c, rx, ry) { return new T.MeshPhysicalMaterial({ color: c, roughness: 0.5, bumpMap: grano(rx, ry), bumpScale: 1.1, clearcoat: 0.35, clearcoatRoughness: 0.38 }); };
  var hilo = new T.MeshStandardMaterial({ color: '#d9bd92', roughness: 0.8 });

  var malla = function (geo, mat, padre, sinSombra) {
    var m = new T.Mesh(geo, mat); m.castShadow = !sinSombra; m.receiveShadow = true; padre.add(m); return m;
  };
  var torno = function (pts, seg) { return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg || 96); };
  // Puntadas: cápsulas chiquitas alrededor de un círculo
  var puntadas = function (radio, y, n, padre) {
    var m = new T.InstancedMesh(new T.CapsuleGeometry(0.011, 0.055, 3, 6), hilo, n), M = new T.Matrix4();
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.2832;
      M.compose(v3(Math.cos(a) * radio, y, Math.sin(a) * radio), new T.Quaternion().setFromEuler(new T.Euler(0, -a, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(1.25, 0, 0))), v3(1, 1, 1));
      m.setMatrixAt(i, M);
    }
    padre.add(m);
  };

  /* ---------- Mesa ---------- */
  var mesa = malla(new T.CircleGeometry(16, 48), new T.MeshStandardMaterial({ map: madera, roughness: 0.78, bumpMap: madera, bumpScale: 0.6 }), escena, true);
  mesa.rotation.x = -Math.PI / 2;

  /* ---------- Mate ---------- */
  var AGUA_Y = 1.75, CAE = v3(-0.14, AGUA_Y, 0.1);
  var mate = new T.Group(); escena.add(mate);
  (function () {
    var pts = [], i, a;
    for (i = 0; i <= 26; i++) { a = mix(-1.35, 0.76, i / 26); pts.push([Math.cos(a) * 1.13, 0.98 + Math.sin(a) * 0.96]); }
    malla(torno(pts), cuero(AJUSTES.cuero, 7, 3), mate);
    // Base con cuatro patas
    var piel = cuero(AJUSTES.cuero, 1, 1);
    malla(torno([[0, 0.02], [0.8, 0.02], [0.86, 0.06], [0.88, 0.14], [0.86, 0.24], [0.84, 0.36], [0.78, 0.4]], 64), piel, mate);
    for (i = 0; i < 4; i++) {
      var g = new T.Group(); g.rotation.y = i * Math.PI / 2 + 0.6; mate.add(g);
      var c = new T.CatmullRomCurve3([v3(0.98, 0.05, 0), v3(1.03, 0.16, 0), v3(1.1, 0.48, 0), v3(1.15, 0.86, 0)]);
      var p = malla(new T.TubeGeometry(c, 20, 0.1, 12), piel, g);
      p.scale.z = 1.25;
      var punta = malla(new T.SphereGeometry(0.1, 16, 12), piel, g); punta.position.set(1.15, 0.86, 0); punta.scale.z = 1.25;
      var pie = malla(new T.SphereGeometry(0.15, 16, 12), piel, g); pie.position.set(0.98, 0.07, 0); pie.scale.set(1.15, 0.5, 1.1);
    }
    // Virola
    var banda = new T.MeshStandardMaterial({ map: guarda(true), bumpMap: guarda(false), bumpScale: 2.5, metalness: 1, roughness: 0.27 });
    malla(new T.CylinderGeometry(0.985, 0.94, 0.36, 128, 1, true), banda, mate).position.y = 1.8;
    [[0.945, 1.62], [0.99, 1.975]].forEach(function (q) { var t = malla(new T.TorusGeometry(q[0], 0.022, 10, 128), alpaca, mate); t.rotation.x = Math.PI / 2; t.position.y = q[1]; });
    malla(torno([[0.985, 1.97], [1.05, 1.985], [1.075, 2.01], [1.065, 2.04], [1.02, 2.055], [0.86, 2.05], [0.815, 2.035], [0.79, 2.0], [0.785, 1.88]], 128), alpaca, mate);
    // Interior de calabaza
    malla(torno([[0.785, 1.9], [0.8, 1.72], [0.85, 1.5]], 80), new T.MeshStandardMaterial({ color: '#5a3b1e', roughness: 0.9, side: T.DoubleSide }), mate, true);
  })();

  /* ---------- Yerba: la montañita a la derecha, el agua a la izquierda ---------- */
  var ruido = function (x, z) { return Math.sin(x * 9.1 + z * 4.3) * 0.5 + Math.sin(x * -5.7 + z * 11.9 + 1.3) * 0.5; };
  var alto = function (x, z) {
    var s = clamp((x * 0.94 - z * 0.3 + 0.07 * ruido(x, z) + 0.02) / 0.5, 0, 1); s = s * s * (3 - 2 * s);
    var borde = clamp((0.8 - Math.hypot(x, z)) / 0.2, 0, 1);
    return 1.67 + s * (0.14 + 0.27 * borde) + 0.018 * ruido(x * 2.1, z * 2.3);
  };
  (function () {
    var g = new T.CircleGeometry(0.8, 72, 0, 6.2832), i;
    g = new T.PlaneGeometry(1.6, 1.6, 60, 60); g.rotateX(-Math.PI / 2);
    var p = g.attributes.position;
    for (i = 0; i < p.count; i++) {
      var x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
      if (r > 0.79) { x *= 0.79 / r; z *= 0.79 / r; }
      p.setXYZ(i, x, alto(x, z) - 0.02, z);
    }
    g.computeVertexNormals();
    malla(g, new T.MeshStandardMaterial({ color: '#23260b', roughness: 1 }), mate, true);

    // Hojitas: cuadriláteros irregulares doblados al medio
    var h = new T.BufferGeometry();
    h.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, -0.1, -0.2, 0.22, -0.55, 0.15, 0.1, 0.5, 1, 0.05, 0.05]), 3));
    h.setIndex([0, 2, 1, 1, 2, 3]); h.computeVertexNormals();
    var n = chico ? 3800 : 6500, col = new T.Color();
    var hojas = new T.InstancedMesh(h, new T.MeshStandardMaterial({ roughness: 0.82, side: T.DoubleSide }), n);
    var M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), k = 0;
    while (k < n) {
      var a = azar() * 6.2832, rr = Math.sqrt(azar()) * 0.775, X = Math.cos(a) * rr, Z = Math.sin(a) * rr, Y = alto(X, Z);
      var flota = Y < AGUA_Y + 0.012;
      if (flota && (azar() > 0.022 || Math.hypot(X - CAE.x, Z - CAE.z) < 0.24)) continue;
      var t = entre(0.012, 0.034) * (azar() < 0.1 ? 1.5 : 1);
      if (flota) { Y = AGUA_Y + 0.004; t *= 0.7; E.set(entre(-0.1, 0.1), azar() * 6.28, entre(-0.1, 0.1)); }
      else { Y += entre(-0.012, 0.022); E.set(entre(-0.75, 0.75), azar() * 6.28, entre(-0.75, 0.75)); }
      Q.setFromEuler(E); M.compose(v3(X, Y, Z), Q, v3(t, t, t * entre(0.5, 1.1))); hojas.setMatrixAt(k, M);
      var hum = clamp((Y - AGUA_Y) / 0.12, 0, 1);
      col.setHSL(entre(0.165, 0.235), entre(0.36, 0.6), mix(0.07, entre(0.09, 0.24) * mix(0.55, 1.1, clamp((Y - 1.86) / 0.16, 0, 1)), hum)); hojas.setColorAt(k, col); k++;
    }
    hojas.castShadow = !chico; hojas.receiveShadow = true; mate.add(hojas);
    // Palitos
    var np = 130, palos = new T.InstancedMesh(new T.CylinderGeometry(0.0065, 0.008, 1, 6), new T.MeshStandardMaterial({ roughness: 0.8 }), np); k = 0;
    while (k < np) {
      a = azar() * 6.2832; rr = Math.sqrt(azar()) * 0.72; X = Math.cos(a) * rr; Z = Math.sin(a) * rr; Y = alto(X, Z);
      if (Y < AGUA_Y + 0.02) continue;
      E.set(Math.PI / 2 + entre(-0.35, 0.35), 0, azar() * 6.28); Q.setFromEuler(E);
      M.compose(v3(X, Y + 0.012, Z), Q, v3(1, entre(0.05, 0.13), 1)); palos.setMatrixAt(k, M);
      col.setHSL(entre(0.1, 0.14), 0.42, entre(0.2, 0.36)); palos.setColorAt(k, col); k++;
    }
    palos.castShadow = true; mate.add(palos);
  })();

  /* ---------- Bombilla ---------- */
  (function () {
    var c = new T.CatmullRomCurve3([v3(-0.4, 1.45, -0.12), v3(-0.62, 2.1, -0.16), v3(-0.98, 3.1, -0.22), v3(-1.2, 3.62, -0.26), v3(-1.52, 4.02, -0.3)]);
    malla(new T.TubeGeometry(c, 60, 0.062, 18), alpaca, mate);
    var aro = function (t, r, g, mat) { var m = malla(new T.TorusGeometry(r, g, 10, 32), mat, mate), p = c.getPoint(t); m.position.copy(p); m.lookAt(p.clone().add(c.getTangent(t))); };
    aro(0.5, 0.075, 0.024, bronce); aro(0.53, 0.078, 0.03, bronce); aro(0.56, 0.075, 0.024, bronce); aro(0.8, 0.07, 0.016, bronce);
    var pico = malla(new T.CapsuleGeometry(0.075, 0.24, 6, 18), bronce, mate); pico.position.copy(c.getPoint(1)); pico.scale.z = 0.62;
    pico.quaternion.setFromUnitVectors(v3(0, 1, 0), c.getTangent(1).normalize());
  })();

  /* ---------- Termo (el origen es el pico) ---------- */
  var BOCA = v3(0.98, 4.05, 0.1), termo = new T.Group(); escena.add(termo);
  (function () {
    var L = 5.3, g = new T.Group(); g.position.y = -L; termo.add(g);
    malla(torno([[0, 0], [0.74, 0], [0.8, 0.04], [0.82, 0.1], [0.82, 0.34]]), acero, g);
    malla(torno([[0.82, 0.32], [0.86, 0.34], [0.865, 0.4], [0.865, 3.72], [0.86, 3.78], [0.82, 3.8]]), cuero(AJUSTES.cueroTermo, 6, 4), g);
    puntadas(0.87, 0.47, 64, g); puntadas(0.87, 3.65, 64, g);
    malla(torno([[0.82, 3.78], [0.82, 3.9], [0.79, 4.04], [0.7, 4.2], [0.56, 4.34], [0.47, 4.42], [0.45, 4.5], [0.45, 4.7]]), acero, g);
    malla(torno([[0.45, 4.66], [0.475, 4.68], [0.475, 4.84], [0.45, 4.87], [0.3, 4.9]]), goma, g);
    malla(torno([[0.32, 4.88], [0.3, 4.96], [0.2, 5.08], [0.155, 5.18], [0.15, L], [0.125, L], [0.125, 5.1], [0, 5.08]], 48), acero, g);
  })();

  /* ---------- Agua que cae ---------- */
  var RUIDO = 'float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}' +
    'float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}' +
    'float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}' +
    // Burbujas redondas: x = luz, y = opacidad
    'vec2 bur(vec2 p,float dens){vec2 i=floor(p),f=fract(p),o=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),id=i+g;' +
    'if(h2(id+3.7)>dens)continue;vec2 c=g+.2+.6*vec2(h2(id),h2(id+17.3))-f;float R=mix(.12,.46,pow(h2(id+41.),2.));float d=length(c)/R;if(d>1.)continue;' +
    'float borde=smoothstep(.55,.93,d)*smoothstep(1.,.95,d);vec2 q=-c/R;float br=smoothstep(.3,.08,length(q+vec2(.42,.45)))+.4*smoothstep(.35,.1,length(q-vec2(.45,.45)));' +
    'o=max(o,vec2(borde*.75+br,smoothstep(1.,.9,d)*(.25+.55*borde+br)));}return o;}';
  var SALIDA = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
  var chorroU = { t: { value: 0 }, cabeza: { value: 0 }, ver: { value: 1 } };
  (function () {
    var pts = [], i;
    for (i = 0; i <= 24; i++) { var s = i / 24, dy = BOCA.y - AGUA_Y; pts.push(v3(mix(BOCA.x, CAE.x, s), BOCA.y - dy * (0.16 * s + 0.84 * s * s), mix(BOCA.z, CAE.z, s))); }
    var g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 140, 1, 28);
    // Guarda el centro de cada anillo para poder variar el grosor en el shader
    var c = new T.CatmullRomCurve3(pts), P = g.attributes.position, C = new Float32Array(P.count * 3), q = v3(0, 0, 0);
    for (i = 0; i < P.count; i++) { c.getPointAt(Math.floor(i / 29) / 140, q); C[i * 3] = q.x; C[i * 3 + 1] = q.y; C[i * 3 + 2] = q.z; }
    g.setAttribute('centro', new T.BufferAttribute(C, 3));
    var m = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: chorroU, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: 'attribute vec3 centro;uniform float t,cabeza;varying vec3 N,V;varying vec2 U;' + RUIDO +
        'void main(){U=uv;float s=uv.x,a=uv.y*6.2832;float r=mix(.128,.062,pow(s,.6));' +
        'float tw=s*7.-t*5.;r*=1.+.34*cos(2.*(a+tw*.55))*smoothstep(.02,.3,s)+.22*(n2(vec2(s*9.-t*8.,3.))-.5)+.12*sin(a*3.+s*30.-t*22.)*s;' +
        'r*=1.+1.2*smoothstep(.955,1.,s);r*=smoothstep(0.,.05,cabeza-s);' +
        'vec3 p=centro+normalize(position-centro)*r;p.x+=.02*sin(s*11.-t*13.)*s;' +
        'vec4 w=modelViewMatrix*vec4(p,1.);N=normalize(normalMatrix*normal);V=-w.xyz;gl_Position=projectionMatrix*w;}',
      fragmentShader: 'uniform float t,cabeza,ver;varying vec3 N,V;varying vec2 U;' + RUIDO +
        'void main(){if(U.x>cabeza)discard;vec3 v=normalize(V),n=normalize(N);' +
        'float e=fbm(vec2(U.y*7.+sin(U.x*9.-t*4.)*.5,U.x*7.-t*7.));n=normalize(n+.55*vec3(e-.45,(e-.45)*.3,0.));' +
        'float f=pow(1.-abs(dot(n,v)),1.7);vec3 r=reflect(-v,n);' +
        'float luz=smoothstep(.45,.95,-r.x*.75+r.y*.35+r.z*.2)+.8*smoothstep(.7,.98,r.x*.9+r.y*.2);' +
        'float vet=smoothstep(.56,.72,e);vec3 c=vec3(.95,.9,.82)*(f*.7+luz*1.3+vet*.45)+vec3(.05,.045,.035);' +
        'float al=clamp(.04+f*.62*(.45+.9*e)+luz*.7+vet*.28,0.,.95);al*=smoothstep(cabeza,cabeza-.03,U.x);' +
        'al*=smoothstep(.3,3.2,length(V))*ver;gl_FragColor=vec4(c,al);' + SALIDA + '}'
    }));
    m.frustumCulled = false; m.renderOrder = 5; escena.add(m);
  })();

  /* ---------- Superficie del agua ---------- */
  var PALETA =
    // El dibujo se expande desde donde pega el chorro; dos fases cruzadas para que no salte
    'float corre(vec2 p,float t,float k){float a=fract(t*.55),b=fract(t*.55+.5);float A=fbm(p*k/(1.+a*1.1)+floor(t*.55)*7.3),B=fbm(p*k/(1.+b*1.1)+floor(t*.55+.5)*7.3+31.);return mix(A,B,abs(2.*a-1.));}' +
    'vec3 aguaCol(vec2 p,float t,float golpe){float d=length(p);vec2 w=p+.05*vec2(fbm(p*7.+t*.5),fbm(p*7.-t*.4+9.));' +
    'float a=corre(w,t,6.),b=corre(w+3.,t*1.2,19.);' +
    'vec3 c=mix(vec3(.030,.034,.004),vec3(.15,.14,.018),smoothstep(.25,.72,a));c=mix(c,vec3(.36,.31,.07),smoothstep(.45,.8,b)*.6);' +
    'float esp=golpe*(smoothstep(.40,.04,d+.22*(a-.5))*.85+.55*smoothstep(.5,.68,a)*smoothstep(.65,.25,d));' +
    'float fina=smoothstep(.3,.75,b*.6+.4*fbm(p*95.+a*3.));c=mix(c,mix(vec3(.20,.18,.035),vec3(.60,.54,.24),fina),clamp(esp,0.,.85)*(.35+.65*fina));' +
    'vec2 f=p+.03*vec2(sin(t*2.+p.y*9.),cos(t*1.7+p.x*9.));float dn=clamp(esp*1.1,0.,.8);' +
    'vec2 b1=bur(f*24.,dn*.55),b2=bur(f*53.+4.,dn*.8),b3=bur(f*110.+9.,dn);' +
    'c=mix(c,c*.6+vec3(.95,.86,.5)*b3.x*.6,b3.y*.6);c=mix(c,c*.6+vec3(1.,.92,.6)*b2.x*.8,b2.y*.75);c=mix(c,c*.65+vec3(1.,.94,.68)*b1.x*.85,b1.y*.8);return c;}';
  var aguaU = { t: { value: 0 }, golpe: { value: 0 }, cae: { value: new T.Vector2(CAE.x, CAE.z) } };
  (function () {
    var g = new T.CircleGeometry(0.8, 80); g.rotateX(-Math.PI / 2);
    var m = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: aguaU,
      vertexShader: 'varying vec3 W;void main(){vec4 w=modelMatrix*vec4(position,1.);W=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'uniform float t,golpe;uniform vec2 cae;varying vec3 W;' + RUIDO + PALETA +
        'float alt(vec2 p){float d=length(p);return golpe*(sin(d*46.+3.*fbm(p*6.+t*.4)-t*15.)*.42*exp(-d*3.6)*smoothstep(0.,.12,d)+(fbm(p*7.-t*.9)-.5)*.5)+(fbm(p*4.+t*.3)-.5)*.25;}' +
        'void main(){vec2 p=W.xz-cae;float e=.006,h=alt(p);vec3 n=normalize(vec3(-(alt(p+vec2(e,0.))-h)*1.5,.09,-(alt(p+vec2(0.,e))-h)*1.5));' +
        'vec3 v=normalize(cameraPosition-W),r=reflect(-v,n);vec3 c=aguaCol(p,t,golpe);' +
        'float s=pow(max(dot(r,normalize(vec3(-.45,.8,.4))),0.),60.)*.6+pow(max(dot(r,normalize(vec3(.4,.6,-.65))),0.),30.)*.3;' +
        'float f=.03+.5*pow(1.-max(dot(n,v),0.),4.);c=c*(.55+.55*n.y)+vec3(1.,.9,.74)*s*.8+vec3(.32,.25,.17)*f;' +
        'c*=mix(.35,1.,smoothstep(.79,.6,length(W.xz)));gl_FragColor=vec4(c,1.);' + SALIDA + '}'
    }));
    m.position.y = AGUA_Y; escena.add(m);
  })();

  /* ---------- Salpicaduras ---------- */
  var gotasU = { t: { value: 0 }, golpe: aguaU.golpe, px: { value: 1 } };
  (function () {
    var n = 70, g = new T.BufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n * 4);
    for (var i = 0; i < n; i++) { var an = azar() * 6.28, v = entre(0.12, 0.6); b.set([Math.cos(an) * v, entre(0.7, 1.9), Math.sin(an) * v, azar()], i * 4); }
    g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('v', new T.BufferAttribute(b, 4));
    var m = new T.Points(g, new T.ShaderMaterial({
      uniforms: gotasU, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 v;uniform float t,golpe,px;varying float k;void main(){float T=.42;float s=fract(t/T*(.6+.5*v.w)+v.w*7.)*T;' +
        'vec3 p=vec3(' + CAE.x + ',' + AGUA_Y + ',' + CAE.z + ')+vec3(v.x*s,v.y*s-4.9*s*s,v.z*s);k=golpe*step(' + AGUA_Y + ',p.y);' +
        'vec4 w=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*w;gl_PointSize=min(px*(.012+.016*v.w)/-w.z,26.);k*=smoothstep(.25,.9,-w.z);}',
      fragmentShader: 'varying float k;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);if(d>.5||k<.01)discard;float l=smoothstep(.22,.0,length(q+vec2(.14,.14)));' +
        'gl_FragColor=vec4(vec3(.75,.7,.55)*(.35+d)+l,(.35+d+l)*k);' + SALIDA + '}'
    }));
    m.frustumCulled = false; m.renderOrder = 6; escena.add(m);
  })();

  /* ---------- Vapor ---------- */
  var humo = [];
  (function () {
    var tx = textura(128, 128, function (g, w) {
      for (var i = 0; i < 26; i++) {
        var x = w / 2 + entre(-26, 26), y = w / 2 + entre(-26, 26), r = entre(14, 34), d = g.createRadialGradient(x, y, 0, x, y, r);
        d.addColorStop(0, 'rgba(255,255,255,.12)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, w, w);
      }
    });
    for (var i = 0; i < 16; i++) {
      var s = new T.Sprite(new T.SpriteMaterial({ map: tx, color: '#d9cdbd', transparent: true, depthWrite: false, opacity: 0, rotation: azar() * 6 }));
      s.userData = { f: i / 16, x: entre(-0.45, 0.35), z: entre(-0.35, 0.3), g: entre(-0.6, 0.6) };
      s.renderOrder = 7; escena.add(s); humo.push(s);
    }
  })();

  /* ---------- Entrada al agua y apertura de la página ---------- */
  var telonU = { t: { value: 0 }, tapa: { value: 0 }, hueco: { value: 0 }, asp: { value: 1 }, giro: { value: 0 } };
  var telonEsc = new T.Scene();
  (function () {
    var m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: telonU, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
      vertexShader: 'varying vec2 P;uniform float asp;void main(){P=position.xy*vec2(max(asp,1.),max(1./asp,1.));gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 P;uniform float t,tapa,hueco,giro;' + RUIDO + PALETA +
        'void main(){float d=length(P);vec2 u=P/max(d,1e-3);float rem=giro*1.1/(d+.45);mat2 R=mat2(cos(rem),-sin(rem),sin(rem),cos(rem));vec2 q=R*P;' +
        'vec3 c=aguaCol(q*mix(.075,.24,tapa*.3+hueco*.7),t,1.);' +
        // Rayas radiales: sensación de velocidad al entrar
        'float ray=fbm(u*5.+d*.5-t*1.5);c+=vec3(.42,.36,.12)*smoothstep(.48,.85,ray)*smoothstep(.2,1.3,d)*.5;c*=mix(1.,.5,smoothstep(.3,1.6,d));' +
        'float on=.07*(fbm(u*1.5+9.+t*.8)-.5)+.05*(fbm(P*4.+t)-.5);float R0=hueco*2.7-.12;float b=d-R0-on*3.*smoothstep(0.,.4,hueco);' +
        'float a=hueco>0.?smoothstep(0.,.035,b):1.;float aro=hueco>0.?exp(-abs(b-.03)*24.):0.;' +
        'vec2 g=bur(P*13.,.95);vec2 g2=bur(P*27.+5.,.95);c=mix(c,vec3(.50,.44,.18)+vec3(1.,.92,.66)*(g.x*.6+g2.x*.4),clamp(aro,0.,1.)*.9);' +
        'gl_FragColor=vec4(c,1.);' + SALIDA + 'float al=a*tapa;gl_FragColor=vec4(gl_FragColor.rgb*al,al);}'
    }));
    m.frustumCulled = false; telonEsc.add(m);
  })();
  var camPlana = new T.PerspectiveCamera();

  /* ---------- Movimiento ---------- */
  var ancho, altoP, vertical;
  var medir = function () {
    ancho = capa.clientWidth || innerWidth; altoP = capa.clientHeight || innerHeight;
    renderer.setSize(ancho, altoP, false);
    camara.aspect = ancho / altoP; telonU.asp.value = camara.aspect;
    vertical = clamp((1.5 - camara.aspect) / 1.04, 0, 1);
  };
  medir(); addEventListener('resize', medir);

  var A = AJUSTES, FIN = A.zoomHasta + A.abrir, ultimoAngulo = null, blanco = v3(0, 0, 0), dir = v3(0, 0, 0), arriba = v3(0, 0, 0), M4 = new T.Matrix4(), O = v3(0, 0, 0);

  var cuadro = function (t) {
    // Termo: entra inclinándose y empieza a cebar
    var inc = suave(tramo(t, 0, 1.0)), ang = mix(1.42, 2.02, inc) + Math.sin(t * 1.7) * 0.006;
    termo.position.set(BOCA.x + (1 - inc) * 0.55, BOCA.y + (1 - inc) * 0.5, BOCA.z);
    termo.rotation.z = ang;
    renderer.shadowMap.autoUpdate = ultimoAngulo === null || t < 1.1; ultimoAngulo = ang;

    chorroU.t.value = aguaU.t.value = gotasU.t.value = telonU.t.value = t;
    chorroU.cabeza.value = Math.pow(tramo(t, 0.72, 1.22), 1.5) * 1.06;
    aguaU.golpe.value = suave(tramo(t, 1.15, 1.75));

    // Cámara: de frente -> arriba -> adentro
    var sube = suave(tramo(t, A.subeDesde, A.subeHasta)), z = tramo(t, A.zoomDesde, A.zoomHasta), cerca = Math.pow(z, 1.9);
    var el = mix(0.1, 1.535, sube), az = mix(-0.2, 0.12, sube) + cerca * 0.55;
    var r = mix(mix(11.6, 10.9, tramo(t, 0, 1.6)) * mix(1, 1.42, vertical), 8 * mix(1, 1.35, vertical), sube);
    r *= Math.pow(0.09 / r, cerca);
    blanco.set(mix(mix(0.75, 0.32, vertical), mix(0.12, 0, vertical), sube), mix(2.45, 1.9, sube), 0);
    blanco.lerp(v3(CAE.x - 0.03, AGUA_Y, CAE.z + 0.02), suave(tramo(t, A.subeDesde + 1.2, A.zoomHasta - 0.7)));
    dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    arriba.set(-Math.sin(az) * Math.sin(el), Math.cos(el), -Math.cos(az) * Math.sin(el));
    camara.position.copy(blanco).addScaledVector(dir, r);
    M4.lookAt(dir, O, arriba); camara.quaternion.setFromRotationMatrix(M4);
    camara.fov = mix(30, 62, cerca * cerca); camara.updateProjectionMatrix();
    gotasU.px.value = altoP * renderer.getPixelRatio() / Math.tan(camara.fov * Math.PI / 360) * 0.5;
    chorroU.ver.value = 1 - tramo(t, A.zoomHasta - 0.25, A.zoomHasta);

    humo.forEach(function (s) {
      var u = s.userData, p = (t * 0.24 + u.f) % 1, e = 0.5 + p * 1.5;
      s.position.set(u.x + Math.sin(p * 5 + u.f * 20) * 0.14 * p, AGUA_Y + 0.15 + p * 2.3, u.z);
      s.scale.set(e * 0.8, e * 1.25, 1); s.material.rotation = u.g + p * u.g;
      var lejos = clamp((camara.position.distanceTo(s.position) - 1.2) / 2.5, 0, 1);
      s.material.opacity = 0.30 * Math.sin(p * Math.PI) * (0.35 + 0.65 * tramo(t, 1.0, 2.2)) * lejos * mix(1, 0.45, sube);
    });

    // Telón de agua
    // Pegado al agua todo es movimiento: menos resolución, misma imagen, más fluido
    if (dpr > 1 && t > A.zoomHasta - 0.4) { dpr = 1; renderer.setPixelRatio(1); medir(); }
    var tapa = tramo(t, A.zoomHasta - 0.3, A.zoomHasta), ab = tramo(t, A.zoomHasta, FIN);
    telonU.tapa.value = tapa * tapa * (3 - 2 * tapa);
    telonU.hueco.value = ab <= 0 ? 0 : Math.max(0.0001, ab * ab * (2.2 - 1.2 * ab));
    telonU.giro.value = tramo(t, A.zoomHasta - 0.3, FIN) * 1.6;

    renderer.autoClear = false;
    renderer.setClearColor(A.fondo, tapa < 1 ? 1 : 0); renderer.clear();
    if (tapa < 1) renderer.render(escena, camara);
    if (tapa > 0) renderer.render(telonEsc, camPlana);
    lienzo.style.opacity = tramo(t, 0, 0.45);
  };

  /* ---------- Reproducción ---------- */
  var abierta = false, terminada = false, reloj = 0, antes = 0, inicio = 0, lentos = 0, cuadros = 0;
  var abrir = function () {
    if (abierta) return; abierta = true;
    capa.classList.add('abriendo');
    raiz.classList.remove('intro-espera');       // arrancan las animaciones de texto del hero
    var hero = document.querySelector('#inicio > div');
    if (hero && hero.animate) hero.animate([{ transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 1900 / A.velocidad, easing: 'cubic-bezier(.16,.84,.3,1)' });
  };
  var terminar = function () {
    if (terminada) return; terminada = true;
    abrir(); removeEventListener('resize', medir); removeEventListener('keydown', tecla, true);
    capa.remove(); fin();
    escena.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    renderer.dispose(); renderer.forceContextLoss();
  };
  // Saltar: va directo a la apertura, sin corte brusco
  var alSaltar = function () { if (reloj < A.zoomHasta - 0.3) reloj = A.zoomHasta - 0.3; };
  var tecla = function (e) { if (e.key === 'Escape') { e.stopPropagation(); alSaltar(); } };
  saltar.addEventListener('click', alSaltar);
  addEventListener('keydown', tecla, true);
  lienzo.addEventListener('webglcontextlost', terminar);

  var paso = function (ahora) {
    if (terminada) return;
    var dt = (ahora - antes) / 1000; antes = ahora;
    // En equipos lentos baja la resolución antes que los cuadros
    if (++cuadros > 3 && dt > 0.034 && ++lentos === 8 && dpr > 1) { dpr = 1; renderer.setPixelRatio(1); medir(); }
    reloj += Math.min(dt, 0.08) * A.velocidad;
    if (ahora - inicio > 14000) reloj = FIN;
    if (reloj >= A.zoomHasta) abrir();
    if (reloj >= FIN) return terminar();
    cuadro(reloj); requestAnimationFrame(paso);
  };

  cuadro(0.01);                                  // compila todo antes de arrancar
  raiz.classList.add('intro-lista');
  if (window.__introManual) { window.__introCuadro = function (t) { if (t >= A.zoomHasta) abrir(); cuadro(t); }; return; }
  requestAnimationFrame(function (a) { antes = inicio = a; requestAnimationFrame(paso); });
})();
