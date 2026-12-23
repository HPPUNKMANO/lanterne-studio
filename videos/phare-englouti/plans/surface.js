// Crépuscule : la lanterne dépasse encore, la mer monte. Ciel par diffusion atmosphérique, mer à réflexion planaire.
import * as THREE from 'three';
import { creerAmbiance, matiereLibre } from 'lanterne/matieres.js';
import { trajet, mix, doux } from 'lanterne/outils.js';
import { creerPhare } from './phare3d.js';

const CIEL = `
vec2 sph(vec3 o, vec3 d, float r){ float b=dot(o,d), c=dot(o,o)-r*r, h=b*b-c; if(h<0.) return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h); }
vec3 ciel(vec3 d, vec3 s){ d.y=max(d.y,.004); d=normalize(d); const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6)*1.15; const float bM=11e-6; vec3 o=vec3(0.,6360100.,0.); float L=sph(o,d,6420e3).y/14.; vec3 R=vec3(0.),Mi=vec3(0.); float hr=0.,hm=0.;
  for(int i=0;i<14;i++){ vec3 p=o+d*(float(i)+.5)*L; float h=length(p)-6360e3, r=exp(-h/8000.)*L, m=exp(-h/1200.)*L; hr+=r; hm+=m; float l=sph(p,s,6420e3).y/6., a=0.,b=0.; for(int j=0;j<6;j++){ float k=length(p+s*(float(j)+.5)*l)-6360e3; a+=exp(-k/8000.)*l; b+=exp(-k/1200.)*l; }
    vec3 t=exp(-(bR*(hr+a)+bM*1.1*(hm+b)+vec3(.65,1.88,.085)*1.9e-6*(hr+a))); R+=t*r; Mi+=t*m; }
  float mu=dot(d,s), g=.8; vec3 c=20.*(R*bR*.0597*(1.+mu*mu)+Mi*bM*.119*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5)));
  return c+vec3(1.,.42,.14)*14.*smoothstep(.99955,.99985,mu); }`;

export async function creer(ctx) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, ctx.L / ctx.H, .05, 2500);
  const [nuages, ecume] = await Promise.all([ctx.texture('nuages-voiles'), ctx.texture('ecume-dentelle')]);
  const amb = creerAmbiance({ densite: .0009, absorbe: [.0009, .0009, .0009], bas: '#3a2b3c', haut: '#4b5d8c', halo: '#c0562a', soleil: [-.36, .062, -1] });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 64, 40), matiereLibre(amb, { side: THREE.BackSide, depthWrite: false, uniforms: { nu: { value: nuages.couleur } }, entete: 'uniform sampler2D nu;' + CIEL,
    fragment: `vec3 d=normalize(vMonde-cameraPosition); vec3 c=ciel(d,uSoleil); if(d.y>0.){ vec2 q=d.xz/(d.y+.10)*.17; float mu=max(dot(d,uSoleil),0.);
      for(int i=0;i<2;i++){ vec2 u=q*(i==0?1.:1.9)*vec2(.55,1.)+vec2(uT*(i==0?.0016:.0026)+float(i)*.37,.2); vec4 n=texture2D(nu,u); vec3 k=mix(vec3(.13,.10,.20),vec3(1.,.44,.27),clamp(n.r*1.15-.2+.3*pow(mu,3.),0.,1.))*(.30+1.5*pow(mu,5.)); c=mix(c,k,n.a*smoothstep(.0,.10,d.y)*(i==0?.85:.5)*(1.-.5*smoothstep(.25,.8,d.y))); } }
      gl_FragColor=vec4(c,1.);` }));
  dome.frustumCulled = false; scene.add(dome);
  { const s = new THREE.Scene(); s.add(dome.clone()); scene.environment = ctx.moteur.environnement(s); scene.environmentIntensity = 2.6; }
  const sol = new THREE.DirectionalLight('#ff9a5c', 3.2), dir = new THREE.Vector3(-.85, .3, .22).normalize();
  sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0005; sol.shadow.normalBias = .02; Object.assign(sol.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 40 }); scene.add(sol, sol.target); sol.target.position.set(0, 1, 0);

  const phare = await creerPhare(ctx, amb, { lentille: '#ffc46a', forceLentille: 9 });
  phare.groupe.rotation.z = -.105; scene.add(phare.groupe);
  const lampe = new THREE.PointLight('#ffb45a', 14, 14, 1.8); scene.add(lampe);

  // Mer : grille resserrée près de la caméra, houle en géométrie, reflet rendu depuis la caméra miroir.
  const reflet = new THREE.WebGLRenderTarget(Math.round(ctx.L * .6), Math.round(ctx.H * .6), { type: THREE.HalfFloatType, samples: 0 });
  const miroir = new THREE.PerspectiveCamera(), uP = { value: new THREE.Matrix4() };
  const HOULE = `float houle(vec2 p, float t){ return .085*sin(p.x*.55+p.y*.8+t*1.2)+.06*sin(-p.x*.9+p.y*1.15+t*1.5+1.)+.03*sin(p.x*2.1+p.y*1.3+t*2.2)+.018*sin(-p.x*2.6+p.y*3.1+t*2.7+2.); }`;
  const geo = new THREE.PlaneGeometry(2, 2, 300, 300); geo.rotateX(-Math.PI / 2); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) for (const k of ['X', 'Z']) { const v = p['get' + k](i); p['set' + k](i, Math.sign(v) * (9 * Math.abs(v) + 1300 * Math.abs(v) ** 5)); } }
  const mer = new THREE.Mesh(geo, matiereLibre(amb, { uniforms: { rf: { value: reflet.texture }, uP, ec: { value: ecume.couleur }, axe: { value: new THREE.Vector2() }, lampe: { value: new THREE.Vector3() } },
    enteteSommet: 'uniform mat4 uP; varying vec4 vP;' + HOULE, sommet: 'transformed.y+=houle(position.xz,uT)*exp(-length(position.xz)*.012);', entete: 'uniform sampler2D rf,ec; uniform mat4 uP; uniform vec2 axe; uniform vec3 lampe;' + CIEL + `
      vec2 hh(vec2 i){ return fract(sin(vec2(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3))))*43758.5453)*6.2831; }
      vec2 pente(vec2 p, float t){ vec2 g=vec2(.085*cos(p.x*.55+p.y*.8+t*1.2)*vec2(.55,.8)+.06*cos(-p.x*.9+p.y*1.15+t*1.5+1.)*vec2(-.9,1.15)+.03*cos(p.x*2.1+p.y*1.3+t*2.2)*vec2(2.1,1.3)+.018*cos(-p.x*2.6+p.y*3.1+t*2.7+2.)*vec2(-2.6,3.1));
        float a=.021,f=3.1,an=.4; float px=length(fwidth(p)); vec2 w=p+.30*sin(p.yx*1.13+t*.3)+.11*sin(p.yx*3.7-t*.5+1.); for(int i=0;i<13;i++){ vec2 d=vec2(cos(an),sin(an)); float k=smoothstep(1.6,.3,px*f); g+=a*f*k*d*cos(dot(d,w)*f+t*sqrt(f*9.8)*.55+float(i)*1.9); an+=2.3999; f*=1.27; a*=.765; w+=.02*sin(w.yx*f*.6); } return g; }`,
    fragment: `vec2 p=vMonde.xz; vec2 g=pente(p,uT); vec3 V=cameraPosition-vMonde; float D=length(V); V/=D; vec3 N=normalize(vec3(-g.x,1.,-g.y)); if(dot(N,V)<.02) N=normalize(N+V*(.03-dot(N,V)));
      vec4 s=uP*vec4(vMonde.x,0.,vMonde.z,1.); vec2 uv=s.xy/s.w+N.xz*vec2(.16,.30)/(1.+D*.012); vec3 R=texture2D(rf,clamp(uv,.002,.998)).rgb;
      float F=.02+.98*pow(1.-max(dot(N,V),0.),5.); F=mix(F,F*.75,smoothstep(20.,200.,D)); vec3 eau=vec3(.004,.022,.034)+vec3(.02,.075,.075)*pow(max(0.,1.-abs(dot(N,V))),2.)*max(0.,houle2(p));
      vec3 c=mix(eau,R,F); vec3 rf2=reflect(-V,N); c+=vec3(1.,.50,.22)*9.*pow(max(dot(rf2,uSoleil),0.),900.)+vec3(1.,.48,.2)*.5*pow(max(dot(rf2,uSoleil),0.),60.);
      vec3 l=lampe-vMonde; float dl=dot(l,l); c+=vec3(1.,.6,.25)*2.5*pow(max(dot(rf2,normalize(l)),0.),60.)/(1.+dl*.12);
      float r=length(p-axe); vec4 e=texture2D(ec,p*.32+g*.12+vec2(uT*.02,0.)), e2=texture2D(ec,p*.09-uT*.006); float an=exp(-max(r-1.05,0.)*1.7)*1.35+e2.a*.25*smoothstep(22.,4.,r); float mo=smoothstep(.42,.85,e.a*.7+an*.75)*smoothstep(0.,.25,an);
      c=mix(c,e.rgb*(ciel(vec3(.1,.5,.2),uSoleil)*1.7+vec3(.26,.15,.12)+vec3(1.,.55,.25)*.5/(1.+dl*.4)),mo*.85);
      vec3 hz=ciel(normalize(vec3(-V.x,.012,-V.z)),uSoleil); c=mix(hz*.9,c,exp(-D*.0028)); gl_FragColor=vec4(c,1.);`.replace('max(0.,houle2(p))', '(.5+4.*max(0.,vMonde.y))') }));
  mer.frustumCulled = false; scene.add(mer);
  const coupe = new THREE.Plane(new THREE.Vector3(0, 1, 0), .06), e = new THREE.Vector3();
  const chemin = trajet([[0, [-1.9, 1.75, 10.8], [.25, 1.75, 0], 44], [2, [-1.1, 1.35, 8.6], [.15, 1.35, 0], 42], [3.9, [-.45, .30, 6.6], [.05, .75, 0], 42]], .035);
  return {
    scene, camera,
    maj(t) {
      amb.uT.value = t + 5; chemin(camera, t); camera.rotateZ(.012 * Math.sin(t * 1.2));
      const y = mix(-13.55, -15.7, doux(.3, 3.9, t)) + .05 * Math.sin(t * 1.4); phare.groupe.position.set(-1.45, y, 0); phare.groupe.updateMatrixWorld(true);
      e.set(0, 15.2, 0).applyMatrix4(phare.groupe.matrixWorld); lampe.position.copy(e); mer.material.uniforms.lampe.value.copy(e);
      mer.material.uniforms.axe.value.set(-1.45 + Math.sin(.105) * -y, 0);
      const bat = 1 - .55 * Math.max(0, Math.sin(t * 9) * Math.sin(t * 23)) * doux(1.8, 3.4, t); phare.uForce.value = 9 * bat; lampe.intensity = 14 * bat;
    },
    avantRendu(r, { angle, rayon }) {
      sol.position.copy(sol.target.position).addScaledVector(dir, 20).add(e.set(Math.cos(angle) * rayon * .35, Math.sin(angle) * rayon * .35, 0));
      const p = camera.position, d = new THREE.Vector3(); camera.getWorldDirection(d); const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      miroir.position.set(p.x, -p.y, p.z); miroir.up.set(-up.x, up.y, -up.z).negate(); miroir.up.set(up.x, -up.y, up.z); miroir.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); miroir.updateMatrixWorld();
      miroir.projectionMatrix.copy(camera.projectionMatrix); miroir.projectionMatrixInverse.copy(camera.projectionMatrixInverse); miroir.near = camera.near; miroir.far = camera.far;
      uP.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(miroir.projectionMatrix).multiply(miroir.matrixWorldInverse);
      mer.visible = false; r.clippingPlanes = [coupe]; dome.position.copy(miroir.position); dome.updateMatrixWorld();
      r.setRenderTarget(reflet); r.render(scene, miroir); r.setRenderTarget(null);
      mer.visible = true; r.clippingPlanes = []; dome.position.copy(p); dome.updateMatrixWorld();
    },
    reglages: { sousImages: 12, exposition: .92, halo: .9, seuil: 1.2, vignette: .6, ouverture: .02, saturation: 1.05, ombres: [.008, .006, .022] },
  };
}
