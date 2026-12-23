export default {
  id: 'ecume-dentelle',
  nom: 'Dentelle d’écume (découpe)',
  motsCles: ["écume","mousse","mer","bulles","alpha mask"],
  parametres: {"densite":0.5,"relief":0.5,"graine":47},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 w=.05*vec2(fbm(uv*5.,5.,4),fbm(uv*5.+3.,5.,4)); vec3 a=cellules((uv+w)*9.,9.), b=cellules((uv+w)*22.,22.);
  float r=(1.-smoothstep(0.,.16,a.y-a.x))*.9+(1.-smoothstep(0.,.22,b.y-b.x))*.6; float n=smoothstep(-.25,.3,fbm(uv*4.,4.,5)+p_densite-.5);
  m.alpha=clamp(r*n,0.,1.); m.couleur=vec3(.86,.92,.92)*(.85+.15*r); m.hauteur=.3+.3*r*n; m.rugosite=.7;
}`,
};
