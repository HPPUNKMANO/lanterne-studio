// Cœur du rendu. Chaque image est l'accumulation de N sous-images décalées (sous-pixel, obturateur, lentille,
// lumière) : anticrénelage, flou de mouvement, profondeur de champ et pénombres viennent tous de là.
import * as THREE from 'three';
import { passe, Atelier } from './textures.js';
import { halton } from './outils.js';

const S = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const shader = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({
  vertexShader: S, fragmentShader: 'varying vec2 vUv;' + fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...extra });

export class Moteur {
  constructor({ largeur, hauteur, sousImages }) {
    this.L = largeur; this.H = hauteur; this.sousImages = sousImages;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(16, 16, false);
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.autoClear = true;
    this.gl = r.getContext();
    const hdr = (l, h, depthBuffer = false) => new THREE.WebGLRenderTarget(l, h, { type: THREE.HalfFloatType, depthBuffer });
    this.brut = hdr(largeur, hauteur, true);
    this.somme = hdr(largeur, hauteur);
    this.halos = []; let l = largeur, h = hauteur;
    for (let i = 0; i < 7; i++) { l = Math.max(2, l >> 1); h = Math.max(2, h >> 1); this.halos.push(hdr(l, h)); }
    const ldr = () => new THREE.WebGLRenderTarget(largeur, hauteur, { depthBuffer: false });
    this.planA = ldr(); this.planB = ldr(); this.finale = ldr();
    this.petit = new THREE.WebGLRenderTarget(largeur > hauteur ? 64 : 36, largeur > hauteur ? 36 : 64, { depthBuffer: false }); this.petitTampon = new Uint8Array(this.petit.width * this.petit.height * 4);    this.atelier = new Atelier(r);
    this.tampon = new Uint8Array(largeur * hauteur * 4);

    this.mAjoute = shader('uniform sampler2D a; uniform float k; void main(){ gl_FragColor=vec4(min(texture2D(a,vUv).rgb,vec3(60.))*k,1.); }',
      { a: { value: null }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.mDescend = shader(`uniform sampler2D a; uniform vec2 px; uniform float seuil; void main(){ vec3 s=vec3(0.); float w=0.;
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float k=(x==0?2.:1.)*(y==0?2.:1.); vec3 c=texture2D(a,vUv+vec2(x,y)*px).rgb;
        if(seuil>=0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(seuil*.6,seuil*1.6,l); k/=1.+l*.3; } s+=c*k; w+=k; }
      gl_FragColor=vec4(s/w,1.); }`, { a: { value: null }, px: { value: new THREE.Vector2() }, seuil: { value: -1 } });
    this.mMonte = shader(`uniform sampler2D a; uniform vec2 px; uniform float k; void main(){ vec3 s=vec3(0.);
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture2D(a,vUv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);
      gl_FragColor=vec4(s/16.*k,1.); }`, { a: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.mDeveloppe = shader(`uniform sampler2D a,b; uniform float halo,expo,vignette,grain,image,film,satur,contraste; uniform vec3 ombres,lumieres; uniform vec2 dim;
      vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 p=v*(v+.0245786)-.000090537, q=v*(.983729*v+.432951)+.238081;
        return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(p/q),0.,1.); }
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec3 c=texture2D(a,vUv).rgb+texture2D(b,vUv).rgb*halo; c*=expo;
        vec2 d=(vUv-.5)*vec2(min(dim.x/dim.y,1.),min(dim.y/dim.x,1.))*1.6; c*=mix(1.,1./pow(1.+dot(d,d),2.),vignette);
        c=mix(clamp(c,0.,1.),aces(c*1.5),film);
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
        float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,satur); c=mix(c,c*c*(3.-2.*c),contraste);
        c+=ombres*(1.-l)*(1.-l)+lumieres*l*l;
        vec2 g=gl_FragCoord.xy+vec2(mod(image,61.)*37.,mod(image,53.)*71.); c+=(h(g)+h(g+19.7)-1.)*grain;
        gl_FragColor=vec4(c,1.); }`,
      { a: { value: null }, b: { value: null }, halo: { value: 0 }, expo: { value: 1 }, vignette: { value: 0 }, grain: { value: 0 }, image: { value: 0 }, film: { value: 1 },
        satur: { value: 1 }, contraste: { value: 0 }, ombres: { value: new THREE.Color(0) }, lumieres: { value: new THREE.Color(0) }, dim: { value: new THREE.Vector2(largeur, hauteur) } });
    this.mAssemble = shader(`uniform sampler2D a,b,texte; uniform float k; uniform int genre; uniform vec2 dim;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 A=texture2D(a,vUv).rgb; vec3 c=A; vec2 p=vUv*vec2(dim.x/dim.y,1.);
        if(k>0.){ float m=k; vec2 uv=vUv;
          if(genre==1){ mat2 r=mat2(.8,.6,-.6,.8); vec2 q=p+.05*vec2(n(p*9.),n(p*9.+7.)); float f=n(r*q*4.)*.42+n(r*r*q*11.+3.)*.28+n(r*r*r*q*29.+5.)*.18+n(q*71.)*.12; f=f*.55+vUv.y*.45; float s=k*1.3-.15; m=smoothstep(f-.035,f+.035,s); float b=smoothstep(.0,.10,s-f)*0.+exp(-abs(s-f)*26.); uv+=(vec2(n(p*23.),n(p*23.+4.))-.5)*.02*b; }
          if(genre==2){ float l=k*1.35-.16+.035*sin(p.x*17.+k*9.)+.06*(n(p*vec2(6.,3.)+k*2.)-.5); m=1.-smoothstep(l-.012,l+.012,vUv.y); float e=exp(-abs(vUv.y-l)*30.); uv.y+=e*.05; uv.x+=e*.02*sin(p.y*60.); }
          c=mix(texture2D(a,uv).rgb,texture2D(b,uv).rgb,m);
          if(genre==2){ float l=k*1.35-.16+.035*sin(p.x*17.+k*9.)+.06*(n(p*vec2(6.,3.)+k*2.)-.5); c+=vec3(.55,.8,.85)*exp(-abs(vUv.y-l)*130.)*.8; } }
        vec4 t=texture2D(texte,vUv); gl_FragColor=vec4(c*(1.-t.a)+t.rgb,1.); }`,
      { a: { value: null }, b: { value: null }, texte: { value: null }, k: { value: 0 }, genre: { value: 0 }, dim: { value: new THREE.Vector2(largeur, hauteur) } });
  }

  studio() { // éclairage d'ambiance neutre pour les vignettes et les scènes sans ciel
    if (this._studio) return this._studio;
    const s = new THREE.Scene();
    const boite = (c, k, p, t) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...t), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(...p); s.add(m); };
    s.background = new THREE.Color('#59606c').multiplyScalar(.6);
    boite('#fff1dc', 9, [-6, 5, 3], [3, 4, 3]); boite('#9cc4ff', 4, [7, 1, 2], [1, 6, 5]); boite('#ffffff', 3, [0, 8, -2], [6, .2, 6]);
    return this._studio = this.environnement(s);
  }
  environnement(scene) { const p = new THREE.PMREMGenerator(this.renderer), t = p.fromScene(scene, .02).texture; p.dispose(); return t; }

  // Rend un plan dans "cible". t : temps local du plan en secondes.
  rendrePlan(plan, t, ips, image, cible) {
    const R = { sousImages: 8, obturateur: .5, ouverture: 0, exposition: 1, halo: .6, seuil: 1, vignette: .5, grain: .03, film: 1, saturation: 1, contraste: 0, ombres: [0, 0, 0], lumieres: [0, 0, 0], protegeBlanc: .22, ...plan.reglages };
    const n = this.sousImages ?? R.sousImages, r = this.renderer;
    r.setRenderTarget(this.somme); r.setClearColor(0, 1); r.clear(); r.setRenderTarget(null);
    for (let i = 0; i < n; i++) {
      const u = halton(i + 1, 2), v = halton(i + 1, 3), a = 2 * Math.PI * halton(i + 1, 5), q = Math.sqrt((i + .5) / n);
      plan.maj(t + ((i + .5) / n - .5) * R.obturateur / ips);
      const cam = plan.camera;
      cam.setViewOffset(this.L, this.H, u - .5, v - .5, this.L, this.H);
      cam.updateMatrixWorld();
      if (R.ouverture > 0 && cam.isPerspectiveCamera) { // la caméra tourne autour du point net
        const cible3 = plan.pointNet ? plan.pointNet(t) : cam.userData.cible, e = cam.matrixWorld.elements;
        const d = new THREE.Vector3().subVectors(cible3, cam.position).dot(new THREE.Vector3(-e[8], -e[9], -e[10]));
        const dx = Math.cos(a) * q * R.ouverture, dy = Math.sin(a) * q * R.ouverture;
        cam.position.addScaledVector(new THREE.Vector3(e[0], e[1], e[2]), dx).addScaledVector(new THREE.Vector3(e[4], e[5], e[6]), dy);
        cam.updateMatrixWorld();
        const P = cam.projectionMatrix.elements; P[8] -= dx / d * P[0]; P[9] -= dy / d * P[5];
        cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      }
      plan.avantRendu?.(r, { angle: a, rayon: q });
      r.setRenderTarget(this.brut); r.render(plan.scene, cam);
      this.mAjoute.uniforms.a.value = this.brut.texture; this.mAjoute.uniforms.k.value = 1 / n;
      r.autoClear = false; passe(r, this.mAjoute, this.somme); r.autoClear = true;
      this.gl.flush();
    }
    this.halo(R.seuil);
    const U = this.mDeveloppe.uniforms;
    U.a.value = this.somme.texture; U.b.value = this.halos[0].texture; U.halo.value = R.halo / this.halos.length; U.expo.value = R.exposition;
    U.vignette.value = R.vignette; U.grain.value = R.grain; U.image.value = image; U.film.value = R.film; U.satur.value = R.saturation; U.contraste.value = R.contraste;
    U.ombres.value.setRGB(...R.ombres); U.lumieres.value.setRGB(...R.lumieres);
    if (R.protegeBlanc && R.film > .5) U.expo.value *= this.freinBlanc(R.protegeBlanc);
    passe(r, this.mDeveloppe, cible);
  }
  // Image presque blanche : baisse l'exposition juste assez pour que la part brûlée reste sous "part". Ne dépend que de l'image en cours.
  freinBlanc(part) {
    const r = this.renderer, U = this.mDeveloppe.uniforms, e0 = U.expo.value, n = this.petit.width * this.petit.height, p = this.petitTampon;
    const brulee = k => { U.expo.value = e0 * k; passe(r, this.mDeveloppe, this.petit); r.readRenderTargetPixels(this.petit, 0, 0, this.petit.width, this.petit.height, p); let s = 0; for (let i = 0; i < n * 4; i += 4) { const l = (.2126 * p[i] + .7152 * p[i + 1] + .0722 * p[i + 2]) / 255; s += Math.min(1, Math.max(0, (l - .80) / .14)); } return s / n; };
    let k = 1; if (brulee(1) > part) { let a = .12, b = 1; for (let i = 0; i < 7; i++) { k = (a + b) / 2; brulee(k) > part ? b = k : a = k; } k = a; }
    U.expo.value = e0; return k;
  }
  halo(seuil) {
    const r = this.renderer, D = this.mDescend.uniforms, M = this.mMonte.uniforms; let src = this.somme;
    this.halos.forEach((c, i) => { D.a.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.seuil.value = i ? -1 : seuil; passe(r, this.mDescend, c); src = c; });
    r.autoClear = false;
    for (let i = this.halos.length - 1; i > 0; i--) { const s = this.halos[i]; M.a.value = s.texture; M.px.value.set(1 / s.width, 1 / s.height); passe(r, this.mMonte, this.halos[i - 1]); }
    r.autoClear = true;
  }
  assembler(b, k, genre, texte) {
    const U = this.mAssemble.uniforms; U.a.value = this.planA.texture; U.b.value = (b ? this.planB : this.planA).texture;
    U.k.value = b ? k : 0; U.genre.value = { fondu: 0, encre: 1, plongee: 2 }[genre] ?? 0; U.texte.value = texte;
    passe(this.renderer, this.mAssemble, this.finale);
    this.renderer.readRenderTargetPixels(this.finale, 0, 0, this.L, this.H, this.tampon);
    return this.tampon;
  }
  // Rendu simple et isolé, renvoyé en PNG (vignettes du catalogue).
  async capture(scene, cam, l, h) {
    const cible = new THREE.WebGLRenderTarget(l, h, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    const r = this.renderer; r.setRenderTarget(cible); r.setClearColor(0, 1); r.render(scene, cam); r.setRenderTarget(null);
    const px = new Uint8Array(l * h * 4); r.readRenderTargetPixels(cible, 0, 0, l, h, px); cible.dispose();
    const c = new OffscreenCanvas(l, h), im = new ImageData(l, h);
    for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * l * 4, (h - y) * l * 4), y * l * 4);
    for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
    c.getContext('2d').putImageData(im, 0, 0);
    return c.convertToBlob({ type: 'image/png' });
  }
}
