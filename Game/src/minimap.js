// Top-down minimap: road grid, traffic dots, the delivery goal and the
// player arrow (rotated to heading).

import { lines, HALF } from './config.js';
import { traffic } from './traffic.js';

const mapCanvas = document.getElementById('map');
const mctx = mapCanvas.getContext('2d');
const MAPR = mapCanvas.width;
const mapScale = (MAPR * 0.94) / (2 * HALF);
const w2m = (x, z) => [MAPR / 2 + x * mapScale, MAPR / 2 + z * mapScale];

export function drawMinimap(state, goalPos) {
  mctx.clearRect(0, 0, MAPR, MAPR);

  mctx.strokeStyle = 'rgba(255,255,255,.26)'; mctx.lineWidth = 2;
  for (const c of lines) {
    let [ax, ay] = w2m(c, -HALF), [bx, by] = w2m(c, HALF);
    mctx.beginPath(); mctx.moveTo(ax, ay); mctx.lineTo(bx, by); mctx.stroke();
    [ax, ay] = w2m(-HALF, c); [bx, by] = w2m(HALF, c);
    mctx.beginPath(); mctx.moveTo(ax, ay); mctx.lineTo(bx, by); mctx.stroke();
  }

  mctx.fillStyle = '#ffd070';
  for (const t of traffic) { const [x, y] = w2m(t.pos.x, t.pos.z); mctx.fillRect(x - 1.5, y - 1.5, 3, 3); }

  const [gx, gy] = w2m(goalPos.x, goalPos.z);
  mctx.fillStyle = '#16e0c0';
  mctx.beginPath(); mctx.arc(gx, gy, 4.5, 0, Math.PI * 2); mctx.fill();

  const [px, py] = w2m(state.pos.x, state.pos.z);
  mctx.save();
  mctx.translate(px, py); mctx.rotate(-state.heading);
  mctx.fillStyle = '#ff4757';
  mctx.beginPath(); mctx.moveTo(0, 6); mctx.lineTo(-4, -5); mctx.lineTo(4, -5); mctx.closePath(); mctx.fill();
  mctx.restore();
}
