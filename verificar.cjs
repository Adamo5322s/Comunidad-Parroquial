const {spawnSync}=require('node:child_process');
process.chdir(__dirname);
process.env.DOTNET_CLI_TELEMETRY_OPTOUT='1';
const modo=process.argv[2]||'todo';
function ejecutar(programa,...args){
 const p=spawnSync(programa,args,{stdio:'inherit'});
 if(p.error)console.error(p.error.message);
 if(p.status!==0)process.exit(p.status||1);
}
const node=(...args)=>ejecutar(process.execPath,...args);
const cs=(...args)=>ejecutar('dotnet','run','--project','tests/Pruebas.csproj','--',...args);
if(modo==='criticas')cs('1','3','5');
else if(modo==='estatico') {
 node('frontend/node_modules/typescript/bin/tsc','--noEmit','-p','frontend');
 console.log('TypeScript: 0 errores');
}else if(modo==='todo'){
 cs();
 const grupos=['inventarios.cjs','anuncios.mjs','consultas.cjs','redaccion.cjs','agenda.cjs'];
 for(const nombre of grupos)node('tests/'+nombre);
 console.log('10/10 grupos aprobados (5 de C# y 5 de interfaz).');
}else throw Error('Opciones: estatico, criticas o todo');
