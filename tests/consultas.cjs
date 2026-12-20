const fs=require('fs'),assert=require('node:assert/strict');
const src=fs.readFileSync('frontend/src/admin/secretario.js','utf8');
const ask=Function(src.replaceAll('export function','function')+';return consultarPadre')();
const d={products:[{name:'Biblia',stock:2,price:300,active:1,threshold:2},{name:'Cirios',stock:0,active:1,price:100,threshold:1}],movements:[{product:'Biblia',quantity:-2,unit_price:300,created:'2026-12-19T02:10:00Z',type:'venta'}],campaigns:[{title:'Bautismos',date:'2026-12-19',capacity:12}],recordatorios:[{titulo:'Reunión',fecha:'2026-12-18',hora:'16:00'},{titulo:'Visita',fecha:'2026-12-17'},{titulo:'Terminada',hecho:true,fecha:'2026-12-18'}],settings:{anuncios:[{titulo:'Encuentro',publicado:false,fecha:'2026-12-18'}],mass:'Sábado',hours:'Viernes'}};
let ctx={},n=0;
for(const [q,r] of [['ajenda de oy','Reunión'],['¿y mañana?','Bautismos'],['pendientes atrasados','Visita'],['bentas de hoy','$6,00'],['y ayer','No hay ventas'],['ventas esta semana','$6,00'],['más vendidos hoy','Biblia × 2'],['agotados','Cirios'],['cuántas biblias quedan','2 unidades'],['y cuánto vale todo','$6,00'],['qué debo reponer','2 artículos'],['cupos','No puedo confirmar'],['anuncios ocultos','Encuentro'],['horario de misa','Sábado'],['secretaría','Viernes'],['borra la visita','Solo puedo'],['resumen de hoy','Asuntos en agenda · 1'],['agenda 31/02/2026','Revisa'],['compara las ventas de hoy y ayer','6,00 más'],['redacta una carta',null]]){
const out=ask(q,d,ctx,new Date('2026-12-18T22:00Z'));if(r===null)assert.equal(out,null);else assert.ok(out?.texto.includes(r),q+' '+out?.texto);ctx=out?.ctx||{};n++}
console.log(n,'pruebas de consultas OK');


