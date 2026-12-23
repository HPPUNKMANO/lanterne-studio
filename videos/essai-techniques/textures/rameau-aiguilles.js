export default {
  id: 'rameau-aiguilles',
  nom: 'Rameau de sapin (découpe)',
  motsCles: ["sapin","aiguilles","branche","alpha mask","découpe","forêt"],
  parametres: {"clair":"#5c9a58","sombre":"#173d28","bois":"#4a3020","relief":0.8,"graine":105},
  glsl: `
void brindille(vec2 p, float L, float lg, int k, inout float a, inout float h, inout float t){
  float cote=p.x<0.?-1.:1., r=abs(p.x), y0=p.y-r*.75; float n=y0/L*26., id=floor(n), f=fract(n)-.5; float e=alea(ivec2(int(id)+k*37,int(cote)+2)), long_=lg*(.75+.35*e)*smoothstep(1.06,.75,y0/L)*smoothstep(-.08,.10,y0/L); float u=r/max(long_,1e-3); float l=.40*(1.-u*u*.8);
  if(r<lg*1.12&&u<1.&&y0>-.02&&abs(f+.18*(e-.5))<l){ a=1.; float z=.45+.5*(1.-abs(f)/.45); if(z>h){ h=z; t=mix(.25,1.,e)*(.55+.6*u); } }
  if(r<.007*(1.2-p.y/L)&&p.y>0.&&p.y<L){ a=1.; h=1.; t=-1.; } }
vec2 tourne(vec2 p, float a){ float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
void matiere(vec2 uv, inout Matiere m){
  vec2 p=vec2(uv.x-.5,uv.y-.01); float a=0.,h=0.,t=0.; brindille(p,.95,.085,0,a,h,t);
  for(int i=0;i<5;i++) for(int s=-1;s<=1;s+=2){ float y=.10+.155*float(i)+(s>0?.05:0.), L=.40*(1.-.72*float(i)/5.); brindille(tourne(p-vec2(0.,y),float(s)*(.86-.05*float(i))),L,.065,1+i*2+(s>0?1:0),a,h,t); }
  m.alpha=a; m.couleur=t<0.?p_bois:mix(p_sombre,p_clair,clamp(t,0.,1.)); m.hauteur=h; m.rugosite=.7; m.ao=.6+.4*h;
}`,
};
