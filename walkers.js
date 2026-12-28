import * as THREE from 'three';

// 필름 화면을 벗어난 사람이 같은 걸음으로 거리를 계속 걷는다. 앞선 바퀴에 나간 사람들도 아직 걷고 있다
const W = 36, HH = 18, CW = 112 / 102, CH = 216 / 102, FOOT = 6 / 102, FAR = 62;
export async function makeWalkers({ url, U }) {
  const d = await (await fetch(url('walk.json'))).json(), group = new THREE.Group(), loader = new THREE.TextureLoader();
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const me = { value: new THREE.Vector3(0, 0, 99) }, clock = { value: 0 }, inst = Array.from({ length: d.pages }, () => []), per = W * HH;
  const push = (w, a, b, c, m) => inst[w[0] / per | 0].push({ a, b, c, m: [w[0] % per, w[1], ...m] });
  for (const w of d.w) for (let lap = 0; lap * d.T < FAR / Math.abs(w[5]) + 2; lap++) // 나이 = 시각 - 나간 때 + 바퀴
    push(w, [w[3], w[4], w[5], w[6]], [w[2], lap, w[8], d.T], null, [1, w[9] || 1]);
  // 맞은편 보도와 길 건너의 행인
  const good = d.w.filter(w => w[7] < 500).sort((a, b) => a[7] - b[7]).slice(0, 44);
  for (let i = 0; i < 40 && good.length; i++) {
    const w = good[i % good.length], flip = i % 2 ? 1 : -1, lane = i % 5 === 4 ? -1.2 - rnd() * 1.6 : 3.5 + rnd() * 2, v = Math.abs(w[5]) * (.8 + rnd() * .2);
    push(w, [(i / 40) * 110 + rnd() * 2, -lane, v * Math.sign(w[5]) * (lane > 0 ? -1 : 1) * flip, 0], [rnd() * 9, 0, -1, d.T], null, [flip, lane > 0 ? -1 : 1]);
  }
  const head = `attribute vec4 iA,iB,iM;uniform float t;uniform vec3 me;varying vec2 vU;varying vec3 vP;varying vec4 vC;varying vec2 vA;
    void main(){
      float age=mod(t-iB.x,iB.w)+iB.y*iB.w; vec3 p; float vis=1.;
      if(iB.z>-.5){ p=vec3(iA.x+iA.z*age,0.,-mix(iA.y,iA.w,1.-exp(-age))); }
      else { age=t+iB.x; p=vec3(mod(iA.x+iA.z*age,110.)-55.,0.,-iA.y); }
      // 관람자와 부딪칠 것 같으면 옆으로 비켜 걷는다. 벽 쪽에 자리가 없으면 길 쪽으로
      float dz=p.z-me.z,room=(1.-smoothstep(.7,2.6,abs(p.x-me.x)))*(iB.z>-.5?smoothstep(0.,1.2,age):1.),sd=dz<0.&&me.z-1.15>-11.8?-1.:1.;
      if(p.z>-12.)p.z=mix(p.z,me.z+sd*max(dz*sd,1.15),room);
      vis=1.-smoothstep(48.,56.,abs(p.x));
      if(vis<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
      vec2 q=vec2(position.x*${CW.toFixed(4)},position.y*${CH.toFixed(4)}-${FOOT.toFixed(4)});
      float n=sign(iM.w); q*=abs(iM.w); vec2 e=(EYE.xz-p.xz)*n; float yaw=clamp(atan(e.x,abs(e.y)),-1.0,1.0); if(e.y<0.)yaw=-yaw*.6; yaw*=smoothstep(.8,3.,length(e));
      SHADOW
      vec3 r=vec3(cos(yaw)*n,0.,-sin(yaw)*n); vP=p+r*q.x+vec3(0.,q.y+(p.z<-7.7||p.z>2.8?.11:-.05),0.);
      vA=vec2(vis,e.y<0.?1.:0.); vU=vec2(position.x*iM.z+.5,position.y);
      float f=mod(age*18.+max(iB.z,0.),iM.y),a=iM.x+floor(f),b=iM.x+mod(floor(f)+1.,iM.y); vC=vec4(a,b,fract(f),0.);
      GL
    }`;
  const frag = `uniform sampler2D map,mask;uniform float fade,flick;varying vec2 vU;varying vec3 vP;varying vec4 vC;varying vec2 vA;
    vec2 cell(float c,vec2 u){ c=floor(c+.5); u=clamp(u,vec2(.02),vec2(.98,.99)); return vec2((mod(c,${W}.)+u.x)/${W}.,1.-(floor(c/${W}.)+1.-u.y)/${HH}.); }
    float M(vec2 u){ return mix(texture2D(mask,cell(vC.x,u)).r,texture2D(mask,cell(vC.y,u)).r,vC.z); }
    vec3 C(vec2 u){ return vec3(mix(texture2D(map,cell(vC.x,u)).r,texture2D(map,cell(vC.y,u)).r,vC.z)); }`;
  const quad = new THREE.PlaneGeometry(1, 1); quad.translate(0, .5, 0);
  const img = n => { const t = loader.load(url(n)); t.colorSpace = THREE.NoColorSpace; t.format = THREE.RedFormat; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; };
  inst.forEach((list, p) => {
    if (!list.length) return;
    const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.instanceCount = list.length;
    for (const [k, f] of [['iA', 'a'], ['iB', 'b'], ['iM', 'm']]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(o => o[f])), 4));
    const uniforms = { map: { value: img(`walk${p}.webp`) }, mask: { value: img(`walkm${p}.webp`) }, t: clock, me, fade: U.fade, flick: U.flick };
    const body = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, transparent: true, side: THREE.DoubleSide,
      vertexShader: head.replace('EYE', 'cameraPosition').replace('SHADOW', '').replace('GL', 'gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);'),
      fragmentShader: `${frag}void main(){ float m=M(vU); if(m<.5)discard; float al=smoothstep(.4,.62,m)*vA.x; if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>smoothstep(.4,.9,length(cameraPosition-vP))||al<.02)discard;
        vec3 c=C(vU); if(vA.y>.5){vec3 s=vec3(0.);for(int k=0;k<8;k++){float a=float(k)*2.4,q=.02+float(k)*.007;s+=C(vU+vec2(cos(a)*1.6,sin(a))*q);}c=mix(c*.86,s*.125*.42,smoothstep(1.24,1.38,vP.y));} // 뒷모습에는 얼굴이 비치지 않게
        c=mix(c,vec3(.9),smoothstep(26.,105.,length(cameraPosition-vP))); gl_FragColor=vec4(c*fade*flick,al); }` }));
    const shade = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.MultiplyBlending, premultipliedAlpha: true,
      vertexShader: head.replace('EYE', 'vec3(p.x,0.,p.z+n)').replace('SHADOW', 'yaw=0.;').replace('GL', 'float gy=(p.z<-7.7||p.z>2.8)?.135:-.03;vP=vec3(vP.x+q.y*.55,gy,vP.z-q.y*.62);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);'),
      fragmentShader: `${frag}void main(){ gl_FragColor=vec4(vec3(1.-.5*smoothstep(.35,.7,M(vU))*vA.x),1.); }` }));
    shade.renderOrder = 2; body.renderOrder = 3; body.frustumCulled = shade.frustumCulled = false; group.add(shade, body);
  });
  return { group, count: inst.reduce((a, l) => a + l.length, 0), set(t, head) { clock.value = t; me.value.copy(head); } };
}
