// Fonctions GLSL partagées. BRUIT : bruits périodiques (textures raccordables). MILIEU : air ou eau traversés.
export const BRUIT = `
uniform float uGraine;
uint _mel(uvec2 v){ v=v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u;
  v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; return v.x; }
ivec2 _tour(ivec2 i, ivec2 p){ return ((i%p)+p)%p; }
float alea(ivec2 i){ return float(_mel(uvec2(i+ivec2(int(uGraine)*131+4096))))/4294967295.; }
vec2 alea2(ivec2 i){ return vec2(alea(i), alea(i+ivec2(917,2311))); }
float bruit(vec2 p, vec2 per){ // gradient, -1..1 environ, raccordable tous les "per" (une période par axe)
  ivec2 P=ivec2(per), i=ivec2(floor(p)); vec2 f=fract(p), u=f*f*f*(f*(f*6.-15.)+10.);
  float r[4]; for(int k=0;k<4;k++){ ivec2 o=ivec2(k&1,k>>1); float a=alea(_tour(i+o,P))*6.28318; r[k]=dot(vec2(cos(a),sin(a)),f-vec2(o)); }
  return 1.5*mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y); }
float bruit(vec2 p, float per){ return bruit(p,vec2(per)); }
float fbm(vec2 p, vec2 per, int n){ float s=0.,a=.5; for(int i=0;i<n;i++){ s+=a*bruit(p,per); p=p*2.; per*=2.; a*=.5; } return s; }
float fbm(vec2 p, float per, int n){ return fbm(p,vec2(per),n); }
float cretes(vec2 p, float per, int n){ float s=0.,a=.5; for(int i=0;i<n;i++){ float b=1.-abs(bruit(p,per)); s+=a*b*b; p*=2.; per*=2.; a*=.5; } return s; }
vec3 cellules(vec2 p, float per){ // x: distance F1, y: F2, z: identifiant
  ivec2 P=ivec2(int(per)), i=ivec2(floor(p)); vec2 f=fract(p); float a=9.,b=9.,id=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 o=ivec2(x,y), c=_tour(i+o,P); vec2 d=vec2(o)+alea2(c)-f; float q=dot(d,d);
    if(q<a){ b=a; a=q; id=alea(c+77);} else if(q<b) b=q; }
  return vec3(sqrt(a),sqrt(b),id); }
`;

export const MILIEU = `
uniform vec3 uAbsorbe, uBas, uHaut, uSoleil, uHalo; uniform float uDensite, uT, uRayons, uJit; uniform sampler2D uCaust;
vec3 lumiereMilieu(vec3 d){ float h=clamp(d.y*.5+.5,0.,1.); float s=max(dot(d,uSoleil),0.);
  return mix(uBas,uHaut,h*h)+uHalo*(.35*pow(s,4.)+.65*pow(s,24.)); }
// Faisceaux de jour dans l'eau : 8 pas le long du regard, décalés à chaque sous-image.
float faisceaux(vec3 d, float L){ if(uRayons<=0.) return 0.; L=min(L,30.); float s=0., h=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583)))+uJit);
  for(int i=0;i<8;i++){ float x=(float(i)+h)/8.*L; vec3 q=cameraPosition+d*x; vec2 u=(q.xz-uSoleil.xz/max(uSoleil.y,.2)*q.y)*.04+vec2(uT*.006,uT*.004);
    float k=textureLod(uCaust,u,3.).r; s+=k*k*exp(-uDensite*x*1.5); } return s*L/8.*uRayons; }
vec3 traverse(vec3 c, vec3 p){ vec3 v=p-cameraPosition; float d=length(v); v/=d;
  return c*exp(-uAbsorbe*d)+lumiereMilieu(v)*(1.-exp(-uDensite*d))+uHaut*faisceaux(v,d); }
vec3 attenue(vec3 c, vec3 p){ return c*exp(-(uAbsorbe+uDensite)*length(p-cameraPosition)); }
`;

export const CAUSTIQUES = `
uniform float uCaustForce;
vec3 caustiques(vec3 p){ vec2 q=p.xz-uSoleil.xz/max(uSoleil.y,.2)*p.y;
  vec2 a=q*.155+vec2(uT*.017,uT*.011), b=mat2(.8,.6,-.6,.8)*q*.197-vec2(uT*.014,-uT*.019);
  vec3 r; for(int i=0;i<3;i++){ vec2 e=vec2(float(i)*.0011); r[i]=min(texture2D(uCaust,a+e).r,texture2D(uCaust,b+e).r); }
  return r*r*5.*uCaustForce; }
`;
