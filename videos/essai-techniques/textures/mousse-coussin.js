export default {
  id: 'mousse-coussin',
  nom: 'Mousse en coussins',
  motsCles: ["mousse","forêt","sol","vert","rocher"],
  parametres: {"clair":"#7d9a35","sombre":"#1d2d0d","relief":1.3,"graine":106},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 q=uv+.03*vec2(fbm(uv*5.,5.,3),fbm(uv*5.+2.,5.,3)); vec3 c=cellules(q*7.,7.), b=cellules(uv*64.,64.); float d=1.-smoothstep(.0,.75,c.x), n=fbm(uv*24.,24.,4), brin=1.-smoothstep(0.,.55,b.x);
  m.hauteur=clamp(.18+.45*d+.16*brin+.12*n,0.,1.); m.couleur=mix(p_sombre,p_clair,clamp(.12+.45*d+.42*brin*(.5+b.z)+.35*n,0.,1.)); m.rugosite=.97; m.ao=clamp(.35+.5*d+.3*brin,0.,1.);
}`,
};
