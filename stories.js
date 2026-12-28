import * as THREE from 'three';

// 바닥의 흰 원에 다가가면 이야기가 나온다. 확인된 사실만 적고, 추정은 추정이라고 밝힌다
const CAT = ['뤼미에르 카탈로그', 'https://catalogue-lumiere.com/sortie-dusine-i/'], SER = ['뤼미에르 카탈로그', 'https://catalogue-lumiere.com/series/les-sorties-dusine/'];
export const STORIES = [
  { x: 0, z: -6.6, t: '여기는 어디인가', s: '프랑스 리옹의 몽플레지르입니다. 1895년에는 도시 외곽이었습니다. 눈앞의 건물은 앙투안 뤼미에르가 1882년부터 지은 공장이고, 오귀스트와 루이 형제는 그의 아들입니다. 이 길의 이름은 생빅토르 거리였습니다.', src: ['프랑스 문화부 문화유산 자료', 'https://pop.culture.gouv.fr/notice/merimee/IA69000030'] },
  { x: 1.3, z: -9.8, t: '언제 찍었나', s: '이 필름은 1895년 5월 26일에 찍은 것으로 추정됩니다. 날짜를 적은 기록이 아니라 건물에 드리운 그림자를 분석해 알아냈습니다. 지금 남아 있는 "공장을 나서는 노동자들" 가운데 가장 오래된 필름입니다.', src: CAT },
  { x: -2.4, z: -9.6, t: '걸어 나오는 사람들', s: '뤼미에르 공장에서 일하던 노동자들입니다. 화면에는 여성이 특히 많습니다. 이 공장은 사진을 찍는 유리판인 건판을 만들었고, "파란 딱지"라는 이름의 제품으로 유명해졌습니다. 한 사람 한 사람의 이름은 확인하지 못했습니다.', src: ['프랑스 문화부 문화유산 자료', 'https://pop.culture.gouv.fr/notice/merimee/IA69000030'] },
  { x: 3.9, z: -7.0, t: '왜 하필 이곳을 찍었나', s: '형제가 이유를 직접 남긴 기록은 찾지 못했습니다. 분명한 것은 이곳이 그들 자신의 공장이었고, 첫 필름을 사진 기술을 다루는 강연 자리에서 보여 주었다는 점입니다. 새 기계를 시험하면서 자기 회사도 함께 소개하려 했다는 짐작은 가능하지만, 어디까지나 추정입니다.', src: ['아르테팍트 학술지 논문', 'https://journals.openedition.org/artefact/14165'] },
  { x: 0, z: -1.5, at: [0, .1], t: '카메라는 아마 이쯤에', s: '화면의 원근으로 어림하면 카메라는 아마 이쯤에 있었을 것입니다. 정확한 자리를 적은 기록은 찾지 못했습니다. 시네마토그래프라는 기계로, 손잡이를 손으로 돌려 찍었습니다. 필름 한 통은 약 17미터라 1분이 채 되지 않습니다. 촬영자는 동생 루이로 알려져 있습니다. 두 사람은 뤼미에르 형제를 상상해 세운 모형입니다.', src: ['맥길 대학교 자료', 'https://lecerveau.mcgill.ca/flash/capsules/articles_pdf/premiere_seance.pdf'] },
  { x: -9, z: -7.0, t: '처음 보여 준 날', s: '1895년 3월 22일, 형제는 파리의 국민산업장려협회에서 공장을 나서는 노동자들을 처음 상영했습니다. 돈을 받는 공개 상영이 아니라 회원들을 위한 자리였습니다. 그날 튼 것은 3월에 찍은 더 이른 필름이고, 지금 보시는 것은 그 뒤에 다시 찍은 필름입니다.', src: ['뤼미에르 카탈로그 문답', 'https://catalogue-lumiere.com/faq-movies/'] },
  { x: 9.5, z: -7.0, t: '영화관의 시작', s: '1895년 12월 28일, 파리 그랑 카페 지하에서 1프랑을 받고 짧은 영화 열 편을 상영했습니다. 그중 하나가 "공장을 나서는 노동자들"입니다. 첫날 관객은 35명 안팎이었다고 전합니다. 이날을 흔히 영화의 탄생일로 부릅니다.', src: ['에로도트', 'https://www.herodote.net/28_decembre_1895-evenement-18951228.php'] },
  { x: -3.5, z: 3.6, t: '같은 장면을 여러 번', s: '이 영화는 한 편이 아닙니다. 카탈로그는 1895년부터 다시 찍은 네 가지 판을 구분합니다. 이 판에서는 끝에 말 두 마리가 끄는 마차가 나오고, 이듬해 3월 판에는 검은 말이 끄는 수레가 나옵니다. 적어도 다시 찍을 때만큼은 우연히 담긴 일상이 아니라 준비된 촬영이었던 셈입니다.', src: SER },
  { x: 1.3, z: -13.3, t: '지금 이곳에는', s: '공장은 1975년에 헐렸지만, 노동자들이 걸어 나오던 이 헛간만은 남았습니다. 1994년에 역사 기념물로 지정되었고, 지금은 뤼미에르 연구소 영화관의 일부입니다. 거리 이름도 "첫 영화의 거리"로 바뀌었습니다.', src: ['리옹시', 'https://www.lyon.fr/lieu/contemporaine-19eme-20eme/hangar-du-premier-film-et-cinema-de-linstitut-lumiere'] },
];

export function makeStories({ $, fade }) {
  const group = new THREE.Group(), seen = new Set(); let on = -1, enabled = true, since = 0, board = null;
  const ringG = new THREE.RingGeometry(.42, .5, 40), dotG = new THREE.CircleGeometry(.09, 20);
  const rings = STORIES.map(s => {
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false }), g = new THREE.Group();
    const y = s.z < -7.7 && Math.abs(s.x - 1.3) > 1.6 || s.z > 2.8 ? .13 : -.045; g.add(new THREE.Mesh(ringG, m), new THREE.Mesh(dotG, m));
    g.children.forEach(o => { o.rotation.x = -Math.PI / 2; o.renderOrder = 2; }); g.position.set(s.x, y, s.z); g.userData.m = m; group.add(g); return g;
  });
  // 멀리서도 목적지가 보이도록 원 위에 제목 표지를 세운다
  const font0 = '"Apple SD Gothic Neo","Noto Sans KR",sans-serif', stem = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0)]);
  const signs = STORIES.map((s, i) => {
    const draw = done => {
      const c = document.createElement('canvas'), x = c.getContext('2d'), f = `600 44px ${font0}`, text = (done ? '✓ ' : '') + s.t; x.font = f; const w = Math.ceil(x.measureText(text).width) + 56; c.width = w; c.height = 104; x.font = f;
      x.fillStyle = done ? 'rgba(20,20,20,.8)' : '#fff'; x.fillRect(0, 0, w, 80); x.beginPath(); x.moveTo(w / 2 - 16, 80); x.lineTo(w / 2 + 16, 80); x.lineTo(w / 2, 102); x.fill();
      x.fillStyle = done ? '#ddd' : '#111'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(text, w / 2, 42);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return [t, w / 104];
    };
    const [t, r] = draw(false), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false })); m.center.set(.5, 0); m.position.set(s.at ? s.at[0] : s.x, 2.15, s.at ? s.at[1] : s.z); m.renderOrder = 7;
    const l = new THREE.Line(stem, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false })); l.position.set(s.x, 0, s.z); l.scale.y = 2.15; l.renderOrder = 2; if (s.at) l.scale.y = .001; group.add(m, l);
    return { m, l, r, done: false, mark() { const [n, q] = draw(true); m.material.map.dispose(); m.material.map = n; this.r = q; this.done = true; } };
  });
  function guide(head, yaw, xr) {
    let next = -1, nd = 1e9;
    signs.forEach((g, i) => {
      const s = STORIES[i], d = Math.hypot(s.x - head.x, s.z - head.z), h = .1 + .034 * d, a = i === on ? 0 : Math.min(1, Math.max(0, (d - .5) / .6)) * fade.value;
      if (seen.has(i) && !g.done) g.mark(); if (!seen.has(i) && d < nd) { nd = d; next = i; }
      g.m.scale.set(h * g.r, h, 1); g.m.material.opacity = a * (g.done ? .55 : 1); g.l.material.opacity = a * (g.done ? .2 : .7); g.m.visible = a > .01;
    });
    const el = $('next'), show = enabled && on < 0 && next >= 0 && !xr; if (el.hidden === show) el.hidden = !show;
    if (show) { const s = STORIES[next], text = `다음 이야기 · ${s.t} · ${Math.max(1, Math.round(nd))}m`; if ($('next-t').textContent !== text) $('next-t').textContent = text; $('next-a').style.transform = `rotate(${(Math.atan2(s.x - head.x, head.z - s.z) + yaw).toFixed(2)}rad)`; }
  }
  function panel3d(s) { // VR에서는 거리에 글판을 세운다
    const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const x = c.getContext('2d'), font = '"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    x.fillStyle = 'rgba(8,8,8,.88)'; x.fillRect(0, 0, 1024, 640); x.fillStyle = '#fff'; x.font = `600 52px ${font}`; x.fillText(s.t, 56, 96); x.font = `36px ${font}`; x.fillStyle = '#e6e6e6';
    let line = '', y = 170; for (const w of s.s.split(' ')) { if (x.measureText(line + w).width > 910) { x.fillText(line, 56, y); y += 56; line = ''; } line += w + ' '; } x.fillText(line, 56, y);
    x.fillStyle = '#aaa'; x.font = `26px ${font}`; x.fillText('자료: ' + s.src[0], 56, 606);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(1.28, .8), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, fog: false }));
  }
  // 한국어 음성이 있는 기기에서는 소리 내어 읽는다
  let loud = true; const tts = window.speechSynthesis;
  function hush() { try { tts?.cancel(); } catch {} }
  function say(s) { hush(); if (!tts || !loud || document.hidden) return; const v = tts.getVoices(), ko = v.find(o => /^ko/i.test(o.lang)); if (v.length && !ko) return; const u = new SpeechSynthesisUtterance(s.t + '. ' + s.s); u.lang = 'ko-KR'; if (ko) u.voice = ko; u.rate = .95; tts.speak(u); }
  tts?.getVoices(); document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); }); addEventListener('pagehide', hush);
  function drop() { if (board) { group.remove(board); board.material.map.dispose(); board.material.dispose(); board.geometry.dispose(); board = null; } }
  function close(keep) { on = -1; $('story').hidden = true; drop(); if (!keep) hush(); } // 걸어서 멀어지면 창만 닫고 읽던 이야기는 끝까지 읽는다
  function open(i, head, yaw, xr) {
    on = i; since = performance.now(); seen.add(i); const s = STORIES[i]; drop();
    $('st-n').textContent = `이야기 ${seen.size} / ${STORIES.length}`; $('st-t').textContent = s.t; $('st-s').textContent = s.s; $('st-a').textContent = '자료: ' + s.src[0]; $('st-a').href = s.src[1]; $('story').hidden = false; $('story').scrollTop = 0; say(s);
    if (xr) { board = panel3d(s); board.renderOrder = 9; const a = yaw + .3; board.position.set(head.x - Math.sin(a) * 1.7, head.y - .05, head.z - Math.cos(a) * 1.7); board.lookAt(head.x, head.y, head.z); group.add(board); }
  }
  let shut = -1; $('st-x').onclick = () => { shut = on; close(); };
  return { group, seen, close, voice(v) { loud = v; if (!v) hush(); else if (on >= 0) say(STORIES[on]); }, get on() { return on; }, toggle() { enabled = !enabled; group.visible = enabled; if (!enabled) { close(); $('next').hidden = true; } return enabled; },
    update(now, head, yaw, xr) {
      const p = .55 + .3 * Math.sin(now / 420); rings.forEach((g, i) => { g.userData.m.opacity = (seen.has(i) ? .28 : p) * fade.value; });
      if (!enabled) return;
      let best = -1, bd = 1.35; STORIES.forEach((s, i) => { const d = Math.hypot(s.x - head.x, s.z - head.z); if (d < bd) { bd = d; best = i; } });
      if (best !== shut && best >= 0) shut = -1;
      if (best >= 0 && best !== on && best !== shut) open(best, head, yaw, xr);
      else if (on >= 0 && best < 0 && now - since > 4000 && Math.hypot(STORIES[on].x - head.x, STORIES[on].z - head.z) > 2.6) close(true);
      guide(head, yaw, xr);
    } };
}
