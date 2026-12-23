export default {
  id: 'coulures-rouille',
  nom: 'Coulures de rouille (décalque)',
  motsCles: ["rouille","coulure","décalque","alpha","decal"],
  parametres: {"teinte":"#6a2a0c","longueur":0.75,"relief":0.3,"graine":29},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  float x=uv.x+.012*fbm(uv*vec2(6.),6.,3), a=0.;
  for(int i=0;i<3;i++){ float n=8.*pow(2.,float(i)); float s=bruit(vec2(x*n,3.5+float(i)),n)*.5+.5, l=p_longueur*(.35+.8*alea(ivec2(floor(x*n),i+40)));
    a+=pow(s,3.)*smoothstep(1.-l,1.,uv.y)*.75; }
  a*=.75+.5*fbm(uv*vec2(20.,20.),20.,4); a*=smoothstep(0.,.08,uv.x)*smoothstep(1.,.92,uv.x);
  m.alpha=clamp(a*1.5,0.,1.); m.couleur=mix(p_teinte,p_teinte*vec3(1.9,1.7,1.4),clamp(1.-a,0.,1.)); m.hauteur=.5+.05*a; m.rugosite=.95;
}`,
};
