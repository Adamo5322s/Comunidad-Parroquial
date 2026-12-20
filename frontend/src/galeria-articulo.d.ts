import type {ComponentType} from 'react';
export function fotosArticulo(articulo: any): string[];
export function crearGaleriaArticulo(react: typeof import('react'), modal: typeof import('./ui').Modal, art: typeof import('./ui').ProductArt): {
  GaleriaArticulo: ComponentType<{articulo: any}>;
  FotosInventario: ComponentType<{articulo: any}>;
  EditorFotosArticulo: ComponentType<{value:any; onChange:(valor:any)=>void; onUploadChange?:(delta:number)=>void}>;
};
