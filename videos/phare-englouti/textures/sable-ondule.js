export default {
  id: 'sable-ondule',
  nom: 'Sable ondulé du fond',
  motsCles: ["sable","rides","fond marin","splatting","displacement"],
  parametres: {"clair":"#b9a888","sombre":"#6f6350","rides":9,"relief":1.3,"graine":8},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  float w=fbm(uv*3.,3.,4); float x=uv.y*p_rides+w*1.7+.25*bruit(uv*9.,9.);
  float o=.5+.5*sin(6.28318*x); o=pow(o,.7); float g=fbm(uv*90.,90.,2), t=fbm(uv*5.+2.,5.,4);
  vec3 c=cellules(uv*42.,42.); float coq=(1.-smoothstep(.1,.2,c.x))*step(.93,c.z);
  m.couleur=mix(p_sombre,p_clair,.25+.6*o+.35*t)*(1.+.28*g); m.couleur=mix(m.couleur,vec3(.72,.66,.58),coq);
  m.hauteur=.35+.26*o+.05*t+.035*g+.09*coq; m.rugosite=.92-.25*coq; m.ao=.65+.35*o;
}`,
};
