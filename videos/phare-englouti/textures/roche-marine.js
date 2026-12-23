export default {
  id: 'roche-marine',
  nom: 'Roche marine fracturée',
  motsCles: ["roche","pierre","falaise","displacement","PBR"],
  parametres: {"teinte":"#4f5557","veine":"#8b8676","relief":1.2,"graine":13},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 q=uv+.05*vec2(fbm(uv*4.,4.,4),fbm(uv*4.+2.,4.,4)); vec3 c=cellules(q*5.,5.), e=cellules(q*13.,13.);
  float f=smoothstep(0.,.09,c.y-c.x), f2=smoothstep(0.,.1,e.y-e.x), r=cretes(uv*6.,6.,6), g=fbm(uv*40.,40.,4);
  float h=.25+.3*r+.18*c.z+.07*e.z; h*=mix(.55,1.,f)*mix(.86,1.,f2);
  m.hauteur=h+.04*g; m.couleur=p_teinte*(.6+.8*r+.35*g)*(.8+.4*c.z); m.couleur=mix(m.couleur,p_veine,smoothstep(.62,.9,r)*.4);
  m.ao=mix(.35,1.,f)*mix(.7,1.,f2); m.rugosite=.82+.12*g;
}`,
};
