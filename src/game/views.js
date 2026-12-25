// 固定鏡位：每輪同一批、同一亂數、同一時間點，前後對照用
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// at:[x,z,yaw,速度] sim:秒 input  cam:相對車（右,上,後）與看點，或 world 絕對
export const VIEWS = {
  open: { title: 1, hour: 5.3, sim: 1.2 },
  ride: { at: [-20, 800, -.1, 6], hour: 7.2, sim: 3, input: { pedal: 1 } },
  side: { at: [-60, 760, 0, 5.5], hour: 8.5, sim: 1.6, input: { pedal: 1 }, cam: [2.7, .95, -.1], look: [0, .98, -.05], fov: 45 },
  pedal: { at: [-1200, 560, 0, 5], hour: 16.5, sim: 1.5, input: { pedal: 1 }, cam: [1.55, .8, 1.25], look: [0, .85, .05], fov: 48 },
  front: { at: [-1200, 560, 0, 5], hour: 8.5, sim: 1.5, input: { pedal: 1 }, cam: [1.1, 1.2, -2.6], look: [0, .95, 0], fov: 38 },
  grass: { at: [60, 640, .3, 0], hour: 17.8, sim: .5, world: [66, .42, 634], lookW: [50, .1, 600], fov: 50, hideRig: 1 },
  track: { at: [-60, 760, 0, 6], hour: 9, sim: 4.5, input: { pedal: 1, steer: .12 }, cam: [1.5, 2.3, -3.2], look: [-.2, .2, 5], fov: 60 },
  macro: { at: [-60, 690, .3, 0], hour: 10.5, sim: .5, world: [-52, .34, 700], lookW: [-53.2, .1, 698.8], fov: 42, hideRig: 1 },
  low: { at: [-60, 690, .3, 0], hour: 7.4, sim: .5, world: [-52, .75, 700], lookW: [-70, .15, 684], fov: 55, hideRig: 1 },
  slope: { at: [-150, 480, .3, 0], hour: 9, sim: .3, world: [-60, 26, 830], lookW: [-180, -8, 420], fov: 50 },
  isle: { at: [0, 700, 0, 0], hour: 8.2, sim: .5, world: [20, 6, 860], lookA: [600, 2050, -9000], fov: 46 },
  mainC: { at: [0, 700, 0, 0], hour: 8.2, sim: .5, world: [20, 40, 860], lookA: [1300, 2700, -9200], fov: 30, clear: 1 },
  hullC: { at: [0, 700, 0, 0], hour: 9.5, sim: .5, world: [20, 40, 860], lookA: [1500, 2350, -9200], fov: 11, clear: 1 },
  haloC: { at: [0, 700, 0, 0], hour: 16, sim: .5, world: [20, 40, 860], lookA: [-4700, 2950, -7600], fov: 20, clear: 1 },
  westC: { at: [0, 700, 0, 0], hour: 9, sim: .5, world: [20, 40, 860], lookA: [-8800, 2400, -2300], fov: 26, clear: 1 },
  nightC: { at: [0, 700, 0, 0], hour: 22.6, sim: .5, world: [20, 40, 860], lookA: [600, 2500, -9200], fov: 34, clear: 1, stage: 7 },
  terrC: { at: [0, 700, 0, 0], hour: 11, sim: .5, world: [20, 40, 860], lookA: [6300, 2350, -6400], fov: 20, clear: 1 },
  eastC: { at: [0, 700, 0, 0], hour: 15, sim: .5, world: [20, 40, 860], lookA: [9100, 3200, 2100], fov: 18, clear: 1 },
  southC: { at: [0, 700, 0, 0], hour: 15, sim: .5, world: [20, 40, 860], lookA: [-2600, 2900, 8200], fov: 22, clear: 1 },
  wandC: { at: [0, 700, 0, 0], hour: 9, sim: .5, shade: [-400, 300], world: [20, 40, 860], lookA: [2825, 3370, 1404], fov: 30, clear: 1 },
  ringC: { at: [0, 700, 0, 0], hour: 9, sim: 14, world: [20, 40, 860], lookA: [3600, 3100, -9200], fov: 9, clear: 1, stage: 7 },
  duskC: { at: [0, 700, 0, 0], hour: 19.4, sim: .5, world: [20, 40, 860], lookA: [600, 2300, -9200], fov: 38, stage: 4, clear: 1 },
  tele: { at: [0, 700, 0, 0], hour: 8.2, sim: .5, world: [20, 40, 860], lookA: [1100, 2300, -9200], fov: 15 },
  shadow: { at: [-60, 520, .2, 6], hour: 9.5, sim: 1, input: { pedal: 1 }, shade: [-560, 420], world: [120, 30, 780], lookW: [-60, 0, 380], fov: 62 },
  shadeC: { at: [-60, 520, .2, 6], hour: 9.5, sim: 1, shade: [-560, 420], world: [-300, 1150, 2100], lookW: [-480, 0, 420], fov: 62, clear: 1, hideRig: 1 },
  flowers: { at: [-420, 350, -.1, 5], hour: 8.4, sim: 2, input: { pedal: 1 } },
  creek: { at: [262, -484, .25, 4.5], hour: 15.5, sim: 1.6, input: { pedal: 1 }, world: [272, 2.1, -486], lookW: [252, .2, -499], fov: 62 },
  dusk: { at: [-120, 560, -.75, 6], hour: 19.15, sim: 2, input: { pedal: 1 } },
  night: { at: [-120, 640, 0, 5], hour: 23.4, sim: 2, input: { pedal: 1 } },
  dawnS: { at: [-20, 800, 0, 6], hour: 5.1, sim: 1, input: { pedal: 1 } },
  mornS: { at: [-20, 800, .9, 6], hour: 6.6, sim: 1, input: { pedal: 1 } },
  noonS: { at: [-20, 800, 0, 6], hour: 12.2, sim: 1, input: { pedal: 1 } },
  goldS: { at: [-20, 800, 0, 6], hour: 18.2, sim: 1, input: { pedal: 1 } },
  sunsS: { at: [-20, 800, -.95, 6], hour: 19.0, sim: 1, input: { pedal: 1 } },
  blueS: { at: [-20, 800, 0, 6], hour: 20.2, sim: 1, input: { pedal: 1 } },
  nightS: { at: [-20, 800, 0, 6], hour: 23.2, sim: 1, input: { pedal: 1 } },
  cloudS: { at: [0, 700, 0, 0], hour: 10, sim: .5, world: [20, 3, 860], lookA: [-5200, 2900, -6200], fov: 52, hideRig: 1 },
  brook: { at: [53, -431, 0, 3], hour: 11, sim: .5, world: [50.0, 1.6, -443.4], lookW: [40.1, .1, -440.4], fov: 62, hideRig: 1 },
  lake: { at: [-1010, -640, -1.15, 5], hour: 9.6, sim: 1.5, input: { pedal: 1 }, world: [-1052, 3.2, -640], lookW: [-1180, 2.5, -760], fov: 62 },
  herd: { at: [-1150, 545, .5, 5], hour: 8.6, sim: 1.5, input: { pedal: 1 } },
  tors: { at: [716, -1246, .4, 5], hour: 15.5, sim: 1.5, input: { pedal: 1 } },
  first: { at: [-40, 700, -.1, 7], hour: 8, sim: 2.5, input: { pedal: 1 }, mode: 'first' },
  phone: { at: [-20, 760, -.1, 7], hour: 18.6, sim: 2.5, input: { pedal: 1, steer: .5 }, size: [390, 844] },
};
export function runView(g, name, o = {}) {
  const v = { ...VIEWS[name], ...o }; g.manual = true; g.hideUI = v.title ? false : true; g.reset(v.hour); g.time = 100; if (v.stage != null) g.setStage(v.stage, true); g.islands.wz = v.shade ? v.shade[1] : -1500; g.islands.wx = v.shade ? v.shade[0] : 1500; g.override = null; if (v.title) { g.state = 'title'; } else { g.state = 'ride'; const [x, z, y, s] = v.at; g.phys.reset(x, z, y, s); g.cam.mode = v.mode || 'chase'; g.cam.snap(); }
  g.rig.root.visible = !v.hideRig; g.simInput = { pedal: 0, brake: 0, rear: 0, steer: 0, sprint: false, hop: false, pitch: 0, ...(v.input || {}) }; g.cam.ox = 0; g.cam.oy = .1; g.P.sky.update(g.hour, g.wx, g.time); const n = Math.max(1, Math.round(v.sim * 60)); for (let i = 0; i < n; i++) g.update(1 / 60); if (v.pose) Object.assign(g.phys, v.pose);
  if (v.cam || v.world) { const c = g.camera, p = g.phys; if (v.cam) { const m = new THREE.Matrix4().makeRotationY(-p.yaw), f = a => V(a[0], a[1], a[2]).applyMatrix4(m).add(V(p.x, p.y - .79, p.z)); c.position.copy(f(v.cam)); c.position.y = Math.max(c.position.y, g.data.height(c.position.x, c.position.z) + .2); c.lookAt(f(v.look)); } else { const [x, y, z] = v.world; c.position.set(x, g.data.height(x, z) + y, z); if (v.lookA) c.lookAt(...v.lookA); else c.lookAt(v.lookW[0], g.data.height(v.lookW[0], v.lookW[2]) + v.lookW[1], v.lookW[2]); } c.fov = v.fov || 50; c.updateProjectionMatrix(); c.updateMatrixWorld(); }
  const cl = g.wx.cloud; if (v.clear) g.wx.cloud = .05; g.fx.beamScene.visible = !v.clear; /* 連畫幾格讓抗鋸齒收斂，和玩家停下來看到的一樣 */ for (let i = 0; i < 16; i++) g.draw(0); g.wx.cloud = cl; g.fx.beamScene.visible = true; return name;
}
