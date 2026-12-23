export default {
  id: 'neige-poudreuse',
  nom: 'Neige poudreuse à éclats',
  motsCles: ["neige","poudre","sol","hiver","scintillement"],
  parametres: {"clair":"#eef3ff","ombre":"#a9b9de","relief":0.9,"graine":80},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 w=.03*vec2(fbm(uv*3.,3.,4),fbm(uv*3.+5.,3.,4)); float o=fbm((uv+w)*vec2(4.,9.),vec2(4.,9.),5), g=fbm(uv*50.,50.,3), c=cretes((uv+w)*7.,7.,4); vec3 p=cellules(uv*110.,110.);
  m.hauteur=clamp(.45+.32*o+.05*g+.12*(c-.5),0.,1.); m.couleur=mix(p_ombre,p_clair,clamp(.55+.8*o+.3*g,0.,1.)); float e=step(.93,p.z)*smoothstep(.3,.1,p.x); m.rugosite=mix(.88,.12,e); m.ao=clamp(.75+.5*o,0.,1.);
}`,
};
