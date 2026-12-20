import * as React from 'react';
import {Modal, ProductArt} from './ui';
import {crearGaleriaArticulo} from './galeria-articulo.js';
export const {GaleriaArticulo, FotosInventario, EditorFotosArticulo} = crearGaleriaArticulo(React, Modal, ProductArt);
