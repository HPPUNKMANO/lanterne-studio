export default {
  id: 'papier-holo',
  nom: 'Papier holographique à facettes',
  motsCles: ["papier cadeau","holographique","foil","arc-en-ciel","métal"],
  parametres: {"argent":"#e8ebf2","facettes":14,"relief":0.35,"graine":104},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 g=uv*p_facettes, i=floor(g), f=fract(g); float t=step(f.x,f.y), u=mod(i.x+i.y,2.); if(u>.5) t=step(1.-f.x,f.y); ivec2 c=ivec2(mod(i,p_facettes))*2+ivec2(int(t),0); float id=alea(c); float d=u>.5?abs(f.x+f.y-1.):abs(f.x-f.y); float ar=min(min(min(f.x,1.-f.x),min(f.y,1.-f.y)),d*.707);
  float strie=.5+.5*sin((uv.x*cos(id*6.3)+uv.y*sin(id*6.3))*900.); m.hauteur=id; m.couleur=p_argent*(.80+.2*smoothstep(0.,.05,ar)+.05*strie); m.metal=1.; m.rugosite=.20+.10*strie; 
}`,
};
