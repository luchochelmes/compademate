/* Datos compartidos entre la tienda y el backoffice (prototipo de diseño).
 * Guarda todo en el navegador (localStorage) y avisa a las otras páginas abiertas cuando algo cambia.
 * Para la versión real, reemplazar leer/cambiar/suscribir por llamadas a la API; el resto de las páginas no cambia. */
(function () {
  const CLAVE = 'companero-de-ronda-datos-v1';
  const WHATSAPP = '5493516159285';
  const ESTADOS = ['Nuevo', 'Confirmado', 'Enviado', 'Entregado', 'Cancelado'];
  const CATEGORIAS = ['Mates', 'Bombillas', 'Yerbas'];
  const P = (id, cat, nombre, desc, precio, stock, img, destacado) => ({ id, cat, nombre, desc, precio, stock, img: img || '', destacado: !!destacado, visible: true });
  const productos = () => [
    P('linea-f', 'Mates', 'Mate Línea F', 'Calabaza forrada en cuero negro, virola cincelada y base de cuero.', 52000, 8, 'assets/linea-f.jpg', true),
    P('imperial', 'Mates', 'Mate Imperial', 'Calabaza forrada en cuero, virola de alpaca con guarda pampa.', 48000, 3, 'assets/mate-imperial.webp', true),
    P('camionero', 'Mates', 'Mate Camionero', 'Boca ancha, virola lisa de acero y base de cuero vacuno.', 36000, 12),
    P('torpedo', 'Mates', 'Mate Torpedo', 'Forrado en cuero. Liviano y firme.', 29000, 10),
    P('algarrobo', 'Mates', 'Mate de Algarrobo', 'Madera de algarrobo, curado y listo para usar.', 18500, 15),
    P('pico-loro', 'Bombillas', 'Bombilla Pico de Loro', 'Alpaca, pico curvo y filtro desarmable.', 16000, 20, 'assets/bombilla-pico-loro.jpg', true),
    P('resorte', 'Bombillas', 'Bombilla Resorte', 'Acero inoxidable con filtro de resorte, fácil de limpiar.', 9500, 25),
    P('chata', 'Bombillas', 'Bombilla Chata Cincelada', 'Alpaca y bronce con detalles cincelados.', 22000, 2),
    P('cuchara', 'Bombillas', 'Bombilla Cuchara', 'Acero inoxidable, filtro tipo cuchara. Ideal para yerba con polvo.', 8500, 18),
    P('suave', 'Yerbas', 'Yerba Compañero Suave', '500 g, con palo y 12 meses de estacionamiento.', 6800, 40),
    P('barbacua', 'Yerbas', 'La Merced Barbacuá', '500 g, secado a leña. Sabor ahumado y robusto.', 8200, 30, 'assets/yerba-barbacua.webp', true),
    P('compuesta', 'Yerbas', 'Yerba Compuesta', '500 g con hierbas serranas. Suave y aromática.', 7400, 22),
    P('serrana', 'Yerbas', 'Blend Serrano', '250 g con peperina, menta y cedrón.', 5400, 16),
  ];
  function pedidosDeEjemplo(prods) {
    const h = 3600e3, ahora = Date.now();
    const filas = [
      [1008, 0.4, 'Nuevo', 'Cliente de ejemplo A', 'Córdoba', [['linea-f', 1], ['pico-loro', 1]]],
      [1007, 3, 'Nuevo', 'Cliente de ejemplo B', 'Rosario', [['barbacua', 2]]],
      [1006, 26, 'Confirmado', 'Cliente de ejemplo C', 'Mendoza', [['imperial', 1], ['suave', 1]]],
      [1005, 50, 'Enviado', 'Cliente de ejemplo D', 'La Plata', [['camionero', 1], ['resorte', 1]]],
      [1004, 75, 'Entregado', 'Cliente de ejemplo E', 'Salta', [['chata', 1], ['compuesta', 3]]],
      [1003, 99, 'Cancelado', 'Cliente de ejemplo F', 'Neuquén', [['torpedo', 1]]],
      [1002, 122, 'Entregado', 'Cliente de ejemplo G', 'Tandil', [['linea-f', 1]]],
      [1001, 145, 'Entregado', 'Cliente de ejemplo H', 'Paraná', [['algarrobo', 2], ['cuchara', 2]]],
    ];
    return filas.map(([num, horas, estado, nombre, localidad, its]) => {
      const items = its.map(([id, cant]) => { const p = prods.find(x => x.id === id); return { id, nombre: p.nombre, precio: p.precio, cant }; });
      return { num, fecha: ahora - horas * h, estado, ejemplo: true, cliente: { nombre, tel: '', entrega: 'envio', direccion: 'Dirección de ejemplo', localidad, provincia: '', nota: '' }, items, total: items.reduce((a, i) => a + i.precio * i.cant, 0) };
    });
  }
  const inicial = () => { const prods = productos(); return { rev: 1, proximo: 1009, productos: prods, pedidos: pedidosDeEjemplo(prods), ofertas: [], ajustes: { whatsapp: WHATSAPP, envioGratis: 0, aviso: '' } }; };

  let memoria = null, texto = null;
  const oyentes = new Set();
  function leer() {
    let t = null;
    try { t = localStorage.getItem(CLAVE); } catch (e) { return memoria || (memoria = inicial()); }
    if (t && t === texto && memoria) return memoria;
    if (t) { try { const d = JSON.parse(t); if (d && Array.isArray(d.productos) && Array.isArray(d.pedidos) && d.ajustes) { if (!Array.isArray(d.ofertas)) d.ofertas = []; if (!d.ajustes.whatsapp) d.ajustes.whatsapp = WHATSAPP; memoria = d; texto = t; return d; } } catch (e) {} }
    if (!memoria) memoria = inicial();
    escribir(memoria);
    return memoria;
  }
  function escribir(d) {
    const t = JSON.stringify(d);
    try { localStorage.setItem(CLAVE, t); texto = t; return true; } catch (e) { return false; }
  }
  /* fn recibe una copia y la modifica; devuelve false si no entró en el almacenamiento del navegador */
  function cambiar(fn) {
    const d = JSON.parse(JSON.stringify(leer()));
    const r = fn(d); d.rev = (d.rev || 0) + 1;
    const previa = memoria; memoria = d;
    const ok = escribir(d);
    if (!ok) { let hay = true; try { localStorage.getItem(CLAVE); } catch (e) { hay = false; } if (hay && texto) { memoria = previa; return { ok: false }; } }
    avisar();
    return { ok: true, valor: r };
  }
  let ultima = null;
  function avisar() { const d = leer(); ultima = d.rev; oyentes.forEach(f => f(d)); }
  function revisar() { const d = leer(); if (d.rev !== ultima) avisar(); }
  window.addEventListener('storage', e => { if (e.key === CLAVE || e.key === null) revisar(); });
  setInterval(revisar, 1500);

  window.Tienda = {
    ESTADOS, CATEGORIAS, leer, cambiar,
    suscribir(f) { oyentes.add(f); ultima = leer().rev; return () => oyentes.delete(f); },
    fmt: n => '$' + Math.round(n || 0).toLocaleString('es-AR'),
    crearPedido(cliente, cantidades) {
      return cambiar(d => {
        const items = [];
        Object.entries(cantidades).forEach(([id, q]) => {
          const p = d.productos.find(x => x.id === id && x.visible); if (!p) return;
          const cant = p.stock == null ? q : Math.min(q, p.stock); if (cant <= 0) return;
          if (p.stock != null) p.stock -= cant;
          items.push({ id, nombre: p.nombre, precio: p.precio, cant });
        });
        if (!items.length) return null;
        const pedido = { num: d.proximo++, fecha: Date.now(), estado: 'Nuevo', cliente, items, total: items.reduce((a, i) => a + i.precio * i.cant, 0) };
        d.pedidos.unshift(pedido); return pedido;
      }).valor;
    },
    /* Cancelar devuelve el stock; reabrir un cancelado lo vuelve a descontar */
    cambiarEstado(num, estado) {
      cambiar(d => {
        const o = d.pedidos.find(x => x.num === num); if (!o || o.estado === estado) return;
        const signo = estado === 'Cancelado' ? 1 : o.estado === 'Cancelado' ? -1 : 0;
        if (signo && !o.ejemplo) o.items.forEach(i => { const p = d.productos.find(x => x.id === i.id); if (p && p.stock != null) p.stock = Math.max(0, p.stock + signo * i.cant); });
        o.estado = estado;
      });
    },
  };
})();
