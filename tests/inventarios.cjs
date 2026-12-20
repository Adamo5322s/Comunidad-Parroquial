const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ts=require('../frontend/node_modules/typescript');
function modulo(ruta){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(ruta,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});return exports;}
const {filtrarArticulos,filtrosIniciales}=modulo('frontend/src/admin/filtros-inventario.ts');
const articulos=[{id:'a',name:'Imagen de María',inventarioId:'a',description:'Resina',category:'Imágenes',active:1,stock:2,threshold:3,price:1200},{id:'b',name:'Biblia',inventarioId:'a',category:'Libros',active:0,stock:0,threshold:2,price:2000},{id:'c',name:'Imagen de María',inventarioId:'b',category:'Imágenes',active:1,stock:8,threshold:2,price:500}];
const buscar=(f={})=>filtrarArticulos(articulos,'a',{...filtrosIniciales,...f});
assert.equal(buscar().length,2);assert.equal(buscar({busqueda:'MARIA'})[0].id,'a');assert.equal(buscar({busqueda:'resina',categoria:'Imágenes',disponibilidad:'pocas',visibilidad:'visibles',precioMaximo:'12'})[0].id,'a');assert.equal(buscar({precioMaximo:'11.99'}).length,0);assert.equal(buscar({visibilidad:'ocultos',disponibilidad:'agotados'})[0].id,'b');assert.equal(buscar({orden:'precioDesc'})[0].id,'b');assert.equal(articulos[0].id,'a');
const {cambiosContenido}=modulo('frontend/src/admin/cambios-contenido.ts');
const inicial={name:'Antes',logo:'',homeSections:[{id:'a',title:'Inicio',visible:true},{id:'b',title:'Ayuda',visible:true}],featuredProductIds:[]};
assert.equal(cambiosContenido(inicial,structuredClone(inicial)).length,0);
const despues=structuredClone(inicial);despues.name='Después';despues.logo='/foto.jpg';despues.homeSections.reverse();despues.homeSections[0].visible=false;despues.featuredProductIds=['a'];const cambios=cambiosContenido(inicial,despues);
for(const texto of ['Nombre de la parroquia: «Antes» → «Después»','Logo: imagen reemplazada','Orden de las secciones de inicio','Visibilidad de la sección «Ayuda»: oculta','Selección de artículos destacados'])assert.ok(cambios.includes(texto));
console.log('Pruebas correctas: aislamiento de inventarios, búsqueda sin tildes, filtros combinados, precios y orden; resumen legible de cambios.');
