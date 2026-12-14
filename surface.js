import * as T from "./node_modules/three/build/three.module.min.js";

// 半径数组的顺序与 shapes.js 中的天体顺序一致，数值与粒子球体的尺寸匹配。
const BODY_RADII = [0.53, 0.49, 0.61, 0.61, 0.61];
const SHELL_RADIUS_RATIO = 0.996; // 让粒子位于不透明内壳的外侧。
const SHELL_VISIBLE_AFTER = 0.65;
const SURFACE_FADE_START = 0.66;
const SURFACE_FADE_END = 0.98;

// 不透明内壳遮挡背面的粒子和后半圈星环。
export function addSurface(cloud, group, uniforms) {
  const shell = new T.Mesh(
    new T.SphereGeometry(1, 128, 80),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec3 local,n,eye;
 void main(){local=position;n=normalMatrix*normal;vec4 v=modelViewMatrix*vec4(position,1.);eye=-v.xyz;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `
varying vec3 local, n, eye;
uniform float body, time, power, fade;

// 用屏幕坐标生成抖动，让不透明球壳在换星时逐渐显隐。
bool isHiddenByTransition() {
  const vec2 DITHER_WEIGHTS = vec2(12.9898, 78.233);
  const float DITHER_SCALE = 43758.5453;
  return fade < 1. &&
    fract(sin(dot(gl_FragCoord.xy, DITHER_WEIGHTS)) * DITHER_SCALE) > fade;
}

float latitudeWaves(vec3 p) {
  return sin(15.*p.x + 4.*sin(9.*p.y)) + sin(26.*p.y + 5.*p.z);
}

float bandHeight(vec3 p, float waves) {
  const float LARGE_WAVE_STRENGTH = .009;
  const float SMALL_WAVE_STRENGTH = .004;
  // 局部 Z 轴是自转轴，因此可用 Z 坐标近似表示纬度。
  return p.z + LARGE_WAVE_STRENGTH*waves + SMALL_WAVE_STRENGTH*sin(51.*p.x + 3.*waves);
}

float fineStreaks(float band) {
  const float PRIMARY_FREQUENCY = 126.;
  const float SECONDARY_FREQUENCY = 255.;
  return sin(PRIMARY_FREQUENCY*band + 1.6*sin(41.*band)) + .45*sin(SECONDARY_FREQUENCY*band);
}

vec3 saturnColor(float band, float streaks) {
  const vec3 DARK_BAND = vec3(.53,.25,.105);
  const vec3 LIGHT_BAND = vec3(1.,.83,.56);
  const float DARK_BELT_STRENGTH = .45;
  float blend = .52 + .2*cos(24.*band) + .19*cos(9.*band) + .064*streaks;
  vec3 color = mix(DARK_BAND, LIGHT_BAND, blend);
  // 用两条平滑的边界限定需要压暗的纬向条带。
  color *= 1. - DARK_BELT_STRENGTH*smoothstep(.08,.1,band)*(1. - smoothstep(.21,.27,band));
  return color;
}

vec3 sunColor(vec3 p, float rim) {
  const float FLOW_SPEED = .32;
  const float PATTERN_SCALE = 16.;
  const float WARP_STRENGTH = 1.4;
  const int WARP_STEPS = 4;
  float t = time*FLOW_SPEED;
  vec3 q = p*PATTERN_SCALE;
  for (int i = 0; i < WARP_STEPS; i++) {
    q += WARP_STRENGTH*sin(q.yzx + t + cos(q.zxy - t));
  }
  float heat = .5 + .24*sin(q.x + q.z) + .16*cos(q.y*2.) + .1*sin(q.x*4.);
  vec3 color = mix(vec3(.81,.052,.002), vec3(1.,.66,.045), heat*heat);
  return color + vec3(.32,.31,.045)*rim;
}

vec3 neptuneColor(vec3 p, float band, float streaks) {
  const vec3 DARK_BLUE = vec3(.018,.054,.42);
  const vec3 LIGHT_BLUE = vec3(.04,.63,1.);
  const float POLAR_FADE_START = .83;
  const float POLAR_FADE_END = .99;
  float ice = .5 + .24*cos(band*9.) + .15*cos(band*22.) + .07*streaks;
  vec3 color = mix(DARK_BLUE, LIGHT_BLUE, ice);
  color += vec3(.25,.5,.55)*smoothstep(POLAR_FADE_START,POLAR_FADE_END,abs(band));
  color += vec3(.31,.55,.6)*smoothstep(1.05,1.42,streaks)*smoothstep(.3,.85,sin(p.x*6. + band*5.));
  return color;
}

float jupiterBeltBlend(float band, float streaks) {
  const float BASE_BLEND = .57;
  const float BROAD_BAND_FREQUENCY = 19.;
  const float BROAD_BAND_STRENGTH = .28;
  const float NARROW_BAND_FREQUENCY = 39.;
  const float NARROW_BAND_STRENGTH = .14;
  const float FINE_STREAK_STRENGTH = .09;
  return BASE_BLEND + BROAD_BAND_STRENGTH*cos(band*BROAD_BAND_FREQUENCY)
    + NARROW_BAND_STRENGTH*sin(band*NARROW_BAND_FREQUENCY) + FINE_STREAK_STRENGTH*streaks;
}

vec3 jupiterColor(vec3 p, float band, float streaks, float waves) {
  const vec2 SPOT_CENTER = vec2(.28,.25);
  const vec2 SPOT_AXIS_SCALE = vec2(3.65,7.7);
  const float FAR_SIDE_OFFSET = 4.;
  const float SPOT_WARP_STRENGTH = .095;
  vec2 delta = (p.xz - SPOT_CENTER)*SPOT_AXIS_SCALE;
  float distanceToSpot = length(delta);
  if (p.y < 0.) distanceToSpot += FAR_SIDE_OFFSET;
  // 让宽云带绕着红斑弯曲，同时保留前面算好的细条纹。
  band += SPOT_WARP_STRENGTH*exp(-distanceToSpot*distanceToSpot*.55)*sin(delta.x*2. + distanceToSpot*3.);
  float belt = jupiterBeltBlend(band, streaks);
  vec3 color = mix(vec3(.49,.16,.065), vec3(1.,.88,.69), belt);
  vec3 spotColor = vec3(.92,.27,.1) + .09*sin(18.*distanceToSpot + waves);
  return mix(color, spotColor, 1. - smoothstep(.67,1.1,distanceToSpot));
}

// 球面越偏离正对相机的方向，边缘辉光就越明显。
float rimStrength(vec3 normal, vec3 viewDirection) {
  const float RIM_FALLOFF = 2.2;
  return pow(1. - max(0., dot(normal, viewDirection)), RIM_FALLOFF);
}

vec3 lightPlanet(vec3 color, vec3 rimColor, vec3 normal, float rim) {
  const vec3 LIGHT_DIRECTION = vec3(-.8,.55,.55);
  const float AMBIENT_LIGHT = .078;
  const float DIRECT_LIGHT = .76;
  const float AMBIENT_RIM = .15;
  const float DIRECT_RIM = .32;
  float light = smoothstep(-.42,.95,dot(normal,normalize(LIGHT_DIRECTION)));
  return color*(AMBIENT_LIGHT + DIRECT_LIGHT*light) + rimColor*rim*(AMBIENT_RIM + DIRECT_RIM*light);
}

void main() {
  if (isHiddenByTransition()) discard;
  vec3 p = normalize(local);
  vec3 normal = normalize(n);
  float rim = rimStrength(normal, normalize(eye));

  // 太阳自己发光，不使用行星的方向光照。
  // 天体编号的分界值取 shapes.js 中相邻整数编号的中点。
  const float SATURN_UPPER_ID = 1.5;
  const float SUN_UPPER_ID = 2.5;
  const float NEPTUNE_UPPER_ID = 3.5;
  if (body >= SATURN_UPPER_ID && body < SUN_UPPER_ID) {
    gl_FragColor = vec4(sunColor(p, rim)*power, 1.);
    return;
  }

  float waves = latitudeWaves(p);
  float band = bandHeight(p, waves);
  float streaks = fineStreaks(band);
  vec3 color;
  vec3 rimColor;
  if (body < SATURN_UPPER_ID) {
    color = saturnColor(band, streaks);
    rimColor = vec3(1.,.7,.32);
  } else if (body < NEPTUNE_UPPER_ID) {
    color = neptuneColor(p, band, streaks);
    rimColor = vec3(.18,.84,1.);
  } else {
    color = jupiterColor(p, band, streaks, waves);
    rimColor = vec3(1.,.71,.5);
  }
  gl_FragColor = vec4(lightPlanet(color, rimColor, normal, rim)*power, 1.);
}`,
    }),
  );
  cloud.add(shell);
  const halo = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 coord;uniform float body;
 void main(){coord=position.xy;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);float r=length(modelViewMatrix[0].xyz);v.xy+=coord*r*1.85/sqrt(1.-r*r/(v.z*v.z));gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec2 coord;uniform float body,power,fade;
 void main(){float r=length(coord)*1.85;float d=max(0.,r-1.);vec3 c;
 if(body<.5){c=vec3(1.,.55,.22)*exp(-r*6.)+vec3(.12,.35,1.)*exp(-r*2.6);}
 else{c=body<1.5?vec3(1.,.65,.26):body<2.5?vec3(2.,.44,.038):body<3.5?vec3(.09,.46,1.):vec3(1.,.57,.3);
 c*=.5*exp(-40.*d)+.26*exp(-6.*d);}
 float alpha=sqrt(clamp(max(c.r,max(c.g,c.b))*fade,0.,1.));gl_FragColor=vec4(c*power*fade/max(.001,alpha),alpha);}`,
    }),
  );
  group.add(halo);
  return (bodyIndex, visibility) => {
    const radius = BODY_RADII[bodyIndex];
    shell.visible = bodyIndex !== 0 && visibility > SHELL_VISIBLE_AFTER;
    shell.scale.setScalar(radius * SHELL_RADIUS_RATIO);
    halo.scale.setScalar(radius);
    uniforms.body.value = bodyIndex;
    uniforms.fade.value = T.MathUtils.smoothstep(
      visibility,
      SURFACE_FADE_START,
      SURFACE_FADE_END,
    );
  };
}
