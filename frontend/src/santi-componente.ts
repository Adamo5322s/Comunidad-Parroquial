import * as React from 'react';
import {api} from './ui';
import {crearSanti} from './santi.js';

export const Santi = crearSanti(React, api);
