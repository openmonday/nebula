import { addSurface } from "./surface.js";
import * as T from "./node_modules/three/build/three.module.min.js";
import { shape, names } from "./shapes.js";
const $ = (selector) => document.querySelector(selector);
const PARTICLE_COUNT = 96000;
const TRANSITION_SECONDS = 1.65;
const SPIN_RADIANS_PER_SECOND = 0.049;
const DRAG_RADIANS_PER_PIXEL = 0.006;
const random = Math.random;

function insertButtonIcons() {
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
}

// Three.js 场景和粒子属性。
const renderer = new T.WebGLRenderer({ alpha: true }),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(40, 1, 0.1, 50);
const particleGeometry = new T.BufferGeometry(),
  setParticleAttribute = (key, data, n = 3) =>
    particleGeometry.setAttribute(key, new T.BufferAttribute(data, n));
const seed = Float32Array.from({ length: PARTICLE_COUNT }, random);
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
const cloud = new T.Points(particleGeometry, mat),
  group = new T.Group();
const sky = document.createElement("canvas");
let updateSurface;

function initializeScene() {
  // 把二维星空画布放在透明的 WebGL 画布后面。
  $("main").append(renderer.domElement);
  camera.position.z = 4;
  setParticleAttribute("seed", seed, 1);
  // 着色器会移动粒子，粒子可能超出原始几何体的边界。
  cloud.frustumCulled = false;
  group.add(cloud);
  scene.add(group);
  updateSurface = addSurface(cloud, group, uniforms);
  $("main").prepend(sky);
}

// 启动时和窗口尺寸变化时重绘二维背景。
function resizeScene() {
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
    const x = random() * w,
      y = random() * h,
      s = 0.3 + random() ** 6 * 1.6;
    ctx.fillStyle = `rgba(182,216,255,${0.2 + random() * 0.7})`;
    ctx.fillRect(x, y, s, s);
    if (random() < 0.025) {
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
let mode = 0,
  transitionStartSeconds = -2,
  dragRotationX = 0,
  dragRotationY = 0,
  zoom = 1,
  spinAngle = 0,
  previousFrameSeconds = 0,
  gestureOffsetX = 0,
  gestureOffsetY = 0;
function resetView() {
  dragRotationX = 0;
  dragRotationY = 0;
  spinAngle = 0;
  zoom = 1;
}
let previousMode = 0,
  previousCloudTilt = 0,
  previousGroupTilt = 0,
  previousSpinAngle = 0;
// 两组倾角都以弧度为单位，下标与 shapes.js 中的天体顺序一致。
const cloudTilts = [1.07, 1.31, 1.5, 1.38, 1.5],
  groupTilts = [0.32, 0.32, 0, -0.45, -0.13];
function selectNextBody() {
  selectBody((mode + 1) % names.length);
}

function setTransitionTarget(currentKey, targetKey, newTarget) {
  const current = particleGeometry.getAttribute(currentKey)?.array;
  if (current) {
    const previousTarget = particleGeometry.getAttribute(targetKey).array;
    for (let i = 0; i < current.length; i++) {
      current[i] += (previousTarget[i] - current[i]) * uniforms.mixing.value;
    }
  }
  setParticleAttribute(currentKey, current || newTarget.slice());
  setParticleAttribute(targetKey, newTarget);
}

function selectBody(m) {
  previousCloudTilt = cloud.rotation.x;
  previousGroupTilt = group.rotation.z;
  previousSpinAngle = cloud.rotation.z;
  previousMode = mode;
  mode = m;
  resetView();
  const { pos, rgb } = shape(m, PARTICLE_COUNT);
  setTransitionTarget("position", "nextPos", pos);
  setTransitionTarget("tint", "nextTint", rgb);
  transitionStartSeconds = previousFrameSeconds ? performance.now() / 1000 : -2;
  document
    .querySelectorAll("nav button")
    .forEach((b, i) => b.classList.toggle("active", i === m));
}

function buildBodyNavigation() {
  names.forEach((name, m) => {
    const b = document.createElement("button"),
      c = document.createElement("canvas");
    c.width = 200;
    c.height = 110;
    b.append(c, name);
    $("nav").append(b);
    b.onclick = () => selectBody(m);
    const ctx = c.getContext("2d"),
      { pos, rgb } = shape(m, 7800);
    ctx.translate(100, 55);
    ctx.rotate(-groupTilts[m]);
    ctx.globalCompositeOperation = "lighter";
    for (let j = 0; j < pos.length; j += 3) {
      const x = pos[j],
        y = pos[j + 1],
        z = pos[j + 2],
        a = cloudTilts[m];
      ctx.fillStyle = `rgba(${rgb[j] * 255},${rgb[j + 1] * 255},${rgb[j + 2] * 255},.28)`;
      ctx.fillRect(x * 73, -(y * Math.cos(a) - z * Math.sin(a)) * 66, 1.65, 1.65);
    }
  });
}

function render(timestampMs) {
  const seconds = timestampMs / 1000,
    deltaSeconds = Math.min(0.07, seconds - previousFrameSeconds);
  previousFrameSeconds = seconds;
  spinAngle += deltaSeconds * $("#speed").value * SPIN_RADIANS_PER_SECOND;

  const elapsedSeconds = seconds - transitionStartSeconds;
  const progress = Math.min(
    1,
    Math.max(0, elapsedSeconds / TRANSITION_SECONDS),
  );
  const easedProgress = progress * progress * (3 - 2 * progress);
  uniforms.mixing.value = easedProgress;
  uniforms.time.value = seconds;
  uniforms.burst.value = Math.sin(Math.PI * progress) ** 2;
  uniforms.size.value =
    renderer.getPixelRatio() *
    $("#size").value *
    Math.min(1, innerWidth / 940, innerHeight / 760);
  uniforms.power.value = $("#light").value * [1.02, 1.18, 1, 1.14, 1.09][mode];
  // 换星的前半段淡出旧天体表面，后半段淡入新天体表面。
  const showingPreviousBody = progress < 0.5;
  updateSurface(
    showingPreviousBody ? previousMode : mode,
    showingPreviousBody ? 1 - progress : progress,
  );
  const lerp = (a, b) => a + (b - a) * easedProgress;

  group.rotation.set(
    dragRotationX,
    dragRotationY,
    lerp(previousGroupTilt, groupTilts[mode]),
    "ZYX",
  );
  cloud.rotation.set(
    lerp(previousCloudTilt, cloudTilts[mode]),
    0,
    lerp(previousSpinAngle, spinAngle),
  );
  group.position.set(
    gestureOffsetX,
    gestureOffsetY + (innerWidth < 760 ? 0 : 0.19),
    0,
  );
  group.scale.setScalar(
    zoom *
      Math.min(camera.aspect * 1.14, 1.37) *
      lerp(previousMode < 2 ? 1 : 0.88, mode < 2 ? 1 : 0.88),
  );
  renderer.render(scene, camera);
}

let notice;
function toast(msg) {
  $("#toast").textContent = msg;
  clearTimeout(notice);
  notice = setTimeout(() => ($("#toast").textContent = ""), 3400);
}
function bindPageControls() {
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
  $("#reset").onclick = resetView;
  window.onkeydown = (e) => {
    if (e.target.tagName === "INPUT") {
      if (e.key === "Enter") e.target.blur();
      return;
    }
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) selectNextBody();
    }
    if (/^[1-5]$/.test(e.key)) selectBody(+e.key - 1);
  };
}

const screen = $("main"),
  pointers = new Map(),
  clamp = (n) => Math.min(2.1, Math.max(0.35, n));
function distance() {
  const [a, b] = pointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function bindPointerControls() {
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
      dragRotationX += (e.y - last.y) * DRAG_RADIANS_PER_PIXEL;
      dragRotationY += (e.x - last.x) * DRAG_RADIANS_PER_PIXEL;
      pointers.set(e.pointerId, e);
    }
  };
  screen.onpointerup = screen.onpointercancel = (e) =>
    pointers.delete(e.pointerId);
  screen.onwheel = (e) => (zoom = clamp(zoom * Math.exp(-e.deltaY * 0.001)));
  screen.ondblclick = () => selectNextBody();
}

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
  gestureOffsetX = gestureOffsetY = 0;
  zoom = 1;
  open = false;
}
function landmarks(result) {
  if (!tracking) return;
  const p = result.multiHandLandmarks?.[0];
  if (!p) {
    gestureOffsetX = gestureOffsetY = 0;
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
  if (spread && !open) selectNextBody();
  if (spread || fingers < 3) open = spread;
  zoom +=
    ((fingers ? clamp(0.5 + (dist(4, 8) / unit) * 0.6) : 0.08) - zoom) * 0.24;
  gestureOffsetX += ((0.5 - p[9].x) * 2 - gestureOffsetX) * 0.22;
  gestureOffsetY += ((0.5 - p[9].y) * 1.6 - gestureOffsetY) * 0.22;
}
// 只有启用摄像头后，才需要加载手势模型及其资源。
async function loadHandModel() {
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

async function toggleHandTracking() {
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
    if (!hands) await loadHandModel();
    video.hidden = false;
    tracking = true;
    cam.classList.add("active");
    cam.lastChild.textContent = "关闭手势";
    toast("张手换星 · 握拳收缩 · 捏合缩放");
    // 等待本帧识别完成后再发送下一帧；画面渲染独立运行。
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
}

function bindCameraControls() {
  cam.onclick = toggleHandTracking;
  window.addEventListener("pagehide", stop);
}

function main() {
  // 为页面上已有的按钮插入 SVG 图标。
  insertButtonIcons();
  // 建立场景的父子关系，并把星空和 WebGL 画布放进页面。
  initializeScene();
  // 按当前窗口大小设置相机、渲染器和星空背景。
  resizeScene();
  // 窗口尺寸变化时，重新调整画布并绘制背景。
  window.onresize = resizeScene;
  // 为每个天体生成导航按钮和缩略图。
  buildBodyNavigation();
  // 选中编号为 0 的银河，填入首帧所需的粒子数据。
  selectBody(0);
  // 绑定页面按钮和键盘快捷键。
  bindPageControls();
  // 绑定拖动、捏合、滚轮缩放和双击换星。
  bindPointerControls();
  // 注册手势按钮；只有用户启用时才申请摄像头权限。
  bindCameraControls();
  // 直接启动动画循环，不等待摄像头授权或模型加载。
  renderer.setAnimationLoop(render);
}

main();
