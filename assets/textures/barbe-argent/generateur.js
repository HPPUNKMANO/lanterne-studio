export default {
  id: 'barbe-argent',
  nom: 'Barbe et cheveux d’argent',
  motsCles: ["barbe","cheveux","mèches","fibres","argent"],
  parametres: {"clair":"#f7f4f2","ombre":"#a9a4b2","relief":0.9,"graine":73},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  float d=.05*fbm(uv*vec2(4.,3.),vec2(4.,3.),5); vec2 q=vec2(uv.x+d,uv.y); float a=bruit(q*vec2(64.,3.),vec2(64.,3.)), b=bruit(q*vec2(150.,5.),vec2(150.,5.)), c=bruit(q*vec2(22.,2.)+3.,vec2(22.,2.));
  float s=.5+.2*a+.26*b+.14*c; m.hauteur=clamp(s,0.,1.); m.couleur=mix(p_ombre,p_clair,smoothstep(.0,.62,s)); m.rugosite=.55+.2*b; m.ao=mix(.6,1.,smoothstep(.1,.55,s));
}`,
};
