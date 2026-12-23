/* Mesa giratoria de las colecciones (carrusel "Todo para tu mate").
   Se carga solo, sin pedir nada: si falla o no hay WebGL, la foto plana
   de cada slide (ya en el HTML) sigue ahí tal cual estaba. */
(function () {
  'use strict';
  var T = window.THREE;
  if (!T) return;

  var low = Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency || 4) <= 4;
  var segs = low ? 16 : 28;

  function mesa() {
    var g = new T.CylinderGeometry(1.95, 2.05, 0.32, segs);
    var m = new T.MeshStandardMaterial({ color: '#6A4F35', roughness: 0.85, metalness: 0.04 });
    var o = new T.Mesh(g, m);
    return o;
  }

  function mate() {
    var grupo = new T.Group();
    var cuerpo = new T.Mesh(new T.SphereGeometry(0.62, segs, Math.max(10, segs / 2)), new T.MeshStandardMaterial({ color: '#4a2c1a', roughness: 0.7 }));
    cuerpo.scale.set(1, 0.86, 1);
    cuerpo.position.y = 0.56;
    grupo.add(cuerpo);
    var virola = new T.Mesh(new T.TorusGeometry(0.4, 0.05, 10, segs), new T.MeshStandardMaterial({ color: '#c9a876', roughness: 0.35, metalness: 0.75 }));
    virola.rotation.x = Math.PI / 2;
    virola.position.y = 0.98;
    grupo.add(virola);
    var bombilla = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 1.1, Math.max(8, segs / 2)), new T.MeshStandardMaterial({ color: '#d8c49a', roughness: 0.3, metalness: 0.8 }));
    bombilla.rotation.z = Math.PI / 4.2;
    bombilla.position.set(0.32, 1.35, 0);
    grupo.add(bombilla);
    return grupo;
  }

  function bombillaDePie() {
    var grupo = new T.Group();
    var caña = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 1.5, Math.max(8, segs / 2)), new T.MeshStandardMaterial({ color: '#d8c49a', roughness: 0.3, metalness: 0.8 }));
    caña.position.y = 0.85;
    grupo.add(caña);
    var filtro = new T.Mesh(new T.SphereGeometry(0.1, Math.max(8, segs / 2), 8), new T.MeshStandardMaterial({ color: '#b8935e', roughness: 0.4, metalness: 0.6 }));
    filtro.position.y = 0.12;
    grupo.add(filtro);
    var pico = new T.Mesh(new T.CylinderGeometry(0.07, 0.05, 0.22, Math.max(8, segs / 2)), new T.MeshStandardMaterial({ color: '#c9a876', roughness: 0.35, metalness: 0.7 }));
    pico.position.y = 1.62;
    grupo.add(pico);
    return grupo;
  }

  function yerba() {
    var grupo = new T.Group();
    var bolsa = new T.Mesh(new T.BoxGeometry(0.85, 1.15, 0.26), new T.MeshStandardMaterial({ color: '#3f6a3a', roughness: 0.85 }));
    bolsa.position.y = 0.58;
    grupo.add(bolsa);
    var banda = new T.Mesh(new T.BoxGeometry(0.87, 0.32, 0.27), new T.MeshStandardMaterial({ color: '#6A4F35', roughness: 0.8 }));
    banda.position.y = 0.78;
    grupo.add(banda);
    return grupo;
  }

  var constructores = { Mates: mate, Bombillas: bombillaDePie, Yerbas: yerba };

  function escenaPara(canvas, cat) {
    var renderer;
    try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: !low, alpha: true, powerPreference: 'low-power' }); }
    catch (e) { return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.3 : 2));
    renderer.outputColorSpace = T.SRGBColorSpace;

    var escena = new T.Scene();
    var camara = new T.PerspectiveCamera(32, 1, 0.1, 30);
    camara.position.set(0, 1.5, 5.4);
    camara.lookAt(0, 0.55, 0);

    escena.add(new T.HemisphereLight('#fff1dd', '#241509', 1.05));
    var foco = new T.SpotLight('#ffe4c2', 55, 18, 0.6, 0.6, 1.2);
    foco.position.set(-2.5, 4, 3); foco.target.position.set(0, 0.4, 0);
    escena.add(foco, foco.target);

    var base = mesa();
    escena.add(base);
    var construir = constructores[cat] || mate;
    var item = construir();
    item.position.y = 0.16;
    var grupo = new T.Group();
    grupo.add(item);
    escena.add(grupo);

    return { renderer: renderer, escena: escena, camara: camara, grupo: grupo, canvas: canvas, activo: false, listo: false };
  }

  var escenas = [];
  var canvases = [].slice.call(document.querySelectorAll('.mesa-canvas'));
  canvases.forEach(function (c) {
    var e = escenaPara(c, c.getAttribute('data-cat'));
    if (e) escenas.push(e);
  });
  if (!escenas.length) return;

  function medir(e) {
    var r = e.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    e.renderer.setSize(r.width, r.height, false);
    e.camara.aspect = r.width / r.height;
    e.camara.updateProjectionMatrix();
  }
  escenas.forEach(medir);
  addEventListener('resize', function () { escenas.forEach(medir); });

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var e = escenas.filter(function (x) { return x.canvas === en.target; })[0];
        if (e) e.activo = en.isIntersecting;
      });
    }, { threshold: 0.15 });
    escenas.forEach(function (e) { io.observe(e.canvas); });
  } else {
    escenas.forEach(function (e) { e.activo = true; });
  }

  var reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ultimo = 0;
  function cuadro(t) {
    requestAnimationFrame(cuadro);
    if (document.hidden) return;
    var dt = Math.min(0.05, (t - ultimo) / 1000 || 0);
    ultimo = t;
    escenas.forEach(function (e) {
      if (!e.activo) return;
      if (!reducido) e.grupo.rotation.y += dt * 0.5;
      e.renderer.render(e.escena, e.camara);
      if (!e.listo) { e.listo = true; e.canvas.style.opacity = 1; }
    });
  }
  requestAnimationFrame(cuadro);
})();
