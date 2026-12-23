export default {
  id: 'sucre-orge',
  nom: 'Sucre d’orge rayé',
  motsCles: ["bonbon","sucre","rayures","subsurface","noël"],
  parametres: {"rouge":"#c80f1e","blanc":"#fff3ea","tours":3,"relief":0.3,"graine":102},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  float s=fract((uv.x+uv.y)*p_tours+.012*fbm(uv*6.,6.,3)); float large=smoothstep(.0,.02,s)*smoothstep(.46,.44,s), fin=smoothstep(.60,.615,s)*smoothstep(.67,.655,s)+smoothstep(.79,.805,s)*smoothstep(.86,.845,s);
  float bulle=smoothstep(.16,.05,cellules(uv*34.,34.).x)*.12; m.couleur=mix(p_blanc,p_rouge,clamp(large+fin,0.,1.))*(1.-bulle); m.hauteur=.5+.06*large+.03*fbm(uv*8.,8.,3)-bulle*.2; m.rugosite=.16+.10*bruit(uv*20.,20.);
}`,
};
