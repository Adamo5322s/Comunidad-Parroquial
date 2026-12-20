import type * as React from 'react';
type PropsSecretario = {ir: (modulo:string)=>void; uid:string; actualizar:(notas:any[])=>void};
export function crearSecretario(react:typeof React, api:(ruta:string, datos?:unknown)=>Promise<unknown>): React.ComponentType<PropsSecretario>;
export function consultarPadre(pregunta:string, datos:object, contexto?:object, ahora?:Date): {texto:string, tab?:string,ctx?:object}|null;
