export default {
  id: 'tapis-algal',
  nom: 'Tapis d’algues et corail encroûtant',
  motsCles: ["algue","mousse","corail","vert","splatting"],
  parametres: {"algue":"#3d5a2c","corail":"#a4506a","relief":1.2,"graine":17},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  float a=fbm(uv*6.,6.,5), g=bruit(uv*70.,70.); vec3 c=cellules(uv*26.+.8*a,26.), k=cellules(uv*7.+a,7.);
  float touffe=1.-smoothstep(.0,.7,c.x), cor=smoothstep(.42,.3,k.x)*step(.55,k.z);
  float an=.5+.5*sin(k.x*70.);
  m.couleur=p_algue*(.45+1.1*touffe+.5*a)*(1.+.3*g); m.couleur=mix(m.couleur,vec3(.42,.40,.16)*(.6+touffe),smoothstep(.1,.4,a)*.6);
  m.couleur=mix(m.couleur,p_corail*(.65+.5*an+.3*g),cor); m.hauteur=.3+.3*touffe*(1.-cor)+.05*g+cor*(.28+.06*an); m.ao=.45+.55*max(touffe,cor); m.rugosite=.9;
}`,
};
