import {useLocal} from './memoria';
export function crearCalendario(ReactCal,estado,EditorAnuncios,Modal,api) {
  const {createElement:h,useState}=ReactCal;
  const hoy=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guayaquil'}).format(new Date());
  const iso=d=>d.toISOString().slice(0,10);
  const fecha=(s,options)=>new Date(s+'T12:00:00Z').toLocaleDateString('es-EC',{...options,timeZone:'UTC'});
  const etiquetas={start:'Inicio de inscripciones',end:'Cierre de inscripciones',date:'Celebración',aviso:'Anuncio',nota:'Recordatorio'};
  function ResumenAgenda({notas,ir}){
    const pendientes=notas?.filter(n=>!n.hecho&&n.fecha<=hoy())||[];
    if(!pendientes.length)return null;
    return h('button',{type:'button',className:'agenda-resumen',onClick:ir},
      h('strong',null,'Pendientes hasta hoy ('+pendientes.length+')'),h('span',null,pendientes.slice(0,3).map(n=>[n.hora,n.titulo].filter(Boolean).join(' · ')).join(' / ')),h('b',null,'Abrir calendario →'));
  }
  function Calendario({items,abrir,admin,settings,notas,onSaved}) {
    const actual=hoy();
    const [dia,elegir]=useState(actual);
    const [vista,ver]=useState('Mes');
    const [nuevo,crear]=useState(false);
    const [solicitud,pedir]=useState(null);
    const [nota,editar]=useState(null);
    const [ocupado,bloquear]=useState(false);
    const [error,avisar]=useState('');
    const [confirmar,borrar]=useState(false);
    const [year,month]=dia.split('-').map(Number);
    const offset=(new Date(Date.UTC(year,month-1,1)).getUTCDay()+6)%7;
    const cantidad=Math.ceil((offset+new Date(Date.UTC(year,month,0)).getUTCDate())/7)*7;
    const mes=dia.slice(0,7);
    const listo=Array.isArray(notas);
    useLocal('agenda',{dia,vista},b=>{if(/^\d{4}-\d{2}-\d{2}$/.test(b.dia))elegir(b.dia);if(admin&&['Mes','Anuncios','Recordatorios'].includes(b.vista))ver(b.vista)},false);
    useLocal('nota',nota,editar,true,admin&&listo);
    const avisos=admin?settings.anuncios||[]:[];
    const eventos=[
      ...items.flatMap(c=>['start','end','date'].filter(k=>c[k]).map(k=>({c,k,d:c[k],titulo:c.title,info:estado(c)+(c.anunciar&&c.image&&c.date>=actual&&!['cancelada','finalizada'].includes(c.status)?' · En anuncios':''),editar:()=>abrir('campaign',c,'Editar convocatoria')}))),
      ...avisos.map((a,i)=>({c:{id:i},k:'aviso',d:a.fecha||a.vence,titulo:a.titulo,hora:a.hora,info:(a.fecha?'':'Vencimiento · ')+(a.vence&&a.vence<actual?'Caducado':a.publicado?'Publicado':'Oculto'),editar:()=>pedir({indice:i})})).filter(x=>x.d),
      ...(notas||[]).map(n=>({c:n,k:'nota',d:n.fecha,hora:n.hora,titulo:n.titulo,info:n.hecho?'Completado':n.fecha<actual?'Vencido':'Privado',editar:()=>abrirNota(n)}))
    ].sort((a,b)=>a.d.localeCompare(b.d)||(a.hora||'').localeCompare(b.hora||''));
    const mover=n=>elegir(iso(new Date(Date.UTC(year,month-1+n,1))));
    const boton=(txt,accion,clase='',extra={})=>h('button',{type:'button',className:clase,onClick:accion,...extra},txt);
    const delMes=eventos.filter(x=>x.d.startsWith(mes));
    const delDia=delMes.filter(x=>x.d===dia);
    const siguiente=eventos.find(x=>x.d>dia);
    const pendientes=eventos.filter(x=>x.k==='nota'&&!x.c.hecho);
    function abrirNota(n){avisar('');borrar(false);editar(n)}
    async function guardar(eliminar){
      if(ocupado)return;
      bloquear(true);avisar('');
      try{await api('recordatorio',{...nota,eliminar});await onSaved();if(!eliminar)elegir(nota.fecha);editar(null)}
      catch(e){avisar(e.message)}finally{bloquear(false)}
    }
    function campo(clave,label,tipo,maxLength){
      return h('label',null,label,h(tipo==='textarea'?'textarea':'input',{type:tipo,required:['titulo','fecha'].includes(clave),maxLength,value:nota[clave]||'',onChange:e=>editar({...nota,[clave]:e.target.value})}));
    }
    const [menu,abrirMenu]=useState(null);
    const [quitar,confirmarQuitar]=useState(null);
    const [fallo,fallar]=useState('');
    ReactCal.useEffect(()=>{
      if(!menu)return;
      const cerrar=e=>{if(e.key==='Escape'||(!e.key&&!e.target.closest?.('.agenda-contexto')))abrirMenu(null)};
      document.addEventListener('pointerdown',cerrar);
      document.addEventListener('keydown',cerrar);
      return ()=>{document.removeEventListener('pointerdown',cerrar);document.removeEventListener('keydown',cerrar)};
    },[menu]);
    function accionDia(e,d,citas,doble){
      e.preventDefault();e.stopPropagation();elegir(d);fallar('');
      const unicas=[...new Map(citas.map(x=>[(x.k==='aviso'||x.k==='nota'?x.k:'c')+x.c.id,x])).values()];
      if(doble&&unicas.length<=1){
        abrirMenu(null);
        if(unicas.length)unicas[0].editar();
        else if(admin)crear(true);
        else abrir('campaign',{date:d,start:d,end:d},'Nueva convocatoria');
        return;
      }
      const rect=e.currentTarget.getBoundingClientRect();
      abrirMenu({d,lista:unicas,x:Math.max(6,Math.min(e.clientX||rect.left,innerWidth-250)),y:Math.max(6,Math.min(e.clientY||rect.bottom,innerHeight-305)),item:unicas.length===1?unicas[0]:null});
    }
    async function cambiarActividad(x,eliminar){
      if(ocupado)return;
      bloquear(true);fallar('');
      try{
        if(x.k==='aviso'){
          const lista=avisos.map(a=>({...a}));
          if(eliminar)lista.splice(x.c.id,1);else lista[x.c.id].publicado=!lista[x.c.id].publicado;
          await api('anuncios',{anuncios:lista,_revision:settings._revision});
        }else if(x.k==='nota')await api('recordatorio',{...x.c,eliminar:true});
        else await api('eliminar-convocatoria',{id:x.c.id});
        confirmarQuitar(null);await onSaved();
      }catch(e){fallar(e.message)}finally{bloquear(false)}
    }
    function contextual(){
      if(!menu)return null;
      const x=menu.item;
      const opcion=(nombre,fn)=>boton(nombre,()=>{abrirMenu(null);fn()},'',{key:nombre,disabled:ocupado});
      return h('div',{className:'agenda-contexto',role:'group','aria-label':'Opciones del día',style:{left:menu.x,top:menu.y}},
        h('strong',null,fecha(menu.d,{day:'numeric',month:'long'})),
        opcion('+ Crear',()=>admin?crear(true):abrir('campaign',{date:menu.d,start:menu.d,end:menu.d},'Nueva convocatoria')),
        x?h(ReactCal.Fragment,null,h('small',null,x.titulo),opcion('Editar',x.editar),
          x.k==='aviso'&&opcion(avisos[x.c.id].publicado?'Ocultar':'Mostrar',()=>avisos[x.c.id].vence&&avisos[x.c.id].vence<actual&&!avisos[x.c.id].publicado?x.editar():cambiarActividad(x,false)),
          admin&&opcion('Eliminar',()=>confirmarQuitar(x))):
          menu.lista.map((v,i)=>boton(etiquetas[v.k]+' · '+v.titulo+' ›',()=>abrirMenu({...menu,item:v}),'',{key:i})));
    }
    const fila=x=>h('button',{key:x.c.id+x.k,type:'button',className:'cpcal-row cc-'+x.k,onClick:x.editar},
      h('b',null,fecha(x.d,{day:'numeric',month:'short'})),h('span',null,h('strong',null,x.titulo),h('small',null,[x.hora,etiquetas[x.k],x.info].filter(Boolean).join(' · '))),h('span',null,'Editar'));
    const opcion=(nombre,detalle,accion)=>boton([h('strong',{key:1},nombre),h('small',{key:2},detalle)],()=>{crear(false);accion()},'agenda-opcion');
    const sinFecha=avisos.filter(a=>!a.fecha&&!a.vence).length;
    return h('section',{className:'cpcal','aria-label':'Calendario parroquial'},
      contextual(),
      fallo&&!quitar&&h('p',{role:'alert'},fallo),
      quitar&&h(Modal,{title:'Eliminar actividad',onClose:()=>!ocupado&&confirmarQuitar(null)},
        h('p',null,'Se eliminará «'+quitar.titulo+'» de forma permanente. Esta acción no se puede deshacer.'),
        fallo&&h('p',{role:'alert'},fallo),
        boton('Cancelar',()=>confirmarQuitar(null),'button text',{disabled:ocupado}),
        boton('Eliminar para siempre',()=>cambiarActividad(quitar,true),'button primary',{disabled:ocupado})),
      h('div',{className:'agenda-nav'},
        h('div',{role:'group','aria-label':'Vistas del calendario'},(admin?['Mes','Anuncios','Recordatorios']:['Mes']).map(v=>boton(v,()=>ver(v),'',{key:v,'aria-pressed':vista===v}))),
        vista!=='Anuncios'&&boton(admin?'+ Crear':'+ Nueva convocatoria',()=>admin?crear(true):abrir('campaign',{date:dia,start:dia,end:dia},'Nueva convocatoria'),'button primary')),
      admin&&!listo&&h('p',{role:'status'},'Reinicia la web con el archivo 01 para habilitar los recordatorios privados.'),
      vista==='Mes'&&h(ReactCal.Fragment,null,
        h('div',{className:'cpcal-top'},
          h('h2',{'aria-live':'polite'},fecha(dia,{month:'long',year:'numeric'})),
          h('div',null,boton('Hoy',()=>elegir(actual)),boton('‹',()=>mover(-1),'',{title:'Mes anterior','aria-label':'Mes anterior'}),boton('›',()=>mover(1),'',{title:'Mes siguiente','aria-label':'Mes siguiente'}))),
        h('div',{className:'cpcal-key'},Object.entries(etiquetas).slice(0,admin?5:3).map(([k,v])=>h('span',{key:k,className:'cc-'+k},v))),
        h('div',{className:'cpcal-grid'},
          ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(d=>h('strong',{key:d},d)),
          Array.from({length:cantidad},(_,i)=>{
            const d=iso(new Date(Date.UTC(year,month-1,i-offset+1))),citas=eventos.filter(e=>e.d===d);
            return h('button',{key:d,type:'button',className:'cpcal-cell'+(!d.startsWith(mes)?' outside':''),
              'aria-pressed':dia===d,'aria-current':actual===d?'date':undefined,
              'aria-label':[fecha(d,{dateStyle:'full'}),...citas.map(e=>etiquetas[e.k]+' '+e.titulo)].join(', '),
              onDoubleClick:e=>accionDia(e,d,citas,true),onContextMenu:e=>accionDia(e,d,citas,false),onClick:()=>elegir(d)},h('b',null,Number(d.slice(-2))),
              h('span',{className:'cpcal-tags'},citas.slice(0,3).map(x=>h('span',{key:x.c.id+x.k,className:'cc-'+x.k,title:etiquetas[x.k]+' · '+x.titulo},x.titulo)),
                citas.length>3&&h('small',null,'+'+(citas.length-3))));
          })),
        h('div',{className:'cpcal-bottom'},
          h('div',{className:'cpcal-top'},h('h3',null,fecha(dia,{weekday:'long',day:'numeric',month:'long'})),
            boton('+ Crear aquí',()=>admin?crear(true):abrir('campaign',{date:dia,start:dia,end:dia},'Nueva convocatoria'))),
          !delDia.length&&h('p',null,delMes.length?'Sin actividades este día. Agenda del mes':'Sin actividades este mes. ',
            !delMes.length&&siguiente&&boton('Ir al '+fecha(siguiente.d,{dateStyle:'long'}),()=>elegir(siguiente.d))),
          (delDia.length?delDia:delMes).map(fila),
          sinFecha>0&&boton('Anuncios sin fecha ('+sinFecha+') →',()=>ver('Anuncios'),'button text'))),
      admin&&h(EditorAnuncios,{initial:settings,onSaved,solicitud,soloModal:vista!=='Anuncios',dia}),
      vista==='Anuncios'&&eventos.some(x=>x.k==='date'&&x.c.anunciar)&&h('div',null,h('h3',null,'Convocatorias vinculadas'),eventos.filter(x=>x.k==='date'&&x.c.anunciar).map(fila)),
      vista==='Recordatorios'&&h('div',null,h('h2',null,'Recordatorios del padre'),h('p',null,'Solo para administradores. Los pendientes de hoy y los vencidos también aparecen en Inicio del trabajo.'),
        pendientes.length?pendientes.map(fila):h('p',null,'Sin pendientes.'),
        h('details',null,h('summary',null,'Completados'),eventos.filter(x=>x.k==='nota'&&x.c.hecho).map(fila))),
      nuevo&&h(Modal,{title:'Crear para el '+fecha(dia,{dateStyle:'long'}),onClose:()=>crear(false)},
        opcion('Convocatoria','Inscripciones y celebración de un sacramento.',()=>abrir('campaign',{date:dia,start:dia,end:dia},'Nueva convocatoria')),
        opcion('Anuncio parroquial','Imagen, hora y lugar para el portal público.',()=>pedir({indice:-1,fecha:dia})),
        listo&&opcion('Recordatorio privado','Una tarea del padre, solo para administradores.',()=>abrirNota({fecha:dia}))),
      nota&&h(Modal,{title:nota.id?'Editar recordatorio':'Nuevo recordatorio',onClose:()=>{if(!ocupado)editar(null)}},
        h('form',{className:'anuncios-formulario',onSubmit:e=>{e.preventDefault();if(!confirmar)guardar(false)}},
          h('p',null,'Privado · Solo administradores'),
          h('fieldset',{disabled:ocupado||confirmar},campo('titulo','Recordatorio','text',150),
            h('div',{className:'anuncios-fechas'},campo('fecha','Fecha','date'),campo('hora','Hora opcional','time')),
            campo('notas','Notas','textarea',2000),h('label',{className:'checkbox-line'},h('input',{type:'checkbox',checked:!!nota.hecho,onChange:e=>editar({...nota,hecho:e.target.checked})}),'Completado')),
          error&&h('p',{role:'alert'},error),
          confirmar&&h('p',null,'Se eliminará para siempre. Esta acción no se puede deshacer.'),
          h('div',{className:'anuncios-controles'},
            confirmar?boton('Eliminar para siempre',()=>guardar(true),'button primary',{disabled:ocupado}):h('button',{type:'submit',className:'button primary',disabled:ocupado},'Guardar'),
            boton('Cancelar',()=>confirmar?borrar(false):editar(null),'button text',{disabled:ocupado}),
            nota.id&&!confirmar&&boton('Eliminar',()=>borrar(true),'button text',{disabled:ocupado})))));
  }
  function Publicar({value,onChange}) {
    const [listo,habilitar]=useState(null);
    ReactCal.useEffect(()=>{
      const controller=new AbortController();
      fetch('/api/public',{signal:controller.signal,cache:'no-store'}).then(r=>r.json()).then(d=>habilitar(d.databaseReady&&d.campaigns.every(c=>'anunciar' in c))).catch(()=>{if(!controller.signal.aborted)habilitar(false)});
      return ()=>controller.abort();
    },[]);
    if(!listo)return h('small',{className:'span2'},listo===null?'Comprobando anuncios…':'Para habilitar los anuncios, reinicia la web con el archivo 01 y vuelve a abrir esta ventana.');
    const imagen=!!value.image?.trim();
    const terminado=['cancelada','finalizada'].includes(value.status)||!!(value.date&&value.date<hoy());
    return h('div',{className:'span2 cpcal-switch'},
      h('div',null,h('strong',null,'Mostrar como anuncio parroquial'),h('small',null,!imagen?'Sube una imagen para habilitar esta opción.':terminado?'Los eventos cancelados o finalizados no se anuncian.':'Aparecerá en el portal hasta el día de la celebración.')),
      h('button',{type:'button',role:'switch','aria-label':'Mostrar como anuncio parroquial','aria-checked':!!(imagen&&value.anunciar&&!terminado),disabled:!imagen||terminado,
        onClick:()=>onChange({...value,anunciar:!value.anunciar})},h('span')));
  }
  return {Calendario,Publicar,ResumenAgenda};
}




