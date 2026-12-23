export default {
  id: 'cuir-tanne',
  nom: 'Cuir tanné et craquelé',
  motsCles: ["cuir","botte","gant","ceinture","usure"],
  parametres: {"teinte":"#4a2a18","usure":"#9a6a3c","relief":0.8,"graine":75},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 w=.02*vec2(bruit(uv*8.,8.),bruit(uv*8.+4.,8.)); vec3 c=cellules((uv+w)*34.,34.); float gr=smoothstep(.02,.3,c.y-c.x), pli=cretes(uv*6.+w*3.,6.,5), u=smoothstep(.05,.4,fbm(uv*5.+2.,5.,6)+.25*(pli-.55));
  m.couleur=mix(p_teinte*(.7+.5*c.z*.5),p_usure,u*.55)*mix(.5,1.,gr); m.hauteur=.4+.16*gr+.2*pli; m.rugosite=mix(.42,.74,u)+.12*(1.-gr); m.ao=mix(.55,1.,gr);
}`,
};
