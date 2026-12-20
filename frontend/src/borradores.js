export function crearBorradores(React){
  const {useRef,useState,useLayoutEffect}=React;
  const dias=7*86400000;
  let cuenta='',aviso=null,fallo=false;
  const activos=new Set();
  function descartarActivos(){for(const k of activos)escribir(k,null)}
  const clave=(id,tipo)=>'cp:admin:3:'+encodeURIComponent(id)+':'+tipo;
  const serializar=v=>JSON.stringify(v,(k,x)=>/password|contrasena|contraseña|token|secret|clave|invitation|codigo|verification|^pin$|^__proto__$|^constructor$/i.test(k)?undefined:x);
  function problema(){
    if(!fallo){fallo=true;aviso?.('No se pudo guardar el borrador en este navegador. Guarda los cambios antes de salir.')}
  }
  function leer(k){
    try{
      const raw=localStorage.getItem(k);if(!raw)return null;
      const x=JSON.parse(raw);
      if(!x?.fecha||Date.now()-x.fecha>dias){localStorage.removeItem(k);return null}
      return x.valor;
    }catch{problema();return null}
  }
  function escribir(k,valor){
    try{
      if(valor==null)localStorage.removeItem(k);
      else localStorage.setItem(k,serializar({fecha:Date.now(),valor}));
    }catch{problema()}
  }
  function limpiarCuenta(){
    try{
      const prefijo=clave(cuenta,'');
      if(typeof sessionStorage!=='undefined')sessionStorage.removeItem(prefijo+'posicion');
      for(const k of Object.keys(localStorage))if(k.startsWith(prefijo))localStorage.removeItem(k);
    }catch{problema()}
    cuenta='';aviso=null;
  }
  function usePanelSesion(user,data,pos,ir,form,values,inicial,abrir,informar){
    const id=user?.id!=null&&data?String(user.id):'';
    const [lista,listar]=useState('');
    const ultimo=useRef('');
    useLayoutEffect(()=>{
      if(!id){listar('');ultimo.current='';return}
      cuenta=id;aviso=informar;fallo=false;
      const puede=p=>user.role==='admin'||!!user[p];
      const secciones=['Resumen','Inventario',...(puede('reports')?['Movimientos','Reportes']:[]),...(puede('content')?['Sacramentos','Convocatorias']:[]),...(user.role==='admin'?['Editar inicio','Categorías','Personal','Configuración']:[])];
            const ruta=clave(id,'posicion');
      let nav=leer(ruta);
      try{
        if(typeof sessionStorage!=='undefined'){
          const actual=JSON.parse(sessionStorage.getItem(ruta)||'null');
          if(actual&&Date.now()-actual.fecha<dias)nav=actual.valor;
        }
        for(const k of Object.keys(localStorage))if(k.startsWith('cp:admin:3:'))leer(k);
      }catch{problema()}
      const tab=secciones.includes(nav?.tab)?nav.tab:'Resumen';
      const inv=data.inventarios?.some(i=>i.id===nav?.inv)?nav.inv:null;
      ir({tab,inv,busqueda:nav?.busqueda||'',desde:nav?.desde||'',hasta:nav?.hasta||'',categoria:nav?.categoria||'Todas'});
      const k=clave(id,'formulario'),b=leer(k);
      if(b&&b.tab===tab&&permitido(b.form?.kind,user)){
        const filas={product:data.products,service:data.services,campaign:data.campaigns,staff:data.staff};
        const registro=b.base.id?filas[b.form.kind]?.find(x=>x.id===b.base.id):null;
        if(b.base.id&&filas[b.form.kind]&&!registro){informar('El registro del borrador ya no está disponible.');}
        else{
          const base=registro?{...b.base,...registro}:b.base;
          if(registro&&b.form.kind==='product')base.price=registro.price/100;
          const restaurado={...base,...b.cambios};
          if(!puede('prices')&&registro){restaurado.price=base.price;restaurado.contribution=base.contribution}
          inicial.current=base;abrir(b.form,restaurado);
          const conflicto=registro&&Object.keys(b.cambios).some(k=>serializar(base[k])!==serializar(b.base[k]));
          informar(conflicto?'El registro cambió mientras estabas fuera. Revisa el borrador antes de guardar.':'Borrador recuperado. Revísalo antes de guardar.');
        }
      }
      listar(id);
    },[id]);
    useLayoutEffect(()=>{
      if(!id||lista!==id)return;
      const ruta=clave(id,'posicion');
      escribir(ruta,pos);
      try{if(typeof sessionStorage!=='undefined')sessionStorage.setItem(ruta,serializar({fecha:Date.now(),valor:pos}))}catch{problema()}
    },[id,lista,serializar(pos)]);
    useLayoutEffect(()=>{
      if(!id||lista!==id)return;
      const k=clave(id,'formulario');
      if(!permitido(form?.kind,user)){
        if(ultimo.current)escribir(k,null);
        ultimo.current='';return;
      }
      ultimo.current=form.kind;
      const cambios=diferencias(inicial.current,values);
      escribir(k,Object.keys(cambios).length?{tab:pos.tab,form,base:inicial.current,cambios}:null);
    },[lista,id,form,values]);
    return !!id&&lista===id;
  }
  function permitido(tipo,user){
    return ['product','movement'].includes(tipo)||tipo==='staff'&&user.role==='admin'||
      ['campaign','service'].includes(tipo)&&(user.role==='admin'||!!user.content);
  }
  function diferencias(base,datos){
    return Object.fromEntries(Object.entries(datos).filter(([k,v])=>k!=='_revision'&&serializar(base[k])!==serializar(v)));
  }
  function useLocal(tipo,valor,restaurar,esBorrador=true,habilitado=true){
    const k=cuenta&&habilitado?clave(cuenta,tipo):'';
    const previo=useRef('');
    useLayoutEffect(()=>{
      if(!k||!esBorrador||['aviso','nota'].includes(tipo))return;
      activos.add(k);return ()=>{activos.delete(k)};
    },[k]);
    const texto=serializar(valor);
    useLayoutEffect(()=>{
      if(!k)return;
      if(previo.current!==k){
        previo.current=k;
        const guardado=leer(k);
        if(guardado!==null&&restaurar(guardado)!==false&&esBorrador)aviso?.('Borrador recuperado. Revísalo antes de guardar.');
        return;
      }
      escribir(k,valor);
    },[k,texto]);
  }
  function useContenido(tipo,initial,valor,cambiar,ref,zona,abrir){
    const primero=useRef(initial);
    const base=useRef(initial);
    const k=clave(cuenta,'editor-'+tipo);
    const cambio=initial!==base.current;
    useLayoutEffect(()=>{
      if(initial!==base.current){
        base.current=initial;
        if(ref)ref.current=initial;
        cambiar(structuredClone(initial));
        escribir(k,null);
      }
    },[initial]);
    const diff=cambio?{}:diferencias(initial,valor);
    useLocal('editor-'+tipo,Object.keys(diff).length?{diff,zona,revision:initial._revision}:null,b=>{
      if(b.revision!==primero.current._revision){
        aviso?.('Hay cambios más recientes en el servidor. Se omitió el borrador para evitar sobrescribirlos.');
        return false;
      }
      cambiar({...initial,...b.diff});if(abrir&&b.zona)abrir(b.zona);
    });
  }
  return {usePanelSesion,useLocal,useContenido,limpiarCuenta,descartarActivos};
}


