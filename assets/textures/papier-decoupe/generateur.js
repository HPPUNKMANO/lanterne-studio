export default {
  id: 'papier-decoupe',
  nom: 'Papier à fibres',
  motsCles: ["papier","fibres","carton","2D","illustration"],
  parametres: {"teinte":"#efeae0","fibres":1,"relief":0.35,"graine":37},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  float g=fbm(uv*60.,60.,4), l=fbm(uv*4.,4.,5), f=0.;
  for(int i=0;i<3;i++){ vec2 q=uv+.03*vec2(bruit(uv*7.+float(i)*3.,7.),bruit(uv*7.+float(i)*5.+1.,7.)); vec2 s=i==0?vec2(14.,120.):i==1?vec2(110.,16.):vec2(60.,60.);
    float r=abs(bruit(i==2?vec2(q.x+q.y,q.x-q.y)*s:q*s,s)); f+=1.-smoothstep(0.,.06,r); }
  f*=p_fibres*smoothstep(-.05,.35,l+.1);
  m.couleur=p_teinte*(1.+.10*l+.07*g-.035*f); m.hauteur=.5+.13*g+.1*f+.06*l; m.rugosite=.95;
}`,
};
