import './schema.js';
import './renderer.js';
import './demo.js';
import './editor.js';

const root = document.getElementById('app');
if (root) window.ScreenCoder = window.ScreenEditor.createEditor(root);
