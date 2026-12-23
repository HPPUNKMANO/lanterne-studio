export default {
  id: 'velours-ras',
  nom: 'Velours ras brossé',
  motsCles: ["velours","tissu","cloth fuzz","costume","rideau"],
  parametres: {"couleur":"#8f1020","relief":0.5,"graine":107},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  float b=fbm(uv*vec2(5.,3.)+.2*fbm(uv*4.,4.,3),vec2(5.,3.),4), p=bruit(uv*vec2(180.,120.),vec2(180.,120.)), f=fbm(uv*60.,60.,3);
  m.couleur=p_couleur*(.72+.55*b+.22*p); m.hauteur=clamp(.5+.12*b+.14*p+.10*f,0.,1.); m.rugosite=.96; m.ao=.92+.08*p;
}`,
};
