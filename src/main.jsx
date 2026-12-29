import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './reference.css';
import './approved.css';
import { initTelegram } from './lib/telegram.js';
let booted = false;
function boot() {
  if (booted) return;
  booted = true;
  initTelegram();
  const splash = document.getElementById('boot');
  if (splash) {
    splash.style.opacity = '0';
    setTimeout(() => splash.remove(), 460);
  }
  createRoot(document.getElementById('root')).render(<App />);
}
const s = document.createElement('script');
s.src = 'https://telegram.org/js/telegram-web-app.js';
s.async = true;
s.onload = boot;
s.onerror = boot;
document.head.appendChild(s);
setTimeout(boot, 1400);
