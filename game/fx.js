// Particles: dust, sand, snow and splashes from the wheels, bouncing rock chips, and wind, rain or snowfall in the air.
const Fx = (() => {
  const N = 420, P = new Float32Array(N * 3).fill(-9999), K = new Float32Array(N * 3), D = new Float32Array(N * 3), S = []; let i0 = 0;
  for (let i = 0; i < N; i++) S.push({ x: 0, y: 0, z: 0, t: 0, l: 1, s: 1, a: 1, g: 0 });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('kol', new THREE.BufferAttribute(K, 3)); g.setAttribute('dat', new THREE.BufferAttribute(D, 3));
  const lit = { value: new THREE.Color(1, 1, 1) }, hgt = { value: 800 }, pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { lit, hgt }, vertexShader: 'attribute vec3 kol;attribute vec3 dat;varying vec4 c;varying float sd;uniform float hgt;uniform vec3 lit;void main(){sd=dat.z*60.;vec4 m=modelViewMatrix*vec4(position,1.);c=vec4(kol*lit,dat.y*smoothstep(.6,3.,-m.z));gl_PointSize=min(dat.x*hgt/max(.1,-m.z),hgt*.3);gl_Position=projectionMatrix*m;}', fragmentShader: `varying vec4 c;varying float sd;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=gl_PointCoord-.5;float w=n(p*5.+sd)*.65+n(p*11.-sd)*.35,d=length(p)*2.+(w-.5)*.75,a=smoothstep(1.,.15,d)*(.55+.9*w)*c.a*smoothstep(1.,.8,length(p)*2.);if(a<.01)discard;gl_FragColor=vec4(c.rgb*(1.2-p.y*.8)*(.72+.56*w),a);}` })); pts.frustumCulled = false;
  // rock chips: real lit geometry that tumbles and bounces
  const M = 48, chips = new THREE.InstancedMesh(merge([[stone(.075, 0, 3), 0xffffff, 0, 0, 0, 0, 0, 0, STONE]]), propMat, M), Q = []; let c0 = 0; chips.frustumCulled = false; chips.castShadow = true; for (let i = 0; i < M; i++) { Q.push({ t: 0 }); chips.setMatrixAt(i, m4.makeScale(0, 0, 0)); chips.setColorAt(i, col.set(0xffffff)); }
  // along = [sideways, up, downhill] speed the particles start with
  function puff(x, y, d, n, color, sp = 2, size = .5, alpha = .34, grav = .3, along) { const c = color.isColor ? color : lin(color); for (let k = 0; k < n; k++) { const s = S[i0], j = i0 * 3; P[j] = x + (Math.random() - .5) * .4; P[j + 1] = y + .12; P[j + 2] = -d + (Math.random() - .5) * .5; const v = .8 + Math.random() * .4; K[j] = c.r * v; K[j + 1] = c.g * v; K[j + 2] = c.b * v; s.x = (Math.random() - .5) * sp * 2; s.y = Math.random() * sp; s.z = (Math.random() - .5) * sp * 2; if (along) { s.x += along[0]; s.y += along[1]; s.z -= along[2]; } s.t = s.l = .55 + Math.random() * .6; s.s = size * (.6 + Math.random() * .8); s.a = alpha; s.g = grav; D[i0 * 3 + 2] = Math.random(); i0 = (i0 + 1) % N; } }
  function chip(x, y, d, n, color, sp = 3) { const c = color.isColor ? color : lin(color); for (let k = 0; k < n; k++) { const q = Q[c0]; Object.assign(q, { t: 1 + Math.random() * .6, x, y: y + .15, z: -d, a: (Math.random() - .5) * sp * 1.6, b: 1.5 + Math.random() * sp, c: (Math.random() - .5) * sp * 1.6, s: .5 + Math.random() * 1.5, r: Math.random() * 6 }); chips.setColorAt(c0, c); chips.instanceColor.needsUpdate = true; c0 = (c0 + 1) % M; } }
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), eu = new THREE.Euler();
  // air: particles wrap round the camera on the GPU, so they cost one draw call
  const air = {}, AU = { eye: { value: V() }, off: { value: V() }, tail: { value: V() }, lit, hgt, uTime: U.uTime };
  const wrap = 'uniform vec3 eye,off;uniform float uTime;const vec3 B=vec3(46.,24.,46.);vec3 wrap(vec3 p){return mod(p*B+off-eye+B*.5,B)-B*.5+eye;}';
  function make(kind) {
    const L = { rain: [1700, true], snow: [900, false], sand: [420, true], pollen: [170, false], leaf: [70, false], powder: [420, false], haze: [26, false], ember: [260, false] }[kind], r = rng(5), p = [], e = [];
    for (let i = 0; i < L[0]; i++) { const a = [r(), r(), r()], q = r(); p.push(...a); e.push(0, q); if (L[1]) { p.push(...a); e.push(1, q); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('e', new THREE.Float32BufferAttribute(e, 2));
    const look = { rain: ['.8,.88,1.', .62], snow: ['1.,1.,1.', .85, .09], sand: ['.95,.62,.36', .34], pollen: ['1.,.9,.55', .5, .06], leaf: ['.62,.36,.08', .95, .13], powder: ['1.,1.,1.', .5, .06], haze: ['.95,.66,.42', .085, 9.], ember: ['5.,1.6,.3', .9, .07] }[kind];
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...AU }, vertexShader: `attribute vec2 e;varying float a;${wrap}uniform vec3 tail;uniform float hgt;void main(){vec3 p=wrap(position);${kind === 'rain' ? '' : 'p.x+=sin(uTime*(.6+e.y)+e.y*40.)*.5;p.y+=sin(uTime*(.5+e.y)+e.y*70.)*.35;'}p+=tail*e.x;vec4 m=modelViewMatrix*vec4(p,1.);a=(1.-e.x)*smoothstep(23.,14.,length(p-eye))*smoothstep(.5,2.,-m.z);${L[1] ? '' : `gl_PointSize=min(${look[2].toFixed(2)}*(.6+e.y)*hgt/max(.1,-m.z),hgt*.9);`}gl_Position=projectionMatrix*m;}`, fragmentShader: `varying float a;uniform vec3 lit;void main(){float k=1.;${L[1] ? '' : 'k=smoothstep(.5,.08,length(gl_PointCoord-.5));'}gl_FragColor=vec4(vec3(${look[0]})*lit,a*k*${look[1].toFixed(3)});}` });
    const o = new (L[1] ? THREE.LineSegments : THREE.Points)(G, m); o.frustumCulled = false; return o;
  }
  let active = [], wind = V();
  function setAir(scene, weather) {
    active.forEach(k => air[k].visible = false); const snow = C.soft === 'snow', sand = C.soft === 'sand';
    active = weather === 2 ? [snow ? 'snow' : 'rain'] : C.air ? [C.air] : snow ? ['powder'] : sand ? ['sand', 'haze'] : ['pollen', 'leaf'];
    active.forEach(k => { if (!air[k]) scene.add(air[k] = make(k)); air[k].visible = true; });
    const w = [1, 1.6, 2.2][weather]; wind.set(weather === 2 ? snow ? 5 : 4 : C.air ? 3 * w : sand ? 9 * w : snow ? 5 * w : .9 * w, weather === 2 ? snow ? -4.5 : -24 : C.air === 'ember' ? 1.4 : snow || C.air ? -1.2 : sand ? -.4 : -.12, sand ? 3 : 1); AU.tail.value.copy(wind).multiplyScalar(weather === 2 ? -.04 : -.1);
    lit.value.copy(skyU.low.value).multiplyScalar(.75).add(col.copy(skyU.sun.value).multiplyScalar(.2)); if (Sky.night) lit.value.multiplyScalar(1.8);
  }
  function update(dt, cam, ground) {
    for (let i = 0; i < N; i++) { const s = S[i]; if (s.t <= 0) continue; s.t -= dt; const j = i * 3, q = 1 - s.t / s.l; P[j] += (s.x + wind.x * .12) * dt; P[j + 1] += s.y * dt; P[j + 2] += s.z * dt; s.x *= 1 - 1.6 * dt; s.z *= 1 - 1.6 * dt; s.y -= s.g * 10 * dt; D[i * 3] = s.s * (.45 + q * 1.5); D[i * 3 + 1] = s.a * Math.min(1, q * 8) * (1 - q); if (s.t <= 0) P[j + 1] = -9999; }
    g.attributes.position.needsUpdate = g.attributes.kol.needsUpdate = g.attributes.dat.needsUpdate = true; let any = false;
    Q.forEach((q, i) => { if (q.t <= 0) return; any = true; q.t -= dt; q.b -= 13 * dt; q.x += q.a * dt; q.y += q.b * dt; q.z += q.c * dt; const h = ground(q.x, -q.z); if (q.y < h + .04) { q.y = h + .04; q.b = Math.abs(q.b) * .38; q.a *= .6; q.c *= .6; } q.r += dt * 9; const s = q.t > 0 ? q.s * Math.min(1, q.t * 4) : 0; chips.setMatrixAt(i, s ? m4.compose(v1.set(q.x, q.y, q.z), qt.setFromEuler(eu.set(q.r, q.r * .7, 0)), v2.set(s, s, s)) : zero); }); if (any) chips.instanceMatrix.needsUpdate = true;
    AU.eye.value.copy(cam.position); AU.off.value.addScaledVector(wind, dt); hgt.value = VIEW.h * ren2() / (2 * Math.tan(cam.fov * Math.PI / 360));
  }
  let ren2 = () => 1;
  return { pts, chips, puff, chip, setAir, update, ratio(f) { ren2 = f; } };
})();
