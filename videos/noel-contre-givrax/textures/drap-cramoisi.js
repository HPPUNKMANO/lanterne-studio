export default {
  id: 'drap-cramoisi',
  nom: 'Drap de laine foulée',
  motsCles: ["laine","tissu","manteau","feutre","velours"],
  parametres: {"teinte":"#8f1420","sombre":"#4a0812","relief":0.5,"graine":71},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 w=.012*vec2(bruit(uv*24.,24.),bruit(uv*24.+9.,24.)); vec2 q=(uv+w)*64.; float a=sin(6.28318*(q.x+q.y)), b=sin(6.28318*(q.x-q.y)); float trame=.5+.25*a*sign(b)+.12*b;
  float feutre=fbm(uv*48.,48.,4), usure=fbm(uv*4.,4.,5), poil=cretes(uv*vec2(90.),90.,2);
  m.couleur=mix(p_sombre,p_teinte,clamp(.62+.35*usure*1.6+.28*feutre+.18*(trame-.5),0.,1.3)); m.couleur+=vec3(.05,.03,.03)*poil*.5; m.hauteur=.5+.16*feutre+.05*trame+.1*usure; m.rugosite=.93-.05*trame; m.ao=.85+.15*trame;
}`,
};
