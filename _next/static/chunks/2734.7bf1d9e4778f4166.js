(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[2160,2734],{12683:()=>{},22160:(e,t,a)=>{"use strict";a.r(t),a.d(t,{default:()=>S});var i=a(8892),r=a(90512);let n={colorful:{colors:[[255,201,21],[126,196,255],[180,40,230],[235,100,160],[255,176,122],[154,160,255],[127,217,238]],ahead:[255,122,182],behind:[90,190,255]},green:{colors:[[53,186,0],[140,235,90],[0,196,110],[190,250,130],[40,160,60],[110,225,160],[90,210,40]],ahead:[196,255,120],behind:[0,150,70]},ocean:{colors:[[40,120,255],[90,200,255],[20,80,200],[120,230,240],[60,150,255],[150,180,255],[0,180,220]],ahead:[150,230,255],behind:[30,70,220]},sunset:{colors:[[255,140,60],[255,90,120],[255,200,80],[240,70,90],[255,170,120],[220,90,200],[255,120,80]],ahead:[255,220,120],behind:[200,60,160]},mono:{colors:[[240,240,245],[200,205,215],[255,255,255],[170,175,190],[225,228,235],[190,195,205],[245,245,250]],ahead:[255,255,255],behind:[160,165,180]}},l=Object.keys(n);function o(e){let t=e/255;return t<=.04045?t/12.92:((t+.055)/1.055)**2.4}function u([e,t,a]){let i=o(e),r=o(t),n=o(a),l=Math.cbrt(.4122214708*i+.5363325363*r+.0514459929*n),s=Math.cbrt(.2119034982*i+.6806995451*r+.1073969566*n),c=Math.cbrt(.0883024619*i+.2817188376*r+.6299787005*n);return[.2104542553*l+.793617785*s-.0040720468*c,1.9779984951*l-2.428592205*s+.4505937099*c,.0259040371*l+.7827717662*s-.808675766*c]}let s=new Map,c=(e,t,a)=>Math.max(t,Math.min(a,e)),f=(e,t,a)=>{let i=c((a-e)/(t-e),0,1);return i*i*(3-2*i)};function m(e,t,a,i){let r=3*e,n=3*(a-e)-r,l=1-r-n,o=3*t,u=3*(i-t)-o,s=1-o-u,f=e=>((l*e+n)*e+r)*e,m=e=>(3*l*e+2*n)*e+r;return e=>{let t;if(e<=0)return 0;if(e>=1)return 1;let a=e;for(let t=0;t<6;t++){let t=f(a)-e,i=m(a);if(1e-6>Math.abs(i))break;a=c(a-t/i,0,1)}return((s*(t=a)+u)*t+o)*t}}let h=m(.22,1,.36,1),d=m(.42,0,.58,1),p={anticipation:.45,travel:2.35,launchGap:0,linger:-.35,rimFade:3.03,inhale:56,gatherGlow:.38,gatherDots:1,swell:22,lead:130,tail:300,strength:.94,rimWidth:16,rimUnevenness:1,rimStrength:.85,rimSoftness:343,cornerRadius:32,rimPulse:.65,hairlineWidth:1.5,hairlineOpacity:.9,hairlineWhite:.95,hairlineLinger:.47,hairlineFade:.47,particleCount:72,particleSize:1.9,particleFlight:30,particleGap:24,particleLife:2.25,particleSpread:1};function g(e){return e.anticipation+Math.max(.6*e.travel,e.linger+e.rimFade,e.linger+e.hairlineLinger+e.hairlineFade,e.particleLife)}let v=[{base:.04,vel:.045,sig:.09,amp:.62,freq:1.7,ph:.2},{base:.18,vel:-.032,sig:.12,amp:.55,freq:2.1,ph:1.5},{base:.33,vel:.052,sig:.075,amp:.72,freq:1.4,ph:2.8},{base:.49,vel:-.041,sig:.11,amp:.58,freq:2.4,ph:4},{base:.64,vel:.038,sig:.085,amp:.66,freq:1.9,ph:5.1},{base:.78,vel:-.048,sig:.1,amp:.52,freq:2.6,ph:.9},{base:.91,vel:.035,sig:.08,amp:.68,freq:1.6,ph:3.3}],x=`#version 300 es
in vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,b=`#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uPx;
uniform float uF[19];
uniform vec3 uPal[9];
uniform int uPalCount;
uniform vec3 uAhead, uBehind;
uniform float uLead, uTail, uStrength, uRimWidth, uRimSoftness, uCorner, uUneven, uPulse, uHairW, uHairO, uHairWhite;
uniform vec3 uLumps[7];
out vec4 outColor;

const float PI = 3.14159265;

struct Field { float d; vec2 q; float g; };

Field fieldAt(vec2 p) {
  vec2 raw = p - vec2(uF[0], uF[1]);
  float cs = cos(uF[14]), sn = sin(uF[14]);
  vec2 q = vec2(cs * raw.x + sn * raw.y, -sn * raw.x + cs * raw.y);
  float spine = uF[2], radius = uF[3], squash = uF[4], time = uF[5], swell = uF[7];
  float mx = q.x * squash;
  vec2 v = vec2(max(abs(mx) - spine, 0.0), q.y);
  float l = max(length(v), 1e-3);
  vec2 grad = vec2(v.x * sign(q.x) * squash, v.y) / l;
  float g = max(length(grad), 1e-3);
  float bend;
  if (uF[15] > 0.5) {
    float a = atan(q.y, q.x);
    bend = 0.62 * sin(2.0 * a + time * 1.1) + 0.38 * sin(3.0 * a - time * 1.5 + 1.7);
  } else {
    float s = mx * 0.0058;
    bend = 0.62 * sin(s + time * 1.1) + 0.38 * sin(s * 2.1 - time * 1.5 + 1.7);
  }
  Field o;
  o.d = (l - radius) / g + swell * bend;
  o.q = q;
  o.g = g;
  return o;
}

float continuousRectSDF(vec2 p, vec2 halfSize, float radius) {
  float a = min(radius * 1.528665, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - a);
  if (q.x <= 0.0 || q.y <= 0.0) return max(abs(p.x) - halfSize.x, abs(p.y) - halfSize.y);
  const float n = 3.26;
  vec2 u = q / a;
  float norm = pow(pow(u.x, n) + pow(u.y, n), 1.0 / n);
  vec2 gg = pow(u / max(norm, 1e-4), vec2(n - 1.0));
  return (norm - 1.0) * a / max(length(gg), 1e-3);
}

vec2 perimeterAt(vec2 p, vec2 halfSize, float r) {
  float ex = max(halfSize.x - r, 0.0), ey = max(halfSize.y - r, 0.0);
  float arc = 0.5 * PI * r, P = 4.0 * (ex + ey + arc);
  float ax = abs(p.x), ay = abs(p.y);
  if (ax > ex && ay > ey) {
    vec2 v = p - vec2(sign(p.x) * ex, sign(p.y) * ey);
    float a, base;
    if (p.x >= 0.0 && p.y < 0.0) { a = atan(v.x, -v.y); base = ex; }
    else if (p.x >= 0.0) { a = atan(v.y, v.x); base = ex + arc + 2.0 * ey; }
    else if (p.y >= 0.0) { a = atan(-v.x, v.y); base = 3.0 * ex + 2.0 * arc + 2.0 * ey; }
    else { a = atan(-v.y, -v.x); base = 3.0 * ex + 3.0 * arc + 4.0 * ey; }
    return vec2(base + r * clamp(a, 0.0, 0.5 * PI), P);
  }
  bool sideHit = ax > ex ? true : (ay > ey ? false : (halfSize.x - ax) < (halfSize.y - ay));
  if (sideHit) return vec2(p.x >= 0.0 ? ex + arc + (p.y + ey) : 3.0 * ex + 3.0 * arc + 2.0 * ey + (ey - p.y), P);
  return vec2(p.y < 0.0 ? (p.x >= 0.0 ? p.x : P + p.x) : ex + 2.0 * arc + 2.0 * ey + (ex - p.x), P);
}

float rimThickness(float s, float P) {
  float t = 0.08;
  for (int i = 0; i < 7; i++) {
    float ds = s - uLumps[i].x;
    ds -= P * floor(ds / P + 0.5);
    float k = ds / uLumps[i].y;
    t += uLumps[i].z * exp(-k * k);
  }
  return t / 1.0498;
}

float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }

vec3 paletteAt(float u) {
  float x = fract(u) * float(uPalCount);
  int i = min(int(x), uPalCount - 1);
  int j = i + 1 == uPalCount ? 0 : i + 1;
  float m = fract(x);
  m = m * m * (3.0 - 2.0 * m);
  return mix(uPal[i], uPal[j], m);
}

vec3 oklabToSRGB(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  vec3 lin = clamp(vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  ), 0.0, 1.0);
  return mix(12.92 * lin, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), lin));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uPx.y - gl_FragCoord.y) * (uSize.x / uPx.x);
  Field w = fieldAt(p);
  float d = w.d, time = uF[5], glow = uF[11], rim = uF[13];
  vec2 c = p - uSize * 0.5;
  float inset = max(-continuousRectSDF(c, uSize * 0.5, uCorner), 0.0);
  bool nearEdge = rim > 0.0 && inset < max(uRimWidth * 2.2 * (1.0 + 1.9 * uUneven), uHairW * 0.5 + 0.75);
  bool inBand = glow > 0.0 && d < uLead && d > -uTail * 1.35;

  if (!inBand && !nearEdge) {
    outColor = vec4(0.0);
    return;
  }

  bool ring = uF[15] > 0.5;
  float turn = ring ? atan(w.q.y, w.q.x) : 0.0;
  float along = w.q.x * 0.0068;

  float bandA = 0.0;
  if (inBand) {
    if (d >= 0.0) {
      float k = 1.0 - d / uLead;
      bandA = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    } else {
      float lobes = ring
        ? 0.5 + 0.5 * sin(2.0 * turn + time * 1.4) * cos(turn - time * 0.7 + 1.2)
        : 0.5 + 0.5 * sin(along * 1.3 + time * 1.4) * cos(along * 0.6 - time * 0.7 + 1.2);
      bandA = pow(1.0 - clamp(-d / (uTail * mix(0.6, 1.3, lobes)), 0.0, 1.0), 2.3);
    }
    bandA *= glow * uStrength * mix(0.6, 1.0, exp(-inset / 140.0));
  }

  float rimA = 0.0, hairA = 0.0, shimmer = 0.5;
  if (nearEdge) {
    vec2 edge = perimeterAt(c, uSize * 0.5, uCorner);
    float thickness = 1.0;
    if (uUneven > 0.0) thickness = max(1.0 + (rimThickness(edge.x, edge.y) - 1.0) * uUneven, 0.04);
    float hk = inset / (uRimWidth * thickness);
    float hug = exp(-hk * hk);
    float reached = 1.0 - smoothstep(-uLead * 0.7, uLead * 0.5, d);
    float kept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[12]) / w.g);
    shimmer = 0.5 + 0.5 * sin(time * 3.4 - edge.x / edge.y * 4.0 * PI);
    rimA = hug * reached * kept * rim * mix(1.0, 0.7 + 0.3 * shimmer, uPulse);
    if (uHairW > 0.0) {
      float line = 1.0 - smoothstep(uHairW * 0.5, uHairW * 0.5 + 0.75, inset);
      float hairKept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[18]) / w.g);
      hairA = line * reached * hairKept * rim * uHairO * mix(0.5, 1.0, smoothstep(0.1, 1.5, thickness)) * mix(1.0, 0.55 + 0.45 * shimmer, uPulse);
    }
  }

  float a = 1.0 - (1.0 - bandA) * (1.0 - rimA);
  float total = 1.0 - (1.0 - a) * (1.0 - hairA);
  if (total <= 0.0005) {
    outColor = vec4(0.0);
    return;
  }

  float flow = 0.62 + (ring ? turn / (2.0 * PI) : along * 0.2) + time * 0.13 + d * 0.0015 + (ring ? 0.0 : 0.05 * sin(w.q.y * 0.009 + time));
  vec3 lab = paletteAt(flow);
  float da = (d - 30.0) / 50.0;
  float db = (d + 84.0) / 72.0;
  float dc = (d + 8.0) / 26.0;
  lab = mix(lab, uAhead, 0.5 * exp(-da * da));
  lab = mix(lab, uBehind, 0.5 * exp(-db * db));
  lab.yz *= 1.22;
  lab = mix(lab, vec3(0.99, 0.0, 0.0), 0.7 * exp(-dc * dc));
  vec3 rimLab = lab;
  if (rimA > 0.0 || hairA > 0.0) {
    float aroundA = atan(c.y / uSize.y, c.x / uSize.x);
    rimLab = paletteAt(aroundA / (2.0 * PI) + time * (0.12 + 0.25 * uPulse) + inset * 0.0012);
    rimLab.yz *= 1.1;
    lab = mix(lab, rimLab, rimA / (rimA + bandA + 1e-4));
  }
  vec3 rgb = oklabToSRGB(lab);
  if (hairA > 0.0) {
    vec3 hair = mix(oklabToSRGB(rimLab), vec3(1.0), uHairWhite * (0.5 + 0.5 * shimmer));
    rgb = (rgb * a * (1.0 - hairA) + hair * hairA) / total;
  }

  float noise = dither(gl_FragCoord.xy) * 2.0 / 255.0;
  float over = clamp(total + noise, 0.0, 1.0);
  outColor = vec4(clamp(rgb + noise, 0.0, 1.0) * over, over);
}`,y=`#version 300 es
in vec3 aDot;
uniform vec2 uSize;
uniform float uPoint;
out float vA;
void main() {
  vec2 clip = vec2(aDot.x / uSize.x * 2.0 - 1.0, 1.0 - aDot.y / uSize.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = uPoint;
  vA = aDot.z;
}`,A=`#version 300 es
precision highp float;
in float vA;
uniform float uScale;
uniform float uPoint;
out vec4 outColor;
void main() {
  float a = fract(vA);
  float size = floor(vA) / 10.0;
  float r = length(gl_PointCoord - 0.5) * uPoint;
  float edge = size * uScale * 0.5;
  float cov = clamp(edge - r + 0.5, 0.0, 1.0);
  outColor = vec4(vec3(1.0) * a * cov, a * cov);
}`;function S({palette:e="colorful",ringMode:t=!1,interactive:a=!0,keyboardShortcuts:o=!1,className:m}){let w=(0,r.useRef)(null);return(0,r.useEffect)(()=>{let i=w.current;if(i)return function(e,t={}){let a=e.getContext("webgl2",{antialias:!1,alpha:!1,depth:!1,stencil:!1,powerPreference:"high-performance"});if(!a)return()=>{};let i=(e,t)=>{let i=a.createShader(e);if(!i)throw Error("Failed to create WebGL2 shader");if(a.shaderSource(i,t),a.compileShader(i),!a.getShaderParameter(i,a.COMPILE_STATUS)){let e=a.getShaderInfoLog(i)??"Shader compile error";throw a.deleteShader(i),Error(e)}return i},r=(e,t,r)=>{let n=a.createProgram();if(!n)throw Error("Failed to create WebGL2 program");let l=i(a.VERTEX_SHADER,e),o=i(a.FRAGMENT_SHADER,t);if(a.attachShader(n,l),a.attachShader(n,o),a.bindAttribLocation(n,0,r),a.linkProgram(n),a.deleteShader(l),a.deleteShader(o),!a.getProgramParameter(n,a.LINK_STATUS)){let e=a.getProgramInfoLog(n)??"Program link error";throw a.deleteProgram(n),Error(e)}return n},o=r(x,b,"aPos"),m=r(y,A,"aDot"),S=a.createVertexArray();a.bindVertexArray(S);let w=a.createBuffer();a.bindBuffer(a.ARRAY_BUFFER,w),a.bufferData(a.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),a.STATIC_DRAW),a.enableVertexAttribArray(0),a.vertexAttribPointer(0,2,a.FLOAT,!1,0,0);let P=a.createVertexArray();a.bindVertexArray(P);let F=a.createBuffer();a.bindBuffer(a.ARRAY_BUFFER,F),a.bufferData(a.ARRAY_BUFFER,3072,a.DYNAMIC_DRAW),a.enableVertexAttribArray(0),a.vertexAttribPointer(0,3,a.FLOAT,!1,0,0),a.bindVertexArray(null);let R=Object.fromEntries(["uSize","uPx","uF","uPal","uPalCount","uAhead","uBehind","uLead","uTail","uStrength","uRimWidth","uRimSoftness","uCorner","uUneven","uPulse","uHairW","uHairO","uHairWhite","uLumps"].map(e=>[e,a.getUniformLocation(o,e)])),L={uSize:a.getUniformLocation(m,"uSize"),uPoint:a.getUniformLocation(m,"uPoint"),uScale:a.getUniformLocation(m,"uScale")},M=e.clientWidth||480,k=e.clientHeight||360,z=1,E=1,q=1,C=1,W=1,_=1,B=p.cornerRadius,T=(t,a)=>{M=Math.max(1,t??e.clientWidth??480),k=Math.max(1,a??e.clientHeight??360),E=Math.max(1,Math.round(M*(z=1))),q=Math.max(1,Math.round(k*z)),(e.width!==E||e.height!==q)&&(e.width=E,e.height=q),C=c(Math.sqrt(M*k/334836),.6,2.2),W=M/C,_=k/C;let i=Number.parseFloat(getComputedStyle(e.closest(".component-modal-stage, .collection-stage")??e).borderTopLeftRadius)||0;B=i>0?i/C:p.cornerRadius};T();let H=t.palette??"colorful",I=Math.max(0,l.indexOf(H)),U=t.ringMode??!1,O={x:.5,y:U?.5:.92},D=performance.now(),G=function(e){let t=[];for(let a=0;a<e;a++){let e=(.61803398875*a+.13)%1,i=(.75487766625*a+.37)%1,r=(.56984029099*a+.71)%1,n=(a+1)*.38196601125%1;t.push({angle:e*Math.PI*2,pace:.42+.56*i,drift:(r-.35)*45,sway:(n-.5)*28,swayRate:1.6+2.4*i,phase:r*Math.PI*2,twinkleRate:4.5+5.5*n,sizeMul:.65+.7*e,lifeMul:.65+.35*r})}return t}(p.particleCount),N=g(p),V=t.loopPauseSec??.6,Y=new Float32Array(27),j=new Float32Array(19),K=new Float32Array(21),X=new Float32Array(3*p.particleCount),$=window.matchMedia("(prefers-reduced-motion: reduce)"),J=$.matches,Q=e=>{if(a.viewport(0,0,E,q),a.clearColor(.051,.051,.059,1),a.clear(a.COLOR_BUFFER_BIT),e>N)return;let t=function(e,t,a,i,r,n,l,o){let u=g(o),s=c(e,0,1)*u,m=s-o.anticipation,p=f(0,Math.max(o.anticipation,.001),s),v=c(m/o.travel,0,1),x=h(v),b=r?1:1.4,y=0;for(let[e,i]of[[0,0],[n,0],[0,l],[n,l]]){let r=Math.hypot((e-t)*b,i-a);r>y&&(y=r)}let A=y+(o.swell+60)*b,S=1-f(.2,.55,v),w=24+Math.max(o.launchGap,0),P=m<0?w+o.inhale*(1-p):w+(A+100-w)*x,F=Math.min(.5*Math.max(o.gatherGlow,0),1),R=m<0?F*p:(F+(1-F)*f(0,.07,v))*S,L=o.rimStrength*f(0,.1,v)*(1-f(.9,1,s/u)),M=24-o.rimSoftness,k=y+(o.rimSoftness+o.swell)*b,z=M+(k-M)*d(c((m-o.linger)/Math.max(o.rimFade,.01),0,1)),E=M+(k-M)*d(c((m-o.linger-o.hairlineLinger)/Math.max(o.hairlineFade,.01),0,1));return{ox:t,oy:a,spine:i,radius:P,squash:b,time:s,swell:o.swell,glow:R,clearRadius:z,rim:L,tilt:0,ring:+!!r,launched:+(m>=0),hairClearRadius:E,flying:Math.max(0,m),gather:p}}(c(e/N,0,1),O.x*W,O.y*_,U?0:Math.min(.24*W,160),U,W,_,p),i=function(e){let t=s.get(e);if(t)return t;let a=n[e]??n.colorful,i={colors:a.colors.map(u),ahead:u(a.ahead),behind:u(a.behind)};return s.set(e,i),i}(l[I]),r=function(e,t,a,i,r,n){let l=.5*t,o=.5*a,u=Math.min(i,l,o),s=4*(Math.max(l-u,0)+Math.max(o-u,0)+.5*Math.PI*u);for(let t=0;t<7;t++){let a=v[t],i=((a.base+e*a.vel)%1+1)%1,l=1-.35*r+.35*r*(.5+.5*Math.sin(e*a.freq+a.ph));n[3*t+0]=i*s,n[3*t+1]=a.sig*s,n[3*t+2]=a.amp*l}return n}(t.time,W,_,B,p.rimPulse,K),x=function(e,t,a,i,r,n,l){let o=a.particleSize/Math.sqrt(i),u=0;for(let i=0;i<e.length;i++){let s=e[i],m=0,h=0,d=0,p=Math.cos(s.angle),g=Math.sin(s.angle);if(t.launched){let e=a.particleLife*s.lifeMul;if(t.flying>e)continue;let i=a.particleGap+(t.radius-a.particleGap)*s.pace*a.particleSpread+s.drift*t.flying*a.particleSpread;if(i<4)continue;let r=s.sway*Math.sin(s.swayRate*t.flying+s.phase);m=(p*t.spine+p*i-g*r)/t.squash,h=g*i+p*r,d=f(0,.12,t.flying)*(1-f(.5*e,e,t.flying))*(.7+.3*(.5+.5*Math.sin(t.time*s.twinkleRate+s.phase)))*.92}else{let e=a.particleGap+a.particleFlight*(1-t.gather);m=(p*t.spine+p*e)/t.squash,h=g*e,d=a.gatherDots*f(0,.25,t.gather)*(1-f(.85,1,t.gather))*.85}if(d<=.01)continue;let v=t.ox+m,x=t.oy+h;if(v<-10||v>r+10||x<-10||x>n+10)continue;let b=c(o*s.sizeMul,.6,4.5);l[3*u+0]=v,l[3*u+1]=x,l[3*u+2]=Math.floor(10*b)+c(d,0,.999),u++}return{data:l,count:u}}(G,t,p,C,W,_,X);a.enable(a.BLEND),a.blendFunc(a.ONE,a.ONE_MINUS_SRC_ALPHA),a.useProgram(o),a.bindVertexArray(S),a.uniform2f(R.uSize,W,_),a.uniform2f(R.uPx,E,q),j.set([t.ox,t.oy,t.spine,t.radius,t.squash,t.time,0,t.swell,0,0,0,t.glow,t.clearRadius,t.rim,t.tilt,t.ring,0,t.launched,t.hairClearRadius]),a.uniform1fv(R.uF,j),Y.fill(0);for(let e=0;e<i.colors.length&&e<9;e++)Y[3*e+0]=i.colors[e][0],Y[3*e+1]=i.colors[e][1],Y[3*e+2]=i.colors[e][2];if(a.uniform3fv(R.uPal,Y),a.uniform1i(R.uPalCount,i.colors.length),a.uniform3fv(R.uAhead,i.ahead),a.uniform3fv(R.uBehind,i.behind),a.uniform1f(R.uLead,p.lead),a.uniform1f(R.uTail,p.tail),a.uniform1f(R.uStrength,p.strength),a.uniform1f(R.uRimWidth,p.rimWidth),a.uniform1f(R.uRimSoftness,p.rimSoftness),a.uniform1f(R.uCorner,B),a.uniform1f(R.uUneven,p.rimUnevenness),a.uniform1f(R.uPulse,p.rimPulse),a.uniform1f(R.uHairW,p.hairlineWidth/Math.sqrt(C)),a.uniform1f(R.uHairO,p.hairlineOpacity),a.uniform1f(R.uHairWhite,p.hairlineWhite),a.uniform3fv(R.uLumps,r),a.drawArrays(a.TRIANGLE_STRIP,0,4),x.count>0){a.useProgram(m),a.bindVertexArray(P),a.bindBuffer(a.ARRAY_BUFFER,F),a.bufferSubData(a.ARRAY_BUFFER,0,x.data.subarray(0,3*x.count));let e=Math.ceil(6*z);a.uniform2f(L.uSize,W,_),a.uniform1f(L.uPoint,e),a.uniform1f(L.uScale,E/W),a.drawArrays(a.POINTS,0,x.count)}},Z=(e,t,a)=>{O.x=c(e,0,1),O.y=c(t,0,1),U=a,D=performance.now(),J&&Q(.28*N)},ee=t=>{let a=e.getBoundingClientRect();if(!a.width||!a.height)return;let i=(t.clientX-a.left)/a.width,r=(t.clientY-a.top)/a.height;Z(i,r,r<.78)},et=e=>{!(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)&&(e.key>="1"&&e.key<="5"?(I=Number(e.key)-1,D=performance.now(),J&&Q(.28*N)):"Space"===e.code?(e.preventDefault(),Z(.5,U?.5:.92,U)):("m"===e.key||"M"===e.key)&&Z(.5,(U=!U)?.5:.92,U))},ea=new ResizeObserver(([e])=>{T(e.contentRect.width,e.contentRect.height),J&&Q(.28*N)});ea.observe(e),!1!==t.interactive&&e.addEventListener("pointerdown",ee),t.keyboardShortcuts&&window.addEventListener("keydown",et);let ei=0,er=!1,en=!0,el=null,eo=!!e.closest('[role="dialog"]'),eu=()=>!er&&!J&&en&&!document.hidden&&!(!eo&&document.querySelector('[role="dialog"][data-state="open"]')),es=e=>{if(ei=0,!eu()){null===el&&(el=e);return}null!==el&&(D+=e-el,el=null);let t=(e-D)/1e3;t>N+V&&(D=e),Q(t),ei=requestAnimationFrame(es)},ec=()=>{if(!er){if(J){ei&&(cancelAnimationFrame(ei),ei=0),Q(.28*N);return}eu()?ei||(ei=requestAnimationFrame(es)):(ei&&(cancelAnimationFrame(ei),ei=0),null===el&&(el=performance.now()))}},ef=new IntersectionObserver(([e])=>{en=e.isIntersecting,ec()});ef.observe(e);let em=eo?null:new MutationObserver(()=>{ec()});em?.observe(document.body,{childList:!0,attributes:!0,attributeFilter:["data-scroll-locked"]});let eh=()=>ec();document.addEventListener("visibilitychange",eh);let ed=e=>{J=e.matches,el=null,J||(D=performance.now()),ec()};return $.addEventListener("change",ed),ec(),()=>{er=!0,ei&&cancelAnimationFrame(ei),ea.disconnect(),ef.disconnect(),em?.disconnect(),document.removeEventListener("visibilitychange",eh),e.removeEventListener("pointerdown",ee),window.removeEventListener("keydown",et),$.removeEventListener("change",ed),a.deleteBuffer(w),a.deleteBuffer(F),a.deleteVertexArray(S),a.deleteVertexArray(P),a.deleteProgram(o),a.deleteProgram(m)}}(i,{palette:e,ringMode:t,interactive:a,keyboardShortcuts:o})},[e,t,a,o]),(0,i.jsx)("div",{className:m?`wave-light ${m}`:"wave-light",role:"img","aria-label":"Luminous OKLab wave light and edge rim glow animation",children:(0,i.jsx)("canvas",{ref:w,className:"wave-light-canvas"})})}a(12683)},92734:(e,t,a)=>{"use strict";a.r(t),a.d(t,{Primary:()=>r,default:()=>i});let i={title:"Background/Wave Light",component:a(22160).default,parameters:{layout:"fullscreen"}},r={args:{palette:"colorful",interactive:!0,keyboardShortcuts:!0}}}}]);