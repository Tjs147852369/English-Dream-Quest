const screenVertex = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * .5 + .5;
  gl_Position = vec4(aPosition, 0., 1.);
}
`

const skyFragment = `
precision mediump float;
varying vec2 vUv;
uniform float uTime;
uniform float uAspect;
uniform vec2 uDrift;
uniform float uSkyMode;
uniform float uQuality;
float hash(vec2 p) {
  vec3 q = fract(p.xyx * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p) {
  float total = 0., weight = .53;
  for (int i = 0; i < 5; i++) {
    total += weight * noise(p);
    p = mat2(1.59, -1.21, 1.21, 1.59) * p + 7.;
    weight *= .49;
  }
  return total;
}
vec3 clouds(vec3 sky, vec2 uv, float horizon, float shift, float z) {
  float height = horizon - uv.y;
  if (height < -.044) return sky;
  vec2 p = vec2((uv.x + shift - .5) * uAspect, height) / (max(height, 0.) + .07);
  p = p * vec2(2.7, 12.5) + vec2(z + uTime * .028, z * 1.13);
  float n = fbm(p + vec2(fbm(p * .67), fbm(p * .71 + 24.)) * 1.7);
  float contour = n + fbm(p * .52) * .27;
  float density = smoothstep(.40, .79, contour) * smoothstep(-.044, .035, height);
  float rim = smoothstep(.012, .125, n - fbm(p + vec2(.09, .26)) + .045);
  float sunlight = exp(-max(height, 0.) * 8.);
  vec3 shadow = mix(vec3(.13,.14,.29), vec3(.46,.29,.38), sunlight);
  vec3 light = mix(vec3(.55,.43,.58), vec3(1.,.72,.43), sunlight);
  vec3 cloud = mix(shadow, light, clamp(rim * .88 + n * .36, 0., 1.));
  return mix(sky, cloud, min(1., density * 1.23));
}
void main() {
  vec2 uv = vUv;
  vec2 space = vec2((uv.x-.49) * uAspect,uv.y-.52);
  float swirl = fbm(space * 5. + uDrift * .2 + vec2(.016*uTime,0.));
  vec3 deep = mix(vec3(.042,.068,.156),vec3(.16,.15,.31),swirl);
  deep += vec3(.09,.07,.16) * exp(-abs(space.x + space.y * .61) * 4.) * swirl;
  if (uSkyMode > .99) {
    gl_FragColor = vec4(deep,1.);
    return;
  }
  float horizon = .239 + uDrift.y * .046;
  float height = uv.y - horizon;
  float center = uv.x - .46 + uDrift.x * .070;
  vec3 color = mix(vec3(.29,.32,.55), vec3(.026,.046,.104), smoothstep(.22,.94,uv.y));
  vec2 n = vec2(center * uAspect * 4.4, uv.y * 4.7) + vec2(uDrift.x * .29, uDrift.y * .24);
  float nebula = fbm(n * vec2(1.4, 1.) + vec2(10.,3.));
  float band = exp(-abs(center + (uv.y - .5) * .48) * 4.);
  color += vec3(.21,.14,.30) * nebula * band * smoothstep(.18,.46,uv.y);
  float dawn = .62 + .38 * exp(-center * center * 7.);
  color += vec3(.29,.24,.24) * exp(-abs(height) * 5.2) * dawn;
  color += vec3(.55,.39,.11) * exp(-abs(height) * 15.) * dawn;
  color += vec3(.67,.52,.27) * exp(-abs(height) * 91.) * .67 * dawn;
  color = clouds(color, uv, horizon - .018, uDrift.x * .051, 2.1);
  if (uQuality > .5) color = clouds(color, uv, horizon - .108, uDrift.x * .106, 21.);
  if (uQuality > 1.5) color = clouds(color, uv, horizon - .175, uDrift.x * .171, 40.);
  float dither = (hash(floor(uv * vec2(911., 1701.))) - .5) * .015;
  gl_FragColor = vec4(mix(color + dither, deep, uSkyMode), 1.);
}
`

const starVertex = `
attribute vec3 aPosition;
attribute vec3 aSeed;
uniform vec2 uDrift;
uniform float uTime;
uniform float uPixels;
uniform float uFlight;
varying vec3 vSeed;
varying float vLight;
void main() {
  float depth = aPosition.z;
  float distance = 1. / depth;
  vec2 p = aPosition.xy * (distance + depth*uFlight*.69) + uDrift * .12;
  p.y -= uFlight * (.17+depth*.27);
  p += vec2(sin(uTime * .28 + aSeed.y * 8.), cos(uTime * .33 + aSeed.y * 10.)) * depth * .013;
  vLight = (.83 + .17 * cos(aSeed.y * 50. + uTime * (.36 + aSeed.z * .58))) * aSeed.z;
  vSeed = aSeed;
  gl_Position = vec4(p, distance * (1. - depth), distance);
  gl_PointSize = aSeed.x * uPixels * (1. + depth*uFlight*.65);
}
`

const starFragment = `
precision mediump float;
varying vec3 vSeed;
varying float vLight;
void main() {
  vec2 p = gl_PointCoord - .5;
  float d = length(p);
  float point = exp(-d*d*64.) + exp(-d*d*18.) * .20;
  float glint = (exp(-abs(p.x)*48.-abs(p.y)*6.) + exp(-abs(p.y)*48.-abs(p.x)*6.)) * .28;
  vec3 tint = mix(vec3(.52,.75,1.), vec3(1.,.82,.57), smoothstep(.42,.94,vSeed.y));
  gl_FragColor = vec4(tint, (point + glint * step(3.5,vSeed.x)) * vLight);
}
`

const detailFragment = `
precision mediump float;
varying vec2 vUv;
uniform float uAspect;
uniform float uTime;
uniform vec2 uDrift;
uniform vec2 uHover;
uniform float uScale;
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(81.27,177.9))) * 8371.9);
}
void main() {
  vec2 uv = vUv;
  vec2 p = vec2((uv.x - .845 - uDrift.x * .069) * uAspect, uv.y - .607 - uDrift.y * .041);
  p /= .062;
  vec2 ring = mat2(.91,.41,-.41,.91) * p;
  float r = length(ring * vec2(.61, 2.9));
  float ringMask = smoothstep(1.05,1.13,r) * (1. - smoothstep(1.50,1.59,r));
  ringMask *= .61 + .22 * sin(r * 63.);
  float d = length(p);
  vec3 rgb = vec3(.78,.67,1.);
  float alpha = ringMask * .24;
  if (d < 1.) {
    vec3 normal = vec3(p, sqrt(1. - d*d));
    float light = max(dot(normal, normalize(vec3(-.8,-.58,.38))),0.);
    float ribbon = sin(p.y * 21. + sin(p.x * 4.) * 1.35 + sin(p.x*9.)*.29);
    float terminator = pow(d, 9.) * light;
    rgb = mix(vec3(.102,.12,.26), vec3(.60,.50,.76), light*.76 + ribbon*light*.13);
    rgb += terminator * vec3(.33,.23,.18);
    alpha = (1. - smoothstep(.963,1.,d)) * .86;
    if (ring.y < 0.) {
      rgb = mix(rgb, vec3(.77,.68,.97), ringMask*.39);
      alpha = max(alpha, ringMask*.35);
    }
  }
  vec2 hover = (vec2((uv.x-uHover.x)*uAspect,uv.y-uHover.y)) / max(.58, uScale);
  float rad = length(hover * vec2(1.,4.1));
  float rings = exp(-pow((rad - .094) * 170., 2.)) * .62 +
    exp(-pow((rad - .141) * 205., 2.)) * .38 +
    exp(-pow((rad - .178) * 295., 2.)) * .21;
  float glow = exp(-dot(hover * vec2(9.,35.),hover * vec2(9.,35.))) * .57
             + rings * (.77 + .16 * sin(uTime * 1.9 - rad * 23.));
  if (glow > alpha) { rgb = vec3(.31,.78,1.); alpha = glow; }
  float phase = mod(uTime + 3., 16.);
  vec2 head = vec2(.72 - phase*.135, .86 - phase*.060);
  vec2 delta = vec2((uv.x-head.x)*uAspect,uv.y-head.y);
  vec2 axis = normalize(vec2(.135*uAspect,.06));
  float tail = dot(delta, axis);
  float distance = abs(delta.x*axis.y - delta.y*axis.x);
  float meteor = exp(-distance*440. - max(tail,0.)*44. - max(-tail,0.)*800.)
    * smoothstep(0.,.7,phase) * (1.-smoothstep(2.1,4.2,phase));
  if (meteor > alpha) { rgb = vec3(.84,.90,1.); alpha = meteor * .84; }
  gl_FragColor = vec4(rgb, alpha);
}
`

const modelVertex = `
attribute vec3 aPosition;
attribute vec3 aNormal;
uniform mat4 uModel;
uniform mat4 uCamera;
uniform mat3 uNormal;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
void main() {
  vec4 world = uModel * vec4(aPosition,1.);
  vWorld = world.xyz;
  vNormal = normalize(uNormal * aNormal);
  vLocal = aPosition;
  gl_Position = uCamera * world;
}
`

const modelFragment = `
precision mediump float;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
uniform vec3 uColor;
uniform vec3 uEye;
uniform float uMaterial;
uniform vec4 uFaceEyes;
uniform vec4 uFaceMood;
uniform vec4 uFaceMouth;
uniform float uLegacyPanel;

// Signed distances in the glass mesh's head-local coordinate system.
float oval(vec2 p, vec2 radii) {
  return (length(p / radii) - 1.) * min(radii.x, radii.y);
}

float curvedLine(vec2 p, float span, float bend, float point, float stroke) {
  float x = clamp(p.x / span, -1., 1.);
  float y = bend * mix(1. - x*x, 1. - abs(x), point);
  return length(vec2(p.x - x*span, p.y - y)) - stroke;
}

vec3 faceLight(float facing) {
  vec3 panel = mix(vLocal, vLocal * vec3(.644,.452,.352) + vec3(0.,-.035,.339), uLegacyPanel);
  vec2 p = panel.xy;
  float side = step(uFaceEyes.x, p.x) * 2. - 1.;
  vec2 eye = p - vec2(side*.223 + uFaceEyes.x, .012 + side*uFaceMood.x*.10);
  float size = 1. + uFaceMood.y + side*uFaceMood.x;
  float fullEye = oval(eye, vec2(.085,.103)*size);
  float arch = uFaceEyes.z;
  float line = curvedLine(eye, mix(.081,.095,arch), mix(-.021,.060,arch), uFaceEyes.w, mix(.013,.019,arch));
  float eyeDistance = mix(fullEye, line, max(arch, 1.-uFaceEyes.y));
  vec2 mouth = p - vec2(0.,-.186);
  float curve = curvedLine(mouth,.044,uFaceMood.z,0.,.009);
  float open = clamp(uFaceMouth.x + uFaceMouth.z,0.,1.);
  float opening = oval(mouth + vec2(0.,.009),vec2(mix(.039,.029,uFaceMood.w), mix(.013,.041,open)));
  float ring = abs(opening) - .008;
  float mouthDistance = mix(mix(curve,opening,smoothstep(.04,.49,open)),ring,uFaceMood.w);
  float aa = .003;
  #ifdef EYE_FILTER
  aa = clamp(.75*length(fwidth(vLocal.xy)), .0017,.021);
  #endif
  float eyeCore = 1. - smoothstep(-aa,aa,eyeDistance);
  float mouthCore = 1. - smoothstep(-aa,aa,mouthDistance);
  float halo = 1. - smoothstep(0.,.028,min(eyeDistance,mouthDistance));
  vec3 glow = vec3(.035,.54,.71) * .18 * halo
    + mix(vec3(.14,.71,.83),vec3(.36,.85,.91),smoothstep(-.08,.10,eye.y))*eyeCore*.84
    + vec3(.15,.70,.83)*mouthCore*.78;
  return glow * (1.-uFaceMouth.y) * smoothstep(.43,.56,panel.z) * smoothstep(.025,.29,facing);
}
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vWorld);
  vec3 key = normalize(vec3(-.56,.86,.70));
  vec3 cool = normalize(vec3(.79,.30,-.35));
  vec3 warm = normalize(vec3(.26,-.66,.69));
  float nv = max(0., dot(n,v));
  float a = max(0.,dot(n,key));
  float b = max(0.,dot(n,cool));
  float c = max(0.,dot(n,warm));
  float fresnel = pow(1.-nv,3.);
  float s = pow(max(dot(n,normalize(key + v)),0.), 32.);
  float t = pow(max(dot(n,normalize(cool + v)),0.), 21.);
  vec3 color = uColor * (.32 + a*.60) + uColor * vec3(.13,.32,.66) * b
             + uColor * vec3(.40,.25,.12) * c
             + vec3(.86,.93,1.) * s * .31 + vec3(.28,.65,1.) * t * .35;
  color += fresnel * (.23*b*vec3(.25,.63,1.) + .23*c*vec3(1.,.61,.25));
  if (uMaterial > .5 && uMaterial < 1.5) {
    color *= .69;
    color += (s*.63 + fresnel*.32 + t*.44) * vec3(.27,.73,1.);
  }
  if (uMaterial > 1.5 && uMaterial < 2.5) {
    vec3 reflected = reflect(-v,n);
    float upper = smoothstep(.16,.64,reflected.y) * (1.-smoothstep(.70,.91,reflected.y));
    float strip = smoothstep(.30,.64,-reflected.x) * (1.-smoothstep(.73,.90,-reflected.x));
    color = vec3(.011,.023,.054) + uColor * (.39 + .31*a)
          + upper * strip * vec3(.12,.21,.34)
          + smoothstep(.49,.84,reflected.x) * smoothstep(.04,.48,reflected.y) * vec3(.041,.066,.101) + s * vec3(.20,.34,.62)
          + fresnel * (vec3(.15,.29,.53) * (.40 + .60*b) + vec3(.27,.16,.08)*c);
    color += faceLight(nv) * (1. - .20 * s);
  }
  if (uMaterial > 2.5) {
    color = uColor * (.69 + .24*a) + s*.28 + fresnel*vec3(.02,.15,.20);
  }
  gl_FragColor = vec4(clamp(color, 0., 1.), 1.);
}
`

const orbitFragment = `
precision mediump float;
varying vec2 vUv;
uniform float uAspect;
uniform float uTime;
uniform vec2 uDrift;
uniform vec3 uHalo;
void main(){
  vec2 p=(vUv-vec2(.50,.52))*vec2(uAspect,1.);
  vec2 tilted=mat2(.87,.49,-.49,.87)*p*vec2(1.,1.67);
  float theta=atan(tilted.y,tilted.x);
  float orbit=length(tilted);
  float arc=exp(-abs(orbit-.28)*280.)*.084+exp(-abs(orbit-.37)*250.)*.054;
  arc*=smoothstep(-.58,.90,sin(theta*2.+.6))*.58+.20;
  float glimmer=pow(max(0.,cos(theta-uTime*.24)),70.)*exp(-abs(orbit-.28)*127.)*.19;
  vec2 local=(vUv-uHalo.xy)*vec2(uAspect,1.);
  float ellipse=length(vec2(local.x,local.y*1.06));
  float glow=0.;
  if(uHalo.z>.001){
    float band=abs(ellipse-uHalo.z);
    glow=exp(-band*78.)*.30+exp(-band*265.)*.36;
  }
  gl_FragColor=vec4(.54,.84,.99,clamp(arc+glimmer+glow,0.,.72));
}`

module.exports = { screenVertex, skyFragment, starVertex, starFragment, detailFragment, modelVertex, modelFragment, orbitFragment }
