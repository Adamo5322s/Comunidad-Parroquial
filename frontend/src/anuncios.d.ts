import type {ComponentType} from 'react';
export function crearAnuncios(react: typeof import('react'), api: typeof import('./ui').api,
  modal: typeof import('./ui').Modal, imageField: typeof import('./admin/image-field').default): {
  CarruselAnuncios: ComponentType<{anuncios?: any[]}>;
  EditorAnuncios: ComponentType<{initial: any; onSaved: () => Promise<void>}>;
};
