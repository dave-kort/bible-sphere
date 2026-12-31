// The look of the sphere: every verse a jewel of golden light, laid along one thread from Genesis at the top to Revelation at the foot,
// around a globe of clear glass. Near and far can't be mistaken: the side facing you is lit gold; the far side, seen through the glass, is soft, dark copper.
// The middle is empty and stands for nothing. All of the look is in this file; app.js holds the verses and moves them.

// one earthy family: ember, rust, bronze and clay for the Old Covenant, sand and tan for the New, each part of the canon a shade apart
export const GOLDS = ['#e38e3c', '#c66f36', '#c99c52', '#bf6532', '#a39650', '#e8cca0', '#d8a25a', '#d89c60', '#c0a06c', '#e0b684'];
// the same family, light enough to read as words
export const WORDS = ['#eda758', '#e39a62', '#d8b978', '#e09868', '#bfb379', '#f2dfbc', '#e8ba80', '#eab888', '#d8bc90', '#eecba2'];

const KEY = 'normalize(vec3(-0.5,0.62,0.62))', OUT = '#include <colorspace_fragment>';      // the light stands above your left shoulder
const RND = 'vec3 rnd(float s){return fract(sin(vec3(s*127.1,s*311.7,s*74.7)+1.7)*43758.5453)*2.0-1.0;}';

// ---------- the sky: a warm, slow nebula, painted once into a box around the world, then only looked at ----------
const NIGHT = [[0.0048, 0.0028, 0.0004], [0.0082, 0.0048, 0.0008], [0.0807, 0.0359, 0.0062], [0.1229, 0.0596, 0.0153], [0.0339, 0.0175, 0.0000]];   // the colors of that nebula: the dark at the foot and the top, then its clouds
export function makeSky(THREE, renderer, size) {
  const NOISE = `float h3(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+1.7;a*=.5;}return s;}`;
  const VSKY = 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
  const box = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const paint = new THREE.ShaderMaterial({ uniforms: { uN: { value: NIGHT.map(c => new THREE.Vector3(...c)) } }, side: THREE.BackSide, depthWrite: false, vertexShader: VSKY, fragmentShader: `uniform vec3 uN[5];varying vec3 vP;${NOISE}
    void main(){vec3 d=normalize(vP);
      vec3 w=vec3(fbm(d*2.1+3.1),fbm(d*2.1+11.7),fbm(d*2.1+7.4))-0.5;float a=fbm(d*1.7+w*1.6),b=fbm(d*3.6-w*2.4+5.0),fine=fbm(d*8.0+w*3.0);
      float bd=dot(d,normalize(vec3(.35,.8,-.45)))*1.9,band=exp(-bd*bd),cloud=smoothstep(.42,.82,a)*(0.25+0.9*band),lane=smoothstep(.62,.36,b);
      vec3 c=mix(uN[0],uN[1],d.y*0.5+0.5);
      c+=uN[2]*cloud*(0.35+fine)*(1.0-0.75*lane);
      c+=uN[3]*pow(smoothstep(.50,.86,b),2.0)*band*(0.3+fine);
      c+=uN[4]*pow(smoothstep(.46,.9,fbm(d*2.6+w+9.0)),2.0);
      gl_FragColor=vec4(c,1.0);}` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 24), paint), stage = new THREE.Scene(), eye = new THREE.CubeCamera(1, 300, box);
  const show = new THREE.ShaderMaterial({ uniforms: { uSky: { value: box.texture } }, side: THREE.BackSide, depthWrite: false, vertexShader: VSKY,
    fragmentShader: `uniform samplerCube uSky;varying vec3 vP;void main(){gl_FragColor=vec4(textureCube(uSky,normalize(vP)).rgb+(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-0.5)*0.0011,1.0);
      ${OUT}
    }` });
  const bake = () => { const at = mesh.parent; mesh.material = paint; stage.add(mesh); try { eye.update(renderer, stage); mesh.material = show; } catch (e) { /* then it is painted each time instead */ } if (at) at.add(mesh); else stage.remove(mesh); };
  bake(); mesh.renderOrder = -10;
  return { mesh, bake, texture: box.texture, dye(f) { NIGHT.forEach((c, k) => paint.uniforms.uN.value[k].set(...f(c))); bake(); } };
}

// The verse numbers, each painted in the exact middle of its own small tile (by the ink itself, not by the letter's box).
// The bead draws its number as part of itself, so the two can't come apart, whatever the zoom or the turn.
const NUM = { cols: 16, rows: 11, w: 128, h: 64, em: 56 };                       // 176 tiles, one for each verse of Psalm 119, the longest chapter
function numbers(THREE) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = NUM.cols * NUM.w; c.height = NUM.rows * NUM.h;
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
  const paint = () => {
    x.clearRect(0, 0, c.width, c.height); x.font = `700 ${NUM.em}px Inter,system-ui,sans-serif`; x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    for (let n = 1; n <= NUM.cols * NUM.rows; n++) {
      const s = String(n), m = x.measureText(s), L = m.actualBoundingBoxLeft ?? 0, R = m.actualBoundingBoxRight ?? m.width, A = m.actualBoundingBoxAscent ?? NUM.em * 0.73, B = m.actualBoundingBoxDescent ?? 0;
      x.fillText(s, ((n - 1) % NUM.cols + 0.5) * NUM.w - (R - L) / 2, (Math.floor((n - 1) / NUM.cols) + 0.5) * NUM.h + (A - B) / 2);
    }
    t.needsUpdate = true;
  };
  paint(); document.fonts?.load?.(`700 ${NUM.em}px Inter`, '0123456789').then(paint, () => {});   // and once more in the site's own letters, when they have come
  return t;
}
export function makeLook(THREE, { vGeo, VU, N, sky }) {
  // every color of the look, written here in bronze; colors.js turns every one together when another scheme is picked
  const OWN = [], uC = { value: Array.from({ length: 40 }, () => new THREE.Vector3()) }, CD = 'uniform vec3 uC[40];';
  const put = c => { let k = OWN.findIndex(o => o.join() === c.join()); if (k < 0) { k = OWN.push(c) - 1; uC.value[k].set(...c); } return `uC[${k}]`; };
  const lin = h => { const c = new THREE.Color(h); return put([c.r, c.g, c.b].map(v => +v.toFixed(4))); }, raw = (...c) => put(c);
  // uGlass: 1 on the sphere, 0 among the planets; uBack: how much of the far side shows; uSel: 1 while a verse is chosen; uOn: the book in front, or the chosen verse's
  // uRip: where a verse was touched, and how long ago; uTouch: where the pointer rests on the glass, and how strongly; uLive: 1 while the globe turns by itself
  const G = { uC, uGlass: { value: 1 }, uBack: { value: 1 }, uSel: { value: 0 }, uOn: { value: -1 }, uRip: { value: new THREE.Vector4(0, 1, 0, 99) }, uTouch: { value: new THREE.Vector4(0, 1, 0, 0) }, uLive: { value: 0 }, uIsle: { value: 0 },   // uIsle: 1 among the theme islands, which keep their own colors and full size
    // uNums: every verse number, painted once; uNum: how strongly they show; uBox: places on the page where a number would sit under words
    uNums: { value: numbers(THREE) }, uNum: { value: 0 }, uDPR: { value: 1 }, uPage: { value: new THREE.Vector2(1, 1) }, uBox: { value: Array.from({ length: 32 }, () => new THREE.Vector4()) }, uBoxN: { value: 0 }, uTime: VU.uTime, uSky: { value: sky } };

  // ---------- the verses ----------
  // A device may allow no more than 16 inputs for each verse, and three adds three of its own (position, normal, uv), so several travel together here: 13 in all.
  const VS = `${CD}uniform float uTime,uScale,uWorld,uReveal,uFocus,uPrev,uMorph,uLight,uFlat,uHeat,uFar,uBack,uSel,uOn,uLive,uGlass,uIsle,uNum,uDPR,uBoxN;uniform vec2 uPage;uniform vec3 uCam;uniform vec4 uRip,uTouch,uBox[32];uniform float uMask[10];
    attribute vec3 aColor,aTo,aCen;attribute vec4 aFix;attribute vec2 aRoom;attribute float aSize,aHi,aRead,aSaved,aNum;varying vec3 vColor,vNum;
    #define aPhase aFix.x
    #define aGroup aFix.y
    #define aBook aFix.z
    #define aOrd aFix.w
    #define aRad aRoom.x
    #define aGap aRoom.y
    varying float vA,vS,vG,vE;${RND}
    void main(){
      float m=clamp(uMorph*1.35-aPhase*0.35,0.0,1.0);m=m*m*(3.0-2.0*m);
      vec3 p=position,rn=rnd(aPhase);
      if(uMorph>0.0){p=normalize(mix(position,aTo,m)+vec3(1e-4))*(1.0+0.32*sin(3.14159*m)*(0.25+aPhase));}
      // the opening: the verses drift in out of the dark and take their places in order, Genesis first
      float since=uReveal-aOrd,rv=clamp(since/0.05,0.0,1.0),come=1.0-clamp(since/0.32,0.0,1.0);come=come*come*come;
      if(come>0.0){float s=come*(1.4+aPhase*1.6),cs=cos(s),sn=sin(s);p=(p+rn*0.35*come)*(1.0+come*(0.5+1.3*aPhase));p.xz=mat2(cs,-sn,sn,cs)*p.xz;}
      vec3 nn=normalize(p-aCen+vec3(1e-6)),dc=uCam-aCen;float cl=length(dc),rr=max(aRad,0.001),hz=rr/cl;
      // a touch sends one ring of light around the globe; the pointer lifts the verses under it
      float ra=acos(clamp(dot(nn,uRip.xyz),-1.0,1.0)),rd0=(ra-uRip.w*1.75)*9.0,ring=exp(-rd0*rd0)*exp(-uRip.w*0.9)*step(uRip.w,4.0)*uGlass;
      float th=uTouch.w*exp(-pow(acos(clamp(dot(nn,uTouch.xyz),-1.0,1.0))*8.5,2.0))*uGlass;
      // from afar they rise off the glass; close in they rise straight toward you, so a verse keeps its place on the page
      float eye=length(uCam-p);p+=normalize(mix((uCam-p)/max(eye,0.001),nn,smoothstep(0.6,1.3,cl-rr)))*min((ring*0.035+th*0.022)*rr,eye*0.12);
      vec4 mv=modelViewMatrix*vec4(p,1.0);
      float face=(dot(nn,dc)/cl-hz)/max(1.0-hz,0.001);                 // 1 where it faces you squarely, 0 at the rim, below 0 on the far side
      bool far=face<0.0;float flare=rv*exp(-max(since,0.0)*14.0)*step(uReveal,1.9);
      float pv=(uPrev>-0.5&&abs(aBook-uPrev)<0.5)?1.0:0.0,on=abs(aBook-uOn)<0.5?1.0:0.0;
      float hi=max(aHi,pv*0.9),mk=uMask[int(aGroup+0.5)],rd=step(0.01,aRead);
      float foc=max(uFocus,(uPrev>-0.5)?0.75:0.0);
      float dim=mix(1.0,hi>0.5?1.0:max(0.17,aSaved*0.7),foc);
      dim*=mix(1.0,hi>1.0?1.0:hi>0.5?0.85:max(on>0.5?0.72:0.50,aSaved*0.85),uSel*(1.0-foc));
      dim*=mix(1.0,mix(0.2,1.2,rd),uLight)*mix(1.0,mix(0.45,1.0+0.5*aRead,rd),uHeat);
      vec3 col=mix(aColor,${lin('#fedf8a')},rd*uLight*0.6);
      vec3 heat=aRead<0.5?mix(${raw(0.78, 0.22, 0.07)},${raw(1.0, 0.56, 0.16)},aRead*2.0):mix(${raw(1.0, 0.56, 0.16)},${raw(1.0, 0.93, 0.72)},aRead*2.0-1.0);
      col=mix(col,heat,uHeat*rd);col=mix(col,${lin('#fff1cd')},aSaved*0.6);
      // a verse the chosen one leads to is warm amber; the chosen verse itself is white gold
      col=mix(col,${lin('#ec903c')}*1.6,smoothstep(1.0,1.2,aHi)*(1.0-smoothstep(1.4,2.0,aHi))*uSel);
      col=mix(col,${raw(1.0, 0.95, 0.82)}*1.8,smoothstep(1.6,2.2,aHi));
      col=mix(col,${raw(1.0, 0.9, 0.66)}*1.25,smoothstep(0.3,0.9,hi)*(1.0-smoothstep(1.0,1.2,aHi))*max(foc,uSel*0.5));
      col*=mix(${raw(1.0, 0.66, 0.4)},vec3(1.0),smoothstep(0.2,1.0,dim));      // what steps back turns to copper, never to grey
      vec3 e=normalize(normalMatrix*nn),v=normalize(-mv.xyz);float key=max(dot(e,${KEY}),0.0);
      // each verse is cut a little differently, so as the globe turns one after another flashes
      vec3 cut=normalize(normalMatrix*normalize(nn+rn*0.42));float fl=pow(max(dot(reflect(-v,cut),${KEY}),0.0),70.0);
      float sw=(aOrd-(fract(uTime/16.0)*1.5-0.25))*13.0,sweep=exp(-sw*sw)*uLive;                                            // while it turns by itself, light runs down the thread
      float life=ring*1.7+th*1.1+sweep*0.38+flare*1.6;
      float fill=aSize<0.5?0.30:mix(0.36,0.62,clamp((aSize-0.75)/0.94,0.0,1.0));
      float w=aGap*fill;                                          // as big as the room between the verses allows, on the globe and on every planet
      w*=(1.0+0.42*min(hi,1.4))*(1.0+aSaved*0.5);float calm=w;w*=1.0+0.35*min(life,2.0)+0.1*fl;
      if(aHi>2.0)w*=1.45+0.2*sin(uTime*3.0);
      float dist=max(-mv.z,0.001);
      if(uFar<0.5)w*=mix(1.0,mix(0.72,1.12,uIsle),smoothstep(0.15,0.9,face)*smoothstep(1.2,2.2,dist/rr));                       // from afar the front opens up, so you look in through it
      if(uFar>0.5){
        float back=1.0-smoothstep(-0.95,0.0,face);                      // the wall opposite you is deepest
        // each keeps the color of its own part of the Bible; the light that comes in over your shoulder falls on the wall below and to the right,
        // so that wall looks round; toward the rim the verses sink back into the glass
        float glow=0.80+0.55*max(e.y*0.5-e.x*0.45,0.0)+0.75*pow(max(dot(e,normalize(vec3(0.55,-0.52,-0.62))),0.0),2.0);
        vColor=mix(${lin('#86532a')},col*${raw(0.66, 0.43, 0.29)},0.72)*glow*mix(mix(0.80,1.0,smoothstep(1.7,2.9,cl)),0.86,uFlat)*mix(dim,0.62,uSel)*(1.0+life*1.6);
        vColor*=1.0-0.34*smoothstep(0.16,0.55,dot(vColor,vec3(0.3,0.6,0.1)));    // the palest parts never outshine the side that faces you
        if(hi>1.0)vColor=${lin('#dd8834')}*1.3;
        vA=rv*mix(0.05,1.0,mk)*uBack*mix(0.50,1.0,back)*(hi>1.0?1.35:1.0);w*=mix(1.18,1.5,max(uFlat,smoothstep(2.0,2.9,cl)));vG=0.0;
      }else{
        float rim=smoothstep(0.0,0.42,face);
        vColor=col*mix(mix(${raw(0.4, 0.27, 0.17)},vec3(0.62,0.58,0.54),uIsle),vec3(1.12),key)*mix(mix(${raw(0.46, 0.3, 0.18)},vec3(0.62,0.56,0.50),uIsle),vec3(1.0),rim)*dim;
        vColor*=mix(1.72,1.55,uIsle)+on*mix(0.22,0.12,uSel)+life*0.9;vColor+=${raw(1.0, 0.86, 0.6)}*fl*(0.20+0.35*uLive)*dim*rim;
        vA=rv*mix(0.06,1.0,mk);
        vG=(0.05+0.10*key+0.16*smoothstep(0.012,0.05,w/dist)+fl*0.16+min(life,2.0)*0.26+smoothstep(0.9,1.3,hi)*0.45+smoothstep(1.8,2.3,aHi)*0.5)*mix(0.5,1.0,dim);
      }
      // a big bead needs less room for its glow; a bright one keeps it
      float px=w*uScale/dist;vA*=mix(1.0,mix(0.16,1.0,pow(clamp(px/(uFar>0.5?1.7:2.0),0.0,1.0),1.5)),uFlat);   // smaller than a pixel: fainter instead, so a far planet stays clear and doesn't fill in
      vS=clamp(px,uFar>0.5?1.7:2.0,190.0);if(uFar<0.5)vColor*=1.0-0.42*uFlat*smoothstep(14.0,60.0,vS/uDPR);vE=uFar>0.5?1.0:mix(2.6,1.6,smoothstep(12.0,40.0,vS)*(1.0-smoothstep(0.35,0.6,vG)));gl_PointSize=uFar>0.5?vS:vS*vE+1.0;
      gl_Position=projectionMatrix*mv;
      // the number: as big as fits its bead at rest, so it doesn't swell when the bead flashes; it comes once it can be read
      vNum=vec3(0.0);
      if(uNum>0.0&&uFar<0.5&&!far){
        float em=min(calm*uScale/dist*0.5*(aNum>99.5?0.80:0.95),20.0*uDPR),show=uNum*smoothstep(8.0,9.5,em/uDPR)*smoothstep(0.02,0.10,face)*(hi>0.5?1.0:mix(1.0,0.82,max(uSel,step(0.01,uFocus))));
        if(show>0.01){vec2 at=(gl_Position.xy/gl_Position.w*vec2(0.5,-0.5)+0.5)*uPage;for(int k=0;k<32;k++){if(float(k)>=uBoxN)break;vec4 b=uBox[k];if(at.x>b.x&&at.x<b.x+b.z&&at.y>b.y&&at.y<b.y+b.w)show=0.0;}}
        vNum=vec3(aNum,em,show);
      }
      if(far!=(uFar>0.5)||vA<0.004)gl_Position=vec4(3.0,3.0,3.0,1.0);
    }`;
  const beads = far => new THREE.ShaderMaterial({
    uniforms: { ...VU, ...G, uFar: { value: far } }, transparent: true, depthWrite: false, vertexShader: VS,
    // near: solid gold and the glow around it in one drawing, so the colour goes out already mixed
    ...(far ? {} : { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }),
    fragmentShader: far ? `varying vec3 vColor;varying float vA,vS;void main(){vec2 q=gl_PointCoord*2.0-1.0;float r=length(q),bk=smoothstep(6.0,16.0,vS);
        // small: a clear point of light. Large enough to see: a glass bead of its own, dark in the middle, with the light gathered low on its far wall
        float a=(1.0-smoothstep(mix(0.45,0.86,bk),1.0,r))*mix(1.0,0.62+0.38*smoothstep(0.35,0.92,r),bk);if(a<0.01)discard;
        vec2 o=q-vec2(0.30,0.36),k=q+vec2(0.36,0.42);gl_FragColor=vec4(vColor*mix(1.12,0.62+0.95*exp(-dot(o,o)*4.5)+0.55*smoothstep(0.55,0.95,r)+0.55*exp(-dot(k,k)*38.0),bk),a*vA);
        ${OUT}
      }` : `${CD}uniform float uIsle;uniform sampler2D uNums;varying vec3 vColor,vNum;varying float vA,vS,vG,vE;
      void main(){vec2 q=(gl_PointCoord*2.0-1.0)*(vS*vE+1.0)/vS;float r=length(q);float a=1.0-smoothstep(1.0-2.4/max(vS,2.4),1.0,r);
        float h=vG*exp(-r*r*0.85)*(1.0-smoothstep(vE*0.7,vE,r));if(a+h<0.006)discard;
        vec3 n=vec3(q.x,-q.y,sqrt(max(0.0,1.0-min(r*r,1.0))));float d=max(0.0,dot(n,${KEY})),big=smoothstep(4.0,14.0,vS);
        // a small crystal ball: clear glass at its edge, where what lies behind it shows through; milky in the middle, so a number on it reads as on paper.
        // The light comes in on its shoulder, crosses it and gathers on the far side, and a fine bright line runs around the rim.
        vec2 o=q-vec2(0.16,0.20),g=q-vec2(0.34,0.44);float lamp=exp(-dot(o,o)*2.6),rim=1.0-n.z,edge=pow(max(rim,0.0),2.5),win=smoothstep(0.945,0.985,d),pool=exp(-dot(g,g)*7.0)*(1.0-smoothstep(0.80,0.98,r));
        float line=smoothstep(0.80,0.93,r)*(1.0-smoothstep(0.95,1.0,r)),up=0.5+0.5*dot(q,vec2(-0.55,-0.75)),milk=mix(0.0,1.0-smoothstep(0.38,0.80,r),clamp(vNum.z*1.3,0.45,1.0));
        vec3 c=vColor*mix(0.85+1.1*exp(-r*r*5.0),0.42+0.34*d,big);c+=(mix(vColor,mix(${raw(0.92, 0.52, 0.21)},vec3(0.92,0.52,0.21),uIsle),0.40)*lamp*0.80+vColor*mix(${raw(1.0, 0.6, 0.28)},vec3(1.0,0.60,0.28),uIsle)*edge*0.55)*big;
        // too bright a colour would run to lemon yellow on a screen; this keeps its own hue instead
        float top=max(c.r,max(c.g,c.b));c*=mix(1.0,1.0/max(top,1.0),0.75);
        float clear=mix(1.0,mix(0.56,1.0,milk),big);   // how solid the glass is here
        vec3 shine=(${raw(1.0, 0.9, 0.76)}*(win*0.55+line*(0.10+0.55*up*up*up))+vColor*pool*0.40)*big*a;
      float ink=0.0;if(vNum.z>0.01){vec2 e=q*vS*0.5/vNum.y*${NUM.em.toFixed(1)};if(abs(e.x)<62.0&&abs(e.y)<30.0){float n=floor(vNum.x-0.5);vec2 tile=vec2(mod(n,${NUM.cols.toFixed(1)}),floor(n/${NUM.cols.toFixed(1)}))+0.5;
        ink=vNum.z*textureLod(uNums,(tile*vec2(${NUM.w.toFixed(1)},${NUM.h.toFixed(1)})+e)/vec2(${(NUM.cols * NUM.w).toFixed(1)},${(NUM.rows * NUM.h).toFixed(1)}),max(0.0,log2(${NUM.em.toFixed(1)}/vNum.y)-0.5)).a;}}
        gl_FragColor=vec4(mix(c*a*clear+shine+vColor*h*(1.0-a*0.6),${lin('#251800')},ink),a*max(clear,ink))*vA;
        ${OUT}
      }`
  });
  const near = new THREE.Points(vGeo, beads(0)), back = new THREE.Points(vGeo, beads(1));
  near.renderOrder = 10; back.renderOrder = 3; near.frustumCulled = back.frustumCulled = false;

  // ---------- the glass ----------
  const BALLV = 'varying vec3 vN,vV,vP;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vP=normalize(position);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}';
  // inside the globe: a deep, warm room that bends the sky behind it, lit on the wall across from the light
  const room = new THREE.Mesh(new THREE.SphereGeometry(1.004, 96, 64), new THREE.ShaderMaterial({
    uniforms: G, side: THREE.BackSide, transparent: true, depthWrite: false, vertexShader: BALLV,
    fragmentShader: `${CD}uniform float uGlass;uniform samplerCube uSky;varying vec3 vN,vV,vP;void main(){vec3 n=normalize(vN),v=normalize(vV);float f=clamp(1.0-abs(dot(n,v)),0.0,1.0);
      vec3 bent=normalize(refract(-v,-n,0.72))*mat3(viewMatrix);vec3 c=mix(${lin('#2a160a')},${lin('#0b0502')},f)+textureCube(uSky,bent).rgb*0.4;
      float lit=max(dot(n,normalize(vec3(0.55,-0.52,-0.62))),0.0);c+=${lin('#94541f')}*(0.20*lit*lit+0.20*pow(lit,12.0)+0.17*pow(f,5.0)*(1.0-smoothstep(0.90,1.0,f)));gl_FragColor=vec4(c,0.95*uGlass);
      ${OUT}
    }`
  }));
  room.renderOrder = 0;
  // the outer skin: a bright rim, a mirror of nebula and lamp, plus the fine sheen that the thread of verses gives the glass
  const skin = new THREE.Mesh(new THREE.SphereGeometry(1.004, 128, 96), new THREE.ShaderMaterial({
    uniforms: G, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: BALLV,
    fragmentShader: `${CD}uniform float uGlass,uLive;uniform vec4 uRip;uniform samplerCube uSky;varying vec3 vN,vV,vP;void main(){vec3 n=normalize(vN),v=normalize(vV);float fr=clamp(1.0-dot(n,v),0.0,1.0);vec3 r=reflect(-v,n);   // never below zero: a power of that is no number at all, and the glow blurs it into black patches
     
      float lit=0.35+0.65*max(dot(n,${KEY}),0.0),bx=smoothstep(0.80,0.84,dot(r,normalize(vec3(-0.55,0.62,0.56)))),low=smoothstep(0.90,0.99,dot(r,normalize(vec3(0.72,-0.5,0.48))));
      vec3 h=normalize(v+${KEY}),t=normalize(vec3(-vP.z,0.0001,vP.x)),tv=normalize((viewMatrix*vec4(t,0.0)).xyz);float th=dot(tv,h),sheen=pow(max(1.0-th*th,0.0),60.0)*max(dot(n,h),0.0)*smoothstep(1.0,0.8,abs(vP.y));
      vec3 c=${lin('#dc9048')}*(pow(fr,3.2)*0.80*lit+pow(fr,14.0)*1.3*lit)+textureCube(uSky,r*mat3(viewMatrix)).rgb*(0.15+2.2*pow(fr,2.0));
      c+=${lin('#ffe8ac')}*(bx*0.016*(0.5+0.5*smoothstep(0.80,1.0,dot(r,normalize(vec3(-0.7,0.4,0.56)))))+low*0.018)+${lin('#f0a468')}*sheen*0.03;
      float ra=acos(clamp(dot(normalize(vP),uRip.xyz),-1.0,1.0));c+=${lin('#eeb070')}*exp(-196.0*(ra-uRip.w*1.75)*(ra-uRip.w*1.75))*exp(-uRip.w*1.1)*step(uRip.w,4.0)*0.28;
      gl_FragColor=vec4(c*uGlass,1.0);
      ${OUT}
    }`
  }));
  skin.renderOrder = 8;
  // ---------- the same glass, small: a globe for every section and every book ----------
  // The room hides what lies behind its planet, and the orbit that runs through it; it is pushed back a little, so that wall never swallows its own verses.
  const PV = push => `varying vec3 vN,vV,vC;void main(){vec4 c=instanceMatrix*vec4(0.0,0.0,0.0,1.0);float r=length(instanceMatrix[0].xyz);vec4 mv=modelViewMatrix*(c+vec4(position*r*1.004,0.0));vN=normalize(normalMatrix*position);vV=normalize(-mv.xyz);vC=instanceColor;
      gl_Position=projectionMatrix*mv;${push ? 'float z=max(-mv.z,0.001),q=z+0.2*r+0.00002*z*z;vec4 b=projectionMatrix*vec4(mv.xy,-q,1.0);gl_Position.z=b.z/b.w*gl_Position.w;' : ''}}`;
  const ball = new THREE.SphereGeometry(1, 40, 28);
  const rooms = new THREE.InstancedMesh(ball, new THREE.ShaderMaterial({
    uniforms: G, side: THREE.BackSide, transparent: true, blending: THREE.NoBlending, vertexShader: PV(true),
    fragmentShader: `${CD}uniform samplerCube uSky;varying vec3 vN,vV,vC;void main(){vec3 n=normalize(vN),v=normalize(vV);float f=clamp(1.0-abs(dot(n,v)),0.0,1.0);
      vec3 bent=normalize(refract(-v,-n,0.72))*mat3(viewMatrix);vec3 c=mix(${lin('#2a160a')},${lin('#0b0502')},f)+textureCube(uSky,bent).rgb*0.4;
      float lit=max(dot(n,normalize(vec3(0.55,-0.52,-0.62))),0.0);c+=mix(${lin('#94541f')},vC,0.35)*(0.20*lit*lit+0.20*pow(lit,12.0));gl_FragColor=vec4(c,1.0);
      ${OUT}
    }`
  }), 76);
  const skins = new THREE.InstancedMesh(ball, new THREE.ShaderMaterial({
    uniforms: G, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: PV(false),
    fragmentShader: `${CD}uniform samplerCube uSky;varying vec3 vN,vV,vC;void main(){vec3 n=normalize(vN),v=normalize(vV);float fr=clamp(1.0-dot(n,v),0.0,1.0);vec3 r=reflect(-v,n);
      float lit=0.35+0.65*max(dot(n,${KEY}),0.0),bx=smoothstep(0.80,0.84,dot(r,normalize(vec3(-0.55,0.62,0.56)))),low=smoothstep(0.90,0.99,dot(r,normalize(vec3(0.72,-0.5,0.48))));
      vec3 c=mix(${lin('#dc9048')},vC,0.35)*(pow(fr,3.2)*0.80*lit+pow(fr,14.0)*1.3*lit)+textureCube(uSky,r*mat3(viewMatrix)).rgb*(0.15+2.2*pow(fr,2.0));
      c+=${lin('#ffe8ac')}*(bx*0.016+low*0.018);gl_FragColor=vec4(c,1.0);
      ${OUT}
    }`
  }), 76);
  skins.instanceMatrix = rooms.instanceMatrix; rooms.renderOrder = 0; skins.renderOrder = 8; rooms.frustumCulled = skins.frustumCulled = false; rooms.visible = skins.visible = false;
  // a haze of gold motes, slowly circling
  const dn = 260, dp = new Float32Array(dn * 3), ds = new Float32Array(dn);
  for (let i = 0; i < dn; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.2832, q = Math.sqrt(1 - u * u), r = 1.08 + Math.pow(Math.random(), 1.6) * 1.1; dp.set([r * q * Math.cos(a), r * u * 0.8, r * q * Math.sin(a)], i * 3); ds[i] = Math.random(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aS', new THREE.BufferAttribute(ds, 1));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: { ...G, uScale: VU.uScale, uReveal: VU.uReveal }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime,uScale,uReveal,uGlass;attribute float aS;varying float vA;${HID}void main(){float t=uTime*(0.02+0.03*aS)+aS*6.0,c=cos(t),s=sin(t);vec3 p=position;p.xz=mat2(c,-s,s,c)*p.xz;p.y+=0.03*sin(uTime*0.4+aS*40.0);
      vec4 mv=modelViewMatrix*vec4(p,1.0);float z=max(-mv.z,0.01);vA=(0.25+0.55*pow(max(0.5+0.5*sin(uTime*0.9+aS*60.0),0.0),3.0))*(1.0-hidden(p,cameraPosition))*smoothstep(0.25,0.7,z)*smoothstep(0.6,1.4,uReveal)*uGlass*0.5;gl_PointSize=clamp((0.0035+0.006*aS*aS)*uScale/z,1.5,26.0);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `${CD}varying float vA;void main(){float r=length(gl_PointCoord*2.0-1.0);gl_FragColor=vec4(${lin('#e0a468')},exp(-r*r*3.5)*(1.0-smoothstep(0.7,1.0,r))*vA);
      ${OUT}
    }`
  }));
  dust.renderOrder = 13; dust.frustumCulled = false;
  return { dye(f) { OWN.forEach((c, k) => uC.value[k].set(...f(c))); }, own: OWN, near, back, room, skin, dust, rooms, skins, G, parts: [room, rooms, back, skin, skins, near, dust] };
}

// Is a point behind the globe, seen from here? Lines that run around the outside use it, so a line behind the glass never seems to be in front.
export const HID = 'float hidden(vec3 p,vec3 c){vec3 d=p-c;float l=length(d);d/=l;float t=-dot(c,d);float q=dot(c,c)-t*t;return (1.0-smoothstep(0.985,1.0,q))*step(t,l);}';
// the way through the globe: a gentle bow that stays under the glass
export function through(a, b, t, out) {
  const u = 1 - t, z = 0.8; return out.set(0, 1, 2).set(...[0, 1, 2].map(i => { const p = a.getComponent(i), q = b.getComponent(i); return u * u * p + 2 * u * t * (p + q) / 2 * z + t * t * q; }));
}
