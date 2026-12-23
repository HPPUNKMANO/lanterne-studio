export default {
  id: 'glace-noire',
  nom: 'Glace noire veinée de violet',
  motsCles: ["glace","noir","fissures","émission","magie"],
  emission: true,
  parametres: {"profond":"#070612","reflet":"#2a2350","veine":"#8a3cff","eclat":1,"relief":0.9,"graine":77},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 w=.05*vec2(fbm(uv*4.,4.,5),fbm(uv*4.+7.,4.,5)); vec3 c=cellules((uv+w)*5.,5.), e=cellules((uv+w*.6)*13.,13.); float f=c.y-c.x, g=e.y-e.x, n=fbm(uv*7.,7.,6);
  float fis=smoothstep(.075,.0,f), fin=smoothstep(.05,.0,g)*smoothstep(-.1,.3,n); float givre=smoothstep(.15,.5,fbm(uv*18.,18.,5)+n*.6);
  m.couleur=mix(p_profond,p_reflet,clamp(.35+.8*n+.35*c.z,0.,1.)); m.couleur=mix(m.couleur,vec3(.42,.40,.62),givre*.28); m.hauteur=.5+.2*c.z+.08*n-.3*fis-.1*fin; m.rugosite=.12+.5*givre+.12*c.z; m.ao=1.-.4*fis;
  m.emission=p_veine*p_eclat*(fis*fis*1.5+fin*.35)*smoothstep(-.25,.35,fbm(uv*3.+2.,3.,4)+.1);
}`,
};
