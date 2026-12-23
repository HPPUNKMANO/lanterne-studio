export default {
  id: 'caustiques-mer',
  nom: 'Caustiques de mer',
  motsCles: ["caustiques","eau","lumière","reflets","caustics"],
  parametres: {"finesse":0.5,"relief":0.2,"graine":23},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 w=.06*vec2(fbm(uv*3.,3.,3),fbm(uv*3.+7.,3.,3)); vec3 a=cellules((uv+w)*5.,5.), b=cellules((uv-w)*8.+.4,8.);
  float k=pow(1.-smoothstep(0.,p_finesse,a.y-a.x),3.5)+.5*pow(1.-smoothstep(0.,p_finesse,b.y-b.x),3.5);
  k=k*.8+.10*(1.-a.x); m.couleur=vec3(k*k); m.hauteur=k*.3; m.rugosite=.1;
}`,
};
