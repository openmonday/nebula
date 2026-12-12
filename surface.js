import * as T from "./node_modules/three/build/three.module.min.js";

// Opaque inner shell masks the far hemisphere and the back half of the rings.
export function addSurface(cloud, group, uniforms) {
  const shell = new T.Mesh(
    new T.SphereGeometry(1, 128, 80),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec3 local,n,eye;
 void main(){local=position;n=normalMatrix*normal;vec4 v=modelViewMatrix*vec4(position,1.);eye=-v.xyz;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec3 local,n,eye;uniform float body,time,power,fade;
 void main(){
 if(fade<1. && fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)>fade)discard;
 vec3 p=normalize(local),N=normalize(n),V=normalize(eye);
 float rim=pow(1.-max(0.,dot(N,V)),2.2);
 float sun=smoothstep(-.42,.95,dot(N,normalize(vec3(-.8,.55,.55))));
 float w=sin(15.*p.x+4.*sin(9.*p.y))+sin(26.*p.y+5.*p.z);
 float b=p.z+.009*w+.004*sin(51.*p.x+3.*w);
 float streak=sin(126.*b+1.6*sin(41.*b))+.45*sin(255.*b);
 vec3 c,edge;
 if(body<1.5){
  c=mix(vec3(.53,.25,.105),vec3(1.,.83,.56),.52+.2*cos(24.*b)+.19*cos(9.*b)+.064*streak);
  c*=1.-.45*smoothstep(.08,.1,b)*(1.-smoothstep(.21,.27,b));
  edge=vec3(1.,.7,.32);
 }else if(body<2.5){
  float t=time*.32;
  vec3 q=p*16.;
  for(int i=0;i<4;i++)q+=1.4*sin(q.yzx+t+cos(q.zxy-t));
  float heat=.5+.24*sin(q.x+q.z)+.16*cos(q.y*2.)+.1*sin(q.x*4.);
  c=mix(vec3(.81,.052,.002),vec3(1.,.66,.045),heat*heat);
  c+=vec3(.32,.31,.045)*rim;
  gl_FragColor=vec4(c*power,1.);return;
 }else if(body<3.5){
  float ice=.5+.24*cos(b*9.)+.15*cos(b*22.)+.07*streak;
  c=mix(vec3(.018,.054,.42),vec3(.04,.63,1.),ice);
  c+=vec3(.25,.5,.55)*smoothstep(.83,.99,abs(b));
  c+=vec3(.31,.55,.6)*smoothstep(1.05,1.42,streak)*smoothstep(.3,.85,sin(p.x*6.+b*5.));
  edge=vec3(.18,.84,1.);
 }else{
  vec2 delta=vec2(p.x-.28,p.z-.25)*vec2(3.65,7.7);
  float r=length(delta);if(p.y<0.)r+=4.;
  b+=.095*exp(-r*r*.55)*sin(delta.x*2.+r*3.);
  float belt=.57+.28*cos(b*19.)+.14*sin(b*39.)+.09*streak;
  c=mix(vec3(.49,.16,.065),vec3(1.,.88,.69),belt);
  c=mix(c,vec3(.92,.27,.1)+.09*sin(18.*r+w),1.-smoothstep(.67,1.1,r));
  edge=vec3(1.,.71,.5);
 }
 gl_FragColor=vec4((c*(.078+.76*sun)+edge*rim*(.15+.32*sun))*power,1.);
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
  return (m, k) => {
    const radius = [0.53, 0.49, 0.61, 0.61, 0.61][m];
    shell.visible = m !== 0 && k > 0.65;
    shell.scale.setScalar(radius * 0.996);
    halo.scale.setScalar(radius);
    uniforms.body.value = m;
    uniforms.fade.value = T.MathUtils.smoothstep(k, 0.66, 0.98);
  };
}
