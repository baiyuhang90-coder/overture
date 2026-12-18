#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uB, uN, uG, uR, uW;
uniform vec2 uRes;      // canvas px
uniform vec4 uRect;     // image rect in px (x,y from top,w,h)
uniform vec3 uL;        // light dir, image space (x right, y down, z to viewer)
uniform float uI;       // exposure 0..1
uniform float uT;       // time
uniform vec2 uP;        // parallax offset in px
uniform vec3 uSw;       // sweep: phase, strength, afterglow
uniform vec2 uSd;       // sweep direction (unit)
uniform float uM;       // 0 = photo lit from the left, 1 = photo lit from the right
uniform float uF;       // focus: 0 soft, 1 sharp
uniform float uZ;       // slow push-in
uniform vec3 uFl;       // light flow along the contours: front, head, trail
uniform float uFd;      // fade the photo's bottom edge when it sits above the screen bottom
uniform vec4 uK1;       // look: photo gamma, bloom, halation, grain
uniform vec4 uK2;       // look: blade, beam, vignette, contrast

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 toUV(vec2 pix){ return (pix-uRect.xy)/uRect.zw; }
float inside(vec2 uv){ return step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.); }

void main(){
  vec2 pix = vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y);
  vec2 uv0 = toUV(pix);
  uv0 = vec2(.5,.62) + (uv0-vec2(.5,.62))/uZ;
  float hs = texture2D(uG, uv0).r;
  vec2 uv = uv0 - uP*hs/uRect.zw;
  float ins = inside(uv);
  vec3 L = normalize(uL);
  vec2 ld = normalize(L.xy+1e-4);

  vec3 bt = texture2D(uB, uv).rgb;
  float bA = bt.r*ins, cav = mix(1., bt.g, ins), pres = bt.b*ins;
  float bB = texture2D(uR, uv).r*ins;
  vec2 nxy = texture2D(uN, uv).rg*2.-1.;
  vec3 N = vec3(nxy, sqrt(max(0.,1.-dot(nxy,nxy))));
  float gl0 = texture2D(uG, uv).r*ins;

  /* two real photographs of the same instrument, lit from opposite sides */
  float m = smoothstep(0.,1.,uM);
  float photo = mix(bA, bB, m) * (1. + .3*sin(3.14159*m));
  photo = mix(gl0*.85, photo, uF);                 /* focus pull */
  photo = pow(max(photo,0.), uK1.x) * (1. + (uK1.x-1.)*.6);
  float body = smoothstep(.02,.2,photo);

  /* a whisper of computed shading only for up/down, so the photo stays a photo */
  float wrap = clamp((dot(N,L)+.25)/1.25, 0., 1.);
  float shade = mix(1., .4 + .9*pow(wrap,1.4), .12);
  vec2 rc = (pix-(uRect.xy+uRect.zw*vec2(.5,.6)))/uRect.w;
  float pool = smoothstep(-.8,.9, dot(normalize(rc+1e-4), ld)*min(length(rc)*2.4,1.));
  float col = photo*1.12*shade*mix(.85,1.12,pool) * uI;

  /* glints on metal and strings, kept small */
  vec3 Hh = normalize(L+vec3(0.,0.,1.));
  float nh = max(dot(N,Hh),0.);

  /* reveal blade and the contour it leaves behind */
  vec2 sp = (pix-uRect.xy)/uRect.w;
  float proj = dot(sp, uSd);
  float band = exp(-pow((proj-uSw.x)/.035, 2.));
  float halo = exp(-pow((proj-uSw.x)/.16, 2.));
  float lit = max(bA, bB);
  float litP = pow(lit, .75);
  /* light flowing along the instrument: a bright head runs down the edges, the contour stays lit behind it */
  float wv = texture2D(uW, uv).r;
  float head = exp(-pow((wv-uFl.x)/.065, 2.));
  float trail = smoothstep(uFl.x+.01, uFl.x-.14, wv);
  col += uK2.x*uFl.y*head*(litP*1.75 + pow(gl0,1.3)*.28);
  col += uK2.x*uFl.z*trail*litP*.6*(1.-.6*uI);

  /* a beam of light through the haze, from the lamp toward the instrument */
  if(uK2.y>0.){
    vec2 lpos = uRect.xy + uRect.zw*vec2(.5,.55) + ld*vec2(uRect.z*1.1, uRect.w*.75);
    vec2 dv = (lpos-pix)/14.;
    float shf = 0., wk = 1.; vec2 q = pix;
    for(int i=0;i<14;i++){ q += dv; vec2 u2 = toUV(q); shf += texture2D(uG,u2).r*inside(u2)*wk; wk *= .88; }
    float cone = smoothstep(.0,.9, dot(normalize(pix-lpos), -ld));
    col += uK2.y*(shf*.007 + pow(cone,14.)*.09*smoothstep(.0,.35,length(pix-lpos)/uRes.y))*uI;
  }

  /* bloom + a faint warm halation around the brightest edges, like film */
  float bl = pow(gl0,1.6)*uK1.y*mix(.3,1.1,pool)*uI;
  col += bl;
  float hal = pow(gl0,2.2)*uK1.z*uI;

  float fd = mix(1., smoothstep(1., .8, uv.y), uFd);
  col *= fd; hal *= fd;
  vec2 vv = (pix/uRes-.5)*vec2(1.,1.15);
  col *= 1.-smoothstep(.4,.98,length(vv))*uK2.z;
  col = col/(1.+col*.3)*1.14;
  col = pow(max(col,0.), uK2.w);
  col = .012 + col*.988;
  col += (hash(pix + fract(uT*7.3)*91.)-.5)*uK1.w;
  vec3 c3 = mix(vec3(col*.96, col*.985, col*1.035), vec3(col*1.02, col, col*.97), smoothstep(.3,.9,col));
  c3 += vec3(1.,.82,.7)*hal;
  gl_FragColor = vec4(clamp(c3,0.,1.),1.);
}
