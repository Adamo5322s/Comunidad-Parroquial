import * as React from 'react';
import {api, Modal} from './ui';
import ImageField from './admin/image-field';
import {crearAnuncios} from './anuncios.js';
export const {CarruselAnuncios, EditorAnuncios} = crearAnuncios(React, api, Modal, ImageField);
