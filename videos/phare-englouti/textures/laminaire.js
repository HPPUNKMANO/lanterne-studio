export default {
  id: 'laminaire',
  nom: 'Lame de laminaire (découpe)',
  motsCles: ["algue","laminaire","kelp","découpe","alpha mask"],
  parametres: {"teinte":"#5d6420","relief":0.5,"graine":31},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  float bord=.33+.055*sin(uv.y*6.28318*4.)+.05*bruit(vec2(uv.y*9.,1.5),9.); float x=abs(uv.x-.5); float a=1.-smoothstep(bord-.02,bord,x);
  float trou=smoothstep(.13,.17,cellules(vec2(uv.x*4.,uv.y*12.),12.).x+.1*step(cellules(vec2(uv.x*4.,uv.y*12.),12.).z,.8)); m.alpha=a*trou;
  float n=smoothstep(.035,.0,x), v=.5+.5*sin(uv.y*170.+x*60.); float t=fbm(uv*vec2(5.),5.,5);
  m.couleur=p_teinte*(.75+.5*t+.18*v); m.couleur=mix(m.couleur,vec3(.42,.34,.09),n*.6+smoothstep(bord-.1,bord,x)*.45); m.hauteur=.4+.2*n+.06*v+.1*t; m.rugosite=.55;
}`,
};
