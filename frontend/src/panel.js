import {useLocal} from './memoria';
export function crearPanel({createElement:h,useState,useEffect}){
 const paginas={inicio:'Inicio',catalogo:'Catálogo',sacramentos:'Sacramentos',convocatorias:'Convocatorias',contacto:'Contacto'};
 function PanelParroquia({salir,visual,datos}){
  const [ver,cambiar]=useState(false),[pagina,elegir]=useState('inicio');
  useLocal('vistaEditor',{ver,pagina},b=>{cambiar(!!b.ver);if(Object.hasOwn(paginas,b.pagina))elegir(b.pagina)},false);
  return h('section',null,h('div',{className:'panel-modo'},
   h('div',null,h('strong',null,ver?'Menús y páginas':'Datos de la parroquia'),h('small',null,ver?'Elige una página y pulsa sus elementos para editar. Guarda todas las páginas juntas.':'Edita la información general o activa la vista gráfica para personalizar el portal.')),
   h('button',{type:'button',role:'switch','aria-checked':ver,onClick:()=>salir(()=>cambiar(!ver))},'Vista gráfica',h('i'))),
   ver&&h('div',{className:'panel-paginas'},Object.entries(paginas).map(([k,v])=>h('button',{key:k,type:'button','aria-pressed':pagina===k,onClick:()=>elegir(k)},v))),
   ver?visual(pagina):datos);
 }
 function TemaPanel(){
  const [oscuro,set]=useState(document.documentElement.classList.contains('cp-noche'));
  return h('button',{type:'button',role:'menuitemcheckbox','aria-checked':oscuro,onClick:()=>{
   const activo=!oscuro;set(activo);document.documentElement.classList.toggle('cp-noche',activo);
   try{localStorage.setItem('cp-tema',activo?'oscuro':'claro')}catch{}
  }},h('span',{'aria-hidden':true},oscuro?'☀':'☾'),oscuro?'Modo claro':'Modo oscuro');
 }
 function GuiaPanel({tab,titulo}){
  const pasos=titulo==="Dónde se guardan los datos"?["pgAdmin","comunidadparroquial","Tablas de dbo"]:titulo==="Cómo registrar una venta"?["Inventario","Registrar movimiento","Venta y cantidad"]:{
    Resumen:['Inicio del trabajo','Pendientes de hoy','Abrir calendario'],
    Inventario:['Inventario','Elegir artículo','Registrar movimiento'],
    Movimientos:['Movimientos','Filtrar fechas','Revisar historial'],
    Reportes:['Reportes','Elegir período','Consultar resultados'],
    Configuración:['Datos y páginas','Vista gráfica','Editar y guardar'],
    'Editar inicio':['Editar inicio','Elegir sección','Guardar cambios'],
    Sacramentos:['Sacramentos','Editar información','Guardar cambios'],
    Convocatorias:['Calendario','Elegir día','Crear actividad'],
    Categorías:['Categorías','Nueva categoría','Guardar'],
    Personal:['Personal','Invitar','Asignar permisos']
  }[tab]||[tab,'Revisar opciones','Guardar cambios'];
  const [paso,set]=useState(0);
  useEffect(()=>set(0),[tab]);
  return h('div',{className:'guia-panel'},h('div',null,pasos.map((v,i)=>h('button',{type:'button',key:i,'aria-pressed':paso===i,onClick:()=>set(i)},h('b',null,i+1),v))),
   h('section',null,h('strong',null,pasos[paso]),
    tab==='Convocatorias'?h('div',{className:'guia-mes'},Array.from({length:14},(_,i)=>h('span',{key:i,className:i===9&&paso?'activo':''},i+1))):
    h('div',{className:'guia-muestra'},[0,1,2].map(i=>h('span',{key:i,className:i===paso?'activo':''},h('b',null,['▤','✎','✓'][i]),pasos[i]))),
    h('button',{type:'button',onClick:()=>set((paso+1)%3)},paso===2?'Repetir ejemplo ↻':pasos[paso+1]+' →')));
 }
 return {PanelParroquia,TemaPanel,GuiaPanel};
}
export function cargarTema(){
 try{if(location.pathname.startsWith('/admin'))document.documentElement.classList.toggle('cp-noche',localStorage.getItem('cp-tema')==='oscuro')}catch{}
}

