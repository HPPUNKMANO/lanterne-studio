export default {
  id: 'rondins-chalet',
  nom: 'Rondins de chalet',
  motsCles: ["bois","chalet","rondins","montagne","mur"],
  parametres: {"bois":"#5c3820","sombre":"#24140c","rangs":6,"relief":1.1,"graine":81},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  float n=uv.y*p_rangs, id=floor(n), f=fract(n), r=alea(ivec2(3,int(id))); float bombe=sqrt(max(0.,1.-pow(abs(f*2.-1.),2.4))); vec2 q=vec2(uv.x*4.+floor(r*4.),uv.y*60.); float v=fbm(q,vec2(4.,60.),5), v2=bruit(uv*vec2(9.,160.),vec2(9.,160.)), fe=smoothstep(.72,.86,cretes(uv*vec2(5.,30.),30.,3));
  m.couleur=mix(p_sombre,p_bois*(.75+.6*r),clamp(bombe*.9+.7*v+.15*v2,0.,1.2))*(1.-.6*fe); float gel=smoothstep(.35,.6,fbm(uv*9.,9.,5)+.5*f); m.couleur=mix(m.couleur,vec3(.62,.68,.82),gel*.35); m.hauteur=.12+.6*bombe+.09*v-.1*fe; m.rugosite=.82; m.ao=mix(.2,1.,smoothstep(0.,.5,bombe));
}`,
};
