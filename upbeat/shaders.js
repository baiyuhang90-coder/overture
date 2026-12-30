/* 起拍 · Upbeat — © 2026 白宇航 Bai Yuhang */
const COMMON = /* glsl */`
#define PI 3.14159265
uniform vec3 uCam; uniform float uHouse, uStage, uLed, uTime; uniform vec4 uWave[5]; uniform sampler2D uEnv; uniform float uEnvOn;
const vec3 cHouse = vec3(1.0,.80,.58), cStage = vec3(1.0,.86,.68), cLed = vec3(1.0,.74,.46);
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
// light running outwards through the rings of the room. x: how far it has come, y: strength, z: width
float ripple(float u){ float s = 0.; for (int i=0;i<5;i++) { float d = u-uWave[i].x; s += uWave[i].y*exp(-d*d/(uWave[i].z*uWave[i].z))*(d>0.?.55:1.); } return s/(1.+.50*s); }
vec3 envLook(vec3 d, float lod){ if (uEnvOn < .5) return vec3(.02); vec2 q = vec2(atan(d.x,-d.z)/(2.*PI)+.5, acos(clamp(d.y,-1.,1.))/PI); vec3 e = textureLod(uEnv, q, lod).rgb; e *= e; return (e.r*uHouse*cHouse + e.g*uStage*cStage*.8 + e.b*uLed*cLed*1.2)*6.0; }
float ggx(float nh, float r){ float a=r*r, a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d+1e-5); }
vec3 spec(vec3 N, vec3 V, vec3 L, float r, vec3 F0){ vec3 H=normalize(L+V); float nl=max(dot(N,L),0.), nv=max(dot(N,V),.04), nh=max(dot(N,H),0.), k=(r+1.)*(r+1.)/8.; float g=nl/(nl*(1.-k)+k)/(nv*(1.-k)+k)*.25; return (F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.))*min(ggx(nh,r),60.)*g; }
`;
const SHADOW = /* glsl */`
uniform highp sampler2DShadow uShadow; uniform mat4 uShadowM; uniform float uShadowOn;
float shade(vec3 p){ if (uShadowOn < .5) return 1.; vec4 q = uShadowM*vec4(p,1.); vec3 s = q.xyz/q.w*.5+.5; if (s.x<0.||s.x>1.||s.y<0.||s.y>1.) return 1.; float r = 0., e = 1.3/1536.; s.z -= .0009;
  r += texture(uShadow, s+vec3(-e,-e*.4,0)); r += texture(uShadow, s+vec3(e*.4,-e,0)); r += texture(uShadow, s+vec3(e,e*.4,0)); r += texture(uShadow, s+vec3(-e*.4,e,0)); r += texture(uShadow, s); return r*.2; }
`;

/* ------------------------------ the room ------------------------------ */
export const hallVert = /* glsl */`
attribute vec4 aP, aN, aC, aB; uniform vec3 uC; uniform float uS; varying vec3 vW, vN; varying vec4 vC; varying vec4 vB; flat varying float vK;
void main(){ vec3 p = aP.xyz*uS+uC; vW = p; vN = aN.xyz; vC = aC; vB = aB; vK = floor(aP.w*32767.+.5); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const hallFrag = /* glsl */`
precision highp float; varying vec3 vW, vN; varying vec4 vC, vB; flat varying float vK; uniform vec3 uScale; uniform sampler2D uMirror; uniform float uMirrorOn; uniform vec2 uRes; uniform vec4 uBeam[6]; uniform float uBeamI[6];
${COMMON}${SHADOW}
void main(){
  vec3 V = normalize(uCam-vW), N = normalize(vN); if (length(vN) < .2) N = normalize(cross(dFdx(vW),dFdy(vW))); if (dot(N,V) < 0.) N = -N;
  vec3 alb = vC.rgb*vC.rgb; float rough = vC.a, metal = 0.; int k = int(vK+.5);
  float u = vB.w*1.6; vec3 b = vB.xyz*vB.xyz*uScale;
  float ang = atan(vW.x, vW.z-5.), s = ang*17., fa = length(fwidth(vW.xz))/length(vW.xz-vec2(0.,5.)); if (k==6||k==7) { alb *= vec3(.50,.46,.44); } if (k==1) b.y *= .50; b.z *= 1.7; float led = uLed*(1.+ripple(u)*1.9); float gl = 1., gh = 1.;
  if (k==1) {        // the balcony fronts: milled like water after a drop
    float y = vW.y; float w = sin(ang*88.+1.8*sin(y*2.6+ang*6.)+.8*sin(ang*15.)); float c = cos(ang*88.+1.8*sin(y*2.6+ang*6.)+.8*sin(ang*15.)); float fade = 1./(1.+fa*88.*1.6);
    float dy = c*1.8*2.6*cos(y*2.6+ang*6.)*.13, ds = c*.55; gl = 1.+fade*(-dy*.55+ds*.16); gh = 1.+fade*ds*.30; alb *= 1.-fade*.10*(1.-w);
  } else if (k==4) { float f = fa*221.; float g = abs(fract(ang*221.)-.5)*2.; float a = 1./(1.+f*3.); alb *= mix(1.,.55+.75*smoothstep(.12,.5,g),a)*(.85+.3*hash(vec2(floor(ang*221.),1.))); }
  else if (k==6||k==7) {   // boards
    float x = vW.x*7.4, id = floor(x), l = vW.z*.42+hash(vec2(id,3.))*7.; float t = hash(vec2(id,floor(l))); float g = noise(vec2(vW.x*95.,vW.z*3.+t*40.)), f = fwidth(x);
    alb *= mix(.80,1.16,t)*(.90+.2*g); float e = min(min(fract(x),1.-fract(x))/7.4, min(fract(l),1.-fract(l))/.42); alb *= mix(1.,smoothstep(0.,.006,e)*.65+.35,1./(1.+f*6.)); rough = .20+.16*g;
  } else if (k==3) { alb *= .8+.4*noise(vec2(abs(ang)*120.,vW.y*9.)); }
  else if (k==9) { metal = .35; float up = clamp((vW.y-6.8)/7.,0.,1.); b.y += (.50+.9*exp(-up*4.5))*.55; b.z += (.10+1.3*exp(-up*5.))*.75; alb = mix(alb,vec3(.86,.72,.52),.5); rough = .3; }
  else if (k==10) { float g = sin(length(vW.xz-vec2(0.,-3.2))*34.); alb *= .92+.08*g; }
  float sh = 1.; if ((k==6||k==7||k==8||k==11) ) sh = shade(vW);
  vec3 L = b.x*uHouse*cHouse + b.y*uStage*cStage*mix(.34,1.,sh)*gh + b.z*led*cLed*gl; if (k==6||k==7||k==8) L += cLed*ripple(length(vW.xz)/30.)*.42*min(1.,uLed*2.5+.15);
  // the beams that follow the music
  for (int i=0;i<6;i++) { float d = length(vW.xz-uBeam[i].xy); L += cStage*uBeamI[i]*exp(-d*d/(uBeam[i].z*uBeam[i].z))*step(-.02,vW.y)*step(vW.y,1.2)*max(N.y,.15)*mix(.25,1.,sh)*.9; }
  vec3 F0 = mix(vec3(.04),alb,metal); vec3 col = alb*(1.-metal)*L; vec3 R = reflect(-V,N); float fr = pow(1.-max(dot(N,V),0.),5.);
  float occ = clamp(dot(L,vec3(.6))*1.6+.1,0.,1.);
  if (k==6||k==7) { vec3 e = envLook(R, 2.5); if (k==6 && uMirrorOn>.5 && vW.y<.02) { vec2 q = gl_FragCoord.xy/uRes; vec4 m = textureLod(uMirror, vec2(q.x,q.y)+(noise(vec2(vW.x*95.,vW.z*3.))-.5)*vec2(.004,.002), 1.6); e = mix(e, m.rgb, clamp(m.a*1.2,0.,1.)); } col += e*(.075+.85*fr); }
  else col += envLook(R, 1.+rough*6.)*(F0+(1.-F0)*fr*.6)*(metal>.5?occ:.35*occ*(1.-rough));
  gl_FragColor = vec4(min(max(col,0.),vec3(6.)), 1.);
}`;

export const ledVert = /* glsl */`attribute float aU; varying float vU; void main(){ vU=aU; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
export const ledFrag = /* glsl */`precision highp float; varying float vU; ${COMMON} void main(){ float w = ripple(vU); gl_FragColor=vec4(mix(cLed,vec3(1.,.90,.76),clamp(w*.5,0.,1.))*(uLed*1.7+w*5.*min(1.,uLed*2.+.2)),1.); }`;

/* ------------------------------ people and instruments ------------------------------ */
export const dynVert = /* glsl */`
attribute vec4 aP, aN, aC, aX; attribute vec4 aI; attribute vec4 aRoot; attribute vec2 aSway; uniform vec3 uC; uniform float uS, uBend;
varying vec3 vW, vN, vO, vRoot; varying vec4 vC, vX; flat varying vec4 vI; varying float vYaw;
void main(){ vec3 p = aP.xyz*uS+uC, n = aN.xyz; vO = p;
  if (uBend > .5) { float w = smoothstep(.45,1.0,p.y-(uBend-1.)); vec2 a = aSway*w; float h = p.y-.5-(uBend-1.); float c1=cos(a.x), s1=sin(a.x), c2=cos(a.y), s2=sin(a.y); if (w > 0.) { float y0 = .5+(uBend-1.); p.y -= y0; p.yz = mat2(c1,s1,-s1,c1)*p.yz; p.xy = mat2(c2,s2,-s2,c2)*p.xy; p.y += y0; n.yz = mat2(c1,s1,-s1,c1)*n.yz; n.xy = mat2(c2,s2,-s2,c2)*n.xy; } }
  mat4 M = instanceMatrix; vec4 w4 = M*vec4(p,1.); vW = w4.xyz; vN = mat3(M)*n; vC = aC; vX = aX; vI = aI; vRoot = aRoot.xyz; vYaw = aRoot.w; gl_Position = projectionMatrix*viewMatrix*w4; }`;
export const dynFrag = /* glsl */`
precision highp float; varying vec3 vW, vN, vO, vRoot; varying vec4 vC, vX; flat varying vec4 vI; varying float vYaw; uniform float uLit[12], uGlow[12]; uniform float uDy, uStandLamp, uFade;
${COMMON}${SHADOW}
void main(){
  vec3 V = normalize(uCam-vW), N = normalize(vN); if (dot(N,V) < -.2) N = -N; vec3 alb = vC.rgb*vC.rgb; float rough = vC.a, ao = vX.x, metal = vX.y; int id = int(vX.z*255.+.5), v = int(vI.x+.5);
  float y = vO.y-uDy, x = abs(vO.x), front = vO.z;
  if (id==1 && vO.y > uDy+.6) {       // jacket: shirt front, lapels, tie; collar all round
    float lim = clamp((y-.90)*.26,0.,.072), aa = fwidth(x)+.0008; if (front > -.02 && y > .90) { float w = smoothstep(lim+aa,lim-aa,x); alb = mix(alb, vec3(.62,.60,.56), w); rough = mix(rough,.8,w); float lp = smoothstep(lim-aa,lim+aa,x)*smoothstep(lim+.034+aa,lim+.034-aa,x); alb = mix(alb, vec3(.006), lp); rough = mix(rough,.35,lp);
      float bt = smoothstep(aa,-aa,abs(y-1.170)-(.006+x*.28))*smoothstep(.050+aa,.050-aa,x); alb = mix(alb,vec3(.004),bt); rough = mix(rough,.4,bt); }
    if (y > 1.200 && length(vO.xz-vec2(0.,-.038)) < .078) { alb = vec3(.62,.60,.56); rough = .8; } }
  if (id==2) { float n = (x*x)/(.0085) + pow(max(1.215-y,0.),2.)/.0105; if (front > -.05 && n < 1. && y > 1.05) { alb = mix(vec3(.60,.37,.26), vec3(.19,.09,.052), vI.y); rough = .5; } }
  vec3 skin = mix(vec3(.66,.41,.29), vec3(.20,.095,.055), vI.y); if (id==3) { alb = skin*min(alb/vec3(.62,.43,.33),vec3(1.)); } if (id==4) { float g = noise(vec2(atan(vO.x,vO.z+.02)*26., vO.y*22.)); alb = mix(vec3(.012,.009,.008), vec3(.13,.070,.032), vI.z)*(.55+.9*g); rough = .50+.2*g; } if (id==0 && metal<.1 && alb.r>.12 && alb.r<.45 && rough<.33) alb *= .80+.42*noise(vec2(vO.y*90.,vO.x*9.));
  float lit = uLit[v], glow = uGlow[v]*vI.w, sh = shade(vW+N*.012);
  vec3 F0 = mix(vec3(.04), alb, metal), dif = alb*(1.-metal);
  float up = N.y*.5+.5; vec3 amb = (cStage*uStage*(.055+.10*up) + cHouse*uHouse*(.12+.22*up) + cLed*uLed*(.030+.02*(1.-up)))*ao; vec3 col = dif*amb;
  vec3 kc = cStage*uStage*lit*1.75; vec3 L1 = normalize(vec3(.12,1.,.46)); float nl = max(dot(N,L1),0.); vec3 c1 = (dif/PI*nl*3.1+spec(N,V,L1,max(rough,.12),F0)*2.6)*kc*sh*mix(.55,1.,ao);
  vec3 L2 = normalize(vec3(-.75,.62,-.70)), L3 = normalize(vec3(.75,.62,-.70)); vec3 rc = vec3(1.,.90,.78)*(uStage*lit*1.15+.06*uLed);
  c1 += (dif/PI*max(dot(N,L2),0.)*2.2+spec(N,V,L2,max(rough,.16),F0)*2.4)*rc*ao; c1 += (dif/PI*max(dot(N,L3),0.)*2.2+spec(N,V,L3,max(rough,.16),F0)*2.4)*rc*ao; col += c1;
  float wv = ripple(length(vRoot.xz)/30.)*min(1.,uLed*2.5+.15); col += (dif*(.35+.65*max(dot(N,L2),0.)+.65*max(dot(N,L3),0.))*.9+spec(N,V,normalize(vec3(-vW.x,.9,-vW.z)),max(rough,.2),F0)*.8)*cLed*wv*ao;
  // the lamp on the music stand, and the page throwing it back
  if (vI.x < 10.5) { vec3 lp = vRoot+vec3(sin(vYaw),0.,cos(vYaw))*.56+vec3(0.,1.10,0.); vec3 d = lp-vW; float r2 = dot(d,d); vec3 L = d/sqrt(r2); float wl = max(dot(N,L)*.75+.25,0.); col += (dif*wl*.20+spec(N,V,L,max(rough,.2),F0)*.12)*vec3(1.,.74,.44)*uStandLamp*(.6+.5*glow)/(r2+.07)*ao; }
  vec3 R = reflect(-V,N); float fr = pow(1.-max(dot(N,V),0.),5.); col += envLook(R, rough*rough*9.)*(F0+(1.-F0)*fr*(1.-rough)*.8)*ao*mix(.75,1.5,metal)*mix(.6,1.25,min(lit,1.));
  col *= 1.+glow*.38*(metal>.5?1.4:1.); if (id==5) { col = vec3(1.,.83,.58)*(uStandLamp*(.52+.35*glow))*(.75+.25*N.y); }
  gl_FragColor = vec4(min(col*uFade,vec3(14.)), 1.);
}`;
export const audVert = /* glsl */`
attribute vec4 aP, aN, aC, aX; attribute vec4 aSeat; attribute float aRnd; uniform vec3 uC; uniform float uS, uRise, uTime; varying vec3 vW, vN; varying vec4 vC; varying float vA, vR;
void main(){ vec3 p = aP.xyz*uS+uC; float up = smoothstep(aRnd*.7,aRnd*.7+.3,uRise); p.y += up*.42+up*.02*sin(uTime*(7.+aRnd*5.)+aRnd*40.); p.x += .012*sin(uTime*.5+aRnd*30.); if (p.z > .22 && uRise > .15) p.x *= 1.+3.2*abs(sin(uTime*(11.+aRnd*5.)+aRnd*60.))*smoothstep(.22,.30,p.z); float c=cos(aSeat.w), s=sin(aSeat.w); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vW = R*p+aSeat.xyz; vN = R*aN.xyz; vC = aC; vA = aX.x; vR = aRnd; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const audFrag = /* glsl */`
precision highp float; varying vec3 vW, vN; varying vec4 vC; varying float vA, vR; ${COMMON}
void main(){ vec3 N = normalize(vN), V = normalize(uCam-vW), alb = vC.rgb*vC.rgb; if (alb.r < .03) alb = mix(vec3(.010,.010,.014), mix(vec3(.060,.014,.014),vec3(.035,.040,.065),step(.5,fract(vR*7.))), step(.62,fract(vR*13.))); else alb *= mix(1.,.45,fract(vR*17.)); vec3 toS = normalize(vec3(0.,1.5,-4.)-vW); float d = length(vec3(0.,1.5,-4.)-vW);
  vec3 L = cHouse*uHouse*(.35+.5*(N.y*.5+.5)) + cStage*uStage*max(dot(N,toS)*.7+.3,0.)*5./(d+4.) *.35 + cLed*uLed*.05*(1.+ripple(length(vW.xz)/26.)*3.); vec3 col = alb*L*vA*1.4 + cStage*uStage*pow(clamp(1.-dot(N,V),0.,1.),4.)*.02; if (!(col.r < 1.5)) col = vec3(.02,.016,.012); gl_FragColor = vec4(col,1.); }`;

/* ------------------------------ light in the air ------------------------------ */
export const beamVert = /* glsl */`varying vec3 vW, vN; varying float vH; attribute float aH; void main(){ vH=aH; vW=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
export const beamFrag = /* glsl */`precision highp float; varying vec3 vW, vN; varying float vH; uniform float uI; ${COMMON}
void main(){ vec3 V=normalize(uCam-vW); float e = pow(abs(dot(normalize(vN),V)),2.2); float n = .72+.55*noise(vec2(vW.x*1.1+uTime*.10,vW.y*.55-uTime*.05)+vW.z)*noise(vec2(vW.z*1.7-uTime*.07,vW.y*.9)); float f = smoothstep(.10,.62,vH)*(1.-smoothstep(.60,1.,vH)*.88); gl_FragColor=vec4(vec3(1.,.78,.52)*uI*e*n*f*.12,1.); }`;
export const dustVert = /* glsl */`attribute float aR; uniform float uTime, uPx; varying float vL; uniform float uStage; void main(){ vec3 p=position; p.x+=.5*sin(uTime*.07+aR*50.); p.y+=.4*sin(uTime*.05+aR*90.); p.z+=.5*cos(uTime*.06+aR*70.); vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=min(uPx*(.010+.012*aR)/-q.z,6.); vL=uStage*(.35+.65*pow(.5+.5*sin(uTime*.6+aR*200.),3.)); }`;
export const dustFrag = /* glsl */`precision highp float; varying float vL; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.86,.66)*vL*.22*smoothstep(1.,.1,d),1.); }`;
export const bulbVert = /* glsl */`attribute float aR; uniform float uPx, uHouse, uLed; varying float vL; ${''}uniform vec4 uWave[5]; void main(){ vec4 q=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=uPx*.10/-q.z; float u=length(position.xz)/24.; float s=0.; for(int i=0;i<5;i++){ float d=u-uWave[i].x; s+=uWave[i].y*exp(-d*d/.02);} vL=uHouse*2.6+uLed*.35+s*1.6*uLed; }`;
export const bulbFrag = /* glsl */`precision highp float; varying float vL; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.80,.54)*vL*(smoothstep(.30,.16,d)*4.+.22*pow(max(1.-d,0.),2.5)),1.); }`;

/* ------------------------------ the lens ------------------------------ */
export const quadVert = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export const downFrag = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; uniform float uT; void main(){ vec3 c=texture2D(tA,vUv).rgb*4.; c+=texture2D(tA,vUv+uPx).rgb+texture2D(tA,vUv-uPx).rgb+texture2D(tA,vUv+vec2(uPx.x,-uPx.y)).rgb+texture2D(tA,vUv+vec2(-uPx.x,uPx.y)).rgb; c/=8.; if(uT>0.){ c=min(c,vec3(24.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uT*.6,uT*1.8,l); } gl_FragColor=vec4(c,1.); }`;
export const upFrag = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tA, tB; uniform vec2 uPx; uniform float uM; void main(){ vec3 c=(texture2D(tA,vUv+vec2(-uPx.x*2.,0)).rgb+texture2D(tA,vUv+vec2(uPx.x*2.,0)).rgb+texture2D(tA,vUv+vec2(0,uPx.y*2.)).rgb+texture2D(tA,vUv-vec2(0,uPx.y*2.)).rgb+2.*(texture2D(tA,vUv+uPx).rgb+texture2D(tA,vUv-uPx).rgb+texture2D(tA,vUv+vec2(uPx.x,-uPx.y)).rgb+texture2D(tA,vUv+vec2(-uPx.x,uPx.y)).rgb))/12.; gl_FragColor=vec4(texture2D(tB,vUv).rgb+c*uM,1.); }`;
export const lensFrag = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tA, tB; uniform float uExp, uTime, uVig, uDark; uniform vec2 uAsp;
vec3 film(vec3 x){ x*=.62; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec3 c=texture2D(tA,vUv).rgb+texture2D(tB,vUv).rgb*.165; c*=uExp; vec2 q=(vUv-.5)*uAsp; c*=1.-uVig*smoothstep(.25,.95,length(q)); c=film(c); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.02); c=mix(c,c*c*(3.-2.*c),.22); c+=(hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.018; gl_FragColor=vec4(c*uDark,1.); }`;
