export default {
  id: 'peau-hivernale',
  nom: 'Peau rougie par le froid',
  motsCles: ["peau","visage","pores","rides","personnage"],
  parametres: {"teinte":"#e6ad94","rougeur":"#d07a66","relief":0.35,"graine":74},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  float t=fbm(uv*5.,5.,5), v=cretes(uv*14.,14.,4); vec3 p=cellules(uv*70.,70.); float pore=smoothstep(.0,.34,p.x); float ride=cretes(uv*vec2(9.,26.),26.,3);
  m.couleur=mix(p_teinte,p_rougeur,clamp(.12+.5*t+.25*smoothstep(.72,.95,v),0.,.6)); m.couleur*=.93+.07*pore; m.hauteur=.5+.08*pore+.12*t-.05*ride; m.rugosite=.46+.12*t+.08*(1.-pore); m.ao=.92+.08*pore;
}`,
};
