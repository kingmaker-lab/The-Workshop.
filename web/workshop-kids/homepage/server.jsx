import React from 'react';
import { renderToString } from 'react-dom/server';
import { Home } from './entry.jsx';
export default function render(){return renderToString(<Home/>);}
