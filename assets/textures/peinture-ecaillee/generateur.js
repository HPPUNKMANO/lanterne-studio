export default {
  id: 'peinture-ecaillee',
  nom: 'Peinture marine écaillée',
  motsCles: ["peinture","écaille","mur","usure","peeling paint","PBR"],
  parametres: {"teinte":"#b8382c","mur":"#8d8371","usure":0.42,"craquelure":1,"relief":1,"graine":3},
  glsl: `
void matiere(vec2 uv, inout Matiere m){
  vec2 d=vec2(fbm(uv*5.,5.,4),fbm(uv*5.+3.7,5.,4))*.09;
  float grand=fbm((uv+d)*3.,3.,6)+.16*fbm(uv*24.+d*8.,24.,4);
  vec3 c=cellules((uv+d*.6)*11.,11.); float bordCell=c.y-c.x;
  float champ=grand*1.25+.5-p_usure+(c.z-.5)*.17;            // >0 : la peinture tient encore
  float reste=smoothstep(0.,.014,champ), leve=reste*(1.-smoothstep(0.,.13,champ));
  float fente=(1.-smoothstep(.0,.045,bordCell))*p_craquelure*smoothstep(.34,.02,champ)*reste;
  float appret=smoothstep(-.075,-.06,champ+.03*bruit(uv*60.,60.));
  float gr=fbm(uv*32.,32.,4), pl=fbm(uv*9.+5.,9.,5);
  vec3 mur=p_mur*(1.+.55*pl+.25*gr); mur=mix(mur,vec3(.23,.10,.045)*(1.+gr),smoothstep(.12,.42,fbm(uv*4.+9.,4.,5))*.7);
  vec3 appr=mix(vec3(.55,.52,.44),p_teinte,.12)*(1.+.2*gr);
  float ton=fbm(uv*2.+1.3,2.,4);
  vec3 pe=p_teinte*(1.+.35*ton+.09*gr); pe=mix(pe,vec3(dot(pe,vec3(.33)))*1.25,.16+.22*smoothstep(-.1,.5,ton));
  pe=mix(pe,pe*vec3(.42,.40,.34),smoothstep(.0,.5,fbm(uv*vec2(14.,14.)+2.,14.,5))*.45);
  m.couleur=mix(mix(mur,appr,appret),pe,reste); m.couleur*=1.-.72*fente; m.couleur=mix(m.couleur,m.couleur*1.28,leve*.5);
  float ombre=(1.-reste)*smoothstep(-.05,0.,champ); m.ao=1.-.55*ombre-.5*fente; m.couleur*=1.-.45*ombre;
  m.hauteur=.32+.10*pl*(1.-reste)+.035*gr*(1.-.7*reste)+.07*appret+reste*(.13+.12*leve+.02*ton)-.12*fente;
  m.rugosite=mix(.95,.5+.18*gr+.15*leve,reste);
}`,
};
