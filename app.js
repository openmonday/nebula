import { addSurface } from "./surface.js";
import * as T from "./node_modules/three/build/three.module.min.js";
import { shape, names } from "./shapes.js";
const $ = (s) => document.querySelector(s),
  N = 96000,
  R = Math.random;
for (const [id, d] of Object.entries({
  cam: "M7 13V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-13 4l-4-6q0-3 3-1l2 2",
  full: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  reset: "M4 4v6h6M4 10a8 8 0 1 1 1 7",
  tune: "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
}))
  $("#" + id).insertAdjacentHTML(
    "afterbegin",
    `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`,
  );
const renderer = new T.WebGLRenderer({ alpha: true }),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(40, 1, 0.1, 50);
$("main").append(renderer.domElement);
camera.position.z = 4;
const geo = new T.BufferGeometry(),
  attr = (key, data, n = 3) =>
    geo.setAttribute(key, new T.BufferAttribute(data, n));
const seed = Float32Array.from({ length: N }, R);
attr("seed", seed, 1);
const uniforms = Object.fromEntries(
  ["time", "power", "size", "mixing", "burst", "body", "fade"].map((k) => [
    k,
    { value: 0 },
  ]),
);
const mat = new T.ShaderMaterial({
  uniforms,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  vertexShader: `
attribute vec3 nextPos,tint,nextTint;attribute float seed;
uniform float time,size,mixing,burst,body,fade;
varying vec3 col;varying float luminosity;
void main(){
 vec3 p=mix(position,nextPos,mixing);
 float u=seed*820.;
 p+=vec3(cos(u),sin(u),cos(7.*u))*(burst*(.25+seed*1.55));
 vec4 v=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*v;
 float galaxy=1.-step(.5,body);
 gl_PointSize=size*(1.6+2.*seed+step(.98,seed)*5.+step(.998,seed)*10.)*4./-v.z;
 col=mix(tint,nextTint,mixing);
 float planet=step(.5,body)*(1.-step(.5,abs(body-2.)));
 float surface=1.-step(body<1.5?.54:.635,length(p));
 float lit=max(0.,dot(normalize(mat3(modelViewMatrix)*p),normalize(vec3(-.8,.55,.55))));
 float mask=mix(1.,mix(.08,.58,lit),fade*surface*(1.-galaxy-planet));
 if(body==2.)mask=mix(1.,.66,fade*surface);
 if(body==1. && surface==0.)mask*=.74+.26*cos(length(p)*164.);
 if(body==0. && seed<.07){gl_PointSize*=5.;mask*=.045;}
 luminosity=mask*(.26+.7*seed)*(.84+.16*sin(u+time*2.));
}`,
  fragmentShader: `varying vec3 col;varying float luminosity;uniform float power;
void main(){float d=length(gl_PointCoord-.5)*2.;float f=exp(-12.*d*d)+.115*exp(-3.5*d*d);gl_FragColor=vec4(col,f*power*luminosity);}`,
});
const cloud = new T.Points(geo, mat),
  group = new T.Group();
cloud.frustumCulled = false;
group.add(cloud);
scene.add(group);
const updateSurface = addSurface(cloud, group, uniforms);
const sky = document.createElement("canvas");
$("main").prepend(sky);
function resize() {
  const w = innerWidth,
    h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h);
  sky.width = w;
  sky.height = h;
  const ctx = sky.getContext("2d");
  ctx.translate(w / 2, h * 0.46);
  ctx.rotate(-0.29);
  ctx.scale(1, 0.52);
  const bg = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.59);
  ["#12415e", "#072139", "#071028", "#02050c"].forEach((c, i) =>
    bg.addColorStop(i / 3, c),
  );
  ctx.fillStyle = bg;
  ctx.fillRect(-w - h, -2 * h - w, 2 * (w + h), 4 * h + 2 * w);
  ctx.resetTransform();
  for (let i = 0; i < (w * h) / 440; i++) {
    const x = R() * w,
      y = R() * h,
      s = 0.3 + R() ** 6 * 1.6;
    ctx.fillStyle = `rgba(182,216,255,${0.2 + R() * 0.7})`;
    ctx.fillRect(x, y, s, s);
    if (R() < 0.025) {
      ctx.fillRect(x - 4, y, 9, 0.6);
      ctx.fillRect(x, y - 4, 0.6, 9);
      const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
      g.addColorStop(0, "#71caff88");
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g;
      ctx.fillRect(x - 9, y - 9, 18, 18);
    }
  }
}
resize();
onresize = resize;
let mode = 0,
  start = -2,
  rx = 0,
  ry = 0,
  zoom = 1,
  spin = 0,
  previous = 0,
  px = 0,
  py = 0;
function reset() {
  rx = ry = spin = 0;
  zoom = 1;
}
let fromMode = 0,
  oldAngle = 0,
  oldTilt = 0,
  oldSpin = 0;
const angles = [1.07, 1.31, 1.5, 1.38, 1.5],
  tilts = [0.32, 0.32, 0, -0.45, -0.13];
function advance() {
  select((mode + 1) % names.length);
}
function select(m) {
  oldAngle = cloud.rotation.x;
  oldTilt = group.rotation.z;
  oldSpin = cloud.rotation.z;
  fromMode = mode;
  mode = m;
  reset();
  const { pos, rgb } = shape(m, N);
  for (const [key, next, data] of [
    ["position", "nextPos", pos],
    ["tint", "nextTint", rgb],
  ]) {
    const old = geo.getAttribute(key)?.array,
      target = geo.getAttribute(next)?.array;
    if (old)
      for (let i = 0; i < old.length; i++)
        old[i] += (target[i] - old[i]) * uniforms.mixing.value;
    attr(key, old || data.slice());
    attr(next, data);
  }
  start = previous ? performance.now() / 1000 : -2;
  document
    .querySelectorAll("nav button")
    .forEach((b, i) => b.classList.toggle("active", i === m));
}
names.forEach((name, m) => {
  const b = document.createElement("button"),
    c = document.createElement("canvas");
  c.width = 200;
  c.height = 110;
  b.append(c, name);
  $("nav").append(b);
  b.onclick = () => select(m);
  const ctx = c.getContext("2d"),
    { pos, rgb } = shape(m, 7800);
  ctx.translate(100, 55);
  ctx.rotate(-tilts[m]);
  ctx.globalCompositeOperation = "lighter";
  for (let j = 0; j < pos.length; j += 3) {
    const x = pos[j],
      y = pos[j + 1],
      z = pos[j + 2],
      a = angles[m];
    ctx.fillStyle = `rgba(${rgb[j] * 255},${rgb[j + 1] * 255},${rgb[j + 2] * 255},.28)`;
    ctx.fillRect(x * 73, -(y * Math.cos(a) - z * Math.sin(a)) * 66, 1.65, 1.65);
  }
});
select(0);
function render(ms) {
  const t = ms / 1000,
    dt = Math.min(0.07, t - previous);
  previous = t;
  spin += dt * $("#speed").value * 0.049;
  const k = Math.min(1, Math.max(0, (t - start) / 1.65)),
    mix = k * k * (3 - 2 * k);
  uniforms.mixing.value = mix;
  uniforms.time.value = t;
  uniforms.burst.value = Math.sin(Math.PI * k) ** 2;
  uniforms.size.value =
    renderer.getPixelRatio() *
    $("#size").value *
    Math.min(1, innerWidth / 940, innerHeight / 760);
  uniforms.power.value = $("#light").value * [1.02, 1.18, 1, 1.14, 1.09][mode];
  updateSurface(k < 0.5 ? fromMode : mode, k < 0.5 ? 1 - k : k);
  const lerp = (a, b) => a + (b - a) * mix;
  group.rotation.set(rx, ry, lerp(oldTilt, tilts[mode]), "ZYX");
  cloud.rotation.set(lerp(oldAngle, angles[mode]), 0, lerp(oldSpin, spin));
  group.position.set(px, py + (innerWidth < 760 ? 0 : 0.19), 0);
  group.scale.setScalar(
    zoom *
      Math.min(camera.aspect * 1.14, 1.37) *
      lerp(fromMode < 2 ? 1 : 0.88, mode < 2 ? 1 : 0.88),
  );
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(render);
let notice;
function toast(msg) {
  $("#toast").textContent = msg;
  clearTimeout(notice);
  notice = setTimeout(() => ($("#toast").textContent = ""), 3400);
}
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement
        .requestFullscreen()
        .catch(() => toast("此浏览器不支持全屏"));
$("#tune").onclick = () => {
  $("form").hidden = !$("form").hidden;
  $("#tune").classList.toggle("active", !$("form").hidden);
};
$("#reset").onclick = reset;
window.onkeydown = (e) => {
  if (e.target.tagName === "INPUT") {
    if (e.key === "Enter") e.target.blur();
    return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) advance();
  }
  if (/^[1-5]$/.test(e.key)) select(+e.key - 1);
};
const screen = $("main"),
  pointers = new Map(),
  clamp = (n) => Math.min(2.1, Math.max(0.35, n));
function distance() {
  const [a, b] = pointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
}
screen.onpointerdown = (e) => {
  screen.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
};
screen.onpointermove = (e) => {
  const last = pointers.get(e.pointerId);
  if (!last) return;
  if (pointers.size === 2) {
    const d = distance();
    pointers.set(e.pointerId, e);
    if (d) zoom = clamp((zoom * distance()) / d);
  } else {
    rx += (e.y - last.y) * 0.006;
    ry += (e.x - last.x) * 0.006;
    pointers.set(e.pointerId, e);
  }
};
screen.onpointerup = screen.onpointercancel = (e) =>
  pointers.delete(e.pointerId);
screen.onwheel = (e) => (zoom = clamp(zoom * Math.exp(-e.deltaY * 0.001)));
screen.ondblclick = () => advance();
const video = $("video"),
  cam = $("#cam"),
  base = "./node_modules/@mediapipe/hands/";
let hands,
  tracking = false,
  open = false;
function stop() {
  tracking = false;
  video.srcObject?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  video.hidden = true;
  cam.classList.remove("active");
  cam.lastChild.textContent = "手势控制";
  px = py = 0;
  zoom = 1;
  open = false;
}
function landmarks(result) {
  if (!tracking) return;
  const p = result.multiHandLandmarks?.[0];
  if (!p) {
    px = py = 0;
    zoom = 1;
    open = false;
    return;
  }
  const dist = (a, b) => Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y),
    unit = dist(0, 9) || 0.01;
  const fingers = [8, 12, 16, 20].filter(
    (i) => dist(i, 0) > dist(i - 2, 0) * 1.15,
  ).length;
  const spread = fingers === 4 && dist(4, 8) > unit;
  if (spread && !open) advance();
  if (spread || fingers < 3) open = spread;
  zoom +=
    ((fingers ? clamp(0.5 + (dist(4, 8) / unit) * 0.6) : 0.08) - zoom) * 0.24;
  px += ((0.5 - p[9].x) * 2 - px) * 0.22;
  py += ((0.5 - p[9].y) * 1.6 - py) * 0.22;
}
cam.onclick = async () => {
  if (tracking) {
    stop();
    return;
  }
  cam.disabled = true;
  try {
    video.srcObject = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480 },
    });
    await video.play();
    if (!hands) {
      await import(base + "hands.js");
      hands = new window.Hands({ locateFile: (file) => base + file });
      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 0,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.7,
      });
      hands.onResults(landmarks);
    }
    video.hidden = false;
    tracking = true;
    cam.classList.add("active");
    cam.lastChild.textContent = "关闭手势";
    toast("张手换星 · 握拳收缩 · 捏合缩放");
    while (tracking) {
      await hands.send({ image: video });
      cam.disabled = false;
      await new Promise(requestAnimationFrame);
    }
  } catch (err) {
    stop();
    toast("摄像头或手势模型不可用，请使用鼠标控制");
    console.warn(err);
  } finally {
    cam.disabled = false;
  }
};
window.addEventListener("pagehide", stop);
