import * as React from 'react';
import {crearPanel,cargarTema} from '../panel.js';
cargarTema();
export const {PanelParroquia,TemaPanel,GuiaPanel}=crearPanel(React);
