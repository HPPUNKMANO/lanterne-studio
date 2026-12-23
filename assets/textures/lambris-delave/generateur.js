export default {
  id: 'lambris-delave',
  nom: 'Lambris délavé',
  motsCles: ["bois","planches","intérieur","interior mapping","PBR"],
  parametres: {"bois":"#7b6a4e","peinture":"#5f8f8c","planches":8,"relief":0.9,"graine":41},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  float n=uv.x*p_planches, id=floor(n), f=fract(n), r=alea(ivec2(id,3)); float joint=smoothstep(0.,.045,min(f,1.-f));
  vec2 q=vec2(uv.x*24.,uv.y*3.+0.); float v=fbm(q+vec2(0.,floor(r*3.)),vec2(24.,3.),5), g=fbm(uv*50.,50.,3);
  float p=smoothstep(-.12,.02,fbm(uv*5.+1.,5.,5)+.12*v+.12);
  m.couleur=mix(p_bois*(.7+.5*r+.8*v),p_peinture*(.8+.3*r+.15*g),p*.85)*mix(.18,1.,joint); m.hauteur=.4+.16*joint+.06*v+.05*p; m.ao=mix(.3,1.,joint); m.rugosite=.85;
}`,
};
