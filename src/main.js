/**
 * ScreenCoder - main entry point for the browser.
 * Mounts the editor into #app.
 */
import './editor.js'; // registers ScreenEditor on global

(function () {
  'use strict';

  const root = document.getElementById('app');
  if (!root) {
    console.error('ScreenCoder: #app element not found');
    return;
  }

  if (typeof ScreenEditor === 'undefined') {
    console.error('ScreenCoder: ScreenEditor not loaded. Make sure editor.js is included.');
    return;
  }

  const editor = ScreenEditor.createEditor(root);

  // Expose for debugging
  window.ScreenCoder = editor;
  console.log('ScreenCoder ready. Try: ScreenCoder.exportJSON()');
})();
