export default {
  id: 'tricot-torsade',
  nom: 'Tricot à torsades',
  motsCles: ["laine","tricot","torsade","cable knit","écharpe","pull"],
  parametres: {"laine":"#c8322f","creux":"#5e1214","relief":1.6,"graine":101},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 p=uv*vec2(3.,4.); float x=fract(p.x)-.5, y=p.y;
  vec2 g=vec2(uv.x*36.,uv.y*48.); g.y+=abs(fract(g.x)-.5)*1.1; vec2 f=fract(g)-.5; float fond=.16+.20*smoothstep(.62,.05,length(f*vec2(1.,.75))); fond*=.9+.1*sin((f.x+f.y)*26.);
  float h=fond, dedans=0.;
  for(int k=0;k<2;k++){ float s=k==0?1.:-1., a=y*6.28318, cx=s*.135*sin(a), d=(x-cx)/.150, b=sqrt(max(0.,1.-d*d)); float z=.40+.30*b+.17*s*cos(a)*smoothstep(0.,.4,b); float fil=.5+.5*sin(d*9.+y*6.28318*9.*1.+s*1.5); z-=.07*(1.-fil)*b; if(b>0.&&z>h){ h=z; dedans=1.; } }
  float cote=smoothstep(.05,.0,abs(abs(x)-.36)); h=max(h,cote*(.36+.10*sin(uv.y*6.28318*48.)));
  float poil=fbm(uv*90.,90.,3); m.hauteur=clamp(h+.03*poil,0.,1.); m.couleur=mix(p_creux,p_laine,smoothstep(.08,.36,h))*(.92+.35*poil); m.rugosite=.95; m.ao=smoothstep(.02,.5,h);
}`,
};
