import {useLocal} from './memoria';
const vacio = () => ({
  titulo: '', descripcion: '', imagen: '', fecha: '', hora: '', cuando: '',
  lugar: '', mapa: '', vence: '', publicado: false
});
const fechaLocal = fecha => new Date(fecha + 'T12:00:00').toLocaleDateString('es-EC', {dateStyle: 'long'});
const fechaHora = aviso => [aviso.fecha && fechaLocal(aviso.fecha), aviso.hora].filter(Boolean).join(' · ') || aviso.cuando;
const hoyEcuador = () => new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/Guayaquil'}).format(new Date());
const estado = aviso => aviso.vence && aviso.vence < hoyEcuador() ? 'Caducado' : aviso.publicado ? 'Publicado' : 'Oculto';

export function crearAnuncios({createElement: h, useState, useEffect, useRef}, api, Modal, ImageField) {
  function CarruselAnuncios({anuncios = []}) {
    const [indice, setIndice] = useState(0);
    const [pausa, setPausa] = useState(false);
    const [detalle, setDetalle] = useState(null);
    const pista = useRef(null);
    const toque = useRef(null);
    const cantidad = anuncios.length;
    const actual = cantidad ? indice % cantidad : 0;
    const aviso = anuncios[actual];
    const mover = paso => setIndice(i => (i % cantidad + paso + cantidad) % cantidad);
    useEffect(() => {
      if (pausa || detalle || cantidad < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const timer = setInterval(() => {
        if (!document.hidden && !pista.current?.matches(':hover, :focus-within')) mover(1);
      }, 5000);
      return () => clearInterval(timer);
    }, [pausa, detalle, cantidad, actual]);
    if (!aviso) return null;
    return h('section', {className: 'section wrap anuncios-parroquiales', 'aria-label': 'Anuncios parroquiales'},
      h('div', {className: 'section-heading'}, h('h2', null, 'Anuncios parroquiales'),
        cantidad > 1 && h('div', {className: 'anuncios-controles'},
          h('button', {type: 'button', className: 'button text', onClick: () => mover(-1), 'aria-label': 'Anuncio anterior'}, '←'),
          h('button', {type: 'button', className: 'button text', onClick: () => setPausa(!pausa)}, pausa ? 'Reanudar' : 'Pausar'),
          h('button', {type: 'button', className: 'button text', onClick: () => mover(1), 'aria-label': 'Anuncio siguiente'}, '→'))),
      h('div', {ref: pista, className: 'anuncios-banner',
        onTouchStart: e => { const t = e.touches[0]; toque.current = [t.clientX, t.clientY]; },
        onTouchCancel: () => { toque.current = null; },
        onTouchEnd: e => {
          if (!toque.current || cantidad < 2) return;
          const t = e.changedTouches[0];
          const [x, y] = toque.current;
          toque.current = null;
          if (Math.abs(t.clientX - x) > 45 && Math.abs(t.clientY - y) < 35) mover(t.clientX < x ? 1 : -1);
        }},
        h('button', {key: actual, type: 'button', className: 'anuncio-tarjeta', onClick: () => setDetalle(aviso)},
          h('img', {src: aviso.imagen, alt: ''}),
          h('span', null, aviso.titulo))),
      detalle && h(Modal, {title: detalle.titulo, onClose: () => setDetalle(null)},
        h('img', {src: detalle.imagen, alt: '', className: 'anuncio-detalle-imagen'}),
        fechaHora(detalle) && h('p', null, fechaHora(detalle)),
        detalle.lugar && h('p', null, detalle.lugar),
        detalle.mapa && h('a', {href: detalle.mapa, target: '_blank', rel: 'noopener noreferrer'}, 'Ver ubicación en el mapa'),
        h('p', {className: 'preline'}, detalle.descripcion)));
  }

  function EditorAnuncios({initial, onSaved, solicitud, soloModal, dia}) {
    const filas = initial.anuncios || [];
    const [filtro, setFiltro] = useState('Todos');
    const visibles = filas.map((aviso, i) => ({aviso, i, estado: estado(aviso)}))
      .filter(ficha => filtro === 'Todos' || (ficha.estado === 'Publicado') === (filtro === 'Activos'));
    const [form, setForm] = useState(null);
    useLocal('aviso',form,setForm);
    useLocal('filtroAnuncios',filtro,setFiltro,false);
    const [eliminar, setEliminar] = useState(null);
    const [ocupado, setOcupado] = useState(false);
    const [cargas, setCargas] = useState(0);
    const [error, setError] = useState('');
    const [mensaje, setMensaje] = useState('');
    const inactivo = ocupado || cargas > 0;
    const actualizar = cambio => setForm(anterior => anterior && ({...anterior, aviso: {...anterior.aviso, ...cambio}}));
    async function guardar(lista, confirmacion) {
      if (inactivo) return;
      setOcupado(true);
      setError('');
      setMensaje('');
      try {
        await api('anuncios', {_revision: confirmacion.revision, anuncios: lista});
        setForm(null);
        setEliminar(null);
        await onSaved();
        setMensaje(confirmacion.mensaje);
      } catch (e) { setError(e.message); }
      finally { setOcupado(false); }
    }
    const abrir = (indice, aviso) => {
      setError('');
      setMensaje('');
      setForm({indice, aviso: {...vacio(), ...aviso}, revision: initial._revision});
    };
    useEffect(()=>{
      if(!solicitud)return;
      const i=solicitud.indice;
      abrir(i,i<0?{fecha:solicitud.fecha}:filas[i]);
    },[solicitud]);
    function campo(clave, nombre, opciones = {}) {
      const {multilinea, ...props} = opciones;
      return h('label', null, nombre, h(multilinea ? 'textarea' : 'input',
        {...props, value: form.aviso[clave], onChange: e => actualizar({[clave]: e.target.value})}));
    }
    const mover = (i, paso) => {
      const lista = filas.slice();
      [lista[i], lista[i + paso]] = [lista[i + paso], lista[i]];
      void guardar(lista, {revision: initial._revision, mensaje: 'Orden guardado.'});
    };
    return h('section', {className: 'anuncios-editor'},
      !soloModal && h('div', {className: 'panel-heading'}, h('h2', null, 'Anuncios parroquiales'),
        h('button', {type: 'button', className: 'button primary', disabled: inactivo || !!form || filas.length >= 20,
          onClick: () => abrir(-1, {fecha:dia||''})}, 'Nuevo anuncio')),
      form && h(Modal, {
        title: form.indice < 0 ? 'Nuevo anuncio' : 'Editar anuncio',
        onClose: () => { if (!inactivo) setForm(null); }
      }, h('form', {className: 'anuncios-formulario', onSubmit: evento => {
        evento.preventDefault();
        const lista = filas.slice();
        if (form.indice < 0) lista.push(form.aviso);
        else lista[form.indice] = form.aviso;
        void guardar(lista, {revision: form.revision, mensaje: 'Anuncio guardado.'});
      }},
        h('fieldset', {disabled: ocupado, 'aria-label': 'Datos del anuncio'},
          campo('titulo', 'Título', {required: true, maxLength: 120}),
          campo('descripcion', 'Descripción', {required: true, maxLength: 4000, multilinea: true}),
          h(ImageField, {label: 'Imagen', value: form.aviso.imagen, onChange: imagen => actualizar({imagen}),
            onUploadChange: delta => setCargas(n => n + delta)}),
          h('div', {className: 'anuncios-fechas'},
            campo('fecha', 'Fecha del evento', {type: 'date'}),
            campo('hora', 'Hora del evento', {type: 'time'}),
            campo('vence', 'Mostrar hasta', {type: 'date'})),
          form.aviso.cuando && !form.aviso.fecha && !form.aviso.hora && h('p', {className: 'muted'}, 'Horario anterior: ' + form.aviso.cuando),
          campo('lugar', 'Lugar o dirección', {maxLength: 160}),
          campo('mapa', 'Enlace del lugar en el mapa (opcional)', {type: 'url', maxLength: 2000}),
          h('label', {className: 'checkbox-line'},
            h('input', {type: 'checkbox', checked: form.aviso.publicado, onChange: e => actualizar({publicado: e.target.checked})}), 'Publicado'),
          error && h('p', {className: 'error', role: 'alert'}, error),
          h('div', {className: 'anuncios-controles'},
            h('button', {type: 'submit', className: 'button primary', disabled: inactivo}, 'Guardar anuncio'),
            h('button', {type: 'button', className: 'button text', disabled: inactivo, onClick: () => setForm(null)}, 'Cancelar'))))),
      !soloModal && h('div', {className: 'anuncios-controles', role: 'group', 'aria-label': 'Filtrar anuncios'},
        ['Todos', 'Activos', 'Inactivos'].map(opcion => h('button', {
          key: opcion, type: 'button', className: 'button small ' + (filtro === opcion ? 'primary' : 'outline'),
          'aria-pressed': filtro === opcion, onClick: () => setFiltro(opcion)
        }, opcion))),
      !soloModal && !visibles.length && h('p', {className: 'muted', role: 'status'},
        filtro === 'Todos' ? 'Todavía no hay anuncios.' : filtro === 'Activos' ? 'No hay anuncios activos.' : 'No hay anuncios inactivos.'),
      !soloModal && h('div', {className: 'anuncios-lista'}, visibles.map(({aviso, i, estado: estadoFicha}) =>
        h('article', {className: 'anuncio-ficha', key: i},
          h('img', {src: aviso.imagen, alt: '', loading: 'lazy'}),
          h('div', null, h('small', null, estadoFicha), h('h3', null, aviso.titulo),
            fechaHora(aviso) && h('p', null, fechaHora(aviso)),
            h('div', {className: 'anuncios-controles'},
              h('button', {type: 'button', className: 'button text', disabled: inactivo || !!form, onClick: () => abrir(i, aviso)}, 'Editar'),
              filtro === 'Todos' && h('button', {type: 'button', className: 'button text', disabled: inactivo || !!form || i === 0, onClick: () => mover(i, -1), 'aria-label': 'Subir posición'}, '↑'),
              filtro === 'Todos' && h('button', {type: 'button', className: 'button text', disabled: inactivo || !!form || i === filas.length - 1, onClick: () => mover(i, 1), 'aria-label': 'Bajar posición'}, '↓'),
              h('button', {type: 'button', className: 'button text', disabled: inactivo || !!form, onClick: () => {
                setError('');
                setEliminar({titulo: aviso.titulo, lista: filas.filter((_, j) => j !== i), revision: initial._revision});
              }}, 'Eliminar')))))),
      eliminar && h(Modal, {title: 'Eliminar anuncio', onClose: () => { if (!ocupado) setEliminar(null); }},
        h('p', null, '«' + eliminar.titulo + '» se eliminará para siempre. Esta acción no se puede deshacer.'),
        error && h('p', {className: 'error', role: 'alert'}, error),
        h('div', {className: 'anuncios-controles'},
          h('button', {type: 'button', className: 'button text', disabled: ocupado, onClick: () => setEliminar(null)}, 'Cancelar'),
          h('button', {type: 'button', className: 'button primary', disabled: ocupado,
            onClick: () => guardar(eliminar.lista, {revision: eliminar.revision, mensaje: 'Anuncio eliminado.'})}, 'Eliminar para siempre'))),
      error && !eliminar && !form && h('p', {className: 'error', role: 'alert'}, error),
      mensaje && h('p', {role: 'status'}, mensaje));
  }
  return {CarruselAnuncios, EditorAnuncios};
}
