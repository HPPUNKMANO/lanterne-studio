export default {
  id: 'nuages-voiles',
  nom: 'Nuages en voiles (découpe)',
  motsCles: ["nuage","ciel","brume","alpha","atmosphère"],
  parametres: {"couverture":0.5,"relief":0.4,"graine":43},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 w=.16*vec2(fbm(uv*3.,3.,4),fbm(uv*3.+5.,3.,4)); float n=fbm(uv*4.+w*4.,4.,7), d=smoothstep(.12-p_couverture*.5,.55-p_couverture*.3,n+.1);
  float dessous=fbm((uv+vec2(.012,.02))*4.+w*4.,4.,5); m.alpha=d; m.couleur=vec3(clamp(.62+1.1*(n-dessous)+.25*(1.-d),0.,1.)); m.hauteur=.5+.3*n; m.rugosite=1.;
}`,
};
