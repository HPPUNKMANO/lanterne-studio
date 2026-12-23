export default {
  id: 'granit-enneige',
  nom: 'Granit enneigé',
  motsCles: ["roche","montagne","granit","pavé","neige"],
  parametres: {"roche":"#4a4f60","relief":1,"graine":82},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 w=.05*vec2(fbm(uv*4.,4.,5),fbm(uv*4.+3.,4.,5)); vec3 c=cellules((uv+w)*7.,7.); float j=smoothstep(.0,.09,c.y-c.x), n=fbm(uv*9.,9.,6), k=cretes(uv*5.+w*5.,5.,6); m.hauteur=clamp(.25+.35*j+.15*c.z+.15*n+.1*k,0.,1.);
  float ne=smoothstep(.12,.42,n+.4*(1.-j)); m.couleur=mix(p_roche*(.55+.7*c.z*.6+.6*n)*mix(.35,1.,j),vec3(.82,.88,1.),ne*.8); m.rugosite=mix(.72,.9,ne); m.ao=mix(.4,1.,j);
}`,
};
