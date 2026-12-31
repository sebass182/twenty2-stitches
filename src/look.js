// Fabric, thread, cotton, steel, and the lens they are seen through.
import * as T from 'three';
import { SEAMS, STITCHES } from './doll.js';
export const U = {
  uNodes: { value: null }, uCell: { value: .2 }, uOpen: { value: null }, uText: { value: null }, uCut: { value: new Float32Array(33) }, uSewn: { value: new Float32Array(23) },
  uBeatP: { value: new T.Vector3(0, 0, -9) }, uBeat: { value: 0 }, uTime: { value: 0 }, uFur: { value: .026 }, uHot: { value: -5 }, uAlive: { value: 0 }, uN3: { value: (() => { const n = 32, d = new Uint8Array(n ** 3); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 256; const t = new T.Data3DTexture(d, n, n, n); t.format = T.RedFormat; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; })() },
};
const HEAD = `
uniform sampler2D uNodes; uniform float uCell; uniform sampler2D uOpen; uniform vec3 uBeatP; uniform float uBeat;
in vec4 aN0; in vec4 aN1; in vec3 aUvw;
vec3 nd(float f){int i=int(f+.5);return texelFetch(uNodes,ivec2(i&63,i>>6),0).xyz;}
void deform(vec3 off,inout vec3 p,inout vec3 n){vec3 u=aUvw+off/uCell;
 vec3 a=nd(aN0.x),b=nd(aN0.y),c=nd(aN0.z),d=nd(aN0.w),e=nd(aN1.x),f=nd(aN1.y),g=nd(aN1.z),h=nd(aN1.w);
 vec3 ab=mix(a,b,u.x),cd=mix(c,d,u.x),ef=mix(e,f,u.x),gh=mix(g,h,u.x);vec3 lo=mix(ab,cd,u.y),hi=mix(ef,gh,u.y);p=mix(lo,hi,u.z);
 vec3 dz=hi-lo,dy=mix(cd-ab,gh-ef,u.z),dx=mix(mix(b-a,d-c,u.y),mix(f-e,h-g,u.y),u.z);
 n=normalize(cross(dy,dz)*n.x+cross(dz,dx)*n.y+cross(dx,dy)*n.z);}
float openAt(vec3 s){return s.z<-.5?0.:texture(uOpen,vec2((s.x*62.+1.)/64.,(floor(s.z+.5)+.5)/8.)).r*.2;}
`;
const NOISE = `
uniform highp sampler3D uN3;
float n3(vec3 p){return texture(uN3,p/32.).r;}
float fbm(vec3 p){return n3(p)*.55+n3(p*2.1)*.3+n3(p*4.3)*.15;}
`;
const SKIN_V = HEAD + `in vec3 aSeam; in float aShell; uniform float uFur; out vec3 vR; out vec3 vS; out float vSh; out float vOp; out vec3 vRn;`;
const SKIN_BODY = `vec3 rn=normal; vR=position; vS=aSeam; vRn=normal; float op=openAt(aSeam), ad=abs(aSeam.y); vOp=op;
 vec3 off=vec3(0.);
 off-=rn*.022*exp(-ad*ad/.0011)*(1.-smoothstep(0.,.02,op))*(aSeam.z>5.5?.6:1.);          // the seam puckers while it is closed
 if(op>.001){float q=smoothstep(op*1.25,op*.25,ad); off-=rn*.13*q*min(1.,op*12.); off+=rn*.04*exp(-pow((ad-op*1.45)/.075,2.))*min(1.,op*10.);}
 vec3 bd=position-uBeatP; off+=rn*uBeat*.075*exp(-dot(bd,bd)/.035);
 float sh=aShell; vSh=sh; float inner=op>.001?smoothstep(op*.9,op*1.15,ad):1.; off+=rn*sh*uFur*inner;
 vec3 dp=vec3(0.),dn=rn; deform(off,dp,dn);`;
const patchV = (sh, head, body) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + head).replace('void main() {', 'void main() {\n' + body).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = dn;').replace('#include <begin_vertex>', 'vec3 transformed = dp;'); };
const uni = (sh, ...k) => k.forEach(n => sh.uniforms[n] = U[n]);
const VK = ['uNodes', 'uCell', 'uOpen', 'uBeatP', 'uBeat', 'uFur'];

function depth(head, body, keys) { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); m.onBeforeCompile = sh => { uni(sh, ...keys); patchV(sh, head, body); }; m.customProgramCacheKey = () => 'd' + body.length; return m; }

export function skin(shell) {
  const m = shell ? new T.MeshLambertMaterial({ color: 0xffffff }) : new T.MeshStandardMaterial({ color: 0xffffff, roughness: .92, metalness: 0, envMapIntensity: .55 }); m.defines = { SHELL: shell ? 1 : 0 };
  m.onBeforeCompile = sh => {
    uni(sh, ...VK, 'uText', 'uSewn', 'uTime', 'uHot', 'uAlive', 'uN3'); patchV(sh, SKIN_V, SKIN_BODY);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + `
in vec3 vR; in vec3 vS; in float vSh; in float vOp; in vec3 vRn; uniform sampler2D uText; uniform float uSewn[23]; uniform float uTime; uniform float uHot; uniform float uAlive; float gCot=0.; float gThr=0.; float gH=0.;`)
      .replace('#include <color_fragment>', `
 float ad=abs(vS.y), wob=(n3(vR*34.)-.5)*.022, edge=vOp>.002?smoothstep(-.006,.006,ad+wob-vOp):1.;
#if SHELL
 if(edge<.5||vOp>.002&&ad<vOp*1.02) discard;
 float str=n3(vR*vec3(150.,150.,150.)+vSh*1.7), lon=n3(vR*22.); if(str*(.72+.5*lon)<.3+vSh*.52) discard;
#endif
 float dye=fbm(vR*2.6+3.), fine=n3(vR*62.), nap=n3(vR*vec3(140.,120.,140.));
 vec3 base=mix(vec3(.004,.070,.235),vec3(.010,.170,.42),dye); base*=.72+.38*fine+.18*nap; base=mix(base,base*vec3(.55,.5,.5),smoothstep(-2.2,-3.1,vR.y+dye*.7)*.75);
 base=mix(base,base*vec3(.9,1.35,1.25),smoothstep(.45,.75,fbm(vR*1.3+9.))*.6);
 base*=1.-.62*exp(-ad*ad/.0009)*(1.-smoothstep(.0,.02,vOp));
 // embroidered song titles
 vec2 tu=vec2((vR.x+2.06)/4.3,(vR.y+3.2)/5.2); vec4 tx=vRn.z>.12&&vR.z>-.1?textureLod(uText,tu,0.):vec4(0.); int ti=int(tx.g*23.+.5)-1;
 if(ti>=0){float sewn=smoothstep(tx.b-.012,tx.b+.012,uSewn[ti]*1.03-.015); float cv=tx.r;
#if SHELL
 cv=clamp(textureLod(uText,tu,3.2).r*2.6,0.,1.);
#endif
 float c=smoothstep(.38,.6,cv)*sewn; gThr=c; float st=vR.x*.92+vR.y*.4; gH=c*(.5+.5*sin(st*420.+n3(vR*40.)*2.));}
#if SHELL
 if(gThr>.3) discard; diffuseColor.rgb=base*(.62+vSh*.95);
#else
 diffuseColor.rgb=base; vec3 lining=mix(vec3(.30,.008,.012),vec3(.02,.0,.002),smoothstep(1.,.35,ad/max(vOp,.001)));
 float cot=fbm(vR*17.); vec3 fluff=vec3(.9,.86,.78)*(.35+.75*cot)*smoothstep(1.02,.55,ad/max(vOp,.001)); gCot=1.-edge; 
 diffuseColor.rgb=mix(mix(lining,fluff,smoothstep(.34,.5,cot)),diffuseColor.rgb,edge);
 float rim=vOp>.002?exp(-pow((ad+wob-vOp-.008)/.008,2.)):0.; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.34,.55),rim*.8);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.86,.68)*(.80+.20*gH)*(.82+.3*n3(vR*30.)),gThr);
#endif`)
      .replace('#include <normal_fragment_maps>', `
#if SHELL==0
 {float hh=(gThr>.3?gH*.0025+.02*gThr:n3(vR*62.)*.007+n3(vR*140.)*.004+fbm(vR*7.)*.02)+gCot*fbm(vR*17.)*.05; vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); float hx=dFdx(hh),hy=dFdy(hh); vec3 r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); vec3 gr=sign(dt)*(hx*r1+hy*r2); normal=normalize(abs(dt)*normal-gr*.9);}
#endif`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(.93,.42,gThr);`)
      .replace('#include <emissivemap_fragment>', `{float nv=saturate(dot(normal,normalize(vViewPosition))); totalEmissiveRadiance+=diffuseColor.rgb*pow(1.-nv,2.6)*.35*(1.-gCot);}`);
  }; m.customProgramCacheKey = () => 'skin' + shell; return m;
}
export const skinDepth = () => depth(SKIN_V, SKIN_BODY, VK);

const TH_V = HEAD + `in vec2 aSt; in vec2 aDir; in vec2 aUv2; uniform float uCut[33]; uniform float uTime; out float vId; out vec2 vU; out float vK;`;
const TH_BODY = `vec3 off=vec3(0.); vec3 rn=normal; vId=aSt.x; vU=aUv2; float ct=aSt.x>-.5?uCut[int(aSt.x+.5)]:0.; vK=ct;
 if(ct>0.){float a=1.-abs(aSt.y),s=aSt.y<0.?-1.:1.,r=fract(sin(aSt.x*12.9+s*4.1)*43758.5); float c=ct; off.xy+=aDir*s*a*.075*c; off.z+=a*a*.10*c*(.45+r); off.xy+=vec2(-aDir.y,aDir.x)*a*a*(r-.5)*.2*c;}
 vec3 bd=position-uBeatP; off+=vec3(0.,0.,1.)*uBeat*.07*exp(-dot(bd,bd)/.035);
 vec3 dp=vec3(0.),dn=rn; deform(off,dp,dn);`;
export function thread() {
  const m = new T.MeshStandardMaterial({ roughness: .5, metalness: 0, envMapIntensity: .8, side: T.DoubleSide });
  m.onBeforeCompile = sh => { uni(sh, 'uNodes', 'uCell', 'uOpen', 'uBeatP', 'uBeat', 'uCut', 'uTime', 'uHot'); patchV(sh, TH_V, TH_BODY);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nin float vId; in vec2 vU; in float vK; uniform float uHot;')
      .replace('#include <color_fragment>', `float tw=.5+.5*sin((vU.x*1.5+vU.y*2.)*6.283); vec3 c=vId>-.5&&vId<21.5?vec3(.78,.015,.02):vec3(.012,.012,.016); if(abs(vId-uHot)<.4) c=vec3(1.,.09,.05); diffuseColor.rgb=c*(.42+.75*tw);`)
      .replace('#include <emissivemap_fragment>', `if(vId>-.5&&vId<21.5) totalEmissiveRadiance+=diffuseColor.rgb*(abs(vId-uHot)<.4?.55:.1);`); }; return m;
}
export const threadDepth = () => depth(TH_V, TH_BODY, ['uNodes', 'uCell', 'uOpen', 'uBeatP', 'uBeat', 'uCut', 'uTime']);

export function geo(o, extra) { const g = new T.BufferGeometry(), a = (n, v, s) => g.setAttribute(n, new T.BufferAttribute(v, s)); a('position', o.pos, 3); a('normal', o.nor, 3); a('aN0', o.n0, 4); a('aN1', o.n1, 4); a('aUvw', o.uvw, 3); if (o.seam) a('aSeam', o.seam, 3); if (o.st) { a('aSt', o.st, 2); a('aDir', o.dir, 2); a('aUv2', o.uv, 2); } g.setIndex(new T.BufferAttribute(o.index, 1)); if (extra) extra(g); return g; }
export function shells(g, n) { const s = new T.InstancedBufferGeometry(); for (const k in g.attributes) s.setAttribute(k, g.attributes[k]); s.setIndex(g.index); s.instanceCount = n; s.setAttribute('aShell', new T.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (i + 1) / n), 1)); return s; }

export function cotton(sz = .06, tone = 0xf3eee2) {
  const m = new T.MeshStandardMaterial({ color: tone, roughness: 1, metalness: 0, envMapIntensity: .9 });
  m.onBeforeCompile = sh => { uni(sh, 'uN3'); sh.uniforms.uSz = { value: sz }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nout vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position*3.+vec3(float(gl_InstanceID)*1.7);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nin vec3 vP; uniform float uSz;' + NOISE)
      .replace('#include <normal_fragment_maps>', `{float hh=(fbm(vP*.9)*.09+n3(vP*3.)*.012)*uSz; vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); vec3 r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2)*.7);} float nv0=abs(dot(normalize(vNormal),normalize(vViewPosition))); if(nv0<.5*n3(vP*2.6)+.16*n3(vP*6.5)) discard;`)
      .replace('#include <emissivemap_fragment>', `float nv=saturate(dot(normal,normalize(vViewPosition))); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.05,.045,.04)*(.4+pow(1.-nv,2.));`); }; return m;
}
export function tuftGeo(det = 3) { const g = new T.IcosahedronGeometry(1, det), p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(), b = Math.sin(n.x * 5 + 1) * Math.sin(n.y * 6 + 2) * Math.sin(n.z * 5) + .5 * Math.sin(n.x * 11) * Math.sin(n.y * 10 + n.z * 9); v.copy(n).multiplyScalar(.82 + .3 * b); p.setXYZ(i, v.x, v.y, v.z); } const s = mergeSmooth(g); return s; }
function mergeSmooth(g) { // average normals of shared points
  const p = g.attributes.position, m = new Map(), k = i => p.getX(i).toFixed(4) + p.getY(i).toFixed(4) + p.getZ(i).toFixed(4); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const q = k(i), a = m.get(q) || new T.Vector3(); a.x += n.getX(i); a.y += n.getY(i); a.z += n.getZ(i); m.set(q, a); } for (let i = 0; i < p.count; i++) { const a = m.get(k(i)), l = a.length() || 1; n.setXYZ(i, a.x / l, a.y / l, a.z / l); } g.deleteAttribute('uv'); return g; }

export function steel() {
  const m = new T.MeshStandardMaterial({ color: 0x50575c, metalness: .95, roughness: .4, envMapIntensity: 1.1 });
  m.onBeforeCompile = sh => { uni(sh, 'uN3'); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nout vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nin vec3 vW;' + NOISE).replace('#include <roughnessmap_fragment>', `float br=n3(vec3(vW.x*3.,vW.y*260.,1.))*.5+n3(vec3(vW.x*1.2,vW.y*620.,7.))*.5, sm=fbm(vW*1.7+4.); float roughnessFactor=.27+.2*br+.22*smoothstep(.4,.7,sm);`).replace('#include <color_fragment>', `diffuseColor.rgb*=.8+.25*n3(vec3(vW.x*2.,vW.y*180.,3.)); diffuseColor.rgb*=.75+.4*fbm(vW*.9);`); }; return m;
}

// words are drawn once as a map: red = where thread goes, green = which song, blue = how far along the word
export function titles(songs, place, size) {
  const c = document.createElement('canvas'); c.width = Math.round(size * 4.3 / 5.2); c.height = size; const g = c.getContext('2d'), S = size / 5.2; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'middle';
  STITCHES.forEach(s => { if (s.id > 21) return; const q = place(s), t = songs[s.id]; g.save(); g.translate((q.x + 2.06) * S, (2 - q.y) * S); g.rotate(-q.a); const f = 100; g.font = f + 'px Marker'; const w = g.measureText(t).width, k = Math.min(q.w * S / w, q.h * S / (f * .78)); g.scale(k, k); const W = w / 2 + 8, H = f * .62, gr = g.createLinearGradient(-W, 0, W, 0); const G = Math.round((s.id + 1) / 23 * 255); gr.addColorStop(0, `rgb(0,${G},0)`); gr.addColorStop(1, `rgb(0,${G},255)`); g.fillStyle = gr; g.fillRect(-W, -H, W * 2, H * 2); g.globalCompositeOperation = 'lighter'; g.fillStyle = g.strokeStyle = '#f00'; g.lineWidth = 3; g.fillText(t, 0, 4); g.strokeText(t, 0, 4); g.restore(); });
  const x = new T.CanvasTexture(c); x.colorSpace = T.NoColorSpace; x.generateMipmaps = true; x.minFilter = T.LinearMipmapLinearFilter; return x;
}

// ---- the lens: depth of field, glow, grain, tone
export class Lens {
  constructor(r, good) {
    this.r = r; this.good = good; const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    this.a = new T.WebGLRenderTarget(4, 4, { ...o, samples: 2 }); this.a.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); this.b = [0, 1, 2].map(() => [new T.WebGLRenderTarget(4, 4, o), new T.WebGLRenderTarget(4, 4, o)]);
    this.scene = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const V = 'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', M = (f, u) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: V, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    this.blur = M(`in vec2 v;out vec4 o;uniform sampler2D t;uniform vec2 d;uniform float th;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-5;i<=5;i++){float k=exp(-float(i*i)/9.);vec3 s=min(texture(t,v+d*float(i)).rgb,vec3(12.));s=max(s-th,0.);c+=s*k;w+=k;}o=vec4(c/w,1.);}`, { t: { value: null }, d: { value: new T.Vector2() }, th: { value: 0 } });
    this.u = { t: { value: this.a.texture }, z: { value: this.a.depthTexture }, b0: { value: this.b[0][0].texture }, b1: { value: this.b[1][0].texture }, b2: { value: this.b[2][0].texture }, res: { value: new T.Vector2() }, foc: { value: 5 }, ap: { value: 0 }, nf: { value: new T.Vector2(.05, 60) }, time: { value: 0 }, dark: { value: 0 }, flash: { value: 0 }, tint: { value: new T.Vector3(1, 1, 1) }, vig: { value: 1 }, asp: { value: 1 } };
    this.mix = M(`in vec2 v;out vec4 o;uniform sampler2D t,z,b0,b1,b2;uniform vec2 res,nf;uniform float foc,ap,time,dark,flash,vig,asp;uniform vec3 tint;
float lz(vec2 u){float d=texture(z,u).r;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
float coc(vec2 u){float d=lz(u);return clamp(ap*(d-foc)/d,-1.,1.);}
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 c=texture(t,v).rgb;
${good ? `if(ap>.001){float c0=coc(v),r0=abs(c0);vec3 a=min(c,vec3(9.));float w=1.;float rot=hh(gl_FragCoord.xy)*6.283;float R=.021;for(int i=0;i<22;i++){float f=sqrt((float(i)+.5)/22.),an=float(i)*2.39996+rot*.35;vec2 q=v+vec2(cos(an),sin(an)*asp)*f*R;float cq=coc(q),r=abs(cq);r=cq>c0?min(r,r0*1.6):r;float k=smoothstep(f-.12,f+.12,r);a+=min(texture(t,q).rgb,vec3(9.))*k;w+=k;}c=a/w;}` : ''}
c+=texture(b0,v).rgb*.10+texture(b1,v).rgb*.13+texture(b2,v).rgb*.16; c*=tint*(1.-dark); vec2 e=(v-.5)*vec2(min(1.,1./asp*1.),1.); float vg=smoothstep(.95,.22,length(v-.5)*1.15); c*=mix(1.,vg,.8*vig); c=c*(1.+flash*6.)+flash*flash*.7;
c=aces(c*1.05); c=pow(c,vec3(1./2.2)); float g=hh(gl_FragCoord.xy+fract(time)*vec2(311.,173.))-.5; c+=g*.032*(1.-.5*dot(c,vec3(.33))); o=vec4(c,1.);}`, this.u);
  }
  size(w, h) { this.a.setSize(w, h); this.u.res.value.set(w, h); this.u.asp.value = w / h; this.b.forEach((p, i) => p.forEach(t => t.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))))); }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  draw(scene, cam) {
    const r = this.r; r.setRenderTarget(this.a); r.render(scene, cam); let src = this.a.texture; this.b.forEach((p, i) => { const w = p[0].width, h = p[0].height, B = this.blur.uniforms; B.t.value = src; B.th.value = i ? 0 : .85; B.d.value.set(1.2 / w, 0); this.pass(this.blur, p[1]); B.t.value = p[1].texture; B.th.value = 0; B.d.value.set(0, 1.2 / h); this.pass(this.blur, p[0]); src = p[0].texture; });
    this.u.nf.value.set(cam.near, cam.far); this.pass(this.mix, null);
  }
}

// a dark room with a surgical lamp and two strips, for the steel to reflect
export function room(r) {
  const s = new T.Scene(), p = new T.PMREMGenerator(r), box = (x, y, z, w, h, d, c, i) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); }; s.background = new T.Color(.012, .015, .02);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, m = new T.Mesh(new T.CircleGeometry(.62, 24), new T.MeshBasicMaterial({ color: new T.Color(1, .93, .82).multiplyScalar(16), side: T.DoubleSide })); m.position.set(1.6 + Math.cos(a) * 1.5, 1.5 + Math.sin(a) * 1.5, 9); s.add(m); }
  box(-9, 2, 4, .3, 7, .8, '#7fb2ff', 3.2); box(9, -3, 3, .3, 5, .6, '#9fc0e8', 1.6); box(0, 11, 5, 8, .3, .6, '#bcd4ff', 1.6); const t = p.fromScene(s, .02).texture; p.dispose(); return t;
}
