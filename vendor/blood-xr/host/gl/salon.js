// Velour's four forward shaders share Blood XR's instancing, UBOs and multiview path.
// One guide texture supplies the live hairstyle and the mirror, including in stereo.
export function salonProgram(kind, top, views, layout, blocks) {
  const start = top + '\nprecision highp float;\nprecision highp int;\n'
  const vertex = start + views + '\n' + layout + blocks + common + (kind === 83 ? hairVertex : kind === 84 ? handVertex : solidVertex)
  const fragment = start + blocks + shade + (kind === 83 ? hairFragment : kind === 84 ? handFragment : solidFragment)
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
layout(location=9) in vec4 a_skin;
out vec4 skinUV;
uniform highp sampler2D u_texture;
out vec4 whiskers;
out vec4 roots;
out vec3 coating;
flat out float etched;
vec4 scalpSample(int i){
  return vec4(texelFetch(u_texture,ivec2(17,i),0).rgb,texelFetch(u_texture,ivec2(0,i),0).w);
}
// Project the 12 by 32 guide grid back onto the real head. The shortest
// levels of a fade sit directly on each client's own temple and neckline.
vec4 scalp(vec3 p){
  coating=vec3(0.);
  if(p.y<-.09 || (p.z>.025 && p.y<.007))return vec4(0.);
  vec3 n=normalize((p-vec3(0.,.001,-.009))*vec3(11.628,8.696,10.204));
  float f=normalize(n.xz+vec2(.0001)).y;
  float extent=1.59-.51*clamp(f*1.25,0.,1.)+.61*clamp(-f*1.5,0.,1.);
  float h=acos(clamp(n.y,-1.,1.));
  float row=clamp(12.*pow(h/extent,1.5625)-.68,0.,10.999);
  float col=31.*fract(atan(n.x,n.z)*.15915494+1.);
  int i=32*int(row)+int(col);
  vec4 a=mix(scalpSample(i),scalpSample(i+1),fract(col));
  vec4 b=mix(scalpSample(i+32),scalpSample(i+33),fract(col));
  vec4 base=mix(a,b,fract(row));
  if(base.w<.052){
    int j=i+(fract(row)>.5?32:0)+(fract(col)>.5?1:0);
    coating=vec3(texelFetch(u_texture,ivec2(17,j),0).w,texelFetch(u_texture,ivec2(20,j),0).xz);
  }
  return base;
}
// The six unused columns of W form a contiguous 64 by 48 light field.
// Compare before filtering. A missed texel must not erase the cast shadow.
float hairDepth(ivec2 cell,float z){
  int i=clamp(cell.y,0,47)*64+clamp(cell.x,0,63);
  float d=texelFetch(u_texture,ivec2(10+i%6,i/6),0).w;
  return smoothstep(.002,.033,d-z);
}
float hairShade(vec3 p){
  float up=.8*p.y+.6*p.z;
  float d=.96*up-.28*p.x;
  vec2 uv=vec2(.96*p.x+.28*up,.6*p.y-.8*p.z)*200.+vec2(31.5,23.5);
  ivec2 cell=ivec2(floor(uv));
  vec2 t=fract(uv);
  return mix(mix(hairDepth(cell,d),hairDepth(cell+ivec2(1,0),d),t.x),
             mix(hairDepth(cell+ivec2(0,1),d),hairDepth(cell+ivec2(1,1),d),t.x),t.y);
}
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
  float col=clamp((a/2.73+.5)*23.,0.,22.999);
  vec4 bottom=sampleJaw(0,384,col);
  vec4 top=sampleJaw(0,480,col);
  float layer=clamp(4.*(p.y-bottom.y)/max(.003,top.y-bottom.y),0.,3.999);
  int row=384+24*int(layer);
  vec4 root=mix(sampleJaw(0,row,col),sampleJaw(0,row+24,col),fract(layer));
  vec3 tint=mix(sampleJaw(17,row,col).rgb,sampleJaw(17,row+24,col).rgb,fract(layer));
  float mask=(1.-smoothstep(top.y-.006,top.y+.009,p.y))
               *smoothstep(bottom.y-.023,bottom.y-.004,p.y)
               *(1.-smoothstep(1.28,1.459,abs(a)));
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
  // The last channel carries the complexion's depth and how far a point
  // follows the lower jaw. Lips part along their own seam.
  float packed=floor(a_skin.w*65535.+.5);
  float hinge=mod(packed,256.)/255.;
  skinUV=vec4(a_skin.xyz,floor(packed/256.)/255.);
  roots=scalp(here);
  etched=texelFetch(u_texture,ivec2(16,0),0).w;
  whiskers=mod(i_scale.w,512.)>=256.?stubble(here):vec4(0.);
  details.w=mod(floor(i_scale.w/512.),4.);
  uint d=uint(a_uv.y);
  vec4 delta=(vec4(uvec4(d, d>>6, d>>12, d>>18)&63u)-32.)*.00045;
  float closing=mod(i_scale.w,2.);
  float smile=floor(mod(i_scale.w,256.)*.5)*.01;
  // The skin's own color comes from its vertices, so its tint is free to
  // carry three muscles: brows up, brows together and lips forward.
  pigment=vec3(uvec3(rgb >> 16, rgb >> 8, rgb)&255u)/255.;
  float raised=i_tint.r,knit=i_tint.g,pout=i_tint.b;
  vec3 at=here;
  float ax=abs(at.x),sx=sign(at.x);
  float front=smoothstep(.030,.058,at.z);
  // Rested eyes sit a little wider than the scan. A smile narrows them.
  here.yz+=delta.xy*(closing-(.19+.11*raised-.13*smile-.20*knit)*(1.-closing));
  // Corners travel out more than up, or a smile turns into a smirk.
  here.xy+=delta.zw*vec2(1.45,.66)*smile;
  here.z-=length(delta.zw)*.24*smile;
  float brows=front*smoothstep(.003,.017,at.y)*(1.-smoothstep(.026,.062,at.y))*(1.-smoothstep(.048,.068,ax));
  float inner=1.-smoothstep(.010,.036,ax);
  here.y+=brows*(.0050*raised-.0036*knit*inner);
  here.x-=sx*brows*.0028*knit*inner*smoothstep(0.,.006,ax);
  // Cheeks lift and fill, and push the lower lids up.
  vec2 apple=vec2(ax-.041,at.y+.030)/vec2(.021,.019);
  float cheek=front*exp(-dot(apple,apple));
  here+=cheek*smile*vec3(sx*.0018,.0034,.0036);
  float lid=front*(1.-smoothstep(.002,.012,abs(at.y+.0125)))*(1.-smoothstep(.009,.024,abs(ax-.031)));
  here.y+=lid*(.0021*smile+.0024*knit);
  float mouth=front*(1.-smoothstep(.010,.030,abs(at.y+.0635)))*(1.-smoothstep(.022,.041,ax));
  here.x*=1.-.27*pout*mouth;
  here.z+=.0046*pout*mouth;
  // An open smile bares the upper teeth.
  here.y+=mouth*(1.-hinge)*.0021*smile*smile*step(at.y,-.0505);
  float open=floor(i_scale.w/2048.)/31.*.17*hinge;
  vec2 jawbone=here.yz-vec2(-.018,.012);
  here.yz+=vec2(-open*jawbone.y,open*jawbone.x);
  // The back of the neck faces away from the key. Avoid projecting
  // an additional hard shadow through the skull onto that surface.
  float keyCos=dot(a_normal.xyz,vec3(-.28,.768,.576));
  details.z=hairShade(here)*smoothstep(-.54,.26,keyCos);
  // Blend the lower neck back into the unpitched collar in chair space.
  // The transformed z axis includes the sign of the reflected instance.
  if(here.y<-.074){
    float weight=smoothstep(.076,.119,-here.y-.031*smoothstep(.009,.059,here.z));
    vec2 shaft=here.yz-vec2(-.107,-.017);
    float c=turn(vec3(0.,1.,0.)).y;
    float s=-turn(vec3(0.,0.,sign(i_scale.z))).y;
    here.yz+=weight*(vec2(c*shaft.x+s*shaft.y,c*shaft.y-s*shaft.x)-shaft);
  }
#else
  if(a_uv.y>=19. && a_uv.y<21.) {
    // A pinned comb follows the head while the hem hangs vertically.
    // The mentor's moving jaw is packed into material 23, not the veil.
    vec2 offset=here.yz-vec2(-.038,-.204);
    float c=turn(vec3(0.,1.,0.)).y;
    float s=turn(vec3(0.,0.,sign(i_scale.z))).y;
    here.yz+=smoothstep(.003,.115,-here.y)*(vec2(c*offset.x+s*offset.y,c*offset.y-s*offset.x)-offset);
  }
  if(i_scale.w>4.&&i_scale.w<1024.){
    // Someone across the room is talking. The jaw rides on the light level.
    float level=floor((i_scale.w+4.)*.125);
    details.y=i_scale.w-8.*level;
    if(a_uv.y>=23.&&a_uv.y<24.){
      float open=level/31.*.17*fract(a_uv.y)/.9;
      vec2 jawbone=here.yz-vec2(-.018,.012);
      here.yz+=vec2(-open*jawbone.y,open*jawbone.x);
    }
  }
  if(i_scale.w>1024.){
    // Packed head-local gaze for both irises. The eyelid belongs to the skin
    // and occludes this sphere, including in profile and in the mirror.
    float preset=mod(floor(i_scale.w/1048576.),4.);
    float brow=mod(floor(i_scale.w/16384.),64.);
    float knit=floor(i_scale.w/4194304.)/3.;
    details.y=preset==1.?.35:preset==2.?-.35:preset==3.?.59:0.;
    details.zw=vec2(mod(i_scale.w,128.),mod(floor(i_scale.w/128.),128.))/63.-1.;
    if(a_uv.y==18.) {
      float outer=clamp((abs(here.x)-.012)*36.,0.,1.);
      float inside=1.-smoothstep(.010,.036,abs(here.x));
      float rise=(brow-20.)*.000139*(.94-.18*outer)-.0036*knit*inside;
      here.y+=rise;
      here.x-=sign(here.x)*.0028*knit*inside;
      here.z-=rise*.24;
    }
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
// Smooth value noise for anything soft: lather, cloth, skin.
float cloud(vec3 p){
  vec3 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 q=i.xy+i.z*vec2(37.,17.);
  vec4 a=vec4(hash(q),hash(q+vec2(1.,0.)),hash(q+vec2(0.,1.)),hash(q+vec2(1.,1.)));
  q+=vec2(37.,17.);
  vec4 b=vec4(hash(q),hash(q+vec2(1.,0.)),hash(q+vec2(0.,1.)),hash(q+vec2(1.,1.)));
  vec4 m=mix(a,b,f.z);
  vec2 n=mix(m.xz,m.yw,f.x);
  return mix(n.x,n.y,f.y);
}
// Creamy lather. Broad mounds, a froth of small bubbles that melts away
// before it can shimmer, and light that sinks in a little.
vec3 lather(vec3 p,float light,out float height){
  float px=max(length(fwidth(p)),.00002);
  float mound=cloud(p*82.),puff=cloud(p*210.+9.);
  float froth=cloud(p*640.)*(1.-smoothstep(.0005,.0016,px))+.5*smoothstep(.0005,.0016,px);
  height=.58*mound+.30*puff+.12*froth;
  float hollow=smoothstep(.16,.62,height);
  vec3 cream=mix(vec3(.88,.86,.84),vec3(.98,.965,.94),hollow);
  return cream*cream*(.20+.62*light)+vec3(.07,.08,.09)*smoothstep(.62,.86,froth)*hollow;
}
vec3 lampTint(float preset){
  if(preset<.5)return vec3(1.);
  if(preset<1.5)return vec3(1.11,1.22,1.32);
  if(preset<2.5)return vec3(.79,.64,.54);
  return vec3(1.37,1.31,1.39);
}
vec3 film(vec3 c){
  c=max(c,vec3(0.));
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  return pow(clamp(c,0.,1.),vec3(.45455));
}
`

const design = `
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
`

const solidFragment = `
#if SHADE == 82
in vec4 whiskers;
in vec4 roots;
in vec3 coating;
flat in float etched;
${design}
in vec4 skinUV;
uniform highp sampler2D u_detail;
#endif
float band(float x,float w){return 1.-smoothstep(w*.3,w,abs(x));}
vec3 roomReflection(vec3 R){
  float ceiling=smoothstep(-.5,.7,R.y);
  float lamps=band(R.y-.54,.135)+band(R.y+.07,.035)*.7;
  float strip=band(abs(R.x)-.68,.075);
  return mix(vec3(.068,.03,.023),vec3(.55,.47,.397),ceiling)+
     (lamps+strip)*warm*2.2+vec3(3.1)*pow(max(0.,dot(R,keyLight)),18.);
}
#if SHADE == 81
// A wet evening street beyond the glass. Every layer is a real distance from
// the eye, so the two eyes and a moving head see depth, not a poster.
vec3 block(vec3 p,vec3 dir,float depth,float width,float tall,float seed,vec3 behind){
  vec2 q=p.xy+dir.xy/max(.12,abs(dir.z))*depth;
  float col=floor(q.x/width);
  float h=hash(vec2(col,seed));
  float roof=tall*(.45+.75*h)-3.2;
  float aa=fwidth(q.y)+.0001;
  float inside=1.-smoothstep(roof-aa,roof+aa,q.y);
  vec2 cell=vec2(fract(q.x/width)*floor(3.+3.*h),(q.y+90.)/1.55);
  vec2 id=floor(cell)+vec2(col*17.,seed*31.);
  vec2 f=fract(cell);
  vec2 soft=fwidth(cell)+.02;
  float pane=smoothstep(.20-soft.x,.20+soft.x,f.x)*(1.-smoothstep(.80-soft.x,.80+soft.x,f.x))*
             smoothstep(.24-soft.y,.24+soft.y,f.y)*(1.-smoothstep(.76-soft.y,.76+soft.y,f.y));
  pane=mix(pane,.33,clamp(max(soft.x,soft.y)*1.6-.3,0.,1.));
  float r=hash(id);
  vec3 lamp=mix(vec3(1.,.62,.27),vec3(.62,.74,1.),step(.80,hash(id+7.)));
  vec3 wall=mix(vec3(.030,.021,.041),behind,.42);
  return mix(behind,wall+lamp*pane*step(.64,r)*(.12+.52*hash(id+3.)),inside);
}
vec3 evening(vec3 p,vec3 dir){
  float time=mod(e_lamp_color.w,512.);
  // Drops bend the view. A few run down the pane.
  vec2 g=p.xy*vec2(34.,19.);
  float lane=hash(vec2(floor(g.x),4.));
  float run=fract(g.y*.16+time*(.05+.11*lane)+lane*7.);
  vec2 d=vec2(fract(g.x)-.5-.16*sin(g.y*1.7+lane*9.),(run-.5)*2.3);
  float drop=smoothstep(.30,.06,length(d*vec2(1.5,2.6)))*step(.38,lane);
  float trail=smoothstep(.17,.02,abs(d.x))*smoothstep(0.,.5,run-.5)*.20*step(.38,lane);
  vec2 bead=fract(p.xy*61.)-.5;
  float mist=smoothstep(.27,.10,length(bead))*step(.80,hash(floor(p.xy*61.)));
  dir=normalize(dir+vec3((d*drop*.55+bead*mist*.8),0.));
  float up=dir.y/max(.12,abs(dir.z));
  vec3 sky=mix(vec3(.31,.128,.118),vec3(.040,.034,.088),smoothstep(-.02,.85,up));
  vec3 c=sky;
  c=block(p,dir,58.,7.,30.,3.,c);
  c=block(p,dir,27.,5.4,15.5,11.,c);
  // Street lamps and passing headlights, soft with distance.
  vec2 s=p.xy+dir.xy/max(.12,abs(dir.z))*13.;
  float street=1.-smoothstep(-3.6,-1.1,s.y);
  c=mix(c,vec3(.055,.032,.040),street*.7);
  float post=(fract(s.x/4.6+.3)-.5)*4.6;
  c+=vec3(1.,.60,.27)*(.9*exp(-9.*(post*post+(s.y-.35)*(s.y-.35)))+.10*exp(-.7*(post*post+(s.y-.35)*(s.y-.35))));
  float car=(fract(s.x/15.+time*.032)-.5)*15.;
  float back=(fract(s.x/19.-time*.026)-.5)*19.;
  float low=(s.y+2.25)*(s.y+2.25);
  c+=vec3(1.,.90,.72)*.55*exp(-5.*(car*car+low))+vec3(1.,.13,.09)*.50*exp(-7.*(back*back+(s.y+2.0)*(s.y+2.0)));
  c+=vec3(1.,.82,.62)*(drop*.05+mist*.035+trail*.10);
  return c*1.25;
}
#endif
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
  // The albedo atlas contains only the central face chart. At the hairline
  // fade back to the clean scalp, so every degree of shaving is supported.
  vec3 albedo=texture(u_detail,skinUV.xy,-.34).rgb;
  float coverage=smoothstep(.79,1.,skinUV.z)*(1.-smoothstep(.032,.054,here.y))*
    smoothstep(.015,.046,here.z)*(1.-smoothstep(.065,.077,abs(here.x)));
  vec3 tone=(albedo*1.025+.009)*sq(skinUV.w*1.5);
  base=mix(base,tone,.86*coverage);
  // Painted albedo runs orange in the deepest complexions. Bring them back
  // to brown without touching lighter skin.
  float depth=dot(base,vec3(.3,.55,.15));
  base=mix(depth*vec3(1.24,.95,.78),base,mix(.42,1.,smoothstep(.05,.36,depth)));
  // The complexion map doubles as relief: darker creases and pores sit
  // lower. Screen derivatives turn it into a normal for no extra texture.
  float relief=dot(albedo,vec3(.4,.4,.2));
  vec3 dx=dFdx(world),dy=dFdy(world);
  vec3 r1=cross(dy,N),r2=cross(N,dx);
  float det=dot(dx,r1);
  vec3 slope=sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2);
  // Relief ends well inside the map, and no edge may bend the light far.
  float inside=smoothstep(.55,1.,coverage)*smoothstep(.93,1.,skinUV.z);
  vec3 bend=.0052*inside*slope/max(abs(det),1e-12);
  N=normalize(N-bend*min(1.,.42/max(length(bend),1e-5)));
  k=sat(dot(N,keyLight));
  ndv=sat(dot(N,V));
  // Red travels furthest under skin, so the edge of the light is warm.
  float wrap=dot(N,keyLight);
  vec3 facing=clamp(vec3(.50,.40,.36)+vec3(.50,.60,.64)*wrap,0.,1.);
  facing*=facing*(1.6-.6*facing);
  float fill=sat(.53+.47*dot(N,vec3(.5,.12,.84)));
  result=base*(vec3(.235,.205,.21)+facing*vec3(.90,.88,.86)+fill*vec3(.19,.17,.165));
  // Soft bounce from the mirror surround. Preserve the key side and
  // taper the fill before pale skin loses its highlights under bright bulbs.
  float bounce=(1.-smoothstep(.07,.36,depth))*fill*(1.-k);
  result+=base*vec3(.22,.235,.26)*bounce;
  // Oil on the forehead, nose, cheekbones and chin, over a matte base.
  float ndh=sat(dot(N,H));
  float t=band(here.x,.034)*smoothstep(-.085,-.02,here.y)+.75*band(abs(here.x)-.046,.024)*band(here.y+.012,.022);
  float gleam=.034*pow(ndh,13.)+(.040+.085*sat(t))*pow(ndh,46.);
  vec3 R=reflect(-V,N);
  result+=warm*gleam*(.35+.65*k);
  // Skin is far too rough to mirror a lamp. It sees one soft, warm ceiling.
  vec3 glowing=mix(vec3(.10,.05,.04),vec3(.62,.50,.40),smoothstep(-.6,.9,R.y));
  result+=glowing*(.010+.085*pow(1.-ndv,4.));
  result+=base*vec3(.95,.50,.35)*r*r*.62;
  // Sockets, the wings of the nose and the crease under the lip hold shade.
  float hollow=.34*band(abs(here.x)-.0135,.0085)*band(here.y-.001,.013)
    +.30*band(abs(here.x)-.0135,.0075)*band(here.y+.041,.008)
    +.20*band(here.x,.024)*band(here.y+.0775,.0055);
  result*=1.-hollow*vec3(.80,.95,1.);
  // Fair skin would burn out under the same lamps.
  result*=mix(1.,.80,smoothstep(.22,.62,dot(base,vec3(.3,.55,.15))));
  float shadow=1.-.30*smoothstep(.028,.088,here.y);
  shadow*=.42+.58*smoothstep(-.147,-.067,here.y);
  shadow*=.72+.28*smoothstep(.045,.075,here.z);
  float lips=band(here.y+.061,.017)*band(here.x,.031)*smoothstep(.079,.091,here.z);
  result=mix(result,result*vec3(.93,.58,.61)+warm*(.05*pow(ndh,24.)+.13*pow(ndh,110.)),lips);
  float blush=band(abs(here.x)-.046,.024)*band(here.y+.025,.028)*smoothstep(.05,.072,here.z);
  result+=vec3(.045,-.008,.003)*blush*clamp(dot(result,vec3(1.1)),.2,1.);
  result*=shadow*mix(vec3(1.),vec3(.51,.426,.392),details.z);
  result*=lampTint(details.w);
  result*=.975+.05*hash(floor(here.xy*1640.+here.z*99.));
  if(roots.w>.0009){
    vec3 q=(here-vec3(0.,.001,-.009))*vec3(11.628,8.696,10.204);
    vec2 rad=normalize(q.xz+vec2(.00001));
    float f=rad.y;
    // A few millimetres under the first ribbons, so no bright skin glitters
    // between their roots.
    float edge=.055*smoothstep(.15,.74,f)-.062*smoothstep(.19,.72,-f)-.0042*smoothstep(.02,.06,roots.w);
    edge+=.005*band(f-.72,.16)-.003*band(f-1.,.035);
    edge+=.006*band(f,.24)-.008*band(f-.17,.11);
    float light=sat(.31+.73*dot(N,keyLight));
    float lengthFade=smoothstep(.0008,.006,roots.w)*mix(.5,.998,smoothstep(.003,.015,roots.w));
    vec2 grainUV=vec2(atan(q.x,q.z)*.095,here.y-.015*f);
    float grain=hash(floor(grainUV*vec2(2450.,1480.)));
    float seed=hash(floor(grainUV*vec2(850.,590.)));
    float hairline=here.y-edge+(seed-.5)*.002+(grain-.5)*.004;
    float amount=smoothstep(-.0008,.005,hairline)*lengthFade;
    amount*=1.-smoothstep(.032,.053,roots.w)*.04;
    if(etched>.5)amount*=1.-smoothstep(.31,.66,blade(here)*(1.-smoothstep(.032,.048,roots.w)));
    float brushed=smoothstep(.003,.024,roots.w);
    vec2 field=vec2(grainUV.x-.5*here.y-.065*f,here.y);
    float fiber=hash(floor(field*vec2(2450.,237.)));
    float sheen=pow(sat(dot(N,H)),18.);
    vec3 crop=roots.rgb*roots.rgb*(.151+.33*light+.34*r)*
        (.52+.71*mix(grain,fiber,brushed)+.19*seed)*lampTint(details.w);
    crop+=(.017*sheen+.016*r+.015*brushed*fiber)*vec3(.86,.91,1.);
    float grit=(.61+.68*grain+.14*seed);
    crop*=1.-.28*coating.x;
    crop*=mix(1.,.54+.08*grain,smoothstep(.029,.065,roots.w));
    crop+=vec3(.37,.41,.5)*sheen*coating.x;
    float foam=sat(.77*coating.y-.51*min(0.,coating.z)+max(0.,coating.z));
    crop=mix(crop,vec3(.65,.61,.58)*(.38+.51*light+.28*grain+.27*seed)+.18*sheen,foam);
    result=mix(result,crop,sat(amount*mix(grit,1.,smoothstep(.005,.016,roots.w))));
  }
  if(whiskers.w>0.){
    vec2 jaw=vec2(here.x+sign(here.x)*(.08-here.z)+here.y*sign(here.x)*.19,here.y);
    float grain=hash(floor(jaw*vec2(2530.,1260.)));
    float amount=clamp(whiskers.w*(.54+.82*grain),0.,.98);
    result=mix(result,whiskers.rgb*whiskers.rgb*(.16+.43*grain)*mix(vec3(.55,.42,.38),vec3(1.),facing),amount);
  }
#else
  int m=details.x>=22.9?int(details.x+.02):int(details.x+.5);
  float ev=details.y;
  float light=mix(.32,.8,N.y*.5+.5)+.38*k+.20*r;
  vec3 R=reflect(-V,N);
  vec3 roomPos=vec3(abs(world.x),world.y,world.z);
  float bulb=length(roomPos-vec3(.65,1.548,-1.419));
  float counter=band(abs(world.x)-.60,.52)*band(world.y-.87,.18)*band(world.z+1.36,.24);
  float track=band(abs(world.x)-.46,.22)*band(world.z+1.55,.32);
  float wallFade=smoothstep(-1.2,-.78,world.z);
  result=base*light;
  if(m==19||m==20){
    // Premultiplied chiffon. Both eyes see the same woven threads.
    float facing=abs(dot(N,V));
    vec2 thread=here.xy*1250.+here.zz*340.;
    float detail=(cos(thread.x+thread.y)+cos(thread.x-thread.y))*.022;
    float alpha=m==19?.27+.36*(1.-facing)+detail:.91;
    float glow=.77+.34*abs(dot(N,keyLight))+.15*(1.-facing);
    color=vec4(film(glow*base*(1.+ev*.5))*alpha,alpha);
    return;
  }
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
    result*=.62+pool*1.1*(.34+.66*band(here.y-1.42,1.7));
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
    vec2 centre=vec2(sign(here.x)*.0311,-.00043)+details.zw*vec2(.00335,.00212);
    vec2 iris=(here.xy-centre)/.00629;
    float radius=length(iris);
    float edge=max(fwidth(radius),.019);
    float ring=1.-smoothstep(.99-edge,1.+edge,radius);
    float pupil=1.-smoothstep(.422-edge,.422+edge,radius);
    float angle=atan(iris.y,iris.x);
    float fibers=sin(angle*31.+.23*radius)+.66*sin(angle*83.-1.7*radius)+.5*sin(angle*167.);
    float gold=exp(-sq((radius-.57)*8.));
    vec3 disk=base*(.83+.19*fibers-.63*iris.y)+vec3(.017,.013,.009);
    disk+=gold*vec3(.041,.023,.007)*(.55+.15*fibers);
    disk*=1.-.73*smoothstep(.81,.98,radius);
    disk=mix(disk,vec3(.003,.002,.003),pupil);
    vec3 white=vec3(.57,.51,.47)*(.37+.46*ndv+.21*k);
    result=mix(white,disk,ring);
    result*=clamp(1.+.65*ev,.75,1.12);
    result*=.39+.61*smoothstep(-.003,.004,-here.y);
    vec2 q=iris+vec2(.35,-.29)+details.zw*.125;
    result+=vec3(2.)*(1.-smoothstep(.075,.138+edge*.52,length(q)));
    result+=vec3(.76)*(1.-smoothstep(.042,.092+edge*.53,length(iris-vec2(.45,-.27))));
    result+=vec3(.17)*pow(sat(dot(N,H)),184.);
  }else if(m==18){result=base*(.68+.39*k);}
  else if(m==12){result=base*.12+.065*roomReflection(R);}
  else if(m==13){ result=base*light+spec*.03+warm*.055*fres; }
  else if(m==14){
    // Furniture stands on the boards instead of hovering over them.
    vec2 spot=vec2(abs(world.x),world.z);
    float rest=.56*(1.-smoothstep(.27,1.28,length(world.xz-vec2(0.,-.65))));
    rest=max(rest,.60*(1.-smoothstep(.16,.52,length((world.xz-vec2(-.59,-.32))*vec2(1.,.8)))));
    rest=max(rest,.58*(1.-smoothstep(.12,.78,length((spot-vec2(2.38,-.72))*vec2(1.,.72)))));
    rest=max(rest,.66*smoothstep(1.28,1.72,world.z)*(1.-smoothstep(1.15,1.55,spot.x)));
    rest=max(rest,.62*(1.-smoothstep(-1.24,-.92,world.z))*(1.-smoothstep(1.36,1.6,spot.x)));
    rest=max(rest,.45*smoothstep(3.0,3.6,spot.x));
    result=base*(1.-rest);
    // Waxed wood takes the windows and the mirror's rim as long soft streaks.
    float polish=.10+.62*pow(1.-ndv,3.);
    if(R.z<-.02){
      vec3 hit=world+R*((-1.54-world.z)/R.z);
      float pane=(1.-smoothstep(.36,.62,abs(abs(hit.x)-2.38)))*(1.-smoothstep(1.9,2.5,hit.y));
      float frame=(1.-smoothstep(.02,.13,abs(abs(hit.x)-.47)))*smoothstep(.75,1.,hit.y)*(1.-smoothstep(1.9,2.4,hit.y));
      result+=(pane*vec3(.24,.13,.21)+frame*vec3(.60,.40,.22))*polish*(1.-rest);
    }
    result+=roomReflection(R)*.040*(1.-.7*rest);
  }
  else if(m==15){result=base;}
  else if(m==16){result=base*3.;}
  else if(m==17){result=base*light+.42*warm*fres+spec*.21;}
  else if(m==23){
    // Skin at a distance: the same warm edge and gleam as the client's.
    float wrap=dot(N,keyLight);
    vec3 facing=clamp(vec3(.50,.40,.36)+vec3(.50,.60,.64)*wrap,0.,1.);
    result=base*(vec3(.25,.215,.22)+facing*facing*vec3(.88,.85,.83)+.16*r)+warm*.05*pow(sat(dot(N,H)),18.);
    result+=base*vec3(.95,.5,.35)*r*r*.5;
  }
  else if(m==24){
    float seed=fract(details.x)/.9;
    float strand=.5+.5*sin(here.x*2100.+here.y*640.+here.z*1700.+seed*40.);
    strand=mix(.5,strand,1.-smoothstep(.0004,.0016,length(fwidth(here))));
    float glow=exp(-sq(dot(N,H)-.93+.05*seed)*160.);
    result=base*(.20+.62*k+.24*(N.y*.5+.5))*(.72+.5*strand)+(warm*.10+base*.5)*glow*(.5+.7*strand)+base*r*.7;
  }
  else if(m==21){
    // The ceiling takes its light from the ring and the two long strips.
    // The room behind the glass has the same lamps the other way round.
    float depth=world.z<-1.57?-3.14-world.z:world.z;
    float ring=abs(length(vec2(world.x,depth)-vec2(0.,-.41))-.70);
    float strip=abs(abs(world.x)-1.63);
    result=base*.55+warm*(.115*exp(-ring*2.9)+.15*exp(-strip*3.6))*(1.+ev);
  }
  else if(m==22){
    color=vec4(film(evening(world,-V)*.75),1.);
    return;
  }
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
  result *= .56+.44*nearRoom;
#endif
  color=vec4(film(result*.75),1.);
}
`

const hairVertex = `
out float covered;
out vec3 localPos;
out vec3 envelope;
out float traced;
uniform highp sampler2D u_texture;
vec4 strand(int j,int i){return texelFetch(u_texture,ivec2(j,i),0);}
// The light field that shades the face also lets one layer of hair fall
// into the shadow of another. Sampled per vertex, once for both eyes.
float beneath(vec3 p){
  float up=.8*p.y+.6*p.z;
  float d=.96*up-.28*p.x;
  vec2 uv=vec2(.96*p.x+.28*up,.6*p.y-.8*p.z)*200.+vec2(31.5,23.5);
  ivec2 cell=ivec2(clamp(floor(uv+.5),vec2(0.),vec2(63.,47.)));
  int i=cell.y*64+cell.x;
  return smoothstep(.010,.075,strand(10+i%6,i/6).w-d);
}
void main(){
  int i=int(a_pos.x);
  bool wisp=a_uv.y>.5;
  float progress=a_pos.y/16.;
  float cut=strand(0,i).w;
  float t=wisp?progress*min(.78,(.023+.051*a_uv.x)/max(.001,cut)):progress;
  int j=max(0,int(t*16.));
  float across=a_pos.z;
  vec4 node=strand(j,i);
  localPos=node.xyz;
  envelope=vec3(0.,1.,0.);
  node.w=strand(1,i).w;
  traced=(i<384?strand(16,i).w:0.)*(1.-smoothstep(.032,.048,cut));
  float shortness=i<384?1.-smoothstep(.006,.028,cut):1.-smoothstep(.004,.017,cut);
  if(cut<(i<384?.015:.004)){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  vec4 root=strand(17,i);
  vec4 mid=strand(18,i);
  vec4 tip=strand(19,i);
  vec4 info=strand(20,i);
  vec3 a=strand(max(j-1,0),i).xyz;
  vec3 b=node.xyz;
  vec3 c=strand(min(j+1,16),i).xyz;
  vec3 d=strand(min(j+2,16),i).xyz;
  float u=fract(16.*t);
  // Uniform cubic B-spline. Extrapolate once past either endpoint so the
  // interpolated root stays planted and a cut lands at exactly its contact.
  if(j==0)a=2.*b-c;
  if(j==15)d=2.*c-b;
  if(j==16){c=2.*b-a;d=2.*c-b;}
  vec3 U=.5*(c-a);
  vec3 B=.5*(a-2.*b+c);
  vec3 D=(3.*(b-c)+d-a)/6.;
  localPos=(a+4.*b+c)/6.+u*(U+u*(B+u*D));
  if(i<384){
    // Sink the start of a ribbon just into the scalp. The thinner fibres
    // use different emergence lengths to feather the hairline.
    float base=t*cut;
    float entry=1.-smoothstep(0.,.011+.012*a_uv.x,base);
    if(i<224&&info.y<1.5)entry=0.;
    localPos*=1.+.011*(1.-smoothstep(0.,.062,t))-(wisp?.014:.033)*entry;
  }
  else{
    // Distribute facial hairs along the local jaw tangent so the individual
    // whiskers remain attached as the viewer circles the chair.
    vec3 start=strand(0,i).xyz;
    bool lip=i>=504;
    float seed=a_uv.x;
    float angle=lip?0.:(float((i-384)%24)/23.-.5)*2.73;
    vec3 along=vec3(cos(angle),0.,-sin(angle));
    vec3 outwards=vec3(sin(angle),0.,cos(angle));
    float range=lip?.00251:.00571;
    float fraction=mix(.68,1.,seed);
    localPos=mix(start,localPos,lip?fraction*.91:fraction);
    localPos+=along*((a_normal.x+(.06+.13*t)*sin(seed*34.+t*5.))*range);
    localPos+=outwards*t*range*(.24+.45*cos(seed*84.+t*5.));
    localPos.y+=(fract(seed*41.7)-.5)*(lip?.0034:.0064);
  }
  if(wisp){
    vec3 follicle=strand(0,i).xyz;
    vec3 rad=normalize(vec3(follicle.x,0.,follicle.z+.009));
    vec3 arc=vec3(rad.z,0.,-rad.x);
    float jitter=a_normal.x;
    float face=smoothstep(-.31,.6,rad.z);
    float curve=sin(progress*3.14159);
    float lift=.002+curve*(.0025+.004*a_normal.y);
    float drop=.0016+.0066*a_normal.y+.0022*jitter;
    localPos+=arc*(jitter*.008+curve*.003*sin(progress*4.+a_uv.x*32.))*(1.-progress);
    localPos+=rad*lift;
    localPos.y-=drop*curve*(.44+.56*face);
  }
  vec3 p=point(localPos);
  vec3 du=turn((U+u*(2.*B+3.*u*D))*i_scale.xyz);
  vec3 tangent=normalize(du+vec3(0.,-1e-7,0.));
  vec3 eye=normalize(VIEW.eye.xyz-p);
  vec3 left=normalize(cross(tangent,eye)+vec3(.000001,0.,0.));
  // Only ribbon width is camera-facing. Flyaways and clumps are placed in
  // a scalp frame, so they stay in the same place in both eyes and the mirror.
  vec3 radius=vec3(localPos.x,max(0.,localPos.y)*.79,localPos.z+.009);
  envelope=turn(normalize(radius+vec3(.0001))*sign(i_scale.xyz));
  // Where a curl points out of the scalp the cross product goes through
  // zero. Let its followers gather there instead of flipping a full width.
  vec3 wing=cross(tangent,envelope);
  vec3 outward=cross(wing,tangent);
  // The mirrored scalp frame reverses handedness.
  wing*=sign(i_scale.z);
  float seed=a_uv.x;
  float facial=step(383.5,a_pos.x);
  float fresh=step(1.5,info.w)*(1.-facial)*smoothstep(.069,.154,cut);
  // Separate the ends of scissor layers. A measured blunt bob and
  // clipper line keep their square edge at the guide's cut point.
  float layered=fresh*(1.-step(3.5,info.w));
  float silk=1.-root.w;
  float fine=1.-smoothstep(.1,.6,a_normal.z);
  float tied=step(1.5,info.y);
  float knots=info.y-2.*tied;
  float curl=mod(info.w,2.)*silk*(1.-facial)*(1.-tied);
  float fly=1.-smoothstep(.10,.28,a_normal.z);
  float wave=sin(seed*36.7+t*(8.+14.*curl))*(.10+.39*knots+.15*fine)*silk*(1.-shortness);
  float diameter=node.w*mix(.94,1.1,sin(seed*117.)*.5+.5);
  float nearRoot=smoothstep(0.,mix(.125,.16,facial),t);
  float atEnd=smoothstep(mix(.72+seed*.17,.942+.046*seed-.096*layered,fresh),1.,t);
  diameter*=mix(.66,.24,facial)*(1.-nearRoot)+nearRoot;
  // Keep the followers separated while tapering the width of each tip.
  float free=(1.-facial)*(1.-tied)*(1.-fresh+.40*layered)*silk*smoothstep(.06,.20,cut);
  float combed=smoothstep(.55,.99,t)*free;
  float taper=1.-mix(.97,.24+.63*layered,fresh)*atEnd;
  taper*=1.-combed*mix(.73,.19,fine);
  diameter*=mix(1.,.12,shortness);
  if(i<384){
    diameter*=mix(.025,1.,smoothstep(.021,.054,cut));
    diameter*=mix(.6,1.,nearRoot);
    if(i>=224 || tied>.5)diameter*=mix(.27,1.,smoothstep(0.,.018,t*cut));
  }else diameter*=mix(.74,1.01,seed);
  // Lathered hair swells and loses its separate strands.
  diameter*=1.+.75*max(0.,info.x)*(1.-.5*t);
  float offset=(a_normal.x*1.32+wave)*mix(.51,1.,nearRoot)*(1.-facial);
  // Resolve a turn even on the 18-segment reflected ribbons.
  float winding=min(19./max(.12,cut), (36.+curl*41.))*(.78+.28*seed);
  float twist=seed*23.4+t*cut*winding;
  float coil=smoothstep(.37,.84,curl)*smoothstep(.078,.17,cut);
  float ring=coil*mix(.09,.39,fine)+.12*fly;
  float fuzz=fly*mix(.16,.72,seed)*silk;
  float edge=(a_normal.y+fuzz)*nearRoot+ring*sin(twist)*nearRoot;
  float rootWidth=mix(1.18,1.,smoothstep(0.,.069,t));
  if(wisp){
    diameter=node.w*mix(.86,.036,smoothstep(.09,1.,progress))*smoothstep(.016,.042,cut);
    rootWidth=.76;
    offset=0.;
    edge=0.;
    ring=0.;
    taper=1.;
    combed=0.;
  }
  if(info.z>0. && !wisp){
    // A silver sheet around each painted lock keeps a straight edge.
    float wrapped=smoothstep(.075,.135,t)*(1.-smoothstep(.858,.897,t));
    diameter=mix(diameter,node.w*.78,wrapped);
    offset*=1.-wrapped*.8;
    edge*=1.-wrapped*.65;
    edge+=wrapped*.57;
  }
  float spread=combed*(1.17+.88*knots+.49*curl);
  float bank=seed*92.3+cut*t*12.;
  edge+=spread*(.82*cos(bank)+.32*fly);
  offset+=spread*(.75*sin(bank)+.22*a_normal.x);
  float bundle=1.-.43*coil;
  float loosen=mix(taper,1.,free)*bundle;
  if(!wisp && i<384) {
    // Use the helix tangent for silk highlights and the ribbon axis.
    // Follower curls turn independently of their guide in both eyes.
    float rate=diameter*loosen*ring*winding*nearRoot;
    float duv=diameter*spread*9.*bundle;
    // Below the crown, let the highlight follow the fall of the whole
    // curl as well as the individual hair passing around the helix.
    vec3 fall=turn(vec3(0.,-1.,0.))*(.53*coil*smoothstep(.0,.08,.125-localPos.y));
    tangent=normalize(tangent+fall+wing*(cos(bank)*duv-rate*sin(twist))
        +outward*(rate*cos(twist)-duv*sin(bank)));
    left=normalize(cross(tangent,eye)+vec3(.000001));
  }
  // Guide positions already include the reveal magnification. Expand the
  // ribbon widths and strand offsets by the same amount in world space.
  diameter*=i_scale.x;
  p+=left*diameter*across*a_normal.z*rootWidth*taper;
  p+=diameter*loosen*(wing*(offset+ring*cos(twist)*nearRoot)+outward*edge);
  p+=outward*(.0004*i_scale.x*sin(11.*t+seed*7.)*nearRoot);
  if(info.x>0.||info.z!=0.||traced>.1){
    // Evaluate soap in head space at the expanded surface. This keeps
    // bubbles coherent across adjacent ribbons, eyes and reflections.
    vec3 q=p-i_pos;
    localPos=(q+2.*cross(-i_rot.xyz,cross(-i_rot.xyz,q)+i_rot.w*q))/i_scale.xyz;
  }
  pigment=mix(root.rgb,mid.rgb,smoothstep(0.,.54,t));
  pigment=mix(pigment,tip.rgb,smoothstep(.46,1.,t));
  pigment*=tip.w*mix(.76,1.,smoothstep(0.,.215,t));
  if(wisp)pigment*=1.22;
  // Studio light presets, shared with the face and world.
  float ev=i_scale.w;
  pigment*=ev<-.1?vec3(.91,.79,.69):ev>.46?vec3(1.16,1.12,1.16):ev>.1?vec3(1.04,1.12,1.18):vec3(1.);
  normal=tangent;
  covered=i<384?beneath(localPos):0.;
  here=vec3(across,t,seed+2.*facial);
  details=vec4(root.w,mid.w*(1.-.38*coil),info.x,info.z);
  finishVertex(p);
}
`

const hairFragment = `
in float covered;
in vec3 localPos;
in vec3 envelope;
in float traced;
${design}
float silk(vec3 T, vec3 H, float bias, float focus){
  float t=dot(T,H)+bias;
  return exp(-focus*t*t);
}
void main(){
  vec3 T=normalize(normal);
  vec3 V=normalize(viewDir);
  float across=here.x;
  float seed=fract(here.z);
  float facial=step(1.5,here.z);
  float wet=details.x;
  if(traced>.39&&blade(localPos)*traced>.49) discard;
  float phase=across*(12.+6.*seed)+seed*27.+.55*sin(here.y*14.+seed*20.);
  float AA=1.-smoothstep(1.75,5.8,fwidth(phase));
  float strand=.51+(.31*sin(phase*1.58)+.15*sin(phase*2.76+3.)+.19*sin(phase*.64))*AA;
  float taper=(1.-smoothstep(.0,.092,here.y))*(1.-smoothstep(.065,.109,localPos.y));
  // The leading fibres start at slightly different heights in each tuft.
  // This jitter uses the same lock-local coordinates for both eyes.
  if (abs(across)>.9+strand*.136 ||
      (taper>.07 && .25*seed + .43*strand + .17*abs(across)+taper > 1.255)) discard;
  vec3 side=normalize(cross(T,V));
  vec3 dome=normalize(envelope);
  vec3 N=normalize(mix(cross(side,T),dome,.56)+side*across*.38);
  float glint=(strand-.5)*.124+.077*across+.026*sin(3.185*across+seed);
  vec3 H=normalize(keyLight+V);
  float lobe=silk(T,H,.044+glint,27.+wet*55.);
  lobe+=.45*silk(T,H,-.123+glint,20.);
  lobe*=sat(.3+.7*dot(N,keyLight));
  float rim=silk(T,normalize(V+rimLight),-.027+glint,23.);
  float wrap=sat(.34+.66*dot(N,keyLight));
  // Shadow keeps some color: light that has passed through hair is warm.
  float lit=1.-.74*covered;
  float light=.15+(.58*wrap+.12*strand)*lit;
  float radial=length(localPos.xz);
  float depth=clamp((radial-.057)*14.+(localPos.y-.024)*3.5,.25,1.);
  float occ=mix(.30,1.,depth)*(1.-.24*(1.-smoothstep(.0,.089,here.y)));
  float ends=smoothstep(.58,.96,here.y);
  float grain=.67+.62*strand;
  vec3 base=pigment*pigment;
  vec3 deep=base*(.55+.45*base/max(max(base.r,max(base.g,base.b)),.02));
  vec3 c=mix(deep,base,lit)*light*(1.-wet*.45)*grain*occ;
  c*=mix(vec3(1.,.80,.77),vec3(1.),wrap);
  // Two highlights, as on a real strand: a pale one from the surface and a
  // deeper, wider one that has been inside and come out in the hair's color.
  float gloss=(.017+.105*details.y+.18*wet)*occ*grain;
  float inner=silk(T,H,-.105+glint,17.)*sat(.25+.75*dot(N,keyLight));
  float window=silk(T,normalize(V+vec3(.31,.89,.34)),.072+glint,60.);
  float edge=1.-across*across;
  c+=lit*lobe*gloss*(1.05*edge+.25)*vec3(1.,.93,.84);
  c+=lit*inner*gloss*2.1*(base*2.4+.05*warm);
  c+=vec3(.86,.87,1.)*window*(.024+.050*strand)*occ*wrap*lit;
  // Light from the mirror's rim glows through the outer layer.
  float through=pow(sat(dot(-V,rimLight)*.5+.5),2.)*pow(1.-sat(dot(dome,V)),2.);
  c+=(rim*gloss*.75*(warm*.5+pigment*.8)+base*through*.9)*(1.-.5*covered);
  c*=1.-.14*ends;
  c*=1.-across*across*.12;
  c*=mix(1.,.73+.27*strand,facial);
  if(details.w<0.){
    float coverage=sat(-details.w)*(.51+.36*strand);
    vec3 cream=vec3(.79,.66,.53)*(.26+.56*light+.22*occ);
    c=mix(c,cream+gloss*(lobe+window),.45*coverage);
  }
  if(details.z>.001){
    float height;
    vec3 soap=lather(localPos,light+.10*occ,height);
    // It gathers on the crown and thins toward the ends.
    float deposit=details.z*(1.18-.42*here.y)+(height-.5)*.62;
    soap*=(.70+.30*occ)*(.88+.14*strand)*(1.-.20*across*across);
    c=mix(c,soap+.08*window*warm,smoothstep(.10,.52,deposit)*.95);
  }
  if(details.w>.5){
    float wrap=smoothstep(.075,.096,here.y)*(1.-smoothstep(.87,.89,here.y));
    float ridge=sin(here.y*28.+across*.27+seed*7.);
    float seam=1.-smoothstep(.015,.054,abs(here.y-.131));
    float foil=.25+.18*ridge+.08*across+.095*strand+.63*pow(abs(ridge),8.)+.7*seam;
    c=mix(c,mix(vec3(.78,.82,.94),vec3(1.,.83,.68),across*.5+.5)*foil*(.6+light*.64),wrap);
  }
  color=vec4(film(c*.70),1.);
}
`

// Each hand is one resting mesh. Two bones carry every vertex, and both eyes
// and the mirror read the same skeleton from a 50 by 2 texture.
const handVertex = `
layout(location=9) in vec4 a_skin;
uniform highp sampler2D u_texture;
vec3 swing(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  int hand=int(i_scale.w*.5+.001);
  ivec2 bones=ivec2(a_skin.xy*65535./1024.+.5);
  vec4 qa=texelFetch(u_texture,ivec2(bones.x*2,hand),0);
  vec4 qb=texelFetch(u_texture,ivec2(bones.y*2,hand),0);
  vec3 ta=texelFetch(u_texture,ivec2(bones.x*2+1,hand),0).xyz;
  vec3 tb=texelFetch(u_texture,ivec2(bones.y*2+1,hand),0).xyz;
  float w=a_skin.z;
  vec3 p=mix(swing(qa,a_pos)+ta,swing(qb,a_pos)+tb,w);
  vec3 n=normalize(mix(swing(qa,a_normal.xyz),swing(qb,a_normal.xyz),w));
  here=a_pos;
  normal=n*sign(i_scale.xyz);
  pigment=i_tint.rgb;
  details=vec4(a_uv.y,i_scale.w-float(hand)*2.,a_uv.x,a_skin.w);
  finishVertex(i_pos+p*i_scale.xyz);
}
`

const handFragment = `
float band(float x,float w){return 1.-smoothstep(w*.3,w,abs(x));}
void main(){
  vec3 N=normalize(normal);
  vec3 V=normalize(viewDir);
  if(dot(N,V)<0.)N=-N;
  float ndv=sat(dot(N,V));
  float k=sat(dot(N,keyLight));
  float r=sat(dot(N,rimLight));
  float fres=pow(1.-ndv,3.);
  vec3 H=normalize(keyLight+V);
  float spec=pow(sat(dot(N,H)),34.);
  int m=int(details.x+.5);
  vec3 result;
  if(m==0){
    vec3 base=pigment*pigment;
    // The palm and fingertips are a little pinker than the back.
    float palm=details.w;
    base=mix(base,base*vec3(1.09,.88,.84)+vec3(.035,.012,.010),palm*.72);
    float pores=hash(floor(here.xz*2300.+here.y*900.));
    float crease=band(sin(here.z*760.+sin(here.x*240.)*1.4),.42)*.06*palm;
    float facing=sat(.42+.58*dot(N,keyLight));
    float fill=sat(.55+.45*dot(N,vec3(.4,.2,.84)));
    result=base*(.33+.62*facing+.22*fill)*mix(vec3(.60,.42,.37),vec3(1.,.95,.93),facing);
    result+=base*vec3(.80,.45,.36)*r*r*.45;
    result+=warm*(.055*spec+.16*fres*(.35+r));
    result*=.965+.05*pores-crease;
    float foam=details.y;
    if(foam>.02){
      float height;
      vec3 soap=lather(here*.92,facing,height);
      // Fingertips and knuckles wear through first.
      float cover=smoothstep(.98-foam*.94,1.25-foam*.66,height+.26*sat(N.y*.5+.6));
      result=mix(result,soap*.94+.10*spec,cover);
    }
  }else if(m==1){
    result=vec3(.20,.022,.045)*(.42+.62*k+.2*r)+vec3(.62)*pow(sat(dot(N,H)),90.)+.10*fres;
  }else if(m==2){
    vec3 cloth=vec3(.065,.013,.024);
    float weave=.88+.18*sin(here.z*2600.)*sin(atan(here.y,here.x)*170.);
    result=cloth*weave*(.55+.75*k+.5*r)+vec3(.12,.035,.05)*pow(1.-ndv,2.2);
  }else{
    vec3 gold=vec3(.72,.42,.16);
    result=gold*(.28+.5*k+.35*r)+warm*(.7*spec+.2*fres);
  }
  result*=mix(.46,1.,details.z);
  color=vec4(film(result*.75),1.);
}
`
