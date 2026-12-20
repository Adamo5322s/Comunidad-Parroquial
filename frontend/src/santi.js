import {fotosArticulo} from './galeria-articulo.js';

const palabrasComunes = new Set((
  'a al momento con cual cuales cuando cuanto cuanta cuantos cuantas como de del donde el en es ese eso esta estan este esto hay la las le les lo los ' +
  'me mi necesito nos para por puedo puedes pueden que quiero se si su te tiene tienen tenia tenian un una unos unas y hacer hago ' +
  'cuesta cuestan precio precios disponible disponibles disponibilidad agotado agotada queda quedan stock existencia existencias cantidad unidad unidades ' +
  'requisitos requerimiento horario horarios foto fotos fotografia fotografias ver mirar mostrar muestras mandas envias envia ' +
  'ofrecen venden vende comprar compro comprarlo conseguir quisiera saber busco informacion sobre acerca detalle detalles descripcion material hecho hecha medida medidas tamano caracteristicas ' +
  'hola buenas favor todavia aun actualmente ahora mismo vale valen valor sale salen costaria articulo articulos producto productos sacramento sacramentos'
).split(' '));
const equivalencias = {
  cruz: 'crucifijo', cruces: 'crucifijo', crucifijos: 'crucifijo',
  bautizar: 'bautismo', bautizo: 'bautismo', bautizos: 'bautismo',
  casar: 'matrimonio', casarme: 'matrimonio', boda: 'matrimonio',
  biblias: 'biblia', novenas: 'novena', rosarios: 'rosario', imagenes: 'imagen', velas: 'vela', cirios: 'cirio', estampas: 'estampa',
  comuniones: 'comunion', confirmaciones: 'confirmacion', paquetes: 'paquete',
  juego: 'paquete', juegos: 'paquete', set: 'paquete', sets: 'paquete', pack: 'paquete', packs: 'paquete',
  navideno: 'navidad', navidena: 'navidad', navidenos: 'navidad', navidenas: 'navidad', nochebuena: 'navidad'
};
const monedaSanti = new Intl.NumberFormat('es-EC', {style: 'currency', currency: 'USD'});
const intencionProducto = /\b(precio|precios|cuesta|cuestan|vale|valen|valor|sale|salen|costaria|disponible|disponibles|disponibilidad|agotad[oa]|quedan?|stock|existencias?|comprar|comprarlo|venden|vende|tienen|tenian|fotos?|fotografias?|imagenes)\b/;
const fechaSanti = new Intl.DateTimeFormat('es-EC', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
const fechaPublicadaSanti = fecha => /^\d{4}-\d{2}-\d{2}$/.test(fecha || '') ? fechaSanti.format(new Date(fecha)) : '';
const enlaceFotoSanti = url => typeof url === 'string' && /^(\/[^/\\]|https:\/\/)/i.test(url);

function mapaSanti(valor) {
  try {
    const url = new URL(valor);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function responderContactoSanti(texto, datos, tipo, temaAnterior) {
  const ubicacion = /\b(?:direccion|ubicacion|ubicad[oa]s?|mapa|pin|como (?:puedo |podemos )?llegar)\b/.test(texto) ||
    /\bdonde (?:quedan?|estan?|se encuentran?|(?:los |la |lo |les )?encuentro|(?:puedo |podemos )?encontrar(?:los|la|lo|les)?)\b/.test(texto) ||
    /\ben que (?:parte|sector|barrio|calle|ciudad|zona|lugar)\b/.test(texto);
  const preguntaHorario = /\b(horarios?|horas?|hrs?|cuando|que dias?|abren?|atienden?|cierran?|atencion)\b/.test(texto);
  const mencionaDia = /\b(lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|hoy|manana)\b/.test(texto);
  const mencionaMisa = /\b(misas?|eucaristias?|celebraciones liturgicas)\b/;
  const mencionaSecretaria = /\b(secretaria|oficina|despacho)\b/;
  const seguimientoMisa = temaAnterior === 'misa' && mencionaDia &&
    /^(?:y )?(?:el |los |para el )?(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|hoy|manana)$/.test(texto);
  const misas = seguimientoMisa || (mencionaMisa.test(texto) && (preguntaHorario || mencionaDia ||
    /\b(hay|habra|tienen|celebran|celebra|empieza|es la|son las)\b/.test(texto) || /^(la |las )?(misas?|eucaristias?)$/.test(texto)));
  const consultaSecretaria = misas ? texto.split(/\b(?:y|ademas|tambien)\b/).some(parte =>
    mencionaSecretaria.test(parte) && !mencionaMisa.test(parte)) : mencionaSecretaria.test(texto) ||
    /\b(atencion|abren?|atienden?|cierran?)\b/.test(texto);
  const horarioSecretaria = preguntaHorario && consultaSecretaria;
  const whatsapp = /\b(whatsapp|wasap|wsp)\b/.test(texto);
  const telefono = /\b(telefono|contacto|llamar|llamo|contactar|comunicarme)\b/.test(texto);
  const partes = [];
  let mapa = '';
  if (ubicacion) {
    const direccion = datos.address?.trim();
    const publicada = direccion && !/^(direccion )?pendiente de configurar$/i.test(normalizarSanti(direccion));
    mapa = mapaSanti(datos.mapUrl);
    partes.push(publicada ? `Nos encuentras en ${direccion}` : mapa ? 'Puedes ver dónde estamos en el mapa de la parroquia.' :
      'Aún no aparece una dirección en el portal. Secretaría puede indicarte cómo llegar.');
  }
  if (misas) {
    const horario = datos.mass?.trim();
    const pendiente = !horario || /^(?:horarios? de misas? )?(?:por confirmar|pendiente de configurar|sin publicar)(?: en secretaria)?$/.test(normalizarSanti(horario));
    partes.push(pendiente ? 'El horario de misas todavía no está publicado. Puedes confirmarlo con secretaría.' :
      `Este es el horario de misas publicado:\n${horario}`);
  }
  if (horarioSecretaria) partes.push(datos.hours?.trim() ? `Secretaría atiende en este horario:\n${datos.hours.trim()}` :
    'El horario de secretaría aún no está publicado.');

  let enlace = '/#contacto';
  let etiqueta = 'Ver contacto';
  if (whatsapp) {
    const numero = datos.whatsapp?.replace(/\D/g, '');
    partes.push(numero ? `Puedes escribirnos por WhatsApp al +${numero}.` : 'Aún no hay un número de WhatsApp publicado.');
    if (numero && !mapa) {
      enlace = `https://wa.me/${numero}`;
      etiqueta = 'Abrir WhatsApp';
    }
  }
  if (telefono || (tipo === 'contacto' && !partes.length)) partes.push(datos.phone ?
    `Puedes llamar a secretaría al ${datos.phone}.` : 'Puedes ver las vías de contacto en el portal.');
  if (!partes.length && /^(?:(?:que|cual es el|cuales son los) )?horarios?(?: tienen)?$/.test(texto))
    return {texto: '¿Buscas el horario de las misas o el de secretaría?'};

  return partes.length ? {texto: partes.join('\n\n'), enlace: mapa || enlace,
    etiqueta: mapa ? 'Abrir mapa' : etiqueta, tema: misas && !horarioSecretaria ? 'misa' : undefined} : null;
}

function responderParroquia(texto, datos, tipo, temaAnterior) {
  const buscaContacto = /\b(telefono|numero|llamar|llamo|contactar|contacto|hablar|whatsapp|escribir)\b/.test(texto);
  const hablaDelParroco = /\bparroco\b/.test(texto) ||
    /\b(?:padre|cura|sacerdote)(?: (?:actual|titular)| de (?:aqui|esta parroquia|la parroquia|esta iglesia|la iglesia|la comunidad))?\s*$/.test(texto) ||
    /\b(?:padre|cura|sacerdote) (?:actual|titular|de (?:aqui|esta parroquia|la parroquia|esta iglesia|la iglesia|la comunidad))\b/.test(texto) ||
    /\bquien (?:esta a cargo|se encarga|es el encargado) de (?:la|esta) (?:iglesia|parroquia)\b/.test(texto) ||
    /\b(?:padre|cura|sacerdote) que (?:esta a cargo|atiende|celebra|oficia)\b/.test(texto);
  const seguimientoParroco = temaAnterior === 'parroco' &&
    /^(?:y )?(?:(?:cual es |tienes |tiene |me das |me puedes dar |me muestras |me mandas )?(?:su |una |la |el )?(?:foto|imagen|telefono|numero|nombre|whatsapp)|como (?:lo llamo|lo contacto|puedo hablar con el))$/.test(texto);
  const contacto = {enlace: '/#contacto', etiqueta: 'Ver contacto'};

  if ((hablaDelParroco || seguimientoParroco) && !/\b(precio|cuesta|comprar|venden|stock)\b/.test(texto)) {
    const nombre = datos.priestName?.trim();
    if (!nombre) return {...contacto, tema: 'parroco', texto: 'El nombre del párroco todavía no figura en el portal. Puedes consultarlo con secretaría.'};
    if (/\bwhatsapp\b/.test(texto)) return {...contacto, tema: 'parroco',
      texto: 'El portal no publica un WhatsApp directo del párroco. Puedes escribir a secretaría para comunicarte con él.'};
    if (buscaContacto) {
      const telefono = datos.priestPhone?.trim();
      return {...contacto, tema: 'parroco', texto: telefono ? `El teléfono publicado para contactar con ${nombre} es ${telefono}.`
        : `El portal no tiene un teléfono directo publicado para ${nombre}. Puedes comunicarte con secretaría.`};
    }
    const foto = enlaceFotoSanti(datos.priestImage) ? datos.priestImage : '';
    const buscaFoto = /\b(foto|imagen)\b/.test(texto);
    return {tema: 'parroco', texto: buscaFoto ? (foto ? `Te comparto la foto publicada de ${nombre}.`
      : `El párroco es ${nombre}. Todavía no hay una foto suya publicada.`) : `El párroco de la iglesia es ${nombre}.`,
    foto, nombreFoto: nombre};
  }

  if (/\b(?:como se llama|cual es el nombre de|cual es) (?:la|esta) (?:iglesia|parroquia)\b/.test(texto)) {
    return {texto: datos.name ? `La parroquia se llama ${datos.name}.` : 'El nombre todavía no aparece en el portal.'};
  }
  return responderContactoSanti(texto, datos, tipo, temaAnterior);
}

function normalizarSanti(texto) {
  return texto.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function palabrasSanti(texto) {
  return new Set(normalizarSanti(texto).split(' ').filter(p => p && !palabrasComunes.has(p))
    .map(p => Object.hasOwn(equivalencias, p) ? equivalencias[p] : p));
}

function coincidenciasSanti(filas, termino, nombre, adicional = () => '', descripcion = null) {
  const consulta = palabrasSanti(termino);
  if (!consulta.size) return [];
  const orden = filas.map(fila => {
    const titulo = palabrasSanti(nombre(fila));
    const otras = palabrasSanti(adicional(fila));
    const detalles = descripcion && palabrasSanti(descripcion(fila));
    const encontradas = [...consulta].filter(palabra => titulo.has(palabra) || otras.has(palabra) || detalles?.has(palabra));
    const puntaje = encontradas.reduce((total, palabra) => total + (titulo.has(palabra) ? 4 : otras.has(palabra) ? 2 : 1), 0);
    const exacto = titulo.size === consulta.size && [...consulta].every(palabra => titulo.has(palabra));
    const coincideTexto = [...consulta].every(palabra => titulo.has(palabra) || detalles?.has(palabra));
    return {fila, puntaje, cobertura: encontradas.length, exacto, coincideTexto};
  }).filter(r => r.cobertura === consulta.size)
    .sort((a, b) => Number(b.exacto) - Number(a.exacto) || b.puntaje - a.puntaje);
  const buscaCoincidenciasDeTexto = descripcion && consulta.size === 1 && orden.some(r => r.coincideTexto);
  return orden.filter(r => buscaCoincidenciasDeTexto ? r.coincideTexto :
    r.exacto === orden[0].exacto && r.puntaje === orden[0].puntaje).slice(0, 5).map(r => r.fila);
}

function etiquetasProductoSanti(p) {
  return [p.variant, p.category].filter(Boolean).join(' ');
}

function buscarProductosSanti(datos, termino) {
  return coincidenciasSanti(datos.products || [], termino, p => p.name || '', etiquetasProductoSanti, p => p.description || '');
}

const cantidadesSanti = {uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10};
const verboCompraSanti = /\b(?:comprar|compro|compra|compraba|comprara|comprarlas?|comprarlos?|comprase|llevo|llevara|llevaba|llevarme)\b/;
const pideTotalSanti = /\b(?:cuanto|total|seria|saldria|hacia|haria|salia)\b/;
const palabrasCompraSanti = /^(?:todos?|todas?|complet[oa]|seria|saldria|saldran|hacia|haria|salia|total|juntos?|juntas?|cuentame)$/;
const numeroCompraSanti = new RegExp(`\\b(?:${verboCompraSanti.source}|por) (?:las? |los? |unas? |unos? )?(\\d+|${Object.keys(cantidadesSanti).join('|')})\\b(?! (?:cm|mm|pulgadas?)\\b)`);

function responderCompraSanti(texto, datos, anterior) {
  const todos = /\b(tod[oa]s?|complet[oa])\b/.test(texto);
  const compra = verboCompraSanti.test(texto);
  const pideTotal = pideTotalSanti.test(texto) || /^(?:y )?por tod[oa]s?$/.test(texto);
  const tokens = [...palabrasSanti(texto)];
  const numero = texto.match(numeroCompraSanti)?.[1];
  const ids = anterior.productoIds || [];
  const referencia = tokens.filter(p => p !== numero && !palabrasCompraSanti.test(p) && !verboCompraSanti.test(p));
  const heredaCantidad = anterior.pendienteCompra && !pideTotal && !compra && referencia.length && buscarProductosSanti(datos, referencia.join(' ')).length;
  const cotiza = todos && (compra || pideTotal) || numero && (compra || ids.length);
  if (!cotiza && !heredaCantidad) return null;
  const cantidad = !cotiza ? anterior.pendienteCompra.cantidad : todos ? null :
    Object.hasOwn(cantidadesSanti, numero) ? cantidadesSanti[numero] : Number(numero);
  const productos = referencia.length ? buscarProductosSanti(datos, referencia.join(' ')) :
    ids.map(id => (datos.products || []).find(p => p.id === id)).filter(Boolean);
  const productoIds = productos.map(p => p.id);

  if (!productos.length) return {pendienteCompra: {cantidad}, texto: ids.length && !referencia.length ?
    'Los artículos anteriores ya no aparecen en el catálogo. ¿Qué artículo quieres cotizar?' :
    '¿De qué artículo quieres calcular el total? Dime el nombre y reviso el precio y las existencias.'};
  if (!referencia.length && productos.length !== ids.length) return {productoIds,
    texto: 'Una de las opciones anteriores ya no aparece en el catálogo. ¿Quieres calcular solo las que siguen publicadas?'};
  if (cantidad !== null && (!Number.isSafeInteger(cantidad) || cantidad < 1)) return {productoIds, texto: 'Dime cuántas unidades quieres llevar.'};
  if (cantidad !== null && productos.length > 1) return {productoIds, pendienteCompra: {cantidad},
    texto: '¿De cuál de estas opciones quieres esa cantidad?', items: productos.map(p => ({titulo: p.name, detalle: p.variant}))};
  if (productos.some(p => !Number.isSafeInteger(p.price) || p.price < 0 || !Number.isSafeInteger(p.stock) || p.stock < 0)) {
    return {productoIds, texto: 'No pude confirmar el precio o las existencias actuales para calcular el total.'};
  }

  const [primero] = productos;
  if (cantidad !== null && cantidad > primero.stock) return {productoIds,
    texto: `Ahora mismo hay ${primero.stock} de «${primero.name}». ¿Quieres calcular el total con las unidades disponibles?`};

  const lineas = productos.filter(p => p.stock > 0).map(p => ({nombre: p.name, precio: p.price, unidades: cantidad ?? p.stock}));
  if (!lineas.length) return {productoIds, texto: 'Esos artículos están agotados en este momento.'};
  const total = lineas.reduce((suma, linea) => suma + linea.unidades * linea.precio, 0);
  if (!Number.isSafeInteger(total)) return {productoIds, texto: 'No pude calcular un total válido para esa cantidad.'};
  const formato = centavos => monedaSanti.format(centavos / 100);
  const desglose = lineas.map(l => `${l.nombre} · ${l.unidades} × ${formato(l.precio)} = ${formato(l.unidades * l.precio)}`);
  return {productoIds, texto: [`Serían ${formato(total)}.`, ...desglose].join('\n'),
    enlace: '/#catalogo', etiqueta: 'Ver catálogo'};
}

function responderProductos(productos, pideCantidad, sugerencia = false, pideDetalle = false, termino = '') {
  const [primero] = productos;
  const unico = productos.length === 1;
  const precio = p => monedaSanti.format(p.price / 100);
  const estado = p => p.stock > 0 ? 'Disponible' : 'Agotado';
  const consulta = [...palabrasSanti(termino)];
  const detalle = p => {
    const ficha = palabrasSanti([p.name, etiquetasProductoSanti(p)].join(' '));
    const coincideEnDescripcion = consulta.some(palabra => !ficha.has(palabra));
    const descripcion = pideDetalle ? p.description : coincideEnDescripcion && p.description?.slice(0, 160);
    return [p.variant, descripcion].filter(Boolean).join('\n');
  };
  const existencia = p => {
    if (!pideCantidad || !Number.isInteger(p.stock) || p.stock < 0) return '';
    const paquete = palabrasSanti([p.name, p.variant].filter(Boolean).join(' ')).has('paquete');
    const unidad = paquete ? (p.stock === 1 ? 'paquete' : 'paquetes') : (p.stock === 1 ? 'unidad' : 'unidades');
    return p.stock === 0 ? `0 ${unidad} en stock` : `${p.stock} ${unidad} en stock`;
  };
  return {
    texto: unico && sugerencia ? '¿Te refieres a este artículo?' : unico
      ? (pideCantidad ? 'Tenemos '+unidadesSanti(primero,primero.stock)+'.' :
        primero.stock > 0 ? 'Sí, tenemos '+cortoSanti(primero)+'. Cuesta '+precio(primero)+'.' : 'Por ahora se agotó «'+cortoSanti(primero)+'».')
      : 'Encontré estas opciones. Dime cuál te interesa.',
    compacto: unico && !pideDetalle && !sugerencia && !/\b(fotos?|imagenes?|ver|mostrar)\b/.test(normalizarSanti(termino)),
    productoIds: productos.map(p => p.id),
    items: productos.map(p => ({titulo: p.name, detalle: detalle(p),
      precio: precio(p), estado: estado(p), disponible: p.stock > 0, existencia: existencia(p),
      fotos: [...new Set([...fotosArticulo(p), p.image].filter(enlaceFotoSanti))].slice(0, 8)})),
    enlace: '/#catalogo', etiqueta: 'Ver catálogo'
  };
}

function avisosPublicosSanti(ajustes, hoy) {
  return (ajustes.anuncios || []).filter(a => a.publicado && (!a.vence || a.vence >= hoy));
}

function fichaAvisoSanti(aviso) {
  const fecha = fechaPublicadaSanti(aviso.fecha);
  const hora = aviso.hora?.trim() || aviso.cuando?.trim();
  return {titulo: aviso.titulo, fotos: enlaceFotoSanti(aviso.imagen) ? [aviso.imagen] : [], detalle: [
    [...new Set([fecha, hora, aviso.lugar].filter(Boolean))].join(' · '),
    aviso.descripcion
  ].filter(Boolean).join('\n')};
}

function responderAvisosSanti(texto, avisos, interpretacion, avisoAnterior) {
  if (interpretacion && interpretacion.tipo !== 'anuncio') return null;
  const explicito = /\b(anuncios?|avisos?|eventos?|actividades|cartel(?:era)?)\b/.test(texto);
  const consulta = interpretacion?.termino ?? texto;
  const tema = [...palabrasSanti(consulta)].filter(p =>
    !/^(anuncios?|avisos?|eventos?|actividades|celebracion(?:es)?|cartel(?:era)?|proxim[oa]s?|publicad[oa]s?|publicaron|fecha|fechas|dia|dias|hora|horas|lugar|dice|dicen|trata|sera|seran|celebra|celebrara|habra|hacen|hace|hoy|manana|habla|hablan|hablame|cuentame|viene|vienen|nuevo|nuevos)$/.test(p));
  const exacto = avisos.find(a => {
    const titulo = normalizarSanti(a.titulo || '');
    return titulo && (interpretacion ? titulo === normalizarSanti(consulta) : palabrasSanti(titulo).size > 1 && ` ${texto} `.includes(` ${titulo} `));
  });
  let encontrados;
  if (exacto) encontrados = [exacto];
  else if (!interpretacion && avisoAnterior && /^(?:y )?(?:cuando|donde|a que hora|que dia|en que lugar|de que) (?:es|sera|se hace|se celebra|trata|empieza)$/.test(texto)) {
    encontrados = avisos.filter(a => a.titulo === avisoAnterior);
    if (!encontrados.length) return {texto: 'Ese aviso ya no aparece entre los anuncios vigentes.'};
  } else if (tema.length && (explicito || interpretacion ||
    ((tema.length > 1 || /\bnochebuena\b/.test(texto)) && /\b(cuando|donde|fecha|horas?|habra|celebra(?:ra)?)\b/.test(texto) && !intencionProducto.test(texto)))) {
    encontrados = coincidenciasSanti(avisos, tema.join(' '), a => a.titulo || '', a => [a.descripcion, a.lugar].filter(Boolean).join(' '));
  } else if (explicito || interpretacion) encontrados = avisos.slice(0, 4);
  else return null;

  if (!encontrados.length && !(interpretacion || (explicito && !tema.length))) return null;
  const unico = encontrados.length === 1 ? encontrados[0] : null;
  const mapa = unico && /\b(donde|ubicacion|mapa|lugar)\b/.test(texto) ? mapaSanti(unico.mapa) : '';
  return {texto: unico ? 'Te comparto lo que dice el aviso.' : encontrados.length ? 'Encontré estos avisos. ¿Cuál te interesa?' :
    'No encontré un aviso vigente sobre eso.', items: encontrados.map(fichaAvisoSanti), avisoTitulo: unico?.titulo,
    enlace: mapa || '/#inicio', etiqueta: mapa ? 'Ver lugar del evento' : 'Ver anuncios en el inicio'};
}

const erroresSanti=new Map(Object.entries({
 q:'que',k:'que',d:'de',x:'por',pa:'para',dnd:'donde',dond:'donde',keda:'queda',ke:'que',
 ay:'hay',ai:'hay',tinen:'tienen',tnen:'tienen',tienn:'tienen',sirios:'cirios',sirio:'cirio',ciryo:'cirio',ciryos:'cirios',adbiento:'adviento',adbiemto:'adviento',adviendo:'adviento',abiento:'adviento',advientoo:'adviento',aria:'haria',kuantoo:'cuanto',knto:'cuanto',tods:'todos',kntas:'cuantas',kuantas:'cuantas',cuantaz:'cuantas',kuanto:'cuanto',kuantos:'cuantos',kuando:'cuando',kiero:'quiero',kiere:'quiere',aser:'hacer',nesesita:'necesita',
 presio:'precio',presios:'precios',prezio:'precio',kosta:'cuesta',kuesia:'cuesta',balen:'valen',yebo:'llevo',yevo:'llevo',kompro:'compro',todaslas:'todas las',
 vivlia:'biblia',vivlias:'biblias',bivlias:'biblias',bivlia:'biblia',viblia:'biblia',viblias:'biblias',nobenas:'novenas',nobena:'novena',belas:'velas',bela:'vela',rosaryos:'rosarios',paketes:'paquetes',
 orario:'horario',orarios:'horarios',ora:'hora',misaz:'misas',miza:'misa',misas:'misas',iglecia:'iglesia',parroko:'parroco',paroko:'parroco',ubi:'ubicacion',direcsion:'direccion',wsp:'whatsapp',wasap:'whatsapp',
 bautiso:'bautismo',vautiso:'bautismo',bautizo:'bautismo',bautisar:'bautizar',komunion:'comunion',konfirmasion:'confirmacion',rekisitos:'requisitos',nesesito:'necesito',inscripsiones:'inscripciones',anunsios:'anuncios'
}));
const vocabularioSanti='secretaria parroquia parroco horarios ubicacion direccion telefono celebracion eucaristia matrimonio bautismo confirmacion comunion catequesis inscripciones sacramentos requisitos convocatorias anuncios disponibles existencias paquetes rosarios crucifijos biblias novenas'.split(' ');
function corregirSanti(pregunta){
  return normalizarSanti(pregunta).split(' ').map(w=>{
    if(erroresSanti.has(w))return erroresSanti.get(w);
    if(w.length<6||w.length>18||/[^a-z]/.test(w)||vocabularioSanti.includes(w))return w;
    const candidatos=vocabularioSanti.filter(v=>{
      const limite=v.length>=9?2:1;
      if(v[0]!==w[0]||Math.abs(w.length-v.length)>limite)return false;
      let fila=Array.from({length:v.length+1},(_,i)=>i);
      for(let i=0;i<w.length;i++){
        const sig=[i+1];
        for(let j=0;j<v.length;j++)sig.push(Math.min(sig[j]+1,fila[j+1]+1,fila[j]+Number(w[i]!==v[j])));
        fila=sig;
      }
      return fila[v.length]<=limite;
    });
    return candidatos.length===1?candidatos[0]:w;
  }).join(' ');
}
function cotizarListaSanti(texto,datos){
  if(!/\b(cuanto|total|compro|llevo|cuestan|quiero)\b/.test(texto))return null;
  const grupos=[...texto.matchAll(/\b(\d{1,6}) ([a-z ]+?)(?= (?:y |mas )?\d+ |$)/g)];
  if(grupos.length<2)return null;
  if(/\b(cm|mm|pulgadas|dolares|metros|gramos|kg|ml|unidades de|descuento)\b/.test(texto))return null;
  let suma=0;const lineas=[],ids=[];
  for(const [,n,nombre] of grupos){
    const termino=nombre.trim().replace(/ (por favor|en total)$/,'');
    const candidatos=buscarProductosSanti(datos,termino);
    if(candidatos.length!==1||!Number(n))return {texto:'¿Puedes precisar qué artículo y cuántas unidades quieres de «'+termino+'»? Así puedo calcular el total.'};
    const p=candidatos[0];
    if(ids.includes(p.id)||!Number.isSafeInteger(p.stock)||!Number.isSafeInteger(p.price))return {texto:'Necesito una cantidad por cada artículo y precios confirmados para calcular la compra.'};
    if(Number(n)>p.stock)return {texto:'De «'+p.name+'» hay '+p.stock+' unidades. ¿Quieres ajustar la cantidad antes de sumar?'};
    ids.push(p.id);suma+=Number(n)*p.price;
    lineas.push(n+' × '+p.name+' · '+monedaSanti.format(n*p.price/100));
  }
  return {productoIds:ids,texto:lineas.join('\n')+'\nTotal: '+monedaSanti.format(suma/100)};
}
function cortoSanti(p){
  const nombre=p.name.split(/\s+[-–—|]\s+|\s*\(/)[0].trim();
  if(/^juego de velas de adviento\b/i.test(nombre))return 'velas de Adviento';
  return nombre.length>52?nombre.slice(0,49).replace(/\s+\S*$/,'')+'…':nombre;
}
function unidadesSanti(p,n){
  const nombre=cortoSanti(p);
  const paquete=palabrasSanti([p.name,p.variant].join(' ')).has('paquete');
  if(paquete)return n+' paquete'+(n===1?'':'s')+' de '+nombre.replace(/^(juego|paquete|set|pack) de /i,'');
  if(/^(cirio|rosario|crucifijo|biblia|novena|vela)$/i.test(nombre))return n+' '+nombre.toLowerCase()+(n===1?'':'s');
  return n+' '+(n===1?'unidad':'unidades')+' de '+nombre;
}
function dialogoSanti(texto,datos,anterior){
  const catalogo=datos.products||[];
  if(anterior.paquetePendiente){
    const n=texto.match(/^(?:quiero |serian )?(\d+|uno|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)(?: paquetes?)?$/)?.[1];
    if(n)texto=anterior.paquetePendiente.replace(/\b\d+ (?:de )?velas?\b/,Number(n==='un'?1:cantidadesSanti[n]||n)+' paquetes de velas');
  }
  if(anterior.aclararGrupo){
    if(/^(?:si |quiero )?(?:todo|todos|todas|todas las existencias|todo lo disponible|todo el stock)$/.test(texto))texto='cuanto por todo junto';
    if(/^(?:quiero )?(?:uno|una|1) de cada(?: uno| una| articulo)?$/.test(texto))texto='cuanto por ambos uno de cada';
  }
  const previo=anterior.productoIds||[];
  const previos=anterior.grupoIds||previo;
  const unoCada=/\b(?:uno|una|1) de cada\b/.test(texto);
  if(unoCada)texto=texto.replace(/\b(?:uno|una|1) de cada(?: uno| una| articulo)?\b/, " ");
  const juntos=unoCada||/\b(ambos|ambas|los dos|las dos|esos dos|esas dos|todo junto|todos juntos|todas juntas|todo eso|los dos juntos|todo lo anterior|de los dos)\b/.test(texto);
  const todo=/\b(tod[ao]s?|complet[ao]s?|el stock entero|lo que queda|cuanto queda en total)\b/.test(texto);
  const consultaTotal=/\b(cuanto|suma|total|sumaria|cobrarian|cobran|costarian|costaria|saldrian|saldria|seria|haria|hace|hacen|pago|pagaria|gastaria|gastare|valen|cuestan|compro|llevo|llevarme|por todo|por todos|por todas|por ambos|por los dos|por las dos|saldran|son|sumando)\b/.test(texto);
  const cantidad=/\b(cuant[oa]s|stock|cantidad|existencias?|quedan|cuantas hay|cuanto hay)\b/.test(texto);
  const precio=/\b(precios?|vale|valen|cuesta|cuestan|cuanto|cuestan|a como|costaria|salen)\b/.test(texto);
  if(/\b(foto|fotos|detalles|descripcion|medidas|material|anuncios?|misa|sacramento|horarios?|inscripciones|descuento|envio|excepto|menos|sin|mitad|cada uno de los|solo si)\b/.test(texto))return null;
  const partes=texto.replace(/^y /,'').split(/ (?:y|mas|junto con|ademas de|sumado a) /);
  const varias=partes.length>1;
  const usaGrupo=juntos||previos.length>1&&/\b(todo|todo junto|todo eso|todo en total|entre todo|sumando todo)\b/.test(texto);
  const calcular=unoCada||consultaTotal&&(todo||juntos||varias&&/\d/.test(texto))&&!/\b(cuantos|cuantas|cantidad)\b/.test(texto);
  const sigue=/^(?:y |tambien |ahora |en cuanto a |que tal )/.test(texto)||!!anterior.consulta&&texto.split(' ').length<4;
  if(!calcular&&!varias&&!cantidad&&!precio&&!sigue)return null;
  const limpiar=t=>t.replace(/\b(?:entre|absolutamente|sumaria|costaria|cobrarian|cobras|cobran|comprando|compre|llevara|adquirir|todos?|todas?|ambos|ambas|junt[ao]s?|seria|serian|costarian|costaria|saldria|saldrian|saldra|saldran|suma|sumando|hace|hacen|hacia|haria|harian|daria|gastaria|gastare|pago|pagaria|total|cuesta|cuestan|vale|valen|llevo|llevarme|llevar|compro|comprar|comprara|comprase|comprando|comprarlas|comprarlos|comprarlo|llevarlos|llevarlas|llevaria|estan|tambien|tal|toda|complet[ao]s?|digame|dime|santi|podrias|decir|calcula|calculame|daria|gastaria|entero|quedaria|todito|ustedes|debo|pagar|ser|los dos|las dos|esos dos|esas dos|cosas|son|eso|esos|esas|sumas|sabes|necesitaria)\b/g,' ').replace(/\s+/g,' ').trim();
  const lineas=[];
  const porId=id=>catalogo.find(p=>p.id===id);
  const contexto=usaGrupo?previos:previo;
  if(!varias&&contexto.length&&(juntos&&!/[0-9]/.test(texto)&&!palabrasSanti(limpiar(texto.replace(/\b(los|las|esas|esos) dos\b/g,''))).size||!palabrasSanti(limpiar(texto)).size)){
    if(contexto.some(id=>!porId(id)))return {texto:'Cambió el catálogo. ¿Qué artículos quieres que revise?'};
    for(const id of contexto)lineas.push({p:porId(id),n:unoCada?1:undefined});
  }else{
    for(const parte of partes){
      const limpia=limpiar(parte);
      const match=limpia.match(/\b(\d{1,6}|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/);
      if(match&&(!varias||/\b(cm|mm|pulgadas|metros|gramos|ml|kg)\b/.test(limpia)))return null;
      const termino=match?limpia.replace(match[0],''):limpia;
      const opciones=buscarProductosSanti(datos,termino);
      if(!opciones.length){
        if(varias&&lineas.length&&calcular)return {texto:'No encontré «'+termino.trim()+'». ¿Cómo aparece en el catálogo?'};
        return null;
      }
      if(opciones.length>1){
        if(!varias&&!calcular)return null;
        return {texto:'¿Cuál quieres incluir: '+opciones.map(cortoSanti).join(' o ')+'?',items:responderProductos(opciones,false).items};
      }
            const producto=opciones[0];
      if(match&&/\bvelas?\b/.test(termino)&&!palabrasSanti(termino).has('paquete')&&palabrasSanti(producto.name).has('paquete'))
        return {paquetePendiente:texto,texto:'Las velas se venden por paquete. ¿Cuántos paquetes quieres incluir?'};
      lineas.push({p:producto,n:unoCada?1:match?Number(cantidadesSanti[match[0]]||match[0]):undefined});
    }
  }
  if(!lineas.length)return null;
  const ids=lineas.map(x=>x.p.id);
  if(new Set(ids).size!==ids.length)return {texto:'Ese artículo aparece dos veces. ¿Cuántas unidades quieres en total?'};
  const grupoIds=sigue&&!varias?[...new Set([...previos,...ids])].slice(-6):ids;
  const respuesta={productoIds:ids,grupoIds};
  if(lineas.some(({p})=>!Number.isSafeInteger(p.stock)||p.stock<0||!Number.isSafeInteger(p.price)||p.price<0))return {texto:'No pude confirmar el precio o las existencias. ¿Lo consultamos con secretaría?'};
  const unir=lista=>new Intl.ListFormat('es').format(lista);
  const dinero=n=>monedaSanti.format(n/100);
  if(calcular){
    if(!todo&&lineas.some(x=>x.n===undefined))return {...respuesta,aclararGrupo:true,texto:'¿Quieres uno de cada artículo o todas las existencias?'};
    if(todo&&lineas.some(x=>x.n!==undefined))return {...respuesta,texto:'¿Qué cantidad quieres de cada artículo?'};
    let suma=0;
    const detalle=[];
    for(const {p,n=p.stock} of lineas){
      if(!p.stock)return {...respuesta,texto:'Se agotó «'+cortoSanti(p)+'». ¿Calculamos solo lo disponible?'};
      if(n>p.stock||!n)return {...respuesta,texto:'Tenemos '+unidadesSanti(p,p.stock)+'. ¿Qué cantidad quieres?'};
      suma+=p.price*n;
      detalle.push(unidadesSanti(p,n));
    }
    if(!Number.isSafeInteger(suma))return {texto:'No pude calcular esa cantidad.'};
    return {...respuesta,texto:'Por '+unir(detalle)+' serían '+dinero(suma)+' en total.'};
  }
  const stock=cantidad||(!precio&&sigue&&anterior.consulta==='cantidad');
  const coste=precio||(!cantidad&&sigue&&anterior.consulta==='precio');
  if(!stock&&!coste&&!varias)return null;
  const productos=lineas.map(x=>x.p);
  const ficha=responderProductos(productos,stock);
  const frases=productos.map(p=>{
    if(!p.stock)return 'Se agotó «'+cortoSanti(p)+'».';
    if(stock){
      const piezas=p.name.match(/\b(?:set|paquete|juego|pack) de (\d{1,3})\b/i)?.[1];
      if(piezas&&/\bvelas de adviento\b/i.test(p.name))return 'Tenemos '+p.stock+' '+(p.stock===1?'paquete':'paquetes')+' de '+piezas+' velas de Adviento. '+(precio?'Cada paquete cuesta '+dinero(p.price)+'.':'En total son '+(p.stock*Number(piezas))+' velas.');
      return 'Tenemos '+unidadesSanti(p,p.stock)+'.'+(precio?' Cada '+(piezas?'paquete':'unidad')+' cuesta '+dinero(p.price)+'.':'');
    }
    return palabrasSanti(p.name).has('paquete')?'El paquete de '+cortoSanti(p).replace(/^(juego|paquete|set|pack) de /i,'')+' cuesta '+dinero(p.price)+'.':cortoSanti(p)+' cuesta '+dinero(p.price)+'.';
  });
  return {...ficha,...respuesta,consulta:stock?'cantidad':'precio',texto:frases.join(' '),compacto:true};
}

export function responderSanti(pregunta, datos, interpretacion, anterior = {}) {
  anterior=anterior||{};
  const texto = corregirSanti(pregunta);
  if(!interpretacion&&!/\d[.,]\d/.test(pregunta)){
    const dialogo=dialogoSanti(texto,datos,anterior);if(dialogo)return dialogo;
    const lista=cotizarListaSanti(texto,datos);if(lista)return lista;
  }
  const tipo = interpretacion?.tipo;
  const termino = interpretacion?.termino || texto;
  if (!tipo && /^(?:(?:hola|buenos dias|buenas tardes|buenas noches|buenas)(?: santi)?|que puedes hacer|en que me puedes ayudar)$/.test(texto))
    return {texto: '¡Hola! Soy Santi. Puedo ayudarte con los horarios de misa, el párroco, los sacramentos y el catálogo. ¿Qué te gustaría saber?'};
  if (!tipo && /^(muchas gracias|gracias|mil gracias|gracias santi)$/.test(texto))
    return {texto: '¡Con gusto! Si tienes otra pregunta, aquí estoy.', productoIds: anterior.productoIds,
      pendienteCompra: anterior.pendienteCompra, tema: anterior.tema, avisoTitulo: anterior.avisoTitulo};
  if (!tipo) {
    const compra = responderCompraSanti(texto, datos, anterior);
    if (compra) return compra;
  }
  const ajustes = datos.settings || {};
  const hoy = new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/Guayaquil'}).format(new Date());
  const respuestaAvisos = responderAvisosSanti(texto, avisosPublicosSanti(ajustes, hoy), interpretacion, anterior.avisoTitulo);
  if (respuestaAvisos) return respuestaAvisos;
  if (!tipo || tipo === 'contacto') {
    const respuestaParroquia = responderParroquia(texto, ajustes, tipo, anterior.tema);
    if (respuestaParroquia) return respuestaParroquia;
  }
  if (tipo === 'ninguno') return null;
  const pideCantidad = /\b(cuantos|cuantas|cantidad|stock|existencias?)\b/.test(texto);
  const pideProducto = intencionProducto.test(texto) || pideCantidad;
  const pideDetalle = /\b(descripcion|detalles?|material|hecho|hecha|medidas?|tamano|caracteristicas)\b/.test(texto);
  if (!tipo && /^(?:que|cuales) (?:son los )?(?:sacramentos(?: ofrecen| hay| tienen)?|servicios parroquiales(?: ofrecen| hay| tienen)?)$/.test(texto)) {
    const nombres = (datos.services || []).map(s => s.name).filter(Boolean);
    return {texto: nombres.length ? `En el portal puedes consultar ${new Intl.ListFormat('es').format(nombres)}. ¿Sobre cuál quieres saber más?`
      : 'Aún no hay fichas de sacramentos publicadas.', enlace: '/#sacramentos', etiqueta: 'Ver sacramentos'};
  }
  if (!tipo && /^(?:que|cuales) (?:venden|ofrecen|hay en el catalogo|articulos (?:venden|tienen))$/.test(texto)) {
    const categorias = [...new Set((datos.products || []).map(p => p.category).filter(Boolean))];
    return {texto: categorias.length ? `En el catálogo puedes encontrar estas categorías: ${new Intl.ListFormat('es').format(categorias)}. ¿Qué buscas?`
      : 'Todavía no aparecen categorías con artículos publicados.', enlace: '/#catalogo', etiqueta: 'Ver catálogo'};
  }
  if (!tipo && /\b(?:cuentame (?:de|sobre) (?:la|esta) parroquia|quienes somos|acerca de (?:la|esta) parroquia)\b/.test(texto)) {
    const bloque = (ajustes.homeSections || []).find(s => s.visible && s.description && /^(bienvenida|texto)$/.test(s.type));
    const descripcion = bloque?.description || ajustes.heroDescription;
    return {texto: [ajustes.name && `Te cuento sobre ${ajustes.name}.`, descripcion].filter(Boolean).join('\n\n') ||
      'Puedes conocer a la comunidad en el inicio del portal.', enlace: '/#inicio', etiqueta: 'Ver portal parroquial'};
  }
  const palabras = palabrasSanti(termino);
  const soloPideImagen = anterior.productoIds?.length && palabras.size === 1 && palabras.has('imagen') &&
    /\b(ver|mostrar|muestras|envias|mandas)\b/.test(texto);
  if (!tipo && (((pideProducto || pideDetalle) && !palabras.size) || soloPideImagen)) {
    if (!anterior.productoIds?.length) return {texto: '¿De qué artículo quieres saber? Dime su nombre y lo busco en el catálogo.'};
    const productos = (datos.products || []).filter(p => anterior.productoIds.includes(p.id));
    return productos.length ? responderProductos(productos, pideCantidad, false, pideDetalle,texto) : {texto: 'Ese artículo ya no aparece en el catálogo. ¿Quieres buscar otro?'};
  }
  const consultaTramite = !tipo && !pideProducto && /\b(requisitos|papeles|documentos|que (?:necesito|debo|tengo que)|como (?:hago|puedo)|quiero|quisiera)\b/.test(texto);
  const tramites = consultaTramite ? [...palabrasSanti(texto)].filter(p =>
    /^(bautismo|matrimonio|comunion|confirmacion)$/.test(p)) : [];
  const servicios = tipo && tipo !== 'sacramento' ? [] : coincidenciasSanti(datos.services || [],
    tramites.length === 1 ? tramites[0] : termino, f => f.name || '');
  const productos = tipo && tipo !== 'producto' ? []
    : buscarProductosSanti(datos, termino);
  const pideConvocatoria = tipo === 'convocatoria' || (!tipo && /\b(convocatoria|convocatorias|inscripcion|inscripciones|fecha|fechas)\b/.test(texto));
  if (pideConvocatoria) {
    const vigentes = (datos.campaigns || []).filter(f => !['cancelada', 'finalizada'].includes(f.status) && f.date >= hoy);
    const buscarPor = palabrasSanti(termino);
    for (const palabra of ['convocatoria', 'convocatorias', 'inscripcion', 'inscripciones', 'fecha', 'fechas', 'proxima', 'proximas', 'abierta', 'abiertas', 'cupo', 'cupos']) buscarPor.delete(palabra);
    const resultados = buscarPor.size
      ? coincidenciasSanti(vigentes, [...buscarPor].join(' '), f => f.title || '') : vigentes.slice(0, 5);
    if (resultados.length) return {texto: 'Convocatorias publicadas', items: resultados.map(f => ({
      titulo: f.title, detalle: [f.date && `Celebración: ${fechaPublicadaSanti(f.date)}`,
        f.end && `Inscripciones hasta el ${fechaPublicadaSanti(f.end)}`,
        Number.isInteger(f.capacity) && f.capacity > 0 && `Cupos publicados: ${f.capacity}`].filter(Boolean).join('\n')
    })), enlace: '/#convocatorias', etiqueta: 'Ver convocatorias'};
    if (tipo === 'convocatoria') return null;
  }
  if (servicios.length && (!productos.length || !pideProducto)) return {
    texto: servicios.length === 1 ? 'Claro, te comparto lo que indica la parroquia para este sacramento.' : 'Encontré estas opciones. ¿Cuál te interesa?',
    items: servicios.map(f => ({titulo: f.name, detalle: [f.requirements && `Requisitos: ${f.requirements}`,
      f.schedule && `Preparación y horarios: ${f.schedule}`, f.contribution && `Aporte: ${f.contribution}`]
      .filter(Boolean).join('\n\n') || f.intro || 'Consulta la ficha para más información.'})),
    enlace: '/#sacramentos', etiqueta: 'Ver sacramentos'
  };
  if (productos.length) return responderProductos(productos, pideCantidad, tipo === 'producto', pideDetalle, termino);
  return null;
}

export function crearSanti({createElement: h, useState, useRef, useEffect}, api) {
  const noEncontrado = {texto: 'No encontré esa información en el portal. ¿Me cuentas un poco más de lo que buscas? También puedes consultarlo con secretaría.',
    enlace: '/#contacto', etiqueta: 'Contactar con secretaría'};

  function mostrarItem(item, indice) {
    return h('div', {key: indice, className: 'santi-resultado'},
      h('strong', null, item.titulo),
      item.detalle && h('p', null, item.detalle),
      item.estado && h('div', {className: 'santi-datos-producto'},
        h('span', {className: 'santi-precio'}, item.precio),
        h('span', {className: 'santi-stock', 'data-disponible': item.disponible}, item.existencia || item.estado)),
      item.fotos?.length > 0 && h('div', {className: 'santi-galeria'},
        h('div', {className: 'santi-fotos'}, item.fotos.slice(0, 3).map((foto, numero) => mostrarFoto(foto, numero, item.titulo))),
        item.fotos.length > 3 && h('details', null,
          h('summary', null, `+${item.fotos.length - 3} fotos`),
          h('div', {className: 'santi-fotos'}, item.fotos.slice(3).map((foto, numero) => mostrarFoto(foto, numero + 3, item.titulo))))));
  }

  function mostrarFoto(foto, numero, titulo) {
    return h('a', {key: foto, href: foto, target: '_blank', rel: 'noopener noreferrer',
      'aria-label': `Abrir foto ${numero + 1} de ${titulo} en otra pestaña`},
      h('img', {src: foto, alt: `${titulo}, foto ${numero + 1}`, loading: 'lazy'}));
  }

  return function Santi() {
    const [abierto, setAbierto] = useState(false);
    const [pregunta, setPregunta] = useState('');
    const [turnos, setTurnos] = useState([]);
    const [ocupado, setOcupado] = useState(false);
    const enCurso = useRef(false);
    const mensajes = useRef(null);
    const lanzador = useRef(null);
    const entrada = useRef(null);
    useEffect(() => {
      if (!abierto) return;
      const destino = window.matchMedia('(pointer: coarse)').matches ? mensajes : entrada;
      destino.current?.focus({preventScroll: true});
    }, [abierto]);
    useEffect(() => {
      const registro = mensajes.current;
      if (!abierto || !registro) return;
      const respuesta = registro.querySelector('.santi-turno:last-child .santi-respuesta');
      if (respuesta && respuesta.offsetHeight > registro.clientHeight) {
        registro.scrollTop += respuesta.getBoundingClientRect().top - registro.getBoundingClientRect().top - 12;
      } else {
        registro.scrollTop = registro.scrollHeight;
      }
    }, [abierto, turnos, ocupado]);

    function cerrar() {
      setAbierto(false);
      lanzador.current?.focus({preventScroll: true});
    }

    async function consultar(texto) {
      const consulta = texto.trim().slice(0, 300);
      if (!consulta || enCurso.current) return;
      enCurso.current = true;
      setOcupado(true);
      setPregunta('');
      setTurnos(actuales => [...actuales.slice(-18), {pregunta: consulta}]);
      let respuesta;
      try {
        const datos = await api('public');
        if (datos.databaseReady === false || datos.configured === false) {
          respuesta = {texto: 'No pude confirmar los datos actuales de la parroquia.',
            enlace: '/#contacto', etiqueta: 'Contactar con secretaría'};
        } else {
          const anterior = turnos.at(-1)?.respuesta;
          respuesta = responderSanti(consulta, datos, undefined, anterior);
          if (!respuesta) {
            const interpretacion = await api('santi/interpretar', {pregunta: corregirSanti(consulta).slice(0,300)}).catch(() => null);
            respuesta = noEncontrado;
            if (interpretacion && interpretacion.tipo !== 'ninguno') {
              const vigentes = await api('public');
              if (vigentes.databaseReady === false || vigentes.configured === false) {
                respuesta = {texto: 'No pude confirmar los datos actuales de la parroquia.',
                  enlace: '/#contacto', etiqueta: 'Contactar con secretaría'};
              } else {
                respuesta = responderSanti(consulta, vigentes, interpretacion, anterior) || noEncontrado;
              }
            }
          }
        }
      } catch {
        respuesta = {texto: 'No pude consultar el portal ahora. Inténtalo otra vez.'};
      } finally {
        setTurnos(actuales => actuales.map((turno, i) => i === actuales.length - 1 ? {...turno, respuesta} : turno));
        enCurso.current = false;
        setOcupado(false);
      }
    }

    const icono = () => h('span', {className: 'santi-icono', 'aria-hidden': true});
    return h('div', {className: 'santi'},
      h('button', {className: 'santi-abrir', type: 'button', ref: lanzador,
        'aria-label': abierto ? 'Cerrar chat con Santi' : 'Abrir chat con Santi',
        'aria-expanded': abierto, 'aria-controls': abierto ? 'santi-panel' : undefined, 'aria-haspopup': 'dialog',
        onClick: () => abierto ? cerrar() : setAbierto(true)}, icono()),
      abierto && h('section', {className: 'santi-panel', id: 'santi-panel', role: 'dialog', 'aria-labelledby': 'santi-titulo',
        onKeyDown: e => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } }},
        h('header', {className: 'santi-cabecera'},
          h('span', {className: 'santi-avatar'}, icono()),
          h('h2', {id: 'santi-titulo'}, 'Santi'),
          h('button', {className: 'santi-cerrar', type: 'button', 'aria-label': 'Minimizar chat con Santi', onClick: cerrar}, '−')),
        h('div', {className: 'santi-chat'},
          h('div', {className: 'santi-mensajes', ref: mensajes, tabIndex: 0, role: 'log', 'aria-label': 'Conversación con Santi'},
            h('p', {className: 'santi-respuesta'}, '¡Hola! Soy Santi, el asistente de la parroquia. ¿En qué te puedo ayudar?'),
            turnos.map((turno, i) => h('div', {key: i, className: 'santi-turno'},
              h('p', {className: 'santi-pregunta'}, turno.pregunta),
              turno.respuesta && h('div', {className: 'santi-respuesta'},
                h('p', null, turno.respuesta.texto),
                turno.respuesta.foto && h('div', {className: 'santi-fotos'}, mostrarFoto(turno.respuesta.foto, 0, turno.respuesta.nombreFoto)),
                turno.respuesta.compacto ? h('details',null,h('summary',null,'Ver ficha y fotos'),turno.respuesta.items.map(mostrarItem)) : turno.respuesta.items?.map(mostrarItem),
                !turno.respuesta.compacto && turno.respuesta.enlace && (turno.respuesta.enlace.startsWith('https://')
                  ? h('a', {href: turno.respuesta.enlace, target: '_blank', rel: 'noopener noreferrer'}, turno.respuesta.etiqueta)
                  : h('a', {href: turno.respuesta.enlace, onClick: () => setAbierto(false)}, turno.respuesta.etiqueta))))),
            ocupado && h('p', {className: 'santi-consultando', role: 'status'}, 'Santi está consultando…')),
          h('form', {className: 'santi-formulario', onSubmit: e => { e.preventDefault(); void consultar(pregunta); }},
            h('input', {type: 'text', ref: entrada, maxLength: 300, value: pregunta, 'aria-label': 'Pregunta para Santi',
              placeholder: 'Ej. ¿Tienen crucifijos?', onChange: e => setPregunta(e.target.value)}),
            h('button', {type: 'submit', className: 'button primary', disabled: ocupado || !pregunta.trim()}, 'Enviar')))));
  };
}






