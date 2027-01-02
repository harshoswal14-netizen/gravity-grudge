// Look: procedural noise textures, physically based materials, prop models, HDR sky, lighting presets.
// Everything is lit in linear HDR; post.js tone-maps and grades it.
const V = (x, y, z) => new THREE.Vector3(x, y, z), lin = h => new THREE.Color(h).convertSRGBToLinear();
const col = new THREE.Color(), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), UP = V(0, 1, 0), v1 = V(), v2 = V(), v3 = V();

// ---- procedural noise, tileable -----------------------------------------
const Noise = (() => {
  const T = new Float32Array(65536), r = rng(77); for (let i = 0; i < 65536; i++) T[i] = r();
  const at = (x, y, s) => T[(x * 157 + y * 311 + s * 1013 + ((x * y) << 3)) & 65535];
  function value(x, y, P, s) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = i % P, b = (i + 1) % P, c = j % P, d = (j + 1) % P; return mix(mix(at(a, c, s), at(b, c, s), u), mix(at(a, d, s), at(b, d, s), u), v); }
  function fbm(x, y, P, o, s = 0) { let a = .5, t = 0, n = 0; for (let i = 0; i < o; i++) { t += a * value(x * P, y * P, P, s + i); n += a; a *= .5; P *= 2; } return t / n; }
  function cells(x, y, P, s) { const X = x * P, Y = y * P, i = Math.floor(X), j = Math.floor(Y); let a = 9, b = 9, id = 0; for (let q = -1; q < 2; q++) for (let w = -1; w < 2; w++) { const m = (i + q + P) % P, n = (j + w + P) % P, dx = i + q + at(m, n, s) - X, dy = j + w + at(m, n, s + 7) - Y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; id = at(m, n, s + 3); } else if (d < b) b = d; } return [Math.sqrt(a), Math.sqrt(b), id]; }
  return { fbm, cells };
})();
// Packs one surface: RG = normal, B = roughness, A = cavity occlusion.
function surfaceTex(N, height, strength, rough) {
  const h = new Float32Array(N * N), o = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = height(x / N, y / N);
  const H = (x, y) => h[((y + N) % N) * N + (x + N) % N];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * strength * N / 64, dy = (H(x, y - 1) - H(x, y + 1)) * strength * N / 64, l = 1 / Math.hypot(dx, dy, 1), c = H(x, y), a = (H(x - 3, y) + H(x + 3, y) + H(x, y - 3) + H(x, y + 3)) / 4, i = (y * N + x) * 4;
    o[i] = (dx * l * .5 + .5) * 255; o[i + 1] = (dy * l * .5 + .5) * 255; o[i + 2] = cl(rough(c, x / N, y / N), 0, 1) * 255; o[i + 3] = cl(1 - (a - c) * 4.5 * strength, .25, 1) * 255;
  }
  const t = new THREE.DataTexture(o, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const { fbm, cells } = Noise;
const TEX = {
  dirt: surfaceTex(512, (x, y) => { const p = cells(x, y, 26, 1), q = cells(x, y, 60, 9); return .5 * fbm(x, y, 5, 6) + (p[2] > .62 ? .34 * Math.sqrt(Math.max(0, 1 - p[0] * 2.5)) : 0) + (q[2] > .5 ? .12 * Math.sqrt(Math.max(0, 1 - q[0] * 2.4)) : 0); }, 1.5, h => 1.02 - h * .4),
  grass: surfaceTex(256, (x, y) => .5 * fbm(x, y, 8, 5) + .5 * fbm(x, y, 40, 2, 5), 1.1, h => .75 + h * .3),
  sand: surfaceTex(256, (x, y) => .3 * (.5 + .5 * Math.sin((y * 11 + fbm(x, y, 3, 3) * 2.2) * 6.2832)) + .25 * fbm(x, y, 4, 3, 4) + .12 * fbm(x, y, 64, 1, 2), .9, h => .95 - h * .25),
  snow: surfaceTex(256, (x, y) => .5 * fbm(x, y, 3, 3) + .1 * fbm(x, y, 48, 2, 3), .8, h => .45 + h * .4),
  rock: surfaceTex(256, (x, y) => { const c = cells(x + .06 * fbm(x, y, 6, 2), y, 6, 2); let r = 0, a = .5; for (let i = 0, P = 5; i < 4; i++, P *= 2, a /= 2) r += a * (1 - Math.abs(2 * fbm(x, y, P, 1, i + 11) - 1)); return .8 * r + .3 * fbm(x, y * 1, 9, 5, 30) + .05 * sm(0, .1, c[1] - c[0]); }, 1.25, h => 1.05 - h * .4),
  cobble: surfaceTex(256, (x, y) => { const c = cells(x, y, 14, 21); return .55 * sm(.02, .2, c[1] - c[0]) + .1 * c[2] + .2 * fbm(x, y, 9, 4, 6); }, 1.1, h => .95 - h * .45),
  slate: surfaceTex(256, (x, y) => { const k = fbm(x, y, 4, 4, 3) * 5, f = k - Math.floor(k); return .5 * Math.floor(k) / 5 + .12 * f + .22 * fbm(x, y, 20, 4, 12); }, 1.4, h => .75 - h * .35),
  cloth: surfaceTex(128, (x, y) => .1 * (Math.sin(x * 201) * Math.sin(y * 201)) + .3 * fbm(x, y, 5, 3, 8), .55, h => .8 + h * .3)
};

// ---- shared shader uniforms ---------------------------------------------
const U = { uTime: { value: 0 }, uWet: { value: 0 }, uWind: { value: 1 }, uLamp: { value: 0 }, uSun: { value: V(0, 1, 0) }, uFogSun: { value: new THREE.Color() }, tDirt: { value: TEX.dirt }, tSoft: { value: TEX.grass }, tRock: { value: TEX.rock }, uDirt: { value: new THREE.Color() }, uRock: { value: new THREE.Color() }, uSnow: { value: 0 }, uPud: { value: .8 }, uRain: { value: 0 }, tRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, uCloud: { value: 0 }, uQ: { value: 1 } };

// Soft shadows: a rotated disc of samples whose width grows with the distance to the blocker.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('#if defined( SHADOWMAP_TYPE_PCF )', `#if defined( SHADOWMAP_TYPE_PCF )
  float ph = 6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), sum = 0., bl = 0., bn = 0.;
  vec2 tx = 1./shadowMapSize;
  for(int i=0;i<4;i++){float a=ph+float(i)*1.5708,z=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+vec2(cos(a),sin(a))*tx*5.));if(z<shadowCoord.z){bl+=z;bn+=1.;}}
  float wd = bn>0. ? clamp((shadowCoord.z-bl/bn)*260.,1.1,7.) : 1.6;
  for(int i=0;i<12;i++){float f=float(i),a=ph+f*2.39996,r=sqrt((f+.5)/12.)*wd;sum+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(a),sin(a))*r*tx,shadowCoord.z);}
  vec2 eg=abs(shadowCoord.xy-.5); shadow = mix(sum/12.,1.,smoothstep(.43,.495,max(eg.x,eg.y)));
#elif 0`);

const NOISE_GLSL = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
`;
// Shadows of drifting clouds, shared by the ground and everything standing on it. Worked out per corner from cheap waves: noise here cost 15% of the frame.
const CLOUD_GLSL = `uniform float uCloud;float cloudSh(vec2 p){vec2 q=p*.045+uTime*vec2(.06,.025);float n=sin(q.x+1.7*sin(q.y*.63))+sin(q.y*1.21+1.9*sin(q.x*.71+2.));return 1.-uCloud*smoothstep(.1,.9,n);}
`;
const FOG_GLSL = `{vec3 vd=normalize(vWP-cameraPosition);float ff=1.-exp(-pow(fogDepth/fogFar*1.4,2.3)),low=clamp((cameraPosition.y-5.-vWP.y)*.045,0.,1.);ff+=(1.-ff)*low*.38*(1.-exp(-fogDepth*.012));ff=clamp(max(ff,smoothstep(fogFar*.8,fogFar,fogDepth)),0.,1.);
vec3 fc=fogColor+uFogSun*pow(max(dot(vd,uSun),0.),7.);gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,ff);}`;
// Subsurface scattering: light wraps round the form and glows through thin parts when backlit.
const SSS_GLSL = `{vec3 Ls=directionalLights[0].direction,lc=directionalLights[0].color*.4+directLight.color*.6;float nl=dot(normal,Ls),wr=max(0.,(nl+.55)/1.55)-max(0.,nl);
float thr=pow(max(0.,dot(geometry.viewDir,-normalize(Ls+normal*.35))),3.);reflectedLight.directDiffuse+=lc*sssC*sssA*(wr*.55+thr*1.6+pow(1.-abs(dot(normal,geometry.viewDir)),3.)*.16);}`;
const share = (s, names) => names.forEach(n => s.uniforms[n] = U[n]);

// One material for props, riders and bikes. Attribute pm = roughness, metalness, subsurface, bump.
function uber({ detail, scale, sway = 0, ...opt }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...opt });
  m.onBeforeCompile = s => {
    share(s, ['uTime', 'uWet', 'uWind', 'uLamp', 'uSun', 'uFogSun', 'uCloud']); s.uniforms.tDet = { value: detail };
    s.vertexShader = 'attribute vec4 pm;varying vec4 vPm;varying vec3 vWP,vOP,vON;varying float vCs;uniform float uTime,uWind;\n' + CLOUD_GLSL + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING_COLOR
vColor=color;if(min(color.r,min(color.g,color.b))>.5)vColor*=instanceColor;
#endif
vPm=pm;vOP=position;vON=normal;vec4 wp=vec4(transformed,1.);
#ifdef USE_INSTANCING
${sway ? 'vec2 io=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);float sw=step(.5,pm.z)*pow(max(position.y,0.),1.25)*' + sway.toFixed(3) + '*uWind;transformed.x+=sw*(.6+sin(uTime*2.1+io.x*.4+io.y*.13));transformed.z+=sw*cos(uTime*1.6+io.y*.4);wp=vec4(transformed,1.);' : ''}
wp=instanceMatrix*wp;
#endif
vWP=(modelMatrix*wp).xyz;vCs=cloudSh(vWP.xz);`);
    s.fragmentShader = 'uniform sampler2D tDet;uniform float uWet,uLamp;uniform vec3 uSun,uFogSun;varying vec4 vPm;varying vec3 vWP,vOP,vON;varying float vCs;\n' + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', `vec3 aN=abs(vON),oX=dFdx(vOP),oY=dFdy(vOP);vec2 du,dX,dY;
if(aN.y>aN.x&&aN.y>aN.z){du=vOP.xz;dX=oX.xz;dY=oY.xz;}else if(aN.x>aN.z){du=vOP.zy;dX=oX.zy;dY=oY.zy;}else{du=vOP.xy;dX=oX.xy;dY=oY.xy;}
vec4 det=textureGrad(tDet,du*${scale.toFixed(2)},dX*${scale.toFixed(2)},dY*${scale.toFixed(2)});float bA=vPm.w,cav=mix(1.,det.a,bA);
diffuseColor.rgb*=mix(1.,.72+.56*det.b,bA*.6);float wetK=uWet*(1.-step(1.5,vPm.y));diffuseColor.rgb*=1.-${sway > .1 ? .8 : .3}*wetK*vPm.x;
float roughnessFactor=clamp(vPm.x*mix(1.,.65+.45*det.b,bA)*(1.-.5*wetK),.06,1.);`)
      .replace('#include <normal_fragment_begin>', sway > .1 ? 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 geometryNormal=normal;' : '#include <normal_fragment_begin>')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vPm.y>1.5?0.:vPm.y;')
      .replace('#include <normal_fragment_maps>', `if(bA>.01){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);float dt=dX.x*dY.y-dY.x*dX.y;vec3 tS=(q0*dY.y-q1*dX.y)*sign(dt),tT=(q1*dX.x-q0*dY.x)*sign(dt);
float il=max(dot(tS,tS),dot(tT,tT));il=il>0.?inversesqrt(il):0.;vec2 mn=(det.xy*2.-1.)*bA;normal=normalize(normal+(tS*mn.x+tT*mn.y)*il);}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=step(1.5,vPm.y)*diffuseColor.rgb*mix(.25+uLamp,3.4,step(2.5,vPm.y));')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
float cs0=vCs;reflectedLight.directDiffuse*=cs0;reflectedLight.directSpecular*=cs0;float sssA=vPm.z*cs0;vec3 sssC=diffuseColor.rgb*mix(vec3(1.25,.62,.5),vec3(1.05,1.15,.45),step(diffuseColor.r,diffuseColor.g));if(sssA>.01)${SSS_GLSL}`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=cav;reflectedLight.indirectSpecular*=cav;')
      .replace('#include <fog_fragment>', FOG_GLSL);
  };
  m.customProgramCacheKey = () => 'uber' + scale + '_' + sway; return m;
}
const propMat = uber({ detail: TEX.rock, scale: .45, sway: .012, side: THREE.DoubleSide }), tuftMat = uber({ detail: TEX.rock, scale: .45, sway: .16, side: THREE.DoubleSide });
// lava: dark crust drifting over a glowing melt, in linear HDR so it blooms
const lavaMat = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
  fragmentShader: `varying vec3 w;uniform float uTime;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n(p)*.5+n(p*2.1+7.)*.3+n(p*4.3+3.)*.2;}
void main(){vec2 p=w.xz*.32+vec2(uTime*.05,0.);vec2 q=vec2(fb(p),fb(p+5.2));float v=abs(fb(p+q*1.7+uTime*.03)-.5)*2.;float g=1.-smoothstep(.0,.34,v);
vec3 c=mix(vec3(.012,.008,.009),vec3(.5,.045,.006),smoothstep(.05,.6,g));c=mix(c,vec3(2.6,.75,.08),smoothstep(.55,1.,g));gl_FragColor=vec4(c,1.);}` });
const waterMat = uber({ detail: TEX.sand, scale: .22, transparent: true, opacity: .86, depthWrite: false });
const kitMat = uber({ detail: TEX.cloth, scale: 2.4, opacity: .5 });      // alpha .5 tells the motion blur to leave riders sharp

let terrMat;
function makeTerrMat() {
  U.uDirt.value.copy(lin(C.dirt)); U.uRock.value.copy(lin(C.rock)); U.tSoft.value = TEX[C.soft]; U.tDirt.value = TEX[C.trail || 'dirt']; U.uSnow.value = C.soft === 'snow' ? 1 : 0; if (terrMat) return;
  terrMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  terrMat.onBeforeCompile = s => {
    share(s, Object.keys(U));
    s.vertexShader = 'attribute float tr;varying float vT,vCs;uniform float uTime;varying vec3 vWP,vWN;varying vec4 vRf;uniform mat4 uReflM;\n' + CLOUD_GLSL + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=tr;vWP=position;vWN=normal;vRf=uReflM*vec4(position,1.);vCs=cloudSh(position.xz);');
    s.fragmentShader = `uniform sampler2D tDirt,tSoft,tRock,tRefl;uniform vec3 uDirt,uRock,uSun,uFogSun;uniform float uTime,uWet,uSnow,uPud,uRain,uReflOn,uQ;varying float vT,vCs;varying vec3 vWP,vWN;varying vec4 vRf;
${NOISE_GLSL}` + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', `vec2 P=vWP.xz;vec4 td=texture2D(tDirt,P*.33),ts=texture2D(tSoft,P*.3);
float mac=ns(P*.13+50.),fin=ns(P*1.1+400.),e=smoothstep(-.3,.3,vT+(fin-.5)*1.6+(ts.a-td.a)*.7),rk=smoothstep(.80,.60,vWN.y+(mac-.5)*.12);
vec3 wd=vec3(0.);vec4 tr1=vec4(.5,.5,.8,1.);if(rk>.01)tr1=texture2D(tRock,vec2(vWP.x*.6+vWP.z,vWP.y*1.4)*.085);
vec3 cd=uDirt*(.74+.34*ns(P*vec2(2.2,.3)+90.)+.2*(mac-.5))*(.72+.5*(1.-td.b)+.1*td.a);cd*=mix(.78,1.,smoothstep(-.1,-2.4,vT));float rut=(exp(-pow((vT+1.9+(fin-.5)*.5)*2.8,2.))+exp(-pow((vT+3.5+(mac-.5))*2.4,2.))*.8)*(.35+.9*ns(P*.21+9.))*(1.-e);cd*=1.-.3*rut;
vec3 cs=diffuseColor.rgb*(.78+.3*fin+.3*(mac-.5));cs*=mix(1.,.55+.6*ts.a,1.-uSnow*.7);cs*=mix(vec3(1.),mix(vec3(1.13,1.01,.8),vec3(.84,1.,1.02),ns(P*.03+ns(P*.07)*1.5+20.)),1.-uSnow*.8);
vec3 cr=uRock*(.55+.75*tr1.a)*(.8+.4*ns(vec2(vWP.y*1.1,mac*3.)));
diffuseColor.rgb=mix(mix(cd,cs,e),cr,rk*e);
vec4 tx=mix(mix(td,ts,e),tr1,rk*e);float roughnessFactor=tx.b,cav=mix(tx.a,1.,uSnow*e*.5);roughnessFactor*=1.-.22*rut;cav*=1.-.25*rut;
float nr=uQ*smoothstep(17.,4.,vViewPosition.z);if(nr>.01){vec4 t2=mix(texture2D(tDirt,P*1.27+.31),texture2D(tSoft,P*1.13+.17),e);if(rk>.3)t2=texture2D(tRock,P.yx*.5+vWP.y*.4);tx.xy+=(t2.xy-.5)*.7*nr;roughnessFactor*=mix(1.,.72+.5*t2.b,nr);cav*=mix(1.,t2.a,nr*.65);}
float pn=ns(P*vec2(.34,.2)+7.)*.72+ns(P*1.3)*.28,inT=smoothstep(.2,-1.,vT),shore=smoothstep(uPud-.12,uPud,pn)*inT,pud=smoothstep(uPud,uPud+.035,pn+(1.-td.a)*.05)*inT;
float wt=max(uWet*mix(.85,.55,uSnow*e),shore*.8);diffuseColor.rgb*=mix(1.,.5,wt*(1.-uSnow*e*.8));roughnessFactor=mix(roughnessFactor,mix(.34,.72,e),wt*.75);
diffuseColor.rgb*=mix(1.,.45,pud);roughnessFactor=mix(roughnessFactor,.05,pud);cav=mix(cav,1.,pud);`)
      .replace('#include <normal_fragment_maps>', `vec2 nm=(tx.xy*2.-1.)*mix(1.15,.9,e)*(1.-.45*wt);
vec2 rip=vec2(ns(P*3.+uTime*.6),ns(P*3.+40.-uTime*.5))-.5;rip*=.05;
if(uRain>.5){vec2 c=floor(P*2.4),f=fract(P*2.4)-.5;float a=h2(c),t=fract(uTime*1.3+a),r=length(f)-t*.5;rip+=normalize(f+.001)*sin(r*38.)*smoothstep(.09,0.,abs(r))*(1.-t)*.22;}
nm=mix(nm,rip,pud);vec3 wN=normalize(normalize(vWN)*vec3(1.,1.,1.)+vec3(nm.x,0.,nm.y));normal=normalize((viewMatrix*vec4(wN,0.)).xyz);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
float cs0=vCs;reflectedLight.directDiffuse*=cs0;reflectedLight.directSpecular*=cs0;float sssA=cs0*mix(.14,.55,uSnow)*e*(1.-rk);vec3 sssC=mix(diffuseColor.rgb*vec3(1.1,1.2,.5),vec3(.5,.68,1.),uSnow);${SSS_GLSL}
if(uSnow>.5){vec2 sp=floor(vWP.xz*34.);float g=h2(sp+floor(cameraPosition.xz*1.5));reflectedLight.directSpecular+=directLight.color*step(.9965,g)*e*2.2*smoothstep(26.,4.,vViewPosition.z);}`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=cav;reflectedLight.indirectSpecular*=cav*(1.-pud*uReflOn);')
      .replace('#include <fog_fragment>', `float shn=max(pud,wt*inT*(1.-uSnow)*.42*smoothstep(.3,1.,uWet));if(shn*uReflOn>.01){float fr=.12+.88*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);vec3 rf=texture2D(tRefl,vRf.xy/vRf.w+rip*.5+nm*.05*(1.-pud)).rgb;gl_FragColor.rgb=mix(gl_FragColor.rgb,rf,shn*fr*uReflOn);}
gl_FragColor.a=1.;` + FOG_GLSL);
  };
}

// ---- small geometry kit -------------------------------------------------
// part: [geometry, colour, x,y,z, rx,ry,rz, {m:[rough,metal,sss,bump], k: keep smooth normals, s:[scale], g:[y0,y1,dark]}]
function merge(parts, def = [.8, 0, 0, .5]) {
  const p = [], n = [], c = [], q = [];
  for (const [g0, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, o = {}] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(), pm = o.m || def; if (o.s) g.scale(...o.s); if (o.tz) g.rotateZ(o.tz);
    g.applyMatrix4(m4.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); if (!o.k) g.computeVertexNormals();
    const a = g.attributes.position.array, b = g.attributes.normal.array, L = lin(color);
    for (let i = 0; i < a.length; i += 3) { const d = o.g ? mix(o.g[2], 1, sm(o.g[0], o.g[1], a[i + 1])) : 1; p.push(a[i], a[i + 1], a[i + 2]); n.push(b[i], b[i + 1], b[i + 2]); c.push(L.r * d, L.g * d, L.b * d); q.push(...pm); }
  }
  return build(p, n, c, q);
}
function build(p, n, c, q) { const o = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k); o.setAttribute('position', f(p, 3)); o.setAttribute('color', f(c, 3)); o.setAttribute('pm', f(q, 4)); if (n) o.setAttribute('normal', f(n, 3)); else o.computeVertexNormals(); return o; }
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cone = (r, h, s = 7) => new THREE.ConeGeometry(r, h, s), cyl = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s), ico = (r, k = 0) => new THREE.IcosahedronGeometry(r, k), ball = (r, s = 12) => new THREE.SphereGeometry(r, s, Math.ceil(s * .7));
function stone(r, k = 2, seed = 0, flat = .8) { const g = ico(r, k), a = g.attributes.position; for (let i = 0; i < a.count; i++) { v1.fromBufferAttribute(a, i); const q = v1.clone().multiplyScalar(2.1 / r), f = 1 + .16 * Math.sin(q.x * 1.7 + seed) * Math.sin(q.y * 2.1 + seed * 2) + .12 * Math.sin(q.z * 2.7 + q.x + seed) + .06 * Math.sin(q.y * 6 + q.z * 5); a.setXYZ(i, v1.x * f, v1.y * f * flat, v1.z * f); } return g; }
function bough(r, h, s = 18, seed = 1) {       // a drooping, ragged tier of needles
  const g = new THREE.ConeGeometry(r, h, s, s > 12 ? 2 : 1, true), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), y = a.getY(i), q = Math.hypot(x, z) / r; if (q < .1) continue; const k = Math.round(Math.atan2(x, z) / 6.2832 * s + s) % s, f = (k % 2 ? 1.1 : .72) + .1 * Math.sin(k * 2.7 + seed); a.setXYZ(i, x * f, y - (k % 2 ? .28 : 0) * h * q * .6, z * f); } return g;
}
function leafy(r, seed, k = 2) { const g = ico(r, k), a = g.attributes.position; for (let i = 0; i < a.count; i++) { v1.fromBufferAttribute(a, i); const f = 1 + .22 * Math.sin(v1.x * 6 + seed) * Math.sin(v1.y * 7) + .16 * Math.sin(v1.z * 9 + seed); a.setXYZ(i, v1.x * f, v1.y * f * .85, v1.z * f); } return g; }
const BARK = { m: [.95, 0, 0, 1], k: 1 }, LEAF = g => ({ m: [.72, 0, .9, .75], g }), STONE = { m: [.95, 0, 0, 1] };
const pineParts = (cs, snow, n = 18) => [[cyl(.1, .27, 3, 9), 0x5f4230, 0, 1.4, 0, 0, 0, 0, BARK], ...[[1.95, 1.9, 1.9], [1.65, 1.8, 2.9], [1.3, 1.7, 3.85], [.98, 1.5, 4.75], [.6, 1.4, 5.6]].flatMap(([r, h, y], i) => [[bough(r, h, n, i), cs[i], 0, y, 0, 0, i * .7, 0, LEAF([y - h * .45, y + h * .3, 1.25])], ...(snow ? [[bough(r * .93, h * .92, n, i + .3), 0xf4f5ff, 0, y + .16, 0, 0, i * .7, 0, { m: [.55, 0, .7, .3] }]] : [])])];
function blades(n, h, w, spread, seed, dark, light) {
  const r = rng(seed), p = [], nn = [], c = [], q = [], A = lin(dark), B = lin(light);
  for (let i = 0; i < n; i++) { const a = r() * 6.28, R = Math.sqrt(r()) * spread, x = Math.cos(a) * R, z = Math.sin(a) * R, t = r() * 6.28, H = h * (.6 + r() * .6), lx = Math.cos(t) * H * .45, lz = Math.sin(t) * H * .45, wx = -Math.sin(t) * w, wz = Math.cos(t) * w;
    const b1 = [x - wx, 0, z - wz], b2 = [x + wx, 0, z + wz], m1 = [x + lx * .3 - wx * .8, H * .6, z + lz * .3 - wz * .8], m2 = [x + lx * .3 + wx * .8, H * .6, z + lz * .3 + wz * .8], e = [x + lx, H, z + lz];
    for (const [v, k] of [[b1, 0], [b2, 0], [m2, .6], [b1, 0], [m2, .6], [m1, .6], [m1, .6], [m2, .6], [e, 1]]) { p.push(...v); nn.push(lx * .5, 1, lz * .5); c.push(mix(A.r, B.r, k), mix(A.g, B.g, k), mix(A.b, B.b, k)); q.push(.75, 0, .9, 0); } }
  return build(p, nn, c, q);
}
const METAL = { m: [.32, .9, 0, .15], k: 1 }, PAINT = { m: [.22, .25, 0, .06], k: 1 }, SKIN = { m: [.55, 0, .75, .2], k: 1 }, CLOTH = { m: [.85, 0, .12, 1], k: 1 };
const GEO = {
  pine: merge(pineParts([0x1f4a34, 0x265a3a, 0x2f6a40, 0x3b7a46, 0x4c8c4c])),
  snowpine: merge(pineParts([0x24463f, 0x2a5148, 0x305a4e, 0x386455, 0x40705c], true)),
  leafy: merge([[cyl(.13, .28, 2.6, 9), 0x6e4e36, 0, 1.3, 0, 0, 0, 0, BARK], [cyl(.06, .12, 1.4, 6), 0x6e4e36, .4, 2.6, 0, 0, 0, -.7, BARK], [leafy(1.45, 1), 0xc98a24, 0, 3.5, 0, 0, 0, 0, LEAF([2.2, 4.4, .45])], [leafy(1.05, 3), 0xdda032, .95, 4.1, .3, 0, 0, 0, LEAF([3, 4.8, .5])], [leafy(1, 5), 0xb9731f, -.85, 3.8, -.4, 0, 0, 0, LEAF([2.8, 4.6, .5])]]),
  rock: merge([[stone(1.1, 2, 1), 0xffffff, 0, .4, 0, 0, 0, 0, STONE], [stone(.6, 2, 4), 0xd8d8d8, 1, .15, .4, 0, 0, 0, STONE]]),
  spire: merge([[stone(2.7, 3, 2, 1.5), 0xa84a2c, 0, 2.2, 0, 0, 0, 0, STONE], [cyl(1.5, 2.1, 5, 14), 0xb8542f, .1, 5.2, 0, 0, 0, 0, STONE], [cyl(2, 1.6, 1.5, 14), 0xcb6c3e, .15, 7.6, 0, 0, .4, 0, STONE], [stone(1.9, 3, 6, .8), 0xb04e2c, .1, 9, 0, 0, .9, 0, STONE]]),
  cactus: merge([[.36, 3.6, 0, 1.8, 0], [.23, 1, .65, 1.7, 1.57], [.23, 1.4, 1.1, 2.3, 0], [.21, .8, -.6, 2.2, 1.57], [.21, 1.1, -.95, 2.7, 0]].flatMap(([r, h, x, y, z]) => [[cyl(r, r, h, 12), z ? 0x3f7a42 : 0x4b8a4a, x, y, 0, 0, 0, z, { m: [.6, 0, .4, .8], k: 1, g: [0, 2.6, .6] }], ...(z ? [] : [[ball(r, 12), 0x5c9c55, x, y + h / 2, 0, 0, 0, 0, { m: [.6, 0, .4, .8], k: 1 }]])])),
  bush: merge([[blades(26, .85, .035, .4, 4, 0x6b6030, 0xc2b266), 0xffffff]].slice(1).concat([[leafy(.62, 2), 0x8f8542, 0, .32, 0, 0, 0, 0, { m: [.85, 0, .5, 1], g: [0, .6, .45] }], [leafy(.44, 4), 0xa99a4e, .55, .24, .2, 0, 0, 0, { m: [.85, 0, .5, 1], g: [0, .5, .45] }]])),
  boulder: merge([[stone(1, 3, 3), 0x8b8088, 0, .42, 0, 0, 0, 0, STONE], [stone(.52, 2, 7), 0x9c9298, .85, .2, .3, 0, 0, 0, STONE], [stone(.45, 2, 9), 0x746a72, -.7, .15, -.35, 0, 0, 0, STONE]]),
  log: merge([[cyl(.38, .4, 5.4, 14), 0x5c3c26, 0, .34, 0, 0, 0, 1.5708, BARK], [cyl(.33, .33, 5.44, 14), 0xc79a66, 0, .34, 0, 0, 0, 1.5708, { m: [.8, 0, .1, .6] }], [cyl(.07, .12, .9, 8), 0x5c3c26, 1.2, .85, 0, 0, 0, -.4, BARK], [stone(.2, 1, 3), 0x5f8a3a, -1, .68, .05, 0, 0, 0, { m: [.95, 0, .5, 1], s: [2.6, .5, 1.1] }]]),
  fan: merge([[cyl(.1, .08, .8), 0x3a4056, -.12, .42, 0, 0, 0, 0, CLOTH], [cyl(.1, .08, .8), 0x3a4056, .12, .42, 0, 0, 0, 0, CLOTH], [ball(.3, 12), 0xffffff, 0, 1.12, 0, 0, 0, 0, { m: CLOTH.m, k: 1, s: [.95, 1.35, .62] }], [cyl(.05, .06, .7), 0xc98d68, -.38, 1.62, 0, 0, 0, .35, SKIN], [cyl(.05, .06, .7), 0xc98d68, .38, 1.62, 0, 0, 0, -.35, SKIN], [ball(.17), 0xc98d68, 0, 1.68, 0, 0, 0, 0, SKIN], [ball(.18), 0x3a2a24, 0, 1.73, .03, 0, 0, 0, { m: [.7, 0, .1, .8], k: 1 }]]),
  coin: merge([[cyl(.42, .42, .09, 14), 0xffc52e, 0, 0, 0, 1.5708, 0, 0, { m: [.25, .75, 0, 0] }], [new THREE.TorusGeometry(.38, .05, 4, 14), 0xffd860, 0, 0, 0, 0, 0, 0, { m: [.2, .8, 0, 0], k: 1 }], [box(.09, .4, .13), 0xb57a0e, 0, 0, 0, 0, 0, 0, { m: [.3, .8, 0, 0] }]]),
  crystal: merge([[new THREE.OctahedronGeometry(.34), 0x4fdcff, 0, 0, 0, 0, 0, 0, { m: [.08, 3, .8, 0], s: [1, 1.9, 1] }], [new THREE.OctahedronGeometry(.15), 0xc08bff, .3, -.22, .06, 0, 0, -.4, { m: [.08, 3, .8, 0], s: [1, 2, 1] }], [new THREE.OctahedronGeometry(.13), 0xaef4ff, -.27, -.26, -.05, 0, 0, .45, { m: [.08, 3, .8, 0], s: [1, 2, 1] }]]),
  bottle: merge([[cyl(.27, .27, .75, 16), 0x2be0b0, 0, 0, 0, 0, 0, 0, { m: [.18, 0, .6, 0], k: 1 }], [cyl(.12, .25, .2, 16), 0xffffff, 0, .47, 0, 0, 0, 0, { m: [.3, 0, .3, 0], k: 1 }], [cyl(.285, .285, .25, 16), 0xffffff, 0, 0, 0, 0, 0, 0, { m: [.5, 0, 0, 0], k: 1 }]]),
  can: merge([[cyl(.27, .27, .62, 16), 0xf03a1c, 0, 0, 0, 0, 0, 0, { m: [.25, .6, 0, 0], k: 1 }], [cyl(.24, .24, .7, 16), 0xe8e4ee, 0, 0, 0, 0, 0, 0, METAL], [cyl(.28, .28, .16, 16), 0xffe14a, 0, 0, 0, 0, 0, 0, { m: [.3, .3, 0, 0], k: 1 }]]),
  leafyG: null,
  palm: merge([...[0, 1, 2, 3, 4].map(i => [cyl(.16 - i * .012, .19 - i * .012, 1.25, 8), 0x7a6248, i * i * .05, .6 + i * 1.18, 0, 0, 0, -.05 * i, BARK]), ...[0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap(i => { const a = i / 9 * 6.283, up = i % 2 ? .25 : 0; return [[.9, 6.45 + up, .25], [2, 6.2 + up, -.3], [2.85, 5.6 + up, -.85]].map(([r, y, t], k) => [box(1.25, .035, .6 - k * .16), k ? 0x4c9a3c : 0x3a7a30, .8 + Math.cos(a) * r, y, -Math.sin(a) * r, 0, a, 0, { m: [.6, 0, .9, .4], tz: t }]); })]),
  fern: merge([0, 1, 2, 3, 4, 5, 6].flatMap(i => { const a = i / 7 * 6.283; return [[.3, .5, .9], [.8, .72, .1]].map(([r, y, t], k) => [box(.62, .025, .3 - k * .1), k ? 0x5aa83e : 0x3c7c2e, Math.cos(a) * r, y - .15, -Math.sin(a) * r, 0, a, 0, { m: [.65, 0, .9, .3], tz: t }]); })),
  dead: merge([[cyl(.1, .24, 3.4, 7), 0x3a2e2c, 0, 1.7, 0, 0, 0, .06, BARK], [cyl(.04, .1, 1.7, 5), 0x3a2e2c, .6, 3, 0, 0, 0, -.8, BARK], [cyl(.03, .08, 1.3, 5), 0x3a2e2c, -.45, 3.1, .1, .2, 0, .8, BARK], [cyl(.03, .07, 1, 5), 0x3a2e2c, .05, 3.7, -.3, -.6, 0, 0, BARK]]),
  spireB: merge([[stone(2.5, 2, 2, 1.7), 0x3a3236, 0, 2.4, 0, 0, 0, 0, STONE], [cyl(.7, 1.9, 6.5, 9), 0x443a3e, .2, 5.4, 0, 0, 0, .08, STONE]]),
  slab: merge([[box(3, 2.6, .5), 0x565e66, 0, .9, 0, -.35, 0, .1, STONE], [box(2.2, 2.2, .4), 0x6a737c, .6, .6, .6, -.5, .3, -.12, STONE], [box(1.6, .3, 1.4), 0x4a5158, -.8, .1, .9, 0, .5, 0, STONE]]),
  flag: merge([[cyl(.035, .05, 3.6, 6), 0x6a6670, 0, 1.8, 0, 0, 0, 0, METAL], [box(.75, 2.5, .03), 0xffffff, .4, 2.2, 0, 0, 0, 0, { m: [.7, 0, .7, .2] }]]),
  tower: merge([...[-.5, .5].flatMap(x => [-.5, .5].map(z => [cyl(.07, .09, 9, 5), 0x8a8794, x, 4.5, z, 0, 0, 0, METAL])), ...[1.5, 3.5, 5.5, 7.5].flatMap(y => [[box(1.1, .08, .08), 0x8a8794, 0, y, .5, 0, 0, .6, METAL], [box(1.1, .08, .08), 0x8a8794, 0, y, -.5, 0, 0, -.6, METAL]]), [box(3, 1.4, .3), 0x26242c, 0, 9.4, 0, .3], ...[-1, 0, 1].flatMap(x => [-.33, .33].map(y => [cyl(.28, .28, .1, 10), 0xfff0d0, x * .95, 9.35 + y, .22, 1.87, 0, 0, { m: [.3, 3, 0, 0] }]))]),
  step: merge([[box(1, .3, .62), 0xffffff, 0, 0, 0, 0, 0, 0, { m: [.85, 0, 0, .7] }]]),
  house: null, houseB: null,
  goat: merge([[ball(.5, 14), 0xeee6d8, 0, 1.02, .05, 0, 0, 0, { m: [.95, 0, .35, 1], k: 1, s: [.72, .8, 1.45], g: [.6, 1.2, .6] }], [cyl(.15, .23, .7), 0xeee6d8, 0, 1.4, -.7, -.7, 0, 0, { m: [.95, 0, .35, 1], k: 1 }], [ball(.2), 0xeee6d8, 0, 1.68, -.98, 0, 0, 0, { m: [.95, 0, .35, .7], k: 1, s: [.85, .9, 1.45] }], [cone(.055, .55), 0x4a4250, .1, 2, -.8, .7, 0, 0, { m: [.5, 0, 0, .6] }], [cone(.055, .55), 0x4a4250, -.1, 2, -.8, .7, 0, 0, { m: [.5, 0, 0, .6] }], ...[[.2, -.5], [-.2, -.5], [.2, .55], [-.2, .55]].map(([x, z]) => [cyl(.08, .055, .8), 0x6b5d58, x, .4, z, 0, 0, 0, CLOTH]), [cone(.1, .35), 0xd8cfc0, 0, 1.38, -1.1, 3.14, 0, 0, CLOTH]]),
  tuft: blades(6, .42, .026, .3, 2, 0x55603a, 0xffffff), pebble: merge([[stone(.13, 1, 2), 0xffffff, 0, .03, 0, 0, 0, 0, STONE], [stone(.08, 1, 5), 0xdddddd, .24, .02, .1, 0, 0, 0, STONE], [stone(.06, 0, 5), 0xcccccc, -.1, .02, .22, 0, 0, 0, STONE]])
};
function house(floors, roof) {
  const H = floors * 2.7, P = [[box(7, H + 5, 6.2), 0xffffff, 0, H / 2 - 2.5, 0, 0, 0, 0, { m: [.9, 0, 0, .7], g: [-.5, 1.2, .55] }], [box(7.3, .22, 6.5), 0x9a8a78, 0, 2.75, 0, 0, 0, 0, STONE], [box(1.15, 2.1, .14), 0x5a3826, -1.9, 1.05, 3.12, 0, 0, 0, BARK]];
  if (roof) P.push([cone(5.4, 1.9, 4), 0xa84f34, 0, H + .95, 0, 0, .7854, 0, { m: [.85, 0, 0, 1] }]); else P.push([box(7.3, .7, .25), 0xe8e0d0, 0, H + .3, 3.1], [box(7.3, .7, .25), 0xe8e0d0, 0, H + .3, -3.1], [box(.25, .7, 6.2), 0xe8e0d0, 3.5, H + .3, 0], [box(.25, .7, 6.2), 0xe8e0d0, -3.5, H + .3, 0], [cyl(.6, .6, 1.2, 10), 0x4a6a8a, 1.6, H + .6, -1]);
  for (let f = 0; f < floors; f++) for (const z of [3.1, -3.1]) for (const x of [-2, .4, 2.4]) { if (!f && x < 0) continue; const lit = (f * 3 + x * 5 + z) % 2 > .6; P.push([box(1.2, 1.4, .1), 0xe8e0d0, x, f * 2.7 + 1.6, z], [box(.95, 1.15, .14), lit ? 0xc98a3a : 0x2a3a4a, x, f * 2.7 + 1.6, z, 0, 0, 0, { m: [.12, lit ? 2 : .4, 0, 0] }]); }
  P.push([box(2.6, .1, 1), 0x8a5a3a, 1.4, 2.8, 3.55], [box(2.6, .08, .06), 0x3a3542, 1.4, 3.7, 4.02], ...[.2, .8, 1.4, 2, 2.6].map(x => [box(.05, .9, .05), 0x3a3542, x, 3.3, 4.02])); return merge(P);
}
GEO.house = house(2, true); GEO.houseB = house(3, false); GEO.leafyG = merge([[cyl(.16, .34, 4.6, 9), 0x5a4a38, 0, 2.3, 0, 0, 0, 0, BARK], [cyl(.07, .14, 1.9, 6), 0x5a4a38, .7, 4.4, .2, 0, 0, -.8, BARK], [cyl(.07, .14, 1.9, 6), 0x5a4a38, -.7, 4.3, -.2, 0, 0, .8, BARK], ...[[0, 5.9, 0, 1.25], [1.45, 5.3, .4, 1.05], [-1.4, 5.1, -.4, 1.1], [.4, 5.2, 1.3, 1], [-.5, 5.4, -1.35, 1], [-1.1, 5.7, .9, .85], [1.2, 5.8, -.8, .85], [2.1, 4.9, -.4, .7], [-2.1, 4.7, .5, .7]].map(([x, y, z, r], k) => [leafy(r, k * 2.3, r > 1.04 ? 2 : 1), [0x3f8038, 0x2f6a30, 0x285a2a][k % 3], x, y, z, k, k * 2, 0, LEAF([3.8, 6.6, .45])])]);
// cheap stand-ins for anything more than about 60 m away
const FAR = {
  pine: merge(pineParts([0x1f4a34, 0x265a3a, 0x2f6a40, 0x3b7a46, 0x4c8c4c], false, 8).filter((p, i) => i !== 0 && i !== 2)), snowpine: merge(pineParts([0x24463f, 0x2a5148, 0x305a4e, 0x386455, 0x40705c], true, 8).filter((p, i) => [1, 2, 5, 6, 9, 10].includes(i))),
  leafy: merge([[cyl(.13, .28, 2.6, 4), 0x6e4e36, 0, 1.3], [stone(1.7, 1, 1), 0xc98a24, .1, 3.7, 0, 0, 0, 0, LEAF([2.2, 4.4, .45])]]), rock: merge([[stone(1.1, 1, 1), 0xffffff, 0, .4]]), spire: merge([[cyl(1.9, 2.6, 8, 7), 0xa84a2c, 0, 4], [stone(1.9, 1, 6, .8), 0xb04e2c, .1, 9]]),
  cactus: merge([[cyl(.36, .36, 3.8, 5), 0x4b8a4a, 0, 1.9], [cyl(.22, .22, 1.6, 4), 0x4b8a4a, 1, 2.2], [cyl(.2, .2, 1.3, 4), 0x4b8a4a, -.9, 2.6]]), bush: merge([[stone(.7, 0, 2), 0x8f8542, 0, .3]]), boulder: merge([[stone(1, 1, 3), 0x8b8088, 0, .42]]), log: merge([[cyl(.38, .4, 5.4, 6), 0x5c3c26, 0, .34, 0, 0, 0, 1.5708]]),
  fan: merge([[box(.3, .8, .16), 0x3a4056, 0, .4], [box(.5, .75, .3), 0xffffff, 0, 1.12], [box(.95, .5, .1), 0xc98d68, 0, 1.6]])
};
Object.assign(FAR, { leafyG: merge([[cyl(.16, .34, 4.4, 4), 0x5a4a38, 0, 2.2], [stone(2.2, 1, 1), 0x2f6a30, 0, 5.2, 0, 0, 0, 0, LEAF([3.4, 6.2, .4])]]), palm: merge([[cyl(.13, .19, 6, 4), 0x7a6248, .4, 3, 0, 0, 0, -.1], ...[0, 1, 2, 3, 4].map(i => [box(2.8, .04, .55), 0x3f8434, .8 + Math.cos(i * 1.257) * 1.4, 6.2, -Math.sin(i * 1.257) * 1.4, 0, i * 1.257, 0, { m: [.6, 0, .9, 0], tz: -.25 }])]), fern: merge([[cone(.9, .6, 5), 0x3c7c2e, 0, .25, 0, 3.14]]), dead: merge([[cyl(.1, .24, 3.8, 4), 0x3a2e2c, 0, 1.8]]), spireB: merge([[cyl(.7, 2.4, 8.5, 6), 0x3f3539, .1, 4]]), slab: merge([[box(3, 2.6, .5), 0x565e66, 0, .9, 0, -.35, 0, .1]]), flag: GEO.flag, tower: GEO.tower, house: GEO.house, houseB: GEO.houseB });
const SOLID = { leafyG: .5, palm: .35, dead: .35, spireB: 2, slab: 1.3, pine: .4, snowpine: .4, leafy: .4, rock: 1, spire: 2.3, cactus: .5 };

// ---- time of day and weather --------------------------------------------
const TIMES = [
  { name: 'Morning', dir: [-.62, .36, -.7], sun: [3.3, 2.35, 1.5], top: [.1, .27, .62], low: [.95, .72, .5], exp: .92, hi: [1.05, 1, .93], sh: [.0, .004, .014], sat: 1.12 },
  { name: 'Noon', dir: [.45, .85, .28], sun: [3.5, 3.3, 2.95], top: [.07, .24, .7], low: [.52, .72, .95], exp: .7, hi: [1.02, 1.01, .98], sh: [0, .002, .006], sat: 1.14 },
  { name: 'Sunset', dir: [-.34, .19, -.92], sun: [4, 1.75, .65], top: [.13, .15, .42], low: [1.35, .52, .24], exp: .86, hi: [1.08, .98, .9], sh: [.012, 0, .022], sat: 1.16 },
  { name: 'Night', dir: [-.45, .42, -.79], sun: [.3, .42, .72], top: [.006, .013, .04], low: [.035, .055, .11], exp: 1.5, hi: [.95, 1, 1.1], sh: [0, .003, .013], sat: .95 }
];
const WEATHER = [{ name: 'Sunny', cut: .6, sun: 1, grey: 0, far: 340, wet: 0, pud: .78, dark: 1 }, { name: 'Cloudy', cut: .4, sun: .36, grey: .62, far: 290, wet: .12, pud: .7, dark: .72 }, { name: 'Rain', cut: .22, sun: .13, grey: .85, far: 205, wet: 1, pud: .57, dark: .5 }];
const Sky = { group: null, dir: V(0, 1, 0), day: 1 };
const skyU = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, fog: { value: new THREE.Color() }, gnd: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: V(0, 1, 0) }, cut: { value: .6 }, seed: { value: 0 }, cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() } };
const DIRV = 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const bakeScene = new THREE.Scene(); bakeScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: skyU, vertexShader: DIRV, fragmentShader: `varying vec3 v;uniform vec3 top,low,fog,gnd,sun,dir,cA,cB;uniform float cut,seed;${NOISE_GLSL}
float fb(vec2 p){float a=.5,t=0.;for(int i=0;i<6;i++){t+=a*ns(p);p=p*2.03+17.;a*=.5;}return t;}
void main(){vec3 n=normalize(v);float h=n.y,k=max(dot(n,dir),0.);vec3 c=mix(low,top,pow(smoothstep(-.03,.8,h),.55));c+=sun*(pow(k,6.)*.07+pow(k,48.)*.3);
if(h>0.){vec2 w=n.xz/(h+.22);w=vec2(w.x*.8+w.y*.5,w.y*2.4-w.x*.9)+seed*3.;float ci=smoothstep(.42,.9,fb(w+fb(w*.6)*1.4))*smoothstep(.03,.35,h)*.5;c=mix(c,cA*1.05+sun*pow(k,14.)*.35,ci);vec2 u=n.xz/(h+.13)*1.25+seed;float f=fb(u),g=fb(u+dir.xz*.22),d=smoothstep(cut,cut+.24,f)*smoothstep(.0,.16,h);float l=clamp(.55+(f-g)*3.2,0.,1.);vec3 q=mix(cB,cA,l)+sun*pow(k,10.)*.35*(1.-d*.7)+sun*pow(k,22.)*1.5*d*(1.-d);c=mix(c,q,d);}
c=mix(c,fog+sun*.2*pow(k,7.),smoothstep(.09,-.01,h));c=mix(c,gnd,smoothstep(-.03,-.35,h));gl_FragColor=vec4(c,1.);
#include <encodings_fragment>
}` })));
let cubeRT, cubeCam, pmrem, envRT;
const domeU = { fog: skyU.fog, tC: { value: null }, sun: skyU.sun, dir: skyU.dir, st: { value: 0 }, disc: { value: 1 }, uTime: U.uTime };
const domeMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: domeU, vertexShader: DIRV, fragmentShader: `varying vec3 v;uniform samplerCube tC;uniform vec3 sun,dir,fog;uniform float st,disc,uTime;${NOISE_GLSL}
void main(){vec3 n=normalize(v);vec3 c=textureCube(tC,n).rgb;float k=dot(n,dir);c=mix(c,fog+sun*.2*pow(max(k,0.),7.),smoothstep(.0,-.05,n.y));c+=sun*disc*(smoothstep(.99935,.9996,k)*5.+smoothstep(.985,1.,k)*.35);
if(st>0.&&n.y>0.){vec3 q=n*95.;vec3 i=floor(q),f=fract(q)-.5;float r=h2(i.xy+i.z*17.3);c+=st*step(.982,r)*smoothstep(.28,0.,length(f))*(.6+.4*sin(uTime*2.+r*900.))*vec3(.8,.9,1.1)*smoothstep(0.,.25,n.y);}gl_FragColor=vec4(c,1.);}` });
function mountains(rad, hgt, seed, haze, litC) {        // ridged-noise ring, lit once by the sun
  const A = 260, Rw = 11, p = [], c = [], idx = [], fog = skyU.fog.value, H = (i, j) => { const t = i / A, k = j / (Rw - 1); return hgt * Math.pow(k, 1.25) * (.35 + 1.1 * (1 - Math.abs(2 * fbm(t, .13 + seed, 7, 1, 20) - 1)) * fbm(t, .4 + seed, 16, 3, 4)) + hgt * .2 * k * (fbm(t, k * .5 + seed, 40, 3, 9) - .5); };
  const L = V(), a = V(), b = V(), fv = new THREE.Color(), gl = new THREE.Color(), pk = lin(C.peak), sn = lin(0xffffff), S = skyU.sun.value, amb = skyU.top.value;
  const at = (i, j, o) => { const t = i / A * 6.2832, r = rad + j * hgt * .16; return o.set(Math.sin(t) * r, H((i + A) % A, j) - hgt * .3, -Math.cos(t) * r); };
  for (let j = 0; j < Rw; j++) for (let i = 0; i <= A; i++) {
    at(i, j, v1); at(i + 1, j, a).sub(v1); at(i, Math.min(Rw - 1, j + 1), b).sub(at(i, Math.max(0, j - 1), v3)); L.crossVectors(b, a).normalize(); if (L.y < 0) L.negate();
    const k = j / (Rw - 1), d = Math.max(0, L.dot(Sky.dir)), snow = sm(.42, .6, v1.y / hgt + .3 * L.y - .1) * litC; col.copy(pk).lerp(sn, snow); col.setRGB(col.r * (S.r * d * .6 + amb.r + fog.r * .25), col.g * (S.g * d * .6 + amb.g + fog.g * .25), col.b * (S.b * d * .6 + amb.b + fog.b * .25)).lerp(fv.copy(fog).add(gl.copy(S).multiplyScalar(.2 * Math.pow(Math.max(0, a.copy(v1).normalize().dot(Sky.dir)), 7))), mix(1, haze, sm(.12, .85, k)));
    p.push(v1.x, v1.y, v1.z); c.push(col.r, col.g, col.b); if (i < A && j < Rw - 1) { const q = j * (A + 1) + i; idx.push(q, q + 1, q + A + 2, q, q + A + 2, q + A + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false })); m.frustumCulled = false; return m;
}
function setSky(ren, scene, sunL, time, weather) {
  const T = TIMES[time], W0 = WEATHER[weather], W = time === 3 ? { ...W0, sun: Math.max(.55, W0.sun), dark: Math.max(.85, W0.dark) } : W0, c3 = a => new THREE.Color(...a), haze = lin(C.fog), lum = c => c.r * .3 + c.g * .55 + c.b * .15;
  const day = lum(c3(T.low)), top = c3(T.top), low = c3(T.low).lerp(haze.clone().multiplyScalar(day / Math.max(.2, lum(haze))), .35), sun = c3(T.sun).multiplyScalar(W.sun);
  for (const c of [top, low]) { const g = lum(c) * .55 + day * .2; c.lerp(new THREE.Color(g * .92, g, g * 1.1), W.grey).multiplyScalar(W.dark); }
  Sky.dir.set(...T.dir).normalize(); Sky.night = time === 3; Sky.T = T; Sky.W = W; Sky.day = lum(low);
  skyU.top.value.copy(top); skyU.low.value.copy(low); skyU.fog.value.copy(low).lerp(top, .12); skyU.gnd.value.copy(lin(C.a)).multiplyScalar(day * .5 * W.dark + lum(sun) * .12); skyU.sun.value.copy(sun); skyU.dir.value.copy(Sky.dir); skyU.cut.value = W.cut; skyU.seed.value = C.seed * 1.7 + time;
  skyU.cA.value.copy(low).multiplyScalar(.75).add(c3(T.sun).multiplyScalar(.2 * W.dark * (weather === 2 ? .5 : 1))); skyU.cB.value.copy(top).lerp(low, .4).multiplyScalar(weather === 2 ? .7 : .85);
  // bake the HDR sky to a cube, then prefilter it as the scene's image-based light
  if (!cubeRT) { cubeRT = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }); cubeCam = new THREE.CubeCamera(1, 200, cubeRT); pmrem = new THREE.PMREMGenerator(ren); domeU.tC.value = cubeRT.texture; }
  cubeCam.update(ren, bakeScene); const e = pmrem.fromScene(bakeScene, 0, 1, 200); if (envRT) envRT.dispose(); envRT = e; scene.environment = e.texture;
  if (Sky.group) { scene.remove(Sky.group); Sky.group.children.forEach(m => m.geometry.dispose()); }
  const g = Sky.group = new THREE.Group(), dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 20), domeMat); dome.renderOrder = -10; dome.frustumCulled = false; g.add(dome);
  [[1000, 330, .2, .55 + W.grey * .3, 1], [800, 170, .7, .3 + W.grey * .45, C.soft === 'snow' ? 1 : .15]].forEach((a, i) => { const m = mountains(...a); m.renderOrder = -9 + i; g.add(m); }); g.children.forEach(m => m.layers.enable(1)); scene.add(g);
  scene.fog.color.copy(skyU.fog.value); scene.fog.near = 1; scene.fog.far = W.far; U.uFogSun.value.copy(sun).multiplyScalar(.2); U.uSun.value.copy(Sky.dir); sunL.color.copy(sun);
  U.uWet.value = W.wet; U.uPud.value = W.pud; U.uRain.value = weather === 2 && C.soft !== 'snow' ? 1 : 0; U.uWind.value = [1, 1.5, 2.4][weather]; U.uCloud.value = Sky.night ? 0 : [.62, .3, 0][weather]; U.uLamp.value = Sky.night ? 9 : weather === 2 ? 2.5 : 0; domeU.st.value = Sky.night ? [1.6, .4, 0][weather] : 0; domeU.disc.value = [1, .25, 0][weather] * (Sky.night ? 1.6 : 1);
}
