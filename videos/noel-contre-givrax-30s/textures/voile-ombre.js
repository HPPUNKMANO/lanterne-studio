export default {
  id: 'voile-ombre',
  nom: 'Voile d’ombre effiloché',
  motsCles: ["tissu","ombre","cape","effiloché","alpha","givre"],
  parametres: {"teinte":"#171029","fil":"#6a4bb0","relief":0.6,"graine":79},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 w=.02*vec2(fbm(uv*vec2(7.,3.),vec2(7.,3.),4),0.); float t=bruit((uv+w)*vec2(70.,5.),vec2(70.,5.)), u=bruit((uv+w)*vec2(180.,9.),vec2(180.,9.)), n=fbm(uv*5.,5.,6), ch=sin(uv.y*6.28318*120.);
  float gi=smoothstep(.2,.5,fbm(uv*26.,26.,4)+.7*n); m.couleur=mix(p_teinte*(.7+.6*t),p_fil,clamp(.10+.35*u*t+.25*n,0.,.6)); m.couleur=mix(m.couleur,vec3(.55,.55,.8),gi*.35); m.hauteur=.5+.18*t+.1*u+.03*ch; m.rugosite=.78-.3*gi; m.ao=.85+.15*t;
  m.alpha=smoothstep(-.42,-.36,t*.8+n);
}`,
};
