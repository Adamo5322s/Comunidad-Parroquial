// Los borradores solo existen en la conversación privada del administrador.
function encargoParroquial(p,prev={}){
 const q=p.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9:]+/g,' ').trim();
 const documento=/\b(invi[td]a[csz]ion(?:es)?|inbitacion|volante|afiche|aviso|anuncio|texto|mensaje|comunicado|publicacion|carta|saludo|agradecimiento|condolencias|pesame|oracion|reflexion|homilia|guion|peticiones|monicion|recordatorio|convocatoria|correo|circular|bienvenida|felicitacion|discurso|post|borrador)\b/;
 const directo=/\b(redac+t\w*|redat\w*|escri[bv]\w*|reescri[bv]\w*|reformula\w*|parafrasea\w*|corrige\w*|resumeme|traduce\w*|invita(?:r|mos|me)? a la comunidad)\b/;
 const solicita=/\b(haz\w*|hacer\w*|hagas|arma\w*|elabora\w*|genera\w*|crea\w*|prepar\w*|dame|quiero|necesito|ayuda\w*|ayude\w*|sugiere\w*|prop[oó]n\w*|podrias|como invito|me haces)\b/;
 const nuevo=directo.test(q)||(documento.test(q)&&(solicita.test(q)||/^(una? |por favor |santi )?(invitacion|mensaje|texto|comunicado|oracion|carta|saludo|aviso|agradecimiento|borrador) (de|para|por|sobre|a)\b/.test(q)))||/\b(quiero invitar|como invito|ayudame a invitar|quiero agradecer|como les digo|que puedo decir|palabras para|ayudame a dar las gracias)\b/.test(q);
 const editar=!!prev.borrador&&/^(?:santi |por favor |y |ahora |mejor )*(?:hazl[ao]|ponle|cambial[ao]|cambia la hora|cambia el tono|cambia el lugar|cambia a|agrega(?:le)?|anade(?:le)?|incluye|quita(?:le)?|sustituye|reemplaza|corrige|acorta|amplia|adapta\w*|reescri\w*|traduc\w*|otra version|otro tono|para (?:whatsapp|facebook|instagram|los jovenes)|mas (?:cort|breve|formal|alegre|cercan|solemne|calid|larg)|menos formal|sin emojis|con emojis|que sea|a las |sera (?:a las|en|el)|en vez de|resume el texto|el lugar es|la fecha es|el dia es)/.test(q);
 if(!nuevo&&!editar)return null;
 if(!directo.test(q)&&/\b(ver|consultar|listar|mostrar|saber|cuantos|cuales|tengo|pendientes|ocultos|publicados)\b/.test(q)&&!editar)return null;
 if(!nuevo&&/\b(agenda|calendario|registro|inventario|base de datos|sistema)\b/.test(q))return null;
 const hora=p.match(/\b(?:a\s+las?\s+)?(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?\s*m\b\.?/i)||p.match(/\ba\s+las?\s+(\d{1,2}):([0-5]\d)\b/i);
 let h='';
 if(hora&&+hora[1]<(hora[3]?13:24)&&(!hora[3]||+hora[1]>0)){
   h=(+hora[1]%12||12)+':'+(hora[2]||'00')+' '+(hora[3]?.toLowerCase()||(+hora[1]>=12?'p':'a'))+'. m.';
 }
 const anterior=editar?prev.borrador:'';
 const pedido=anterior?'Redacta una nueva versión. Conserva los datos salvo el cambio pedido. Cambio: '+p+'\nTexto: '+anterior:'Redacta un borrador breve. Respeta los datos. Omite campos innecesarios y corchetes. Pedido: '+p;
 const resultado=texto=>({texto:'Borrador para revisar\n'+texto,ctx:{borrador:texto}});
 // Respuesta inmediata para el caso habitual, sin inferir una fecha ni lugar.
 const ocasion=q.match(/\bmisa (?:de |del )?(fin de ano|ano nuevo|navidad|accion de gracias|domingo de ramos|pascua|nochebuena|difuntos)\b/);
 if(!editar&&ocasion&&h&&/^(?:(?:santi|por favor|quiero que|quisiera que|necesito que|me|puedes|podrias|hazme|crea|redact\w*|escri[bv]\w*|una) )*(?:invitacion|inbitacion) (?:para|a) (?:la|una) misa de (?:fin de ano|ano nuevo|navidad|accion de gracias|pascua|nochebuena|difuntos) a las? \d{1,2}(?::\d\d)?(?: ?[ap] ?m)?$/.test(q)){
   const evento=({'fin de ano':'fin de año','ano nuevo':'Año Nuevo',navidad:'Navidad','accion de gracias':'acción de gracias',pascua:'Pascua',nochebuena:'Nochebuena',difuntos:'difuntos'})[ocasion[1]];
   if(evento)return {listo:resultado('Querida comunidad, los invitamos a la misa de '+evento+' a las '+h+' '+(evento==='fin de año'?'Demos gracias juntos por el año que termina y pongamos en manos de Dios el que comienza.':'Compartamos este momento de fe y oración.')+' ¡Los esperamos!')};
 }
 const marca=/\b\d{1,2}:\d\d [ap]\. m\./g;
 if(editar&&h&&anterior.match(marca)?.length===1&&/^(?:y |mejor |ahora )?(?:cambia la hora |cambial[ao] |sera |ponle )?a las? \d{1,2}(?::\d\d)?(?: [ap] ?m)?$/.test(q))return {listo:resultado(anterior.replace(marca,h))};
 if(editar&&/^(?:hazl[ao] )?(?:mas corto|mas breve|mas corta)$/.test(q)&&anterior.startsWith('Querida comunidad, los invitamos a la misa de ')&&anterior.includes(' ¡Los esperamos!')){
   return {listo:resultado(anterior.split(/ Demos gracias juntos| Compartamos este/)[0].replace('Querida comunidad, los','Los')+' ¡Los esperamos!')};
 }
 if(pedido.length>450)return {listo:{texto:'El texto y el cambio son demasiado largos. Envíeme una versión más corta para poder conservar todos los detalles.',ctx:prev}};
 return {pedido,resultado};
}
export function consultarPadre(pregunta,d,prev={},ahora=new Date()){
 const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9/]+/g,' ').trim();
 const q=norm(pregunta).replace(/\b(oy|hoi)\b/g,'hoy').replace(/maniana|mananaaa|manan\b/g,'manana').replace(/ajenda|agenda[g]?a/g,'agenda').replace(/bentas|ventas?z/g,'ventas').replace(/pendintes|pendietes/g,'pendientes');
 const dia=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guayaquil'}).format(new Date(t));
 const hoy=dia(ahora), base=new Date(hoy+'T12:00Z'), mas=n=>new Date(+base+86400000*n).toISOString().slice(0,10);
 const fmt=f=>new Date(f+'T12:00Z').toLocaleDateString('es-EC',{day:'numeric',month:'short',timeZone:'UTC'});
 const usd=n=>'$'+(n/100).toFixed(2).replace('.',',');
 const lun=-((base.getUTCDay()+6)%7);
 let a=hoy,b=hoy,fecha=true;
 const dias=['lunes','martes','miercoles','jueves','viernes','sabado','domingo'];
 const dd=dias.findIndex(x=>q.split(' ').includes(x)), explicit=q.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);
 if(explicit){
   a=b=(explicit[3]||hoy.slice(0,4))+'-'+explicit[2].padStart(2,'0')+'-'+explicit[1].padStart(2,'0');
   if(isNaN(Date.parse(a))||new Date(a).toISOString().slice(0,10)!==a)return {texto:'Revisa la fecha. Puedes escribirla como 24/12/2026.'};
 }else if(/fin de semana/.test(q)){a=mas(lun+5);b=mas(lun+6)}
 else if(/semana/.test(q)){const n=lun+(/pasada|anterior/.test(q)?-7:/proxima|viene|siguiente/.test(q)?7:0);a=mas(n);b=mas(n+6)}
 else if(/mes\b/.test(q)){const t=new Date(base);t.setUTCDate(1);t.setUTCMonth(t.getUTCMonth()+(/pasado|anterior/.test(q)?-1:/proximo|viene/.test(q)?1:0));a=t.toISOString().slice(0,10);t.setUTCMonth(t.getUTCMonth()+1,0);b=t.toISOString().slice(0,10)}
 else if(dd>=0)a=b=mas((lun+dd+7)%7);
 else if(/pasado manana/.test(q))a=b=mas(2);
 else if(/manana/.test(q)&&!/por la manana|esta manana/.test(q))a=b=mas(1);
 else if(/ayer/.test(q))a=b=mas(-1);
 else if(!/\bhoy\b|esta tarde|esta manana/.test(q))fecha=false;
 if(!fecha&&/^y |^cual|^a que hora|^mas detalle/.test(q)&&prev.a){a=prev.a;b=prev.b;fecha=prev.fecha}
 const periodo=a===b?fmt(a):fmt(a)+' al '+fmt(b), dentro=f=>f>=a&&f<=b;
 const simple=texto=>({texto,ctx:prev});
 if(/\b(claves?|contrasenas?|credenciales|tokens?)\b/.test(q))return simple('No puedo consultar contraseñas ni claves.');
 if(/\b(borra|elimina|publica|manda|envia|crea|agrega|anota|agenda una|cambia|modifica|programa|recuerdame|guarda|marca|registra)\b/.test(q)&&!/^como /.test(q))return simple('Solo puedo consultar y redactar. Para guardar o cambiar algo debes hacerlo en el módulo correspondiente.');
 if(/\b(redacta\w*|escrib\w*|borrador|prepara un mensaje|hazme un aviso)\b/.test(q))return null;
 if(/^(hola|buenos dias|buenas tardes|ayuda|que puedes hacer)( santi)?$/.test(q))return simple('Padre, puedo revisar su agenda, pendientes, ventas e inventario o preparar un aviso. ¿Por dónde empezamos?');
 if(/^(muchas )?gracias/.test(q))return simple('Con gusto, padre.');
 const articulos=d.products||[];
 const palabras=q.split(' ').filter(w=>w.length>=4&&!/^(cuant|qued|teng|tien|esto|tod|para|vend|venta|ayer|esta|seman|precio|dispon|product|articul|invent|stock|valor|cada|hoy|manana)/.test(w));
 const coincide=(s,w)=>norm(s).split(' ').some(x=>x.replace(/s$/,'')===w.replace(/s$/,''));
 const nombres=palabras.filter(w=>articulos.some(p=>coincide(p.name,w)));
 const filtro=nombres.length?nombres:palabras.filter(w=>articulos.some(p=>coincide(p.description,w)));
 const match=(s,arr)=>arr.some(w=>coincide(s,w));
 let tema=/\b(?:ventas?\b|vendi|recaud|ingresos?\b|factur|caja\b|movimientos?\b|salidas?\b|entradas?\b)/.test(q)?'ventas':
 /agotad|repon|reabaste|resurt|stock|inventario|existencias|pocas unidades|por acab|comprar|se acab/.test(q)?'stock':
 /recordatorio|pendient|tareas|atrasad|por hacer/.test(q)?'notas':
 /anuncios?|avisos?/.test(q)?'avisos':
 /convocatorias?|inscrip|cupos|catequesis/.test(q)?'conv':
 /agenda|compromiso|evento|reunion|celebracion|que hay|que tengo|que toca|que me toca|organiza|programado/.test(q)?'agenda':
 /resumen|informe|balance|ponme al dia/.test(q)?'resumen':
 /sacramento|bautis|matrimonio|comunion|confirmacion|requisito/.test(q)?'servicios':
 /misas?|secretaria|direccion/.test(q)?'contacto':filtro.length?'stock':'';
 const seguir=!tema&&(fecha||/^(y |cuanto|cuales|a que hora|dame mas|mas detalles|ver mas|los otros|los demas)/.test(q));
 if(seguir)tema=prev.tema||(fecha?'agenda':'');
 if(!tema)return null;
 const modo=/mas vend/.test(q)?'top':/movimientos|salidas|entradas/.test(q)?'mov':/agotad|sin stock/.test(q)?'cero':/repon|pocas|acab|comprar|resurt|reabaste|bajo/.test(q)?'bajo':/atrasad|vencid/.test(q)?'atraso':/oculto/.test(q)?'oculto':/caducad/.test(q)?'caduca':/publicad|activo/.test(q)?'activo':seguir?prev.modo:'';
 const claves=seguir?prev.claves||[]:filtro;
 const ctx={tema,modo,claves,a,b,fecha};
 const salida=(texto,tab)=>({texto,tab,ctx});
 const lista=(titulo,items,tab)=>salida(titulo+(items.length?'\n'+items.slice(0,6).map(x=>'• '+x).join('\n')+(items.length>6?'\nY '+(items.length-6)+' más en el módulo.':''):''),tab);
 const notas=(d.recordatorios||[]).filter(n=>!n.hecho), avisos=d.settings?.anuncios||[];
 const ventas=(d.movements||[]).filter(m=>dentro(dia(m.created)));
 const vendidas=ventas.filter(m=>m.type==='venta'&&(!claves.length||match(m.product,claves)));
 const total=vendidas.reduce((n,m)=>n-m.quantity*m.unit_price,0);
 const bajas=articulos.filter(p=>p.active&&p.stock<=p.threshold);
 const convocatorias=(d.campaigns||[]).filter(c=>!['cancelada','finalizada'].includes(c.status));
 const eventos=convocatorias.flatMap(c=>[['start','Abren inscripciones'],['end','Cierran inscripciones'],['date','Celebración']].filter(([k])=>c[k]).map(([k,t])=>({fecha:c[k],titulo:t+' · '+c.title})));
 const agenda=[...notas,...eventos,...avisos.filter(x=>x.publicado&&x.fecha&&(!x.vence||x.vence>=hoy))].filter(n=>dentro(n.fecha)).sort((x,y)=>(x.fecha+(x.hora||'23:59')).localeCompare(y.fecha+(y.hora||'23:59')));
 const linea=n=>[fmt(n.fecha),n.hora,n.titulo].filter(Boolean).join(' · ');
 const cal='Convocatorias';
 if(tema==='resumen')return lista('Padre, este es el resumen del '+periodo+'.',['Asuntos en agenda · '+agenda.length,'Recordatorios atrasados hasta hoy · '+notas.filter(n=>n.fecha<hoy).length,'Artículos por reponer ahora · '+bajas.length,'Ventas del período · '+usd(total)],'Resumen');
 if(tema==='agenda')return lista(agenda.length?'Agenda del '+periodo:'No hay compromisos registrados para el '+periodo+'.',agenda.map(linea),cal);
 if(tema==='notas'){
   const ns=notas.filter(n=>modo==='atraso'?n.fecha<hoy:!fecha||dentro(n.fecha));
   return lista(ns.length?'Tiene '+ns.length+' recordatorios pendientes.':'No hay recordatorios pendientes para esa consulta.',ns.map(n=>linea(n)+(n.fecha<hoy?' · atrasado':'')),cal);
 }
 if(tema==='conv'){
   const cs=convocatorias.filter(c=>!fecha||[c.start,c.end,c.date].some(dentro)||(c.start<=b&&c.end>=a));
   return lista(cs.length?(/cupo|plaza/.test(q)?'Veo el cupo total. No puedo confirmar plazas libres.':'Convocatorias registradas'):'No encontré convocatorias para esas fechas.',cs.map(c=>[c.title,c.start&&'Apertura '+fmt(c.start),c.end&&'Cierre '+fmt(c.end),c.date&&'Celebración '+fmt(c.date),c.capacity!=null&&'Cupo total '+c.capacity].filter(Boolean).join(' · ')),cal);
 }
 if(tema==='avisos'){
   const aa=avisos.map(x=>({...x,estado:x.vence&&x.vence<hoy?'caduca':x.publicado?'activo':'oculto'})).filter(x=>(!modo||modo===x.estado)&&(!fecha||dentro(x.fecha)||dentro(x.vence)));
   return lista(aa.length?'Anuncios parroquiales':'No hay anuncios con ese filtro.',aa.map(x=>x.titulo+' · '+({caduca:'caducado',activo:'publicado',oculto:'oculto'})[x.estado]+(x.vence?' · hasta '+fmt(x.vence):'')),cal);
 }
 if(tema==='ventas'){
   if(/compar|diferencia|mas que|menos que|hoy y ayer/.test(q)){
     if(!/semana|mes|hoy|ayer/.test(q))return salida('¿Comparamos hoy con ayer, esta semana con la anterior o este mes con el pasado?','Reportes');
     const rango=/mes/.test(q)?'mes':/semana/.test(q)?'semana':'dia';
     const clavesFecha=f=>rango==='mes'?f.slice(0,7):f;
     const anterior=new Date(base);anterior.setUTCDate(0);
     const sumaPeriodo=previo=>(d.movements||[]).filter(m=>{
       if(m.type!=='venta'||(claves.length&&!match(m.product,claves)))return false;
       const f=dia(m.created);
       if(rango==='semana')return f>=mas(lun-(previo?7:0))&&f<=mas(lun+(previo?-1:0));
       return clavesFecha(f)===clavesFecha(previo?(rango==='mes'?anterior.toISOString().slice(0,10):mas(-1)):hoy);
     }).reduce((n,m)=>n-m.quantity*m.unit_price,0);
     const actual=sumaPeriodo(false),antes=sumaPeriodo(true);
     const etiquetas={mes:['Este mes hasta hoy','Mes anterior completo'],semana:['Esta semana hasta hoy','Semana anterior completa'],dia:['Hoy','Ayer']}[rango];
     return lista(actual===antes?'Las ventas son iguales.':'Se vendió '+usd(Math.abs(actual-antes))+(actual>antes?' más.':' menos.'),[etiquetas[0]+' · '+usd(actual),etiquetas[1]+' · '+usd(antes)],'Reportes');
   }
   if(modo==='mov')return lista('Movimientos del '+periodo,ventas.filter(m=>!claves.length||match(m.product,claves)).filter(m=>!q.includes('entrada')||m.type==='entrada').filter(m=>!q.includes('salida')||m.type==='salida').map(m=>m.product+' · '+m.type+' '+m.quantity),'Movimientos');
   const suma=new Map();
   for(const m of vendidas)suma.set(m.product,(suma.get(m.product)||0)-m.quantity);
   const orden=[...suma].sort((x,y)=>y[1]-x[1]);
   return lista(orden.length?'Ventas del '+periodo+' · '+usd(total):'No hay ventas registradas para esa consulta del '+periodo+'.',orden.slice(0,modo==='top'?3:6).map(([p,n])=>p+' × '+n),'Reportes');
 }
 if(tema==='stock'){
   if(fecha&&b<hoy)return salida('Solo puedo ver el stock actual. Puedo consultar los movimientos de esas fechas.','Movimientos');
   const ps=(modo==='bajo'?bajas:articulos).filter(p=>(!claves.length||match(p.name+' '+p.description,claves))&&(modo!=='cero'||p.stock===0));
   const valor=ps.reduce((n,p)=>n+p.stock*p.price,0);
   return lista(ps.length?(modo==='bajo'?'Conviene reponer '+ps.length+' artículos.':/valor|cuanto |total/.test(q)?'Valor a precio de venta · '+usd(valor):'Existencias actuales · '+ps.reduce((n,p)=>n+p.stock,0)+' unidades'):'No hay artículos con ese filtro.',ps.map(p=>p.name+' · '+p.stock+' uds. · '+usd(p.price)+(p.inventarioNombre?' · '+p.inventarioNombre:'')),'Inventario');
 }
 if(tema==='servicios'){
   const ss=(d.services||[]).filter(s=>match(s.name,palabras));
   return lista('Sacramentos y catequesis',(ss.length?ss:d.services||[]).map(s=>s.name+(ss.length?' · '+[s.requirements,s.schedule].filter(Boolean).join(' · '):'')),'Sacramentos');
 }
 if(tema==='contacto')return salida(d.settings?.[/misa/.test(q)?'mass':/direccion/.test(q)?'address':'hours']||'Ese dato todavía no está configurado.','Configuración');
 return null;
}
// Interpretación local. Una propuesta nunca es una escritura.
function propuestaAgenda(p,prev=null,now=new Date()){
 const plano=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 let raw=p.trim().replace(/[¿?¡!]/g,'').replace(/\s+/g,' ');
 // Reconocer primero el encargo, incluso si la tarea menciona otro módulo.
 const inicio=/^(?:(?:hola|santi|por favor|porfa|oye|puedes|podrias|necesito que|quiero que|quisiera que|me puedes|me podrias)[, ]+)*(?:hazme (?:el favor de )?(?:acuerdo|acordar|recordar)|hasme acuerdo|hagame acuerdo|me (?:haces|hagas|puedes hacer|podrias hacer) acuerdo|hacerme acuerdo|hacer acuerdo|ayudame a (?:recordar|acordarme)|que no se me (?:olvide|pase)|no (?:dejes que se me olvide|me dejes olvidar)|recuerdame|recordame|me recuerd[ae]s|me lo recuerdas|recordarme)\b[\s,:-]*(?:(?:de que|que) (?:tengo|debo) (?:que )?|(?:de|que) )?/.exec(plano(raw));
 if(inicio)raw='Recuérdame '+raw.slice(inicio[0].length);
 const q=plano(raw);
 const orden=/\b(?:agreg(?:a|ue)\w*|anad\w+|anot\w+|apunt\w+|program(?:a|e)\w*|agend(?:a|es|e|ame|emos)|guard(?:a|e)\w*|registr(?:a|e)\w*|cre(?:a|e)\w*|pon(?:me|gas)?|poner|incluy\w*|recuerd(?:a|e)me|recordarme|avisa(?:me)?|recorda(?:me|r))\b/;
 const correccion=prev&&/^(?:y |ahora |mejor |por favor |no,? )*(?:cambia\w*|ponlo|ponle|pasa\w*|muev\w*|sera|el titulo|titulo|la hora|la fecha|para |a las? |el |este |proxim[oa] |hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|sin hora|todo el dia|\d)/.test(q);
 if(!inicio&&/\b(?:no quiero|no (?:me )?(?:agreg|cre|guard|anot|program|apunt|recuerd)|borra|elimina|cancela|publica|envia|redact|escrib|invitacion|comunicado|whatsapp|borrador|como puedo|como se|que tengo|que hay|muestra|consult|cuando es)\w*/.test(q))return null;
 const m=orden.exec(q);
 const accion=m&&!/^(?:mis |ver |consulta |dame |muestrame |que |mi |la )?agenda(?: de)? (?:hoy|manana|del?|el|esta|para|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(q)&&(!/^agenda$/.test(m[0])||(!/\b(?:mi|la|en|de|ver|consulta|revisa) agenda\b/.test(q)&&!/^agenda (?:de |para )?(?:hoy|manana|el |esta semana|del )/.test(q)));
 if(!correccion&&!(accion&&(/\b(?:recordatorio|calendario|agenda|nota|pendiente|cita|reunion|tarea|avisa|recuerd|recordar|anot|apunt|program|agend)\w*/.test(q)))&&!/\b(?:necesito|quiero|quisiera) un recordatorio\b/.test(q))return null;
 if(/\b(?:cada|todos los|todas las|semanal|diario|mensual|recurrente)\b/.test(q))return {texto:'Por ahora puedo guardar una fecha a la vez. ¿Qué día quiere para el primer recordatorio?'};
 const hoy=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Guayaquil'}).format(now);
 const base=new Date(hoy+'T12:00Z'),mas=n=>new Date(+base+n*86400000).toISOString().slice(0,10);
 const dias='domingo lunes martes miercoles jueves viernes sabado'.split(' ');
 const meses='enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
 const dm=/\b(?:el |para el )?(\d{1,2})(?:\/|-| de )(\d{1,2}|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?:(?:\/|-| de )(\d{4}))?\b/.exec(q);
 const relativo=/\b(?:para |el |este |proximo |siguiente )*(pasado manana|manana|hoy|lunes|martes|miercoles|jueves|viernes|sabado|domingo)(?: que viene)?\b/.exec(q.replace(/\b(de|por) la manana/g,x=>' '.repeat(x.length)));
 const hora=/\b(?:a la[s]? |desde la[s]? |hora |a )?(\d{1,2})(?::(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?|de la tarde|de la noche|de la manana|h(?:oras?)?)?(?![a-z0-9:/-])/.exec(dm?q.replace(dm[0],' '.repeat(dm[0].length)):q);
 const nota=correccion?{...prev}:{titulo:'',fecha:'',hora:'',notas:'',hecho:false};
 let duda='';
 if(dm){
  let mes=Number(dm[2])||meses.indexOf(dm[2])+1;
  let anio=Number(dm[3])||base.getUTCFullYear();
  const fecha=()=>[anio,String(mes).padStart(2,'0'),dm[1].padStart(2,'0')].join('-');
  if(!dm[3]&&fecha()<hoy)anio++;
  nota.fecha=fecha();
  if(isNaN(Date.parse(nota.fecha))||new Date(nota.fecha).toISOString().slice(0,10)!==nota.fecha){nota.fecha='';duda='Revise la fecha indicada.'}
 }else if(relativo){
  const x=relativo[1],n=(dias.indexOf(x)-base.getUTCDay()+7)%7;
  nota.fecha=mas(x==='hoy'?0:x==='manana'?1:x==='pasado manana'?2:n||(/proximo|siguiente|viene/.test(relativo[0])?7:0));
 }
 if(/sin hora|todo el dia/.test(q))nota.hora='';
 else if(hora){
  let h=+hora[1];const min=hora[2]||'00',s=hora[3]||'',mer=/^[ap]|^de/.test(s);
  if(h>23||+min>59||(mer&&(h>12||!h))||(!s&&!hora[2]&&h<=12)){
   nota.hora='';duda='Confirme la hora en el selector. Puede escribir, por ejemplo, «a las 6 pm».';
  }else{
   if(mer)h=h%12+(/^(p|de la tarde|de la noche)/.test(s)?12:0);
   nota.hora=String(h).padStart(2,'0')+':'+min;
  }
 }
 if(!correccion||/titulo|se llame/.test(q)){
  let t=raw;
  for(const x of [hora,dm,relativo].filter(Boolean).sort((a,b)=>b.index-a.index))t=t.slice(0,x.index)+' '+t.slice(x.index+x[0].length);
  const marcador=/\b(?:sobre|titulado|titulo|que diga|se llame|asunto)\b\s*(?:a|es|:)?\s+/i.exec(plano(t));
  if(inicio)t=t.slice('Recuérdame '.length).trim().replace(/^(?:de |que tengo que |que debo |que )/i,'');
  else if(marcador)t=t.slice(marcador.index+marcador[0].length);
  else{
   if(m)t=t.slice(m.index+m[0].length);
   t=t.replace(/^(?:[\s,.:;-]|(?:que|un|una|el|la|mi|al|de|en|para|mí|me|recordatorio|calendario|agenda|nota|tarea|personal|privado|por favor)\b)+/iu,'');
  }
  t=t.replace(/\s+/g,' ').replace(/^[\s,.:;-]+|[\s,.:;-]+$/g,'').replace(/\s+(?:para|el|a las|por favor)$/i,'').trim();
  nota.titulo=t.charAt(0).toUpperCase()+t.slice(1);
 }
 return {nota,requiereHora:!!duda.includes('hora'),texto:duda||'Revise el recordatorio antes de guardarlo.'};
}
export function crearSecretario(React,api){
 const {createElement:h,useState,useRef,useEffect}=React;
 return function SecretarioPanel({ir,uid,actualizar}){
  const [pendiente,proponer]=useState(null),[aviso,avisar]=useState(''),guardando=useRef(false);
  const validar=async()=>{const s=await api('session');if(s.user?.role!=='admin'||s.user.id!==uid)throw Error('sesion')};
  function cancelar(){proponer(null);avisar('');ctx.current={}}
  async function guardar(e){
   e.preventDefault();
   if(!pendiente||busy||guardando.current)return;
   const {titulo,fecha,hora}=pendiente.nota;
   if(!titulo.trim()||titulo.trim().length>150||!fecha||(!hora&&pendiente.requiereHora)){avisar('Revise el título, la fecha y la hora.');return}
   const nota={titulo:titulo.trim(),fecha,hora,hecho:false,notas:''};
   const id=++turno.current;
   guardando.current=true;esperar(true);avisar('');
   try{
    await validar();
    const datos=await api('admin');
    if(id!==turno.current)return;
    if(!Array.isArray(datos.recordatorios))throw Error('agenda');
    if(datos.recordatorios.some(n=>n.fecha===fecha&&(n.hora||'')===hora&&n.titulo.trim().toLowerCase()===nota.titulo.toLowerCase())){
     avisar('Ya existe ese recordatorio en el calendario. No lo he duplicado.');return;
    }
    const res=await api('recordatorio',nota);
    if(!res.ok)throw Error('guardar');
    if(id!==turno.current)return;
    cancelar();
    ver(m=>[...m,{texto:'Recordatorio guardado en el calendario.\n'+nota.titulo+' · '+fecha.split('-').reverse().join('/')+(hora?' · '+hora:''),tab:'Convocatorias'}]);
    try{const datos=await api('admin');if(id===turno.current&&Array.isArray(datos.recordatorios))actualizar(datos.recordatorios)}
    catch{ver(m=>[...m,{texto:'Recargue el calendario para ver el cambio.'}])}
   }catch(err){
    if(err.message==='sesion'){cancelar();ver([]);cerrar()}
    else avisar('No pude confirmar el guardado. Revise el calendario antes de volver a intentar.');
   }finally{guardando.current=false;esperar(false)}
  }
  const [abierto,abrir]=useState(false),[msgs,ver]=useState([]),[valor,escribir]=useState(''),[busy,esperar]=useState(false);
  const ref=useRef(null),log=useRef(null),boton=useRef(null),ctx=useRef({}),turno=useRef(0);
  useEffect(()=>()=>{turno.current++},[]);
  useEffect(()=>{if(abierto)ref.current?.focus()},[abierto]);
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[abierto,msgs,busy]);
  function cerrar(){abrir(false);boton.current?.focus()}
  function limpiar(){if(guardando.current)return;turno.current++;cancelar();ver([]);escribir('');esperar(false)}
  async function preguntar(p){
   if(!p.trim()||busy)return;
   const id=++turno.current;
   ver(m=>[...m.slice(-18),{yo:true,texto:p}]);esperar(true);escribir('');
   try{
    await validar();
    if(id!==turno.current)return;
    if(pendiente&&/^(cancelar?|descartar?|olvida(lo)?|no gracias|no)$/i.test(p.trim())){cancelar();ver(m=>[...m,{texto:'Descartado. No guardé nada.'}]);return}
    const plan=propuestaAgenda(p,pendiente?.nota);
    if(plan){
     avisar('');ctx.current={};proponer(plan.nota?plan:null);
     ver(m=>[...m,{texto:plan.texto}]);return;
    }
    if(pendiente){avisar('Puede ajustar los campos o cancelar el recordatorio para continuar.');return}
    const datos=await api('admin');
    if(id!==turno.current)return;
    const encargo=encargoParroquial(p,ctx.current);
    let r=encargo?encargo.listo:consultarPadre(p,datos,ctx.current);
    if(!r){
      const res=await api('santi/secretario',{pregunta:encargo?.pedido||p});
      await validar();
      if(id!==turno.current)return;
      if(res.tipo==='borrador'&&res.texto){
        const texto=res.texto.replace(/\s*\[(?:lugar|fecha|hora)\]\s*$/i,'').trim();
        r=encargo?encargo.resultado(texto):{texto:'Borrador para revisar\n'+texto,ctx:{borrador:texto}};
      }else if(encargo)r={texto:'¿Qué detalles quiere incluir en el texto? Puede indicar el motivo, la hora y a quién va dirigido.',ctx:ctx.current};
      else if(res.tipo==='consulta'&&res.texto)r=consultarPadre(res.texto,datos,ctx.current);
    }
    if(id!==turno.current)return;
    ctx.current=r?.ctx||{};
    ver(m=>[...m,r||{texto:'¿Se refiere a la agenda, las ventas o el inventario? Indíqueme el tema y la fecha.'}]);
   }catch(e){
    if(id!==turno.current)return;
    if(e.message==='sesion'){limpiar();cerrar();return}
    ver(m=>[...m,{texto:'No pude completar la consulta. Revise la sesión y la conexión del servidor. Para redactar también necesito Ollama disponible.'}]);
   }finally{if(id===turno.current)esperar(false)}
  }
  const btn=(label,fn,opt={})=>h('button',{type:'button',onClick:fn,...opt},label);
  const campo=(clave,tipo,label)=>h('label',null,label,h('input',{type:tipo,required:clave!=='hora'||pendiente.requiereHora,disabled:busy,maxLength:150,value:pendiente.nota[clave],onChange:e=>{avisar('');proponer({...pendiente,nota:{...pendiente.nota,[clave]:e.target.value}})}}));
  return h('div',{className:'secretario'},
    abierto&&h('section',{role:'dialog','aria-label':'Santi de administración',onKeyDown:e=>{if(e.key==='Escape'){e.stopPropagation();cerrar()}}},
     h('header',null,h('div',null,h('strong',null,'Santi'),h('small',null,'Secretaría · Agenda')),btn('Limpiar',limpiar,{disabled:guardando.current}),btn('×',cerrar,{'aria-label':'Cerrar chat'})),
     h('div',{className:'s-log',role:'log',ref:log},
       h('p',null,'Padre, ¿qué necesita revisar?'),
       !msgs.length&&h('div',{className:'s-ideas'},['Resumen de hoy','¿Qué tengo mañana?','Pendientes atrasados','¿Qué debo reponer?','Ventas de esta semana','Redacta una invitación para la misa'].map(t=>btn(t,()=>preguntar(t),{key:t}))),
       msgs.map((m,i)=>h('div',{key:i,className:m.yo?'s-yo':'s-res'},m.texto,m.tab&&btn('Ir a '+(m.tab==='Convocatorias'?'Calendario':m.tab)+' →',()=>{cerrar();ir(m.tab)}))),
       pendiente&&h('form',{className:'s-agenda',onSubmit:guardar},
        h('strong',null,'Nuevo recordatorio'),campo('titulo','text','Título'),
        campo('fecha','date','Fecha'),campo('hora','time','Hora · Ecuador'),
        pendiente.nota.fecha&&h('small',null,new Date(pendiente.nota.fecha+'T12:00Z').toLocaleDateString('es-EC',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})),
        aviso&&h('small',{role:'alert'},aviso),
        h('div',null,btn('Cancelar',cancelar,{disabled:busy}),h('button',{disabled:busy,type:'submit'},'Guardar en calendario'))),
       busy&&h('small',{role:'status'},guardando.current?'Guardando…':'Consultando…')),
     h('form',{onSubmit:e=>{e.preventDefault();preguntar(valor)}},h('input',{ref,'aria-label':'Pregunta a Santi',maxLength:450,value:valor,placeholder:'Escriba su pregunta…',autoComplete:'off',onChange:e=>escribir(e.target.value)}),h('button',{disabled:busy||!valor.trim()},'Enviar'))),
    btn('✦  Santi',()=>abrir(!abierto),{className:'s-toggle',ref:boton,'aria-expanded':abierto})
  );
 }
}
