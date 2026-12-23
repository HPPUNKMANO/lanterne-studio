// Plans 2D : des calques dessinés au trait (Canvas 2D), posés comme du papier découpé avec grain et ombre portée.
// Repère : pixels, centre de l'image = (0,0), y vers le haut.
import * as THREE from 'three';

export class Scene2D {
  constructor(L, H, papier) {
    this.L = L; this.H = H; this.scene = new THREE.Scene(); this.papier = papier; this.ordre = 0;
    this.camera = new THREE.OrthographicCamera(-L / 2, L / 2, H / 2, -H / 2, -100, 100);
  }
  // dessin(contexte, largeur, hauteur) peint le calque ; l'origine du dessin est en haut à gauche.
  calque(l, h, dessin, { ombre = 26, force = .5, grain = 1 } = {}) {
    const c = new OffscreenCanvas(l, h), x = c.getContext('2d'); dessin(x, l, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const g = new THREE.Group(), geo = new THREE.PlaneGeometry(l, h), commun = { depthTest: false, depthWrite: false, transparent: true };
    const sommet = 'varying vec2 vUv; varying vec2 vP; void main(){ vUv=uv; vec4 q=modelMatrix*vec4(position,1.); vP=position.xy; gl_Position=projectionMatrix*viewMatrix*q; }';
    if (ombre) {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...commun, uniforms: { t: { value: t }, k: { value: force } }, vertexShader: sommet,
        fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform float k; void main(){ float a=0.; vec2 e=.6*${ombre.toFixed(1)}/vec2(${l}.,${h}.);
          for(int i=0;i<12;i++){ float r=sqrt((float(i)+.5)/12.),w=float(i)*2.4; a+=textureLod(t,vUv+vec2(cos(w),sin(w))*r*e,2.5).a; }
          gl_FragColor=vec4(.01,.01,.05,a/12.*k); }` }));
      m.position.set(ombre * .35, -ombre * .7, 0); m.renderOrder = this.ordre++; g.add(m);
    }
    const mat = new THREE.ShaderMaterial({ ...commun, vertexShader: sommet,
      uniforms: { t: { value: t }, p: { value: this.papier.couleur }, n: { value: this.papier.normale }, o: { value: 1 }, g: { value: grain }, lueur: { value: new THREE.Color(0) } },
      fragmentShader: `varying vec2 vUv, vP; uniform sampler2D t,p,n; uniform float o,g; uniform vec3 lueur; void main(){ vec4 c=texture2D(t,vUv); if(c.a<.003) discard;
        vec2 q=vP/620.; vec3 f=texture2D(p,q).rgb; vec3 m=texture2D(n,q).xyz*2.-1.;
        float ep=c.a-textureLod(t,vUv+vec2(-3.,3.)/vec2(${l}.,${h}.),1.).a; // tranche éclairée du papier
        vec3 col=c.rgb/max(c.a,.01)*mix(vec3(1.),f*1.12*(1.+.55*dot(m.xy,vec2(-.7,.7))),g)+max(ep,0.)*.22*c.a; gl_FragColor=vec4(col+lueur,c.a*o); }` });
    const m = new THREE.Mesh(geo, mat); m.renderOrder = this.ordre++; g.add(m);
    g.userData.mat = mat; this.scene.add(g);
    return g;
  }
  // Calque lumineux (additif) décrit par un shader : p = coordonnées -1..1 dans le rectangle.
  lumiere(l, h, corps, uniforms = {}) {
    const decl = Object.keys(uniforms).map(k => `uniform float ${k};`).join('');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vUv; ${decl} void main(){ vec2 p=vUv*2.-1.; vec3 c=vec3(0.); ${corps} gl_FragColor=vec4(c,1.); }` }));
    m.renderOrder = this.ordre++; this.scene.add(m); return m;
  }
}
