import {useContenido} from '../memoria';
import {useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Check,ArrowDown,ArrowUp,Plus,Trash2,Undo2} from 'lucide-react';
import Portal from '../portal';
import {api,Modal} from '../ui';
import {pageTargets} from '../site-settings';
import ImageField from './image-field';
import {cambiosContenido,etiquetasContenido} from './cambios-contenido';
import {useCambiosPendientes} from './cambios-pendientes';

const zonas:Record<string,{titulo:string;campos:string[]}>= {
 identidad:{titulo:'Identidad de la parroquia',campos:['name','logo','brandTagline','subtitle','accent','example']},
 menus:{titulo:'Nombres del menú',campos:['navCatalog','navServices','navCampaigns','navContact']},
 horarios:{titulo:'Horarios de la parroquia',campos:['hours','mass']},
 portada:{titulo:'Textos y botones de la portada',campos:['heroKicker','heroTitle','heroHighlight','heroDescription','welcomeNote','heroPrimaryLabel','heroPrimaryTarget','heroSecondaryLabel','heroSecondaryTarget']},
 fotoPortada:{titulo:'Fotografía de la portada',campos:['heroImage','heroImageAlt','heroCaption']},
 accesos:{titulo:'Accesos rápidos',campos:['quickCatalogTitle','quickCatalogDescription','quickServicesTitle','quickServicesDescription','quickCampaignsTitle','quickCampaignsDescription']},
 catalogo:{titulo:'Presentación del catálogo',campos:['catalogTitle','catalogIntro']},
 sacramentos:{titulo:'Presentación de sacramentos',campos:['servicesTitle','servicesIntro']},
 convocatorias:{titulo:'Presentación de convocatorias',campos:['campaignsTitle','campaignsIntro']},
 contactoTitulo:{titulo:'Presentación de contacto',campos:['contactTitle','contactIntro']},
 contacto:{titulo:'Contacto, horarios y párroco',campos:['address','phone','whatsapp','mapUrl','hours','mass','priestName','priestPhone','priestImage']},
 fotoContacto:{titulo:'Fotografía y frase de contacto',campos:['contactImage','quote','quoteCredit']},
 ayuda:{titulo:'Bloque de ayuda',campos:['ctaTitle','ctaDescription']},
 pie:{titulo:'Pie de página',campos:['name','logo','footerText']}
};
const imagenes=new Set(['logo','priestImage','heroImage','contactImage']);
const largos=new Set(['heroTitle','heroDescription','welcomeNote','heroCaption','catalogIntro','servicesIntro','campaignsIntro','contactIntro','mass','quote']);

export default function EditorVisual({pagina,initial,mode,products,services=[],campaigns=[],onSaved,onEditarEntidad}:{pagina?:string;initial:any;mode:'identity'|'home'|'pages';products:any[];services?:any[];campaigns?:any[];onSaved:()=>Promise<void>;onEditarEntidad?:(tipo:string,id:string)=>void}){
 const [borrador,cambiarBorrador]=useState<any>(()=>structuredClone(initial)),[zona,cambiarZona]=useState(''),[ocupado,cambiarOcupado]=useState(false),[subidas,cambiarSubidas]=useState(0),[error,cambiarError]=useState(''),[mensaje,cambiarMensaje]=useState(''),[raiz,cambiarRaiz]=useState<HTMLElement|null>(null);
 const inicial=useRef(initial),formulario=useRef<HTMLFormElement>(null);
 useContenido('visual',initial,borrador,cambiarBorrador,inicial,zona,cambiarZona);
 const cambios=cambiosContenido(inicial.current,borrador),modificar=(campo:string,valor:any)=>{cambiarBorrador((antes:any)=>({...antes,[campo]:valor}));cambiarMensaje('');};
 async function guardar(){if(subidas>0)return false;if(formulario.current&&!formulario.current.reportValidity())return false;cambiarOcupado(true);cambiarError('');try{await api('settings',borrador);await onSaved();cambiarMensaje('Cambios guardados. El portal público ya está actualizado.');return true;}catch(fallo:any){cambiarError(fallo.message);return false;}finally{cambiarOcupado(false);}}
 const descartar=()=>{cambiarBorrador(structuredClone(inicial.current));cambiarZona('');cambiarError('');};
 useCambiosPendientes(cambios,guardar,descartar,ocupado||subidas>0);
 const datos=useMemo(()=>({settings:borrador,products:products.filter(p=>p.active),services:services.filter(p=>p.active!==false&&p.active!==0),campaigns,configured:true,databaseReady:true}),[borrador,products,services,campaigns]);
 const editar=(id:string)=>{if(id.startsWith('producto:')||id.startsWith('servicio:')||id.startsWith('convocatoria:')){const [tipo,...resto]=id.split(':');onEditarEntidad?.(tipo,resto.join(':'));return;}cambiarZona(id);};
 const seccion=zona.startsWith('seccion:')?borrador.homeSections.find((s:any)=>s.id===zona.slice(8)):null;
 const modificarSeccion=(id:string,campo:string,valor:any)=>modificar('homeSections',borrador.homeSections.map((s:any)=>s.id===id?{...s,[campo]:valor}:s));
 const mover=(i:number,d:number)=>{const lista=[...borrador.homeSections];[lista[i],lista[i+d]]=[lista[i+d],lista[i]];modificar('homeSections',lista);};
 const campo=(clave:string)=>{
  const etiqueta=etiquetasContenido[clave]||clave;
  if(imagenes.has(clave))return <ImageField key={clave} label={etiqueta} value={borrador[clave]||''} onUploadChange={delta=>cambiarSubidas(n=>Math.max(0,n+delta))} onChange={valor=>modificar(clave,valor)}/>;
  if(clave==='example')return <label className="checkbox-label" key={clave}><input type="checkbox" checked={!!borrador.example} onChange={e=>modificar(clave,e.target.checked)}/>{etiqueta}</label>;
  if(clave.endsWith('Target'))return <label key={clave}>{etiqueta}<select value={borrador[clave]} onChange={e=>modificar(clave,e.target.value)}>{pageTargets.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}</select></label>;
  return <label key={clave}>{etiqueta}{largos.has(clave)?<textarea rows={3} value={borrador[clave]||''} onChange={e=>modificar(clave,e.target.value)}/>:<input type={clave==='accent'?'color':'text'} required={clave==='name'} maxLength={clave==='name'?200:8000} value={borrador[clave]||''} onChange={e=>modificar(clave,e.target.value)}/>}</label>;
 };
 const destacados=<div className="featured-picker">{products.filter(p=>p.active).map(p=><label className="checkbox-label" key={p.id}><input type="checkbox" checked={borrador.featuredProductIds.includes(p.id)} disabled={!borrador.featuredProductIds.includes(p.id)&&borrador.featuredProductIds.length>=4} onChange={e=>modificar('featuredProductIds',e.target.checked?[...borrador.featuredProductIds,p.id]:borrador.featuredProductIds.filter((id:string)=>id!==p.id))}/>{p.name}</label>)}</div>;
 return <div className="editor-visual"><div className="barra-visual"><div><strong>{cambios.length?cambios.length+' cambios pendientes':'Vista previa editable del portal'}</strong><small>{subidas?'Subiendo imágenes…':'Pulsa un lápiz para editar. Guarda para publicar.'}</small></div><button className="button outline" disabled={ocupado||subidas>0} onClick={()=>cambiarZona('secciones')}>Organizar inicio</button><button className="button outline" disabled={!cambios.length||ocupado||subidas>0} onClick={descartar}><Undo2 size={16}/>Deshacer</button><button className="button primary" disabled={!cambios.length||ocupado||subidas>0} onClick={()=>{void guardar();}}><Check size={17}/>{ocupado?'Guardando…':'Guardar cambios'}</button></div>
  {error&&<p className="error" role="alert">{error}</p>}{mensaje&&<p className="editor-success" role="status">{mensaje}</p>}
  <div className="marco-editor"><iframe title="Vista previa editable del portal público" srcDoc="<!doctype html><html lang='es'><head><meta name='viewport' content='width=device-width, initial-scale=1'></head><body style='margin:0'><div id='vista-portal'></div></body></html>" onLoad={evento=>{const documento=evento.currentTarget.contentDocument;if(!documento)return;document.head.querySelectorAll('link[rel="stylesheet"],style').forEach(estilo=>documento.head.appendChild(estilo.cloneNode(true)));cambiarRaiz(documento.getElementById('vista-portal'));}}/>
   {raiz&&createPortal(<Portal key={pagina} vistaPrevia={datos} alEditar={editar} paginaInicial={pagina||(mode==='identity'?'contacto':mode==='pages'?'catalogo':'inicio')}/>,raiz)}
  </div>
  {zona&&<Modal title={zona==='secciones'?'Organizar la página de inicio':seccion?'Editar sección: '+seccion.title:zonas[zona]?.titulo||'Editar contenido'} onClose={()=>!subidas&&!ocupado&&cambiarZona('')}><form ref={formulario} onSubmit={evento=>{evento.preventDefault();cambiarZona('');}}><div className="campos-zona">
   {zonas[zona]?.campos.map(campo)}
   {zona==='catalogo'&&<><h3>Artículos destacados de Inicio</h3><p>Selecciona hasta cuatro artículos.</p>{destacados}</>}
   {seccion&&<><label>Título de la sección<input required maxLength={200} value={seccion.title} onChange={e=>modificarSeccion(seccion.id,'title',e.target.value)}/></label><label>Frase superior<input value={seccion.kicker} onChange={e=>modificarSeccion(seccion.id,'kicker',e.target.value)}/></label><label>Texto<textarea rows={4} value={seccion.description} onChange={e=>modificarSeccion(seccion.id,'description',e.target.value)}/></label>{seccion.type==='custom'&&<ImageField label="Imagen de la sección" value={seccion.image} onUploadChange={delta=>cambiarSubidas(n=>Math.max(0,n+delta))} onChange={valor=>modificarSeccion(seccion.id,'image',valor)}/>}{seccion.type==='parroco'&&['priestName','priestPhone','priestImage'].map(campo)}<label className="checkbox-label"><input type="checkbox" checked={seccion.visible} onChange={e=>modificarSeccion(seccion.id,'visible',e.target.checked)}/>Mostrar sección</label></>}
   {zona==='secciones'&&<><p>Ordena las secciones o desmarca las que quieras ocultar. Puedes recuperar una sección oculta desde aquí.</p>{borrador.homeSections.map((s:any,i:number)=><div className="organizar-seccion" key={s.id}><div><strong>{s.title}</strong><button type="button" className="icon-button" aria-label={'Subir '+s.title} disabled={i===0} onClick={()=>mover(i,-1)}><ArrowUp size={18}/></button><button type="button" className="icon-button" aria-label={'Bajar '+s.title} disabled={i===borrador.homeSections.length-1} onClick={()=>mover(i,1)}><ArrowDown size={18}/></button>{s.type==='custom'&&<button type="button" className="icon-button" aria-label={'Quitar '+s.title} onClick={()=>modificar('homeSections',borrador.homeSections.filter((x:any)=>x.id!==s.id))}><Trash2 size={18}/></button>}</div><label><input type="checkbox" checked={s.visible} onChange={e=>modificarSeccion(s.id,'visible',e.target.checked)}/>Mostrar sección</label><button className="button outline small" type="button" onClick={()=>cambiarZona('seccion:'+s.id)}>Editar esta sección</button></div>)}<button type="button" className="button outline" disabled={borrador.homeSections.length>=20} onClick={()=>{const id='custom-'+crypto.randomUUID();modificar('homeSections',[...borrador.homeSections,{id,type:'custom',title:'Nueva sección',kicker:'Nuestra comunidad',description:'',image:'',visible:true}]);cambiarZona('seccion:'+id);}}><Plus size={17}/>Añadir sección</button><h3>Artículos destacados</h3>{destacados}</>}
  </div><p className="nota-borrador">Los cambios se muestran en la vista previa. Pulsa «Guardar cambios» en la barra inferior para publicarlos.</p><div className="modal-actions"><button type="submit" className="button primary" disabled={subidas>0||ocupado}>Listo, ver resultado</button></div></form></Modal>}
 </div>;
}
