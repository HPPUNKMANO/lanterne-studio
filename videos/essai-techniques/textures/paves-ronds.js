export default {
  id: 'paves-ronds',
  nom: 'Pavés ronds usés',
  motsCles: ["pavé","sol","rue","village","clear coat","verglas"],
  parametres: {"pierre":"#5d6270","joint":"#1b1c22","rangs":9,"relief":1.5,"graine":103},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 q=uv+.006*vec2(fbm(uv*12.,12.,3),fbm(uv*12.+4.,12.,3)); vec3 c=cellules(q*p_rangs,p_rangs); float b=c.y-c.x, dome=smoothstep(0.,.42,b), n=fbm(uv*28.,28.,5), g=bruit(uv*120.,120.);
  m.hauteur=clamp(.10+.72*sqrt(dome)*(.82+.25*c.z)+.05*n,0.,1.); m.couleur=mix(p_joint,p_pierre*(.55+.85*c.z+.4*n+.10*g)*mix(vec3(1.),vec3(1.12,1.,.88),fract(c.z*7.)),smoothstep(.02,.16,b)); m.rugosite=mix(.95,.62+.15*n,dome); m.ao=mix(.25,1.,smoothstep(0.,.25,b));
}`,
};
