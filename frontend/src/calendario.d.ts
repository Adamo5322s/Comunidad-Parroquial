import type {ComponentType} from 'react';
export function crearCalendario(react: typeof import('react'),estado:(c:any)=>string,editor:any,modal:any,api:any):{
 Calendario:ComponentType<{items:any[],abrir:(kind:string,value:any,title:string)=>void,admin:boolean,settings:any,notas?:any[],onSaved:()=>Promise<void>}>;
 Publicar:ComponentType<{value:any,onChange:(v:any)=>void}>;
 ResumenAgenda:ComponentType<{notas?:any[],ir:()=>void}>;
};
