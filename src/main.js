import { Game } from './game/game.js';
// 載入時先看到標題字，畫面好了從字後面淡入；開不起來就直說
const boot = document.getElementById('boot'), g = new Game();
try { await g.init(); if (g.manual) boot.remove(); else { boot.classList.add('off'); setTimeout(() => boot.remove(), 1600); } } catch (e) { boot.classList.add('bad'); boot.lastChild.textContent = '這個瀏覽器開不起來，需要支援 WebGL 2 的版本'; console.error(e); }
