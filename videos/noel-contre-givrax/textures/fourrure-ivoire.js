export default {
  id: 'fourrure-ivoire',
  nom: 'Fourrure ivoire (mèches)',
  motsCles: ["fourrure","poil","blanc","barbe","coquilles","alpha"],
  parametres: {"clair":"#fffaf0","ombre":"#c9c2c6","meches":26,"relief":0.6,"graine":72},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 w=.018*vec2(fbm(uv*6.,6.,3),fbm(uv*6.+3.,6.,3)); vec3 c=cellules((uv+w)*p_meches,p_meches), f=cellules((uv+w*1.5)*p_meches*3.,p_meches*3.); float g=1.-smoothstep(0.,.75,c.x), h=1.-smoothstep(.05,.62,f.x);
  m.hauteur=clamp(g*.45+h*.62*(.6+.6*f.z)+.1*c.z,0.,1.); m.couleur=mix(p_ombre,p_clair,clamp(m.hauteur*1.5+.15*(c.z-.5),0.,1.)); m.rugosite=.92; m.ao=mix(.55,1.,m.hauteur);
}`,
};
