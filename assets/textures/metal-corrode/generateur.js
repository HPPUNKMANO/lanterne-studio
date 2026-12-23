export default {
  id: 'metal-corrode',
  nom: 'Métal corrodé vert-de-gris',
  motsCles: ["métal","rouille","cuivre","corrosion","PBR"],
  parametres: {"metal":"#6d5a41","patine":"#5d7d70","rouille":"#6b3d22","usure":0.5,"relief":0.8,"graine":5},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  float a=fbm(uv*4.+.6*fbm(uv*3.,3.,3),4.,6), b=fbm(uv*7.+4.,7.,6), g=fbm(uv*48.,48.,3);
  float p=smoothstep(-.12,.16,a+p_usure-.5), r=smoothstep(.0,.38,b+p_usure*.3-.1);
  vec3 c=cellules(uv*38.,38.); float piq=smoothstep(.32,.1,c.x)*step(.55,c.z)*p;
  m.couleur=mix(p_metal*(1.+.3*g),p_patine*(.8+.7*b+.3*g),p); m.couleur=mix(m.couleur,p_rouille*(1.+.9*g),r); m.couleur*=1.-.6*piq;
  m.metal=(1.-p)*(1.-r); m.rugosite=mix(.38+.2*g,.86,max(p,r)); m.hauteur=.4+.1*p+.12*r*(.6+b)+.04*g*max(p,r)-.12*piq; m.ao=1.-.4*piq;
}`,
};
