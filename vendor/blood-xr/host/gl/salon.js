// Velour's three forward shaders share Blood XR's instancing, UBOs and multiview path.
// One guide texture supplies the live hairstyle and the mirror, including in stereo.
export function salonProgram(kind, top, views, layout, blocks) {
  const start = top + '\nprecision highp float;\nprecision highp int;\n'
  const vertex = start + views + '\n' + layout + blocks + common + (kind === 83 ? hairVertex : solidVertex)
  const fragment = start + blocks + shade + (kind === 83 ? hairFragment : solidFragment)
  return { vertex, fragment }
}

const common = `
layout(location=0) in vec3 a_pos;
layout(location=1) in vec4 a_normal;
layout(location=2) in vec2 a_uv;
layout(location=3) in vec3 i_pos;
layout(location=4) in vec4 i_tint;
layout(location=5) in vec4 i_rot;
layout(location=6) in vec4 i_scale;
out vec3 world;
out vec3 normal;
out vec3 pigment;
out vec3 viewDir;
out vec4 details;
out vec3 here;
vec3 turn(vec3 v){ return v + 2.*cross(i_rot.xyz,cross(i_rot.xyz,v)+i_rot.w*v); }
vec3 point(vec3 p){return i_pos + turn(p*i_scale.xyz);}
void finishVertex(vec3 p){
  world = p;
  viewDir = VIEW.eye.xyz - p;
  gl_Position = VIEW.viewproj * vec4(p,1.);
}
`

const solidVertex = `
#if SHADE == 82
uniform highp sampler2D u_texture;
out vec4 whiskers;
vec4 sampleJaw(int j,int first,float u){
  int col=int(u);
  return mix(texelFetch(u_texture,ivec2(j,first+col),0),
             texelFetch(u_texture,ivec2(j,first+col+1),0),fract(u));
}
// A close guard blends the fixed jaw surface into the dynamic fibres. Sample
// the same guide sheet as the long beard, once per vertex rather than per pixel.
vec4 stubble(vec3 p){
  if(p.y>-.008 || p.z<.001)return vec4(0.);
  float a=atan(p.x,p.z);
  float col=clamp((a/2.4+.5)*23.,0.,22.999);
  vec4 bottom=sampleJaw(0,384,col);
  vec4 top=sampleJaw(0,480,col);
  float layer=clamp(4.*(p.y-bottom.y)/max(.003,top.y-bottom.y),0.,3.999);
  int row=384+24*int(layer);
  vec4 root=mix(sampleJaw(0,row,col),sampleJaw(0,row+24,col),fract(layer));
  vec3 tint=mix(sampleJaw(17,row,col).rgb,sampleJaw(17,row+24,col).rgb,fract(layer));
  float mask=(1.-smoothstep(top.y-.006,top.y+.009,p.y))
               *smoothstep(bottom.y-.023,bottom.y-.004,p.y)
               *(1.-smoothstep(1.15,1.32,abs(a)));
  mask*=smoothstep(.0008,.007,root.w);
  float u=clamp((p.x/.052+.5)*15.,0.,14.999);
  vec4 lip=sampleJaw(0,504,u);
  float lipMask=(1.-smoothstep(.023,.033,abs(p.x)))*smoothstep(.057,.077,p.z)
      *(1.-smoothstep(lip.y-.001,lip.y+.003,p.y))
      *smoothstep(lip.y-.011,lip.y-.006,p.y)*smoothstep(.0008,.007,lip.w);
  return vec4(mix(tint,sampleJaw(17,504,u).rgb,step(mask,lipMask)),max(mask,lipMask));
}
#endif
void main(){
  uint rgb=uint(a_uv.x);
  pigment=vec3(uvec3(rgb >> 16, rgb >> 8, rgb)&255u)/255.*i_tint.rgb;
  here=a_pos;
  normal=turn(a_normal.xyz * sign(i_scale.xyz));
  details = vec4(a_uv.y,i_scale.w,0.,0.);
#if SHADE == 82
  whiskers=i_scale.w>=256.?stubble(here):vec4(0.);
  uint d=uint(a_uv.y);
  vec4 delta=(vec4(uvec4(d, d>>6, d>>12, d>>18)&63u)-32.)*.00045;
  float closing=mod(i_scale.w,2.);
  float smile=floor(mod(i_scale.w,256.)*.5)*.01;
  here.yz+=delta.xy*closing;
  here.xy+=delta.zw*smile;
  here.z-=length(delta.zw)*.26*smile;
  // Blend the lower neck back into the unpitched collar in chair space.
  // The transformed z axis includes the sign of the reflected instance.
  if(here.y<-.074){
    float weight=smoothstep(.076,.119,-here.y-.031*smoothstep(.009,.059,here.z));
    vec2 shaft=here.yz-vec2(-.107,-.017);
    float c=turn(vec3(0.,1.,0.)).y;
    float s=-turn(vec3(0.,0.,sign(i_scale.z))).y;
    here.yz+=weight*(vec2(c*shaft.x+s*shaft.y,c*shaft.y-s*shaft.x)-shaft);
  }
#endif
  finishVertex(point(here));
}
`

const shade = `
in vec3 world;
in vec3 normal;
in vec3 pigment;
in vec3 viewDir;
in vec4 details;
in vec3 here;
out vec4 color;
const vec3 keyLight=vec3(-.525,.657,.541);
const vec3 warm=vec3(1.,.789,.568);
const vec3 rimLight=vec3(.775,.48,-.410);
float sat(float f){ return clamp(f,0.,1.); }
float sq(float x){ return x*x; }
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3 += dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec3 film(vec3 c){
  c=max(c,vec3(0.));
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  return pow(clamp(c,0.,1.),vec3(.45455));
}
`

const solidFragment = `
#if SHADE == 82
in vec4 whiskers;
#endif
float band(float x,float w){return 1.-smoothstep(w*.3,w,abs(x));}
vec3 roomReflection(vec3 R){
  float ceiling=smoothstep(-.5,.7,R.y);
  float lamps=band(R.y-.54,.135)+band(R.y+.07,.035)*.7;
  float strip=band(abs(R.x)-.68,.075);
  return mix(vec3(.068,.03,.023),vec3(.55,.47,.397),ceiling)+
     (lamps+strip)*warm*2.2+vec3(3.1)*pow(max(0.,dot(R,keyLight)),18.);
}
void main(){
  vec3 N=normalize(normal);
  vec3 V=normalize(viewDir);
  float ndv=sat(dot(N,V));
  float k=sat(dot(N,keyLight));
  float r=sat(dot(N,rimLight));
  float fres=pow(1.-ndv,3.);
  vec3 H=normalize(keyLight+V);
  vec3 spec=vec3(pow(sat(dot(H,N)),36.));
  vec3 base=pigment*pigment;
  vec3 result;
#if SHADE == 82
  // Soft wrap lighting and color bleed at the terminator.
  float facing=sat(.46+.54*dot(N,keyLight));
  float fill=sat(.53+.47*dot(N,vec3(.5,.12,.84)));
  vec3 light=mix(vec3(.55,.29,.22),vec3(1.,.92,.89),facing);
  result=base*(.34+facing*.57+fill*.20)*light;
  result+=warm*(.07*spec+.22*fres*r+.017*pow(k,6.));
  result+=base*vec3(.9,.5,.36)*r*r*.7;
  float shadow=1.-.30*smoothstep(.028,.088,here.y);
  shadow*=.42+.58*smoothstep(-.147,-.067,here.y);
  shadow*=.72+.28*smoothstep(.045,.075,here.z);
  float lips=band(here.y+.061,.017)*band(here.x,.031)*smoothstep(.079,.091,here.z);
  result=mix(result,result*vec3(.88,.60,.65)+spec*.024,lips);
  float blush=band(abs(here.x)-.046,.024)*band(here.y+.025,.028)*smoothstep(.05,.072,here.z);
  result+=vec3(.045,-.008,.003)*blush;
  result*=shadow;
  result*=.975+.05*hash(floor(here.xy*1640.+here.z*99.));
  if(whiskers.w>0.){
    vec2 jaw=vec2(here.x+sign(here.x)*(.08-here.z)+here.y*sign(here.x)*.19,here.y);
    float grain=hash(floor(jaw*vec2(2530.,1260.)));
    float amount=clamp(whiskers.w*(.54+.82*grain),0.,.98);
    result=mix(result,whiskers.rgb*whiskers.rgb*(.16+.43*grain)*light,amount);
  }
#else
  int m=int(details.x+.5);
  float ev=details.y;
  float light=mix(.32,.8,N.y*.5+.5)+.38*k+.20*r;
  vec3 R=reflect(-V,N);
  vec3 roomPos=vec3(abs(world.x),world.y,world.z);
  float bulb=length(roomPos-vec3(.65,1.548,-1.419));
  float counter=band(abs(world.x)-.60,.52)*band(world.y-.87,.18)*band(world.z+1.36,.24);
  float track=band(abs(world.x)-.46,.22)*band(world.z+1.55,.32);
  float wallFade=smoothstep(-1.2,-.78,world.z);
  result=base*light;
  if(m==1 || m==11){
    result=base*(roomReflection(R)*.76+.13+spec*.44)+fres*.12;
  }else if(m==2){
    result+=.093*roomReflection(R)+spec*.065;
  }else if(m==3){
    result=base*4.2;
  }else if(m==4){
    result+=base*pow(fres,.7)*1.7+spec*.021+warm*.021*fres;
  }else if(m==5){
    float pool=.5+.5*cos(here.x*5.3+here.z*4.);
    result*=.3+pool*1.2*(.3+.7*band(here.y-1.42,1.3));
  }else if(m==6 || m==7){
    vec2 q=here.xz+here.y*vec2(.3,1.2);
    float wave=sin(q.x*9.+sin(q.y*4.3)+.5*sin(q.y*13.+q.x*22.));
    result*=m==6?.84+.1*wave+.06*sin(q.x*129.+wave*4.):.95-.19*band(wave,.13);
    result+=.037*roomReflection(R);
  }else if(m==8){result+=spec*.022;}
  else if(m==9){result=base*1.5;}
  else if(m==10){
    // A single corneal surface spans the colored iris, pupil and moist sclera.
    // The iris sits *under* the lid: a blink occludes it at every view angle.
    vec2 iris=(here.xy-vec2(sign(here.x)*.0308,-.00072))/.00624;
    float radius=length(iris);
    float edge=max(fwidth(radius),.019);
    float ring=1.-smoothstep(.99-edge,1.+edge,radius);
    float pupil=1.-smoothstep(.48-edge,.48+edge,radius);
    float angle=atan(iris.y,iris.x);
    float fibers=sin(angle*31.+.23*radius)+.66*sin(angle*83.-1.7*radius)+.5*sin(angle*167.);
    vec3 disk=base*(.70+.15*fibers+.6*iris.y*-.68)+vec3(.025,.015,.009);
    disk*=1.-.73*smoothstep(.81,.98,radius);
    disk=mix(disk,vec3(.003,.002,.003),pupil);
    vec3 white=vec3(.69,.59,.52)*(.52+.38*ndv+.18*k);
    result=mix(white,disk,ring);
    result*=.39+.61*smoothstep(-.003,.004,-here.y);
    vec2 q=iris+vec2(.37,-.32);
    result+=vec3(2.)*(1.-smoothstep(.075,.138+edge*.52,length(q)));
    result+=vec3(.76)*(1.-smoothstep(.042,.092+edge*.53,length(iris-vec2(.45,-.27))));
    result+=vec3(.17)*pow(sat(dot(N,H)),184.);
  }else if(m==12){result=base*.12+.065*roomReflection(R);}
  else if(m==13){ result=base*light+spec*.03+warm*.055*fres; }
  else if(m==14){
    float d=length(world.xz-vec2(0.,-.65));
    result=base*(.44+.56*smoothstep(.27,1.28,d));
    result+=roomReflection(R)*.048;
  }
  else if(m==15){result=base;}
  else if(m==16){result=base*3.;}
  else if(m==17){result=base*light+.42*warm*fres+spec*.21;}
  if(m!=3 && m!=10 && m!=9) result*=clamp(1.+ev,.5,1.65);
  if(m==16){
    result*=vec3(1.0,.77,.60)*(.64+.94*ndv);
  }else if(m!=3&&m!=9&&m!=10){
    float bounced=1.7*exp(-3.8*bulb)+.44*track;
    vec3 wash=mix(vec3(.41,.30,.29)+warm*bounced,vec3(1.),wallFade);
    result*=wash*(1.-counter*.39);
    result+=warm*(.64*exp(-15.*bulb)+.075*exp(-4.8*bulb)+.055*track);
  }
  float nearRoom=1.-smoothstep(1.25,4.95,length(viewDir));
  result *= .39+.61*nearRoom;
#endif
  color=vec4(film(result*.75),1.);
}
`

const hairVertex = `
out vec3 localPos;
out float traced;
uniform highp sampler2D u_texture;
vec4 strand(int j,int i){return texelFetch(u_texture,ivec2(j,i),0);}
void main(){
  int i=int(a_pos.x);
  int j=max(0,int(a_pos.y));
  float across=a_pos.z;
  float t=a_pos.y/16.;
  vec4 node=strand(j,i);
  localPos=node.xyz;
  float cut=strand(0,i).w;
  node.w=strand(1,i).w;
  traced=(i<384?strand(16,i).w:0.)*(1.-smoothstep(.032,.048,cut));
  float shortness=1.-smoothstep(.004,.017,cut);
  if(cut<(i<384?.010:.004) && t>=0.){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  vec4 root=strand(17,i);
  vec4 mid=strand(18,i);
  vec4 tip=strand(19,i);
  vec4 info=strand(20,i);
  if(t<0.){
    float cropped=smoothstep(.001,.011,cut);
    pigment=root.rgb*mix(1.01,.62,smoothstep(.01,.04,cut));
    normal=turn(normalize(node.xyz)*sign(i_scale.xyz));
    here=vec3(0.,-1.,0.);
    details=vec4(cropped,shortness,0.,0.);
    float bed=1.005+smoothstep(.002,.019,cut)*(1.-smoothstep(.019,.055,cut))*.094;
    finishVertex(point(node.xyz*bed));
    return;
  }
  vec3 a=strand(max(j-1,0),i).xyz;
  vec3 b=node.xyz;
  vec3 c=strand(min(j+1,16),i).xyz;
  vec3 d=strand(min(j+2,16),i).xyz;
  float u=fract(a_pos.y);
  // Uniform cubic B-spline. Extrapolate once past either endpoint so the
  // interpolated root stays planted and a cut lands at exactly its contact.
  if(j==0)a=2.*b-c;
  if(j==15)d=2.*c-b;
  if(j==16){c=2.*b-a;d=2.*c-b;}
  vec3 U=.5*(c-a);
  vec3 B=.5*(a-2.*b+c);
  vec3 D=(3.*(b-c)+d-a)/6.;
  localPos=(a+4.*b+c)/6.+u*(U+u*(B+u*D));
  if(i<384)localPos*=1.+.011*(1.-smoothstep(0.,.062,t));
  else{
    // Distribute facial hairs along the local jaw tangent so the individual
    // whiskers remain attached as the viewer circles the chair.
    vec3 start=strand(0,i).xyz;
    bool lip=i>=504;
    float seed=a_uv.x;
    float angle=lip?0.:(float((i-384)%24)/23.-.5)*2.4;
    vec3 along=vec3(cos(angle),0.,-sin(angle));
    vec3 outwards=vec3(sin(angle),0.,cos(angle));
    float range=lip?.0024:.0056;
    float fraction=mix(.59,1.,seed);
    localPos=mix(start,localPos,lip?fraction*.78:fraction);
    localPos+=along*((a_normal.x+.12*sin(seed*34.+t*3.))*range);
    localPos+=outwards*t*range*(.33+.31*cos(seed*84.+t));
    localPos.y+=(fract(seed*41.7)-.5)*(lip?.0028:.005);
  }
  vec3 p=point(localPos);
  vec3 du=turn((U+u*(2.*B+3.*u*D))*i_scale.xyz);
  vec3 tangent=normalize(du+vec3(0.,-1e-7,0.));
  vec3 eye=normalize(VIEW.eye.xyz-p);
  vec3 left=normalize(cross(tangent,eye)+vec3(.000001,0.,0.));
  vec3 outward=normalize(cross(left,tangent));
  float seed=a_uv.x;
  float facial=step(383.5,a_pos.x);
  float fresh=step(1.5,info.w)*(1.-facial)*step(.045,cut);
  float silk=1.-root.w;
  float fine=1.-smoothstep(.1,.6,a_normal.z);
  float waviness=sin(seed*36.7+t*9.)*(.10+.41*info.y+.15*fine)*silk*(1.-shortness);
  float diameter=node.w*mix(.94,1.1,sin(seed*117.)*.5+.5);
  float nearRoot=smoothstep(0.,mix(.125,.16,facial),t);
  float atEnd=smoothstep(mix(.72+seed*.17,.942+.046*seed,fresh),1.,t);
  diameter*=mix(.66,.24,facial)*(1.-nearRoot)+nearRoot;
  diameter*=mix(1.,.12,shortness)*(1.-mix(.97,.24,fresh)*atEnd);
  if(i<384){
    diameter*=mix(.11,1.,smoothstep(.010,.033,cut));
    diameter*=mix(.6,1.,nearRoot);
  }else diameter*=mix(.74,1.01,seed);
  float offset=(a_normal.x*1.55+waviness)*mix(.64,1.,nearRoot)*(1.-facial);
  p+=left*diameter*(offset+across*a_normal.z);
  p+=outward*(.00036*sin(11.*t+seed*7.)*nearRoot);
  p+=outward*diameter*a_normal.y*nearRoot;
  pigment=mix(root.rgb,mid.rgb,smoothstep(0.,.54,t));
  pigment=mix(pigment,tip.rgb,smoothstep(.46,1.,t));
  pigment*=tip.w*mix(.78,1.,smoothstep(0.,.215,t));
  normal=tangent;
  here=vec3(across,t,seed+2.*facial);
  details=vec4(root.w,mid.w,info.x,info.z);
  finishVertex(p);
}
`

const hairFragment = `
in vec3 localPos;
in float traced;
uniform highp sampler2D u_texture;
float etch(ivec2 coord){
  int i=clamp(coord.y,0,143)*256+(coord.x&255);
  int word=i/12;
  uint data=uint(texelFetch(u_texture,ivec2(2+word%8,word/8),0).w);
  return float((data>>uint((i%12)*2))&3u)/3.;
}
float blade(vec3 p){
  vec3 unit=normalize((p-vec3(0.,.001,-.009))*vec3(11.627907,8.695653,10.204082));
  vec2 uv=vec2(atan(unit.x,unit.z)*.15915494+.5,acos(clamp(unit.y,-1.,1.))*.31830989)*vec2(256.,144.)-.5;
  ivec2 cell=ivec2(floor(uv));
  vec2 f=fract(uv);
  return mix(mix(etch(cell),etch(cell+ivec2(1,0)),f.x),
             mix(etch(cell+ivec2(0,1)),etch(cell+ivec2(1)),f.x),f.y);
}
float silk(vec3 T, vec3 H, float bias, float focus){
  float t=dot(T,H)+bias;
  return exp(-focus*t*t);
}
// Thin bright menisci around tiny bubbles, attached to the moving lock.
vec2 bubbles(vec2 p){
  vec2 grid=floor(p);
  vec2 q=fract(p)-.5;
  float n=hash(grid);
  q+=vec2(n-.5,hash(grid.yx+77.)-.5)*.25;
  float r=.193+n*.17;
  float d=length(q)-r;
  float border=1.-smoothstep(.026,.133,abs(d));
  float glint=1.-smoothstep(.04,.128,length(q-vec2(-.084,.091)));
  return vec2((1.-smoothstep(-.016,.052,d))*.36,border*.37+glint*.77);
}
void main(){
  vec3 T=normalize(normal);
  vec3 V=normalize(viewDir);
  float across=here.x;
  float seed=fract(here.z);
  float facial=step(1.5,here.z);
  float wet=details.x;
  if(traced>.39&&blade(localPos)*traced>.49) discard;
  if (here.y < 0.) {
    float grain=hash(floor((vec2(atan(localPos.x,localPos.z),0.)*vec2(.097,0.)+localPos.xy*vec2(.18,1.))*2140.));
    if(wet<.003||grain>wet)discard;
    color=vec4(film(pigment*pigment*(.3+.27*grain+.14*dot(T,keyLight))),1.);
    return;
  }
  float phase=across*15.+seed*27.+.45*sin(here.y*12.+seed*20.);
  float AA=1.-smoothstep(1.75,5.8,fwidth(phase));
  float strand=.51+(.31*sin(phase*1.58)+.15*sin(phase*2.76+3.)+.19*sin(phase*.64))*AA;
  if (abs(across)>.9+strand*.136) discard;
  vec3 side=normalize(cross(T,V));
  vec3 N=normalize(cross(side,T)+side*across*.48);
  float glint=(strand-.5)*.053;
  vec3 H=normalize(keyLight+V);
  float lobe=silk(T,H,.044+glint,54.+wet*55.);
  lobe+=.45*silk(T,H,-.123+glint,28.);
  lobe*=sat(.3+.7*dot(N,keyLight));
  float rim=silk(T,normalize(V+rimLight),-.027+glint,34.);
  float light=.37+.41*dot(N,keyLight)+.19*strand;
  float radial=length(localPos.xz);
  float depth=clamp((radial-.062)*15.+(localPos.y-.02)*2.5,.23,1.);
  float hairline=1.-smoothstep(.0,.089,here.y);
  float occ=mix(.29,1.,depth)*(1.-.32*hairline);
  float bounce=.5+.5*sin(localPos.y*48.+localPos.x*7.2+localPos.z*5.);
  float silkBand=exp(-sq((localPos.y-.065)*40.-localPos.x*4.6));
  float ends=smoothstep(.58,.96,here.y);
  float strandID=.5+.5*sin(seed*63.);
  float grain=.57+.78*strand+.06*sin(seed*382.);
  vec3 base=pigment*pigment;
  vec3 c=base*light*(1.-wet*.45)*grain;
  c*=occ*(.81+.29*bounce+.09*strandID);
  float spec=(.037+.16*details.y+.16*wet)*grain;
  spec*=occ*(.78+silkBand*.62+.25*bounce);
  c+=warm*.029*silkBand*(.28+strand)*occ;
  c+=.033*warm*sq(bounce)*strand*ends*occ;
  c+=(1.16*lobe*(.63+.37*sq(1.-abs(across)))+.58*rim)*spec*(warm*.54+pigment*.65);
  c*=1.-across*across*.125;
  c*=mix(1.,.73+.27*strand,facial);
  c=mix(c,vec3(.32,.28,.27)+.67*lobe,details.w);
  if(details.z>.001){
    vec2 uv=vec2(across*.88+seed*155.,here.y*32.);
    vec2 foam=bubbles(uv);
    foam+=bubbles(uv*2.6+.37)*.45;
    float suds=.5+.21*sin(uv.y+seed*2.)+.15*sin(seed*32.+uv.y*2.)+.14*strand;
    float deposit=details.z*(.42+.45*suds+.38*foam.x-.35*here.y);
    float lather=smoothstep(.09,.9,deposit);
    vec3 soap=vec3(.76,.72,.7)*(.56*light+.19*suds+.14*occ)+vec3(.84,.93,1.)*foam.y;
    c=mix(c,soap,lather*.88);
  }
  color=vec4(film(c*.70),1.);
}
`
