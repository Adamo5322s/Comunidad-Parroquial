const fs=require('fs'),assert=require('node:assert/strict');
const src=fs.readFileSync('frontend/src/admin/secretario.js','utf8');
const ask=Function(src.replaceAll('export function','function')+';return encargoParroquial')();
const ejemplo='quiero que redactes una invitacion para una misa de fin de año a las 7 pm';
const uno=ask(ejemplo).listo;
console.log(uno.texto);assert.match(uno.texto,/fin de año a las 7:00 p. m./);
const dos=ask('hazla más corta',uno.ctx).listo;
assert.ok(dos.texto.length<uno.texto.length);
const tres=ask('mejor a las 8 pm',dos.ctx).listo;
assert.match(tres.texto,/8:00 p. m./);assert.doesNotMatch(tres.texto,/7:00/);
assert.ok(ask('ahora para whatsapp',tres.ctx).pedido.includes(tres.ctx.borrador));
for(const p of ['a qué hora hay misa','quiero ver los anuncios publicados','qué hay mañana','horarios de misa','cambia la hora en el calendario','ventas de hoy','cuántos anuncios tengo','publica el aviso'])assert.equal(ask(p,uno.ctx),null,p);
let n=0;
for(const verbo of ['quiero que redactes','escríbeme','hazme','prepara','necesito','crea','elabora','genera','redactame','redacta','dame','podrías preparar']){
for(const tipo of ['una invitación','un comunicado','una oración','un saludo','un mensaje','una reflexión','una carta','una monición','un recordatorio','un aviso','un agradecimiento','una homilía','un borrador','un guion','un texto']){
for(const evento of ['para la misa','para catequesis','para los jóvenes','para el bautismo','de Navidad','para los catequistas','para el domingo']){
let p=verbo+' '+tipo+' '+evento+' en la capilla a las 7 pm';
assert.ok(ask(p)?.pedido.includes(p),p);n++}}}
console.log(n,'combinaciones de redacción reconocidas');

