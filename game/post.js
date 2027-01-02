// Frame pipeline: planar reflection -> HDR scene -> ambient occlusion, light shafts, bloom
// -> motion blur + tone map + colour grade -> edge smoothing.
const Post = (() => {
  let ren, L, main, ao, rays, glow, ldr, refl, W = 0, H = 0;
  const cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(); quad.frustumCulled = false; qs.add(quad);
  const LEVELS = [
    { name: 'Low', alt: 1, ratio: 1, ao: 0, rays: 0, blur: 0, refl: 0, glow: 1, aa: 0, shadow: 1024, grass: .15 },
    { name: 'Medium', alt: 1, ratio: 1.25, ao: .4, rays: 1, blur: 1, refl: 256, glow: 1, aa: 1, shadow: 1024, grass: .48 },
    { name: 'High', ratio: 1.75, ao: .5, rays: 1, blur: 1, refl: 512, glow: 1, aa: 1, shadow: 2048, grass: 1 }];
  const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', un = o => { const r = {}; for (const k in o) r[k] = { value: o[k] }; return r; };
  const mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms: un(uniforms), vertexShader: VS, fragmentShader: 'varying vec2 u;\n' + fragmentShader, depthTest: false, depthWrite: false });
  const LZ = 'uniform vec2 nf;float lz(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}\n', IGN = 'float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}\n';
  const mAO = mat({ tD: null, nf: new THREE.Vector2(), tn: new THREE.Vector2() }, `uniform sampler2D tD;uniform vec2 tn;${LZ}${IGN}
vec3 P(vec2 q){float z=lz(texture2D(tD,q).x);return vec3((q*2.-1.)*tn*z,-z);}
void main(){vec3 p=P(u);float z=-p.z;if(z>85.){gl_FragColor=vec4(1.);return;}vec3 n=normalize(cross(dFdx(p),dFdy(p)));float s=0.,a=ign(gl_FragCoord.xy)*6.2832,R=min(.85/(2.*tn.y*z),.16);
for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,t=a+float(i)*2.4;vec2 o=vec2(cos(t)*tn.y/tn.x,sin(t))*R*f;vec3 v=P(u+o)-p;float d=dot(v,v);s+=max(dot(v,n)-.012-z*.0022,0.)/(d+.02)*step(d,1.6);}
float o=clamp(1.-s*.125,0.,1.);gl_FragColor=vec4(mix(o,1.,smoothstep(55.,85.,z)));}`);
  const mRays = mat({ tC: null, tD: null, s: new THREE.Vector3(), k: 1 }, `uniform sampler2D tC,tD;uniform vec3 s;uniform float k;${IGN}
void main(){vec2 d=(s.xy-u)/26.*.92,p=u+d*ign(gl_FragCoord.xy);vec3 c=vec3(0.);float w=1.;for(int i=0;i<26;i++){float sky=step(.99999,texture2D(tD,p).x);vec2 q=(p-s.xy)*vec2(s.z,1.);c+=min(texture2D(tC,p).rgb,vec3(5.))*sky*w*exp(-dot(q,q)*7.);w*=.965;p+=d;}gl_FragColor=vec4(c/26.*k,1.);}`);
  const mGlow = mat({ tC: null, px: new THREE.Vector2() }, `uniform sampler2D tC;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=max(min(texture2D(tC,u+o*px).rgb,vec3(6.))-1.15,0.);}gl_FragColor=vec4(c*.25,1.);}`);
  const mMix = mat({ tC: null, tD: null, tA: null, tR: null, tG: null, inv: new THREE.Matrix4(), prev: new THREE.Matrix4(), blur: 0, aoK: 0, rK: 0, apx: new THREE.Vector2(), exp: 1, hi: new THREE.Color(), sh: new THREE.Color(), sat: 1, tm: 0, asp: 1, warp: 0, ring: 9 }, `uniform sampler2D tC,tD,tA,tR,tG;uniform mat4 inv,prev;uniform float blur,aoK,rK,exp,sat,tm,asp,warp,ring;uniform vec2 apx;uniform vec3 hi,sh;${IGN}
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec4 c0=texture2D(tC,u);vec3 c=c0.rgb;float d=texture2D(tD,u).x;
if(blur>.001&&c0.a>.75){vec4 w=inv*vec4(vec3(u,d)*2.-1.,1.);w/=w.w;vec4 q=prev*w;vec2 vel=(u-(q.xy/q.w*.5+.5))*blur;vel*=smoothstep(.02,.42,distance(u,vec2(.5,.4)));float l=length(vel);vel*=min(1.,.036/max(l,1e-5));
if(l>.0008){float j=ign(gl_FragCoord.xy)-.5,n=1.;for(int i=0;i<12;i++){vec4 s=texture2D(tC,u+vel*((float(i)+j)/11.-.5)*2.);float k=step(.75,s.a);c+=s.rgb*k;n+=k;}c/=n;}}
if(aoK>0.){float a=0.;for(int i=0;i<4;i++)a+=texture2D(tA,u+apx*vec2(i<2?-.5:1.5,(i==0||i==2)?-.5:1.5)).r;float q=mix(1.,a*.25,aoK);c*=pow(vec3(q),1.15-.55*clamp(c,0.,1.));}
c+=(textureLod(tG,u,1.).rgb*.3+textureLod(tG,u,3.).rgb*.35+textureLod(tG,u,4.6).rgb*.35)*.55;if(rK>0.)c+=texture2D(tR,u).rgb*rK;
vec2 e2=(u-.5)*vec2(asp,1.);float r2=dot(e2,e2);if(warp>.001){vec2 o=(u-.5)*.022*warp*smoothstep(.05,.5,r2);c.r=mix(c.r,texture2D(tC,u+o).r,smoothstep(.1,.4,r2));c.b=mix(c.b,texture2D(tC,u-o).b,smoothstep(.1,.4,r2));}
c=aces(c*exp);
float y=dot(c,vec3(.2126,.7152,.0722));float vb=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=mix(vec3(y),c,sat*(1.06-.2*vb));c=c*hi+sh*(1.-y)*(1.-y);c=mix(c,c*c*(3.-2.*c),.27);
if(warp>.001){vec3 k=(mix(vec3(y),c,.3)*vec3(.42,.72,1.2)+vec3(0.,.018,.05))*(1.-.25*smoothstep(.1,.7,r2));k+=vec3(.12,.5,.85)*smoothstep(.35,.95,r2)*(.45+.2*sin(tm*9.+u.y*14.));float g=abs(sqrt(r2)-ring);k+=vec3(.35,.8,1.)*smoothstep(.07,0.,g)*.7;c=mix(c,c0.a<.75?c*1.25+vec3(.0,.03,.05):k,warp);}        // time crystal: cold, dark world, riders in full colour
vec2 v=(u-.5)*vec2(mix(1.,asp,.5),1.);c*=1.-dot(v,v)*.42;
c=pow(max(c,0.),vec3(1./2.2));c+=(ign(gl_FragCoord.xy+fract(tm)*91.)-.5)*.014;gl_FragColor=vec4(c,1.);}`);
  const mAA = mat({ tC: null, px: new THREE.Vector2() }, `uniform sampler2D tC;uniform vec2 px;float Y(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){vec3 m=texture2D(tC,u).rgb;float a=Y(texture2D(tC,u+vec2(-1.,-1.)*px).rgb),b=Y(texture2D(tC,u+vec2(1.,-1.)*px).rgb),c=Y(texture2D(tC,u+vec2(-1.,1.)*px).rgb),d=Y(texture2D(tC,u+px).rgb),y=Y(m),lo=min(y,min(min(a,b),min(c,d))),hi=max(y,max(max(a,b),max(c,d)));
if(hi-lo<.04){gl_FragColor=vec4(clamp(m+(m-(texture2D(tC,u+vec2(-1.,0.)*px).rgb+texture2D(tC,u+vec2(1.,0.)*px).rgb+texture2D(tC,u+vec2(0.,1.)*px).rgb+texture2D(tC,u+vec2(0.,-1.)*px).rgb)*.25)*.55,0.,1.),1.);return;}vec2 r=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float k=max((a+b+c+d)*.03,.008);r=clamp(r/(min(abs(r.x),abs(r.y))+k),-6.,6.)*px;
vec3 A=.5*(texture2D(tC,u-r*.1667).rgb+texture2D(tC,u+r*.1667).rgb),B=A*.5+.25*(texture2D(tC,u-r*.5).rgb+texture2D(tC,u+r*.5).rgb);float yb=Y(B);gl_FragColor=vec4(yb<lo||yb>hi?A:B,1.);}`);
  const run = (m, t) => { quad.material = m; ren.setRenderTarget(t); ren.render(qs, cam2); };
  function size(ratioScale = 1) {
    const r = Math.min(devicePixelRatio || 1, L.ratio) * ratioScale; ren.setPixelRatio(r); ren.setSize(VIEW.w, VIEW.h, false); const b = ren.getDrawingBufferSize(new THREE.Vector2()); W = b.x; H = b.y;
    [main, ao, rays, glow, ldr, refl].forEach(t => t && t.dispose()); ao = rays = refl = ldr = null;
    const gl = ren.getContext(), hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType, F = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat }, half = { ...F, type: hdr };
    main = new THREE.WebGLRenderTarget(W, H, half); main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const q = k => [Math.max(2, Math.round(W * k)), Math.max(2, Math.round(H * k))];
    if (L.ao) ao = new THREE.WebGLRenderTarget(...q(L.ao), { ...F, depthBuffer: false }); if (L.rays) rays = new THREE.WebGLRenderTarget(...q(.25), { ...half, depthBuffer: false });
    glow = new THREE.WebGLRenderTarget(...q(.25), { ...half, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); if (L.aa) ldr = new THREE.WebGLRenderTarget(W, H, { ...F, depthBuffer: false });
    if (L.refl) refl = new THREE.WebGLRenderTarget(L.refl, Math.round(L.refl * cl(H / W, .5, 2)), half);
    U.tRefl.value = refl ? refl.texture : null; U.uReflOn.value = refl ? 1 : 0;
  }
  // ---- planar reflection: mirror the camera in the plane of the trail
  const rc = new THREE.PerspectiveCamera(), n = V(0, 1, 0), pt = V(), rp = V(), tg = V(), vw = V(), rot = new THREE.Matrix4(), pl = new THREE.Plane(), cp = new THREE.Vector4(), qv = new THREE.Vector4(); rc.layers.set(1);
  const flip = (p, o) => o.copy(p).addScaledVector(n, -2 * vw.subVectors(p, pt).dot(n));
  function reflect(scene, cam, normal, point) {
    n.lerp(normal, .25).normalize(); pt.copy(point); rp.setFromMatrixPosition(cam.matrixWorld); if (vw.subVectors(rp, pt).dot(n) < .3) { U.uReflOn.value = 0; return; } U.uReflOn.value = 1;
    rot.extractRotation(cam.matrixWorld); tg.set(0, 0, -1).applyMatrix4(rot).add(rp); const up = V(0, 1, 0).applyMatrix4(rot); up.addScaledVector(n, -2 * up.dot(n)); flip(rp, rc.position); rc.up.copy(up); rc.lookAt(flip(tg, v1.clone())); rc.near = cam.near; rc.far = cam.far; rc.updateMatrixWorld(); rc.projectionMatrix.copy(cam.projectionMatrix); rc.matrixWorldInverse.copy(rc.matrixWorld).invert();
    U.uReflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
    pl.setFromNormalAndCoplanarPoint(n, pt).applyMatrix4(rc.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const e = rc.projectionMatrix.elements;
    qv.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(qv)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
    const a = ren.shadowMap.autoUpdate; ren.shadowMap.autoUpdate = false; ren.setRenderTarget(refl); ren.render(scene, rc); ren.shadowMap.autoUpdate = a;
  }
  const vp = new THREE.Matrix4(), pv = new THREE.Matrix4(), sp = V(); let first = true, tickN = 0;
  function draw(scene, cam, o) {
    cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); tickN++; const skip = L.alt && !o.cut && tickN > 4; if (refl && !(skip && tickN % 2)) reflect(scene, cam, o.normal, o.point);
    ren.shadowMap.autoUpdate = !skip || tickN % 2 === 1; ren.setRenderTarget(main); ren.render(scene, cam); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (first || o.cut) { pv.copy(vp); first = false; }
    const D = main.depthTexture, tn = Math.tan(cam.fov * Math.PI / 360), T = main.texture;
    if (ao) { const m = mAO.uniforms; m.tD.value = D; m.nf.value.set(cam.near, cam.far); m.tn.value.set(tn * cam.aspect, tn); run(mAO, ao); }
    let rk = 0; if (rays) { sp.copy(Sky.dir).multiplyScalar(500).add(cam.position); const front = v1.copy(sp).applyMatrix4(cam.matrixWorldInverse).z < 0; sp.project(cam); const off = Math.max(Math.abs(sp.x), Math.abs(sp.y)); rk = front ? sm(1.9, .9, 0) * 0 + (1 - sm(1, 1.9, off)) : 0; if (rk > .01) { const m = mRays.uniforms; m.tC.value = T; m.tD.value = D; m.s.value.set(sp.x * .5 + .5, sp.y * .5 + .5, cam.aspect); m.k.value = 1; run(mRays, rays); } }
    mGlow.uniforms.tC.value = T; mGlow.uniforms.px.value.set(1 / W, 1 / H); run(mGlow, glow);
    const m = mMix.uniforms, G = Sky.T, Wt = Sky.W; m.tC.value = T; m.tD.value = D; m.tG.value = glow.texture; m.tA.value = ao && ao.texture; m.tR.value = rays && rays.texture; m.aoK.value = ao ? .85 : 0; m.rK.value = rk * (Sky.night ? .55 : .52); if (ao) m.apx.value.set(1 / ao.width, 1 / ao.height);
    m.inv.value.copy(vp).invert(); m.prev.value.copy(pv); m.blur.value = L.blur ? o.blur : 0; m.exp.value = G.exp * (1 + .25 * (1 - Wt.dark)); m.hi.value.setRGB(...G.hi).lerp(col.setRGB(.96, 1, 1.04), Wt.grey * .7); m.sh.value.setRGB(...G.sh); m.sat.value = G.sat - Wt.grey * .16; m.tm.value = o.time; m.asp.value = cam.aspect; m.warp.value = o.warp || 0; m.ring.value = o.ring;
    run(mMix, ldr); if (ldr) { mAA.uniforms.tC.value = ldr.texture; mAA.uniforms.px.value.set(1 / W, 1 / H); run(mAA, null); } pv.copy(vp);
  }
  return { LEVELS, init(r) { ren = r; }, level(i, s) { L = LEVELS[i]; U.uQ.value = i ? 1 : 0; size(s); return L; }, size, draw, get L() { return L; } };
})();
