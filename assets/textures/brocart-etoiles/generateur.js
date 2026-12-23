export default {
  id: 'brocart-etoiles',
  nom: 'Brocart à étoiles d’or',
  motsCles: ["broderie","or","étoile","galon","tissu précieux"],
  parametres: {"fond":"#6d0f1b","or":"#f0b040","motifs":4,"relief":0.9,"graine":76},
  glsl: `
float etoile(vec2 p,float n,float r){ float a=atan(p.x,p.y), l=length(p), k=3.14159/n; a=mod(a+k,2.*k)-k; return l*cos(a)+abs(l*sin(a))*1.9-r; }
void matiere(vec2 uv, inout Matiere m){
  vec2 g=uv*p_motifs, i=floor(g), f=fract(g)-.5; float d=etoile(f,8.,.31); float d2=abs(length(f)-.36)-.018; float d3=length(abs(f)-.5)-.09; float losange=abs(abs(f.x)+abs(f.y)-.5)-.014;
  float fil=.5+.5*sin((uv.x+uv.y)*6.28318*90.), h=min(min(d,d2),min(d3,losange)); h=max(h,-(length(f)-.055)); float o=smoothstep(.012,-.006,h); float t=fbm(uv*40.,40.,4), us=smoothstep(-.35,.1,fbm(uv*7.,7.,5)+.12);
  o*=mix(.55,1.,us); m.couleur=mix(p_fond*(.8+.5*t),p_or*(.72+.35*fil),o); m.hauteur=.35+.05*t+o*(.3+.12*fil); m.rugosite=mix(.92,.34+.12*fil,o); m.metal=o*.9; m.ao=mix(1.,.8,o*(1.-fil));
}`,
};
