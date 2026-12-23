/* "Armá tu mate": armador visual con vista previa 3D. Si no hay WebGL
   o algo falla, queda el texto de #armar-sin3d y los swatches siguen
   funcionando igual (solo arman el mensaje de WhatsApp, sin la 3D). */
(function () {
  'use strict';
  var T = window.THREE;
  var canvas = document.getElementById('armar-canvas');
  var sin3d = document.getElementById('armar-sin3d');
  var enlaceWa = document.getElementById('armar-wa');
  if (!canvas) return;

  var low = Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency || 4) <= 4;
  var segs = low ? 18 : 30;

  var elegido = { cuerpo: 'palo santo', virola: 'alpaca', bombilla: 'alpaca clara' };
  function actualizarWa() {
    if (!enlaceWa) return;
    var ajustes = (window.Tienda && window.Tienda.leer && window.Tienda.leer().ajustes) || {};
    var tel = String(ajustes.whatsapp || '5493516159285').replace(/\D/g, '');
    var texto = '¡Hola! Me armé un mate ' + elegido.cuerpo + ' con virola ' + elegido.virola + ' y bombilla ' + elegido.bombilla + '. ¿Tienen algo así?';
    enlaceWa.href = 'https://wa.me/' + tel + '?text=' + encodeURIComponent(texto);
  }
  actualizarWa();

  var grupos = [].slice.call(document.querySelectorAll('.armar-swatches'));
  grupos.forEach(function (grupo) {
    grupo.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.armar-swatch') : null;
      if (!btn || !grupo.contains(btn)) return;
      [].slice.call(grupo.querySelectorAll('.armar-swatch')).forEach(function (b) { b.classList.toggle('on', b === btn); });
      var tipo = grupo.getAttribute('data-armar-grupo');
      elegido[tipo] = btn.getAttribute('data-nombre') || elegido[tipo];
      actualizarWa();
      if (window.__armarColor) window.__armarColor(tipo, btn.getAttribute('data-color'));
    });
  });

  if (!T) return; // sin Three.js: swatches y WhatsApp igual funcionan

  var renderer;
  try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: !low, alpha: true, powerPreference: 'low-power' }); }
  catch (e) { return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.3 : 2));
  renderer.outputColorSpace = T.SRGBColorSpace;

  var escena = new T.Scene();
  var camara = new T.PerspectiveCamera(32, 1, 0.1, 30);
  camara.position.set(0, 0.55, 3.6);
  camara.lookAt(0, 0.5, 0);
  escena.add(new T.HemisphereLight('#fff1dd', '#241509', 1.1));
  var foco = new T.SpotLight('#ffe4c2', 55, 18, 0.6, 0.6, 1.2);
  foco.position.set(-2.2, 3.6, 3); foco.target.position.set(0, 0.5, 0);
  escena.add(foco, foco.target);

  var cuerpoMat = new T.MeshStandardMaterial({ color: '#4a2c1a', roughness: 0.7 });
  var virolaMat = new T.MeshStandardMaterial({ color: '#c9a876', roughness: 0.35, metalness: 0.75 });
  var bombillaMat = new T.MeshStandardMaterial({ color: '#d8c49a', roughness: 0.3, metalness: 0.8 });

  var grupo = new T.Group();
  var cuerpo = new T.Mesh(new T.SphereGeometry(0.62, segs, Math.max(10, segs / 2)), cuerpoMat);
  cuerpo.scale.set(1, 0.86, 1); cuerpo.position.y = 0.56;
  grupo.add(cuerpo);
  var virola = new T.Mesh(new T.TorusGeometry(0.4, 0.05, 10, segs), virolaMat);
  virola.rotation.x = Math.PI / 2; virola.position.y = 0.98;
  grupo.add(virola);
  var bombilla = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 1.1, Math.max(8, segs / 2)), bombillaMat);
  bombilla.rotation.z = Math.PI / 4.2; bombilla.position.set(0.32, 1.35, 0);
  grupo.add(bombilla);
  escena.add(grupo);

  window.__armarColor = function (tipo, hex) {
    if (!hex) return;
    var mat = tipo === 'cuerpo' ? cuerpoMat : tipo === 'virola' ? virolaMat : tipo === 'bombilla' ? bombillaMat : null;
    if (mat) mat.color.set(hex);
  };

  function medir() {
    var r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camara.aspect = r.width / r.height;
    camara.updateProjectionMatrix();
  }
  medir();
  addEventListener('resize', medir);

  var arrastrando = false, px = 0, velocidad = 0;
  canvas.addEventListener('pointerdown', function (e) { arrastrando = true; px = e.clientX; canvas.style.cursor = 'grabbing'; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', function (e) {
    if (!arrastrando) return;
    var dx = e.clientX - px; px = e.clientX;
    grupo.rotation.y += dx * 0.012;
    velocidad = dx * 0.012;
  });
  function soltar() { arrastrando = false; canvas.style.cursor = 'grab'; }
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);
  canvas.addEventListener('pointerleave', soltar);

  var listo = false;
  function cuadro() {
    requestAnimationFrame(cuadro);
    if (document.hidden) return;
    // Sin giro automático: solo se mueve si lo arrastrás, con una
    // pequeña inercia que frena enseguida después de soltar.
    if (!arrastrando && velocidad) {
      grupo.rotation.y += velocidad;
      velocidad *= 0.85;
      if (Math.abs(velocidad) < 0.0005) velocidad = 0;
    }
    renderer.render(escena, camara);
    if (!listo) {
      listo = true;
      canvas.style.opacity = 1;
      if (sin3d) sin3d.style.opacity = 0;
    }
  }
  requestAnimationFrame(cuadro);
})();
