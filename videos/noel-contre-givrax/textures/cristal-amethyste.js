export default {
  id: 'cristal-amethyste',
  nom: 'Cristal d’améthyste',
  motsCles: ["cristal","améthyste","facettes","bois de cerf","émission"],
  emission: true,
  parametres: {"coeur":"#b06cff","bord":"#25104e","lueur":0.55,"relief":0.7,"graine":78},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 q=uv+vec2(.03*bruit(uv*5.,5.),0.); float s=bruit(q*vec2(16.,2.),vec2(16.,2.)), s2=bruit(q*vec2(44.,4.),vec2(44.,4.)), n=fbm(uv*6.,6.,5); vec3 c=cellules((uv+.04*n)*vec2(6.),6.); float inc=smoothstep(.1,.0,c.y-c.x);
  float k=clamp(.45+.5*n+.25*s,0.,1.); m.couleur=mix(p_bord,p_coeur,k*k); m.hauteur=.5+.18*s+.1*s2; m.rugosite=.1+.2*clamp(s2+.4,0.,1.)+.2*inc; m.metal=.0; m.emission=p_coeur*p_lueur*(k*k*k*.8+inc*.7); m.ao=1.;
}`,
};
