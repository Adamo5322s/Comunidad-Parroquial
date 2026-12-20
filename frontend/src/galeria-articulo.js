export function fotosArticulo(articulo) {
  if (Array.isArray(articulo.imagenes)) return articulo.imagenes;
  if (articulo.imagenesGaleria) {
    try {
      const fotos = JSON.parse(articulo.imagenesGaleria);
      if (Array.isArray(fotos)) return fotos.filter(url => typeof url === 'string' && url);
    } catch { /* Una ficha antigua puede tener solo la portada. */ }
  }
  return articulo.image ? [articulo.image] : [];
}

export function crearGaleriaArticulo({createElement: h, useState, useRef, useEffect}, Modal, ProductArt) {
  const vistaInicial = {escala: 1, x: 0, y: 0};
  const limitar = (valor, maximo) => Math.max(-maximo, Math.min(maximo, valor));
  const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const centro = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});

  function FotoAmpliada({url, descripcion, cambiarFoto, hayVarias, direccion}) {
    const [vista, setVista] = useState(vistaInicial);
    const actual = useRef(vistaInicial);
    const foto = useRef(null);
    const marco = useRef(null);
    const dedos = useRef(new Map());
    const gesto = useRef(null);
    const suprimirClic = useRef(false);

    function encuadrar(escala, x, y) {
      const ancho = foto.current.offsetWidth * escala;
      const alto = foto.current.offsetHeight * escala;
      const ventana = marco.current;
      const resultado = {
        escala,
        x: limitar(x, Math.max(0, (ancho - ventana.clientWidth) / 2)),
        y: limitar(y, Math.max(0, (alto - ventana.clientHeight) / 2))
      };
      actual.current = resultado;
      setVista(resultado);
    }

    function empezar(evento) {
      if (evento.button !== 0 && evento.pointerType === 'mouse') return;
      const puntos = dedos.current;
      if (puntos.size >= 2) return;
      if (!puntos.size) suprimirClic.current = false;
      evento.currentTarget.setPointerCapture(evento.pointerId);
      puntos.set(evento.pointerId, {x: evento.clientX, y: evento.clientY});
      const [a, b] = puntos.values();
      gesto.current = b
        ? {inicio: centro(a, b), distancia: distancia(a, b), vista: actual.current}
        : {inicio: a, vista: actual.current};
      if (b) suprimirClic.current = true;
    }

    function mover(evento) {
      const puntos = dedos.current;
      if (!puntos.has(evento.pointerId)) return;
      puntos.set(evento.pointerId, {x: evento.clientX, y: evento.clientY});
      const [a, b] = puntos.values();
      const inicio = gesto.current;
      const posicion = b ? centro(a, b) : a;
      const dx = posicion.x - inicio.inicio.x;
      const dy = posicion.y - inicio.inicio.y;
      if (Math.hypot(dx, dy) > 8) suprimirClic.current = true;
      if (b) {
        const escala = Math.max(1, Math.min(5, inicio.vista.escala * distancia(a, b) / Math.max(1, inicio.distancia)));
        const rect = marco.current.getBoundingClientRect();
        const origenX = inicio.inicio.x - rect.left - rect.width / 2;
        const origenY = inicio.inicio.y - rect.top - rect.height / 2;
        const factor = escala / inicio.vista.escala;
        encuadrar(escala, origenX + dx - (origenX - inicio.vista.x) * factor, origenY + dy - (origenY - inicio.vista.y) * factor);
      } else if (inicio.vista.escala > 1) {
        encuadrar(inicio.vista.escala, inicio.vista.x + dx, inicio.vista.y + dy);
      }
    }

    function terminar(evento) {
      const puntos = dedos.current;
      if (!puntos.has(evento.pointerId)) return;
      const inicio = gesto.current;
      const unDedo = puntos.size === 1 && !inicio.distancia;
      const dx = evento.clientX - inicio.inicio.x;
      const dy = evento.clientY - inicio.inicio.y;
      puntos.delete(evento.pointerId);
      if (puntos.size) {
        gesto.current = {inicio: puntos.values().next().value, vista: actual.current};
        return;
      }
      if (evento.type === 'pointerup' && evento.pointerType !== 'mouse' && unDedo &&
        actual.current.escala === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        suprimirClic.current = true;
        cambiarFoto(dx < 0 ? 1 : -1);
      }
    }

    function alternarZoom(evento) {
      if (suprimirClic.current && evento.detail !== 0) return;
      encuadrar(actual.current.escala > 1 ? 1 : 2.5, 0, 0);
    }

    return h('div', {className: 'foto-ampliada'},
      h('button', {type: 'button', ref: marco, className: 'foto-ampliada-marco' + (vista.escala > 1 ? ' ampliada' : ''),
        'aria-label': vista.escala > 1 ? 'Reducir foto' : 'Ampliar foto',
        onPointerDown: empezar, onPointerMove: mover, onPointerUp: terminar, onPointerCancel: terminar,
        onLostPointerCapture: terminar, onClick: alternarZoom,
        onKeyDown: e => {
          if (!hayVarias || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
          e.preventDefault();
          cambiarFoto(e.key === 'ArrowLeft' ? -1 : 1);
        }},
        h('img', {ref: foto, src: url, alt: descripcion, draggable: false, 'data-direccion': direccion,
          style: {transform: 'translate(' + vista.x + 'px,' + vista.y + 'px) scale(' + vista.escala + ')'}})));
  }

  function GaleriaArticulo({articulo}) {
    const fotos = fotosArticulo(articulo);
    const [indice, setIndice] = useState(0);
    const [ampliada, setAmpliada] = useState(false);
    const [direccion, setDireccion] = useState(null);
    if (!fotos.length) return h('div', {className: 'detail-art'}, h(ProductArt, {product: articulo}));
    const seleccionar = i => {
      if (i === indice) return;
      setDireccion(i > indice ? 'siguiente' : 'anterior');
      setIndice(i);
    };
    const cambiarFoto = paso => {
      if (fotos.length < 2) return;
      setDireccion(paso > 0 ? 'siguiente' : 'anterior');
      setIndice(i => (i + paso + fotos.length) % fotos.length);
    };
    const nombreFoto = articulo.name + ' · Foto ' + (indice + 1);
    const navegacion = () => fotos.length > 1 && h('div', {className: 'galeria-navegacion'},
      h('button', {type: 'button', className: 'button outline small', onClick: () => cambiarFoto(-1), 'aria-label': 'Foto anterior'}, '←'),
      h('div', {className: 'galeria-miniaturas'}, fotos.map((url, i) =>
        h('button', {type: 'button', key: i, 'aria-label': 'Ver foto ' + (i + 1), 'aria-pressed': indice === i,
          onClick: () => seleccionar(i)}, h('img', {src: url, alt: ''})))),
      h('button', {type: 'button', className: 'button outline small', onClick: () => cambiarFoto(1), 'aria-label': 'Foto siguiente'}, '→'));
    return h('div', {className: 'galeria-articulo'},
      h('button', {type: 'button', className: 'galeria-portada', onClick: () => setAmpliada(true), 'aria-label': 'Abrir ' + nombreFoto},
        h('img', {key: indice, src: fotos[indice], alt: nombreFoto, 'data-direccion': direccion})),
      !ampliada && navegacion(),
      ampliada && h(Modal, {title: nombreFoto, onClose: () => setAmpliada(false)},
        h('div', {className: 'visor-galeria-articulo'},
          h(FotoAmpliada, {key: indice, url: fotos[indice], descripcion: nombreFoto, cambiarFoto, hayVarias: fotos.length > 1, direccion}),
          navegacion())));
  }

  function FotosInventario({articulo}) {
    const [abierto, setAbierto] = useState(false);
    if (!fotosArticulo(articulo).length) return null;
    return h('div', null, h('button', {type: 'button', className: 'button outline small',
      onClick: () => setAbierto(true)}, 'Ver fotos'),
      abierto && h(Modal, {title: articulo.name, onClose: () => setAbierto(false)}, h(GaleriaArticulo, {articulo})));
  }

  function EditorFotosArticulo({value, onChange, onUploadChange}) {
    const fotos = fotosArticulo(value);
    const [ocupado, setOcupado] = useState(false);
    const [error, setError] = useState('');
    const [sobreRecuadro, setSobreRecuadro] = useState(false);
    const [movimiento, setMovimiento] = useState(null);
    const [aviso, setAviso] = useState('');
    const selector = useRef(null);
    const lista = useRef(null);
    const gesto = useRef(null);
    const cargando = useRef(false);
    useEffect(() => () => clearTimeout(gesto.current?.temporizador), []);
    const actualizar = imagenes => onChange(actual => ({...actual, imagenes, image: imagenes[0] || ""}));
    function reordenar(origen, destino) {
      if (origen === destino || destino < 0 || destino >= fotos.length) return;
      const ordenadas = fotos.slice();
      const [foto] = ordenadas.splice(origen, 1);
      ordenadas.splice(destino, 0, foto);
      actualizar(ordenadas);
      setAviso(destino === 0 ? 'La foto movida ahora es la portada.' : 'Foto movida a la posición ' + (destino + 1) + '.');
    }
    function iniciarOrden(evento, origen) {
      if (ocupado || fotos.length < 2 || gesto.current || evento.button !== 0) return;
      const toque = evento.pointerType === 'touch';
      const arrastre = {id: evento.pointerId, origen, destino: origen, x: evento.clientX, y: evento.clientY,
        activo: false, toque};
      gesto.current = arrastre;
      evento.currentTarget.setPointerCapture(evento.pointerId);
      if (toque) arrastre.temporizador = setTimeout(() => {
        if (gesto.current !== arrastre) return;
        arrastre.activo = true;
        setMovimiento({origen, destino: origen});
      }, 350);
    }
    function moverOrden(evento) {
      const arrastre = gesto.current;
      if (!arrastre || arrastre.id !== evento.pointerId) return;
      const distancia = Math.hypot(evento.clientX - arrastre.x, evento.clientY - arrastre.y);
      if (!arrastre.activo) {
        if (distancia < 8) return;
        if (arrastre.toque) {
          terminarOrden(evento);
          return;
        }
        arrastre.activo = true;
      }
      const tarjeta = evento.currentTarget.ownerDocument.elementFromPoint(evento.clientX, evento.clientY)
        ?.closest('[data-foto-indice]');
      arrastre.destino = tarjeta && lista.current?.contains(tarjeta)
        ? Number(tarjeta.dataset.fotoIndice) : arrastre.origen;
      setMovimiento({origen: arrastre.origen, destino: arrastre.destino});
    }
    function terminarOrden(evento) {
      const arrastre = gesto.current;
      if (!arrastre || arrastre.id !== evento.pointerId) return;
      clearTimeout(arrastre.temporizador);
      gesto.current = null;
      setMovimiento(null);
      if (arrastre.activo && evento.type === 'pointerup') reordenar(arrastre.origen, arrastre.destino);
    }
    async function subir(archivos) {
      if (!archivos.length || cargando.current) return;
      if (archivos.length + fotos.length > 8) { setError('Puedes guardar hasta ocho fotos.'); return; }
      if (archivos.some(f => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 5 * 1024 * 1024)) {
        setError('Usa JPG, PNG o WebP de hasta 5 MB por foto.');
        return;
      }
      const nuevas = fotos.slice();
      setError('');
      setAviso('');
      cargando.current = true;
      setOcupado(true);
      onUploadChange?.(1);
      try {
        for (const archivo of archivos) {
          const datos = new FormData();
          datos.set('image', archivo);
          const respuesta = await fetch('/api/upload', {method: 'POST', body: datos});
          const resultado = await respuesta.json();
          if (!respuesta.ok || !resultado.url) throw new Error(resultado.error || 'No se pudo subir una foto.');
          nuevas.push(resultado.url);
        }
      } catch (e) { setError(e.message); }
      finally {
        if (nuevas.length !== fotos.length) actualizar(nuevas);
        cargando.current = false;
        setOcupado(false);
        onUploadChange?.(-1);
      }
    }
    return h('div', {className: 'span2 editor-fotos-articulo'},
      h('input', {ref: selector, type: 'file', hidden: true, multiple: true, accept: 'image/jpeg,image/png,image/webp',
        disabled: ocupado || fotos.length >= 8, onChange: evento => {
          const archivos = Array.from(evento.target.files);
          evento.target.value = '';
          void subir(archivos);
        }}),
      h('div', {
        onDragOver: evento => { evento.preventDefault(); setSobreRecuadro(!ocupado && fotos.length < 8); },
        onDragLeave: evento => { if (!evento.currentTarget.contains(evento.relatedTarget)) setSobreRecuadro(false); },
        onDrop: evento => {
          evento.preventDefault();
          setSobreRecuadro(false);
          void subir(Array.from(evento.dataTransfer.files));
        }},
        h('button', {type: 'button', className: 'subir-fotos-recuadro' + (sobreRecuadro ? ' sobre-recuadro' : ''),
          disabled: ocupado || fotos.length >= 8, onClick: () => selector.current?.click()},
          h('strong', null, 'Subir fotos'),
          h('span', null, 'Arrastra aquí o pulsa para elegir archivos'),
          h('small', null, fotos.length + ' de 8 · JPG, PNG o WebP · Hasta 5 MB por foto'))),
      ocupado && h('p', {role: 'status'}, 'Subiendo fotos…'),
      error && h('p', {role: 'alert', className: 'error'}, error),
      fotos.length > 1 && h('p', {className: 'muted'}, 'Arrastra para ordenar. En celular, mantén presionada una foto y muévela.'),
      h('div', {className: 'galeria-edicion', ref: lista}, fotos.map((url, i) =>
        h('div', {key: i, 'data-foto-indice': i,
          className: movimiento?.origen === i ? 'foto-seleccionada' : movimiento?.destino === i ? 'foto-destino' : undefined},
          h('button', {type: 'button', className: 'foto-orden', disabled: ocupado,
            'aria-label': 'Ordenar foto ' + (i + 1) + '. Usa las flechas del teclado.',
            onContextMenu: e => e.preventDefault(),
            onPointerDown: e => iniciarOrden(e, i), onPointerMove: moverOrden,
            onPointerUp: terminarOrden, onPointerCancel: terminarOrden, onLostPointerCapture: terminarOrden,
            onKeyDown: e => {
              if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
              e.preventDefault();
              reordenar(i, i + (['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1));
            }},
            h('img', {src: url, alt: '', draggable: false}),
            h('span', null, (i + 1) + (i === 0 ? ' · Portada' : ''))),
          h('button', {type: 'button', className: 'button text', disabled: ocupado,
            onClick: () => actualizar(fotos.filter((_, j) => i !== j)), 'aria-label': 'Quitar foto ' + (i + 1)}, 'Quitar')))),
      h('p', {className: 'estado-orden-fotos', role: 'status'}, aviso));
  }
  return {GaleriaArticulo, FotosInventario, EditorFotosArticulo};
}
