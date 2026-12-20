export function crearBorradores(react:typeof import('react')):{
 useLocal:(tipo:string,valor:any,aplicar:(guardado:any)=>any,borrador?:boolean,habilitado?:boolean)=>void;
 useContenido:(tipo:string,initial:any,valor:any,cambiar:any,ref?:any,zona?:string,abrir?:any)=>void;
 usePanelSesion:(user:any,data:any,pos:any,ir:(p:any)=>void,form:any,values:any,inicial:any,abrir:(f:any,v:any)=>void,informar:(texto:string)=>void)=>boolean;
 limpiarCuenta:()=>void;descartarActivos:()=>void;
};
