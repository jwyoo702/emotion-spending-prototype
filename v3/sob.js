/* 소복이(코드 이름 SoB) — 소비할 때 느낀 감정(별)을 모으며 자라는 캐릭터. 생김새(레이어·표정·소품)와 홈 게임 화면의 행동을 담당한다. */
(() => {
  'use strict';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  /* ───────── 감정 ───────── */
  const EMO = {
    '우울함':  { key: 'depressed', face: 'sad',     color: '#8fb6ea' },
    '스트레스': { key: 'stress',    face: 'stress',  color: '#f39684' },
    '피곤함':  { key: 'tired',     face: 'tired',   color: '#b9a6e8' },
    '들뜸':    { key: 'excited',   face: 'excited', color: '#ffcf55' },
    '보상심리': { key: 'reward',    face: 'reward',  color: '#f6a3c6' },
    '기타':    { key: 'etc',       face: 'base',    color: '#b9c6d2' },
  };
  // 기록한 감정은 감정별 색의 별(img/emo-*.webp, 사용자가 준 감정.png 를 물들인 것)이 되어 소복이에게 간다
  const emoSrc = (emo) => `img/emo-${(EMO[emo] || EMO['기타']).key}.webp`;

  /* ───────── 게임 상태 (시연용: 11월 19일, 감정 18개를 모은 상태) ───────── */
  const Game = {
    month: 11, days: 30, dday: 11,
    counts: { '스트레스': 11, '보상심리': 4, '피곤함': 3 },
    goal: 800000, spent: 512400,
    pts: 340, pouches: [], fedToday: false, monthEnd: false, first: false, greeted: false,
    theme: 'forest', acc: null,
    owned: new Set(['bg:forest']), weather: 'sun',
    hasUmbrella() { return this.owned.has('acc:umbrella'); },
    // 레벨: 모은 감정 수(xp)로 오른다. 처음엔 쉽고 갈수록 어렵다 — Lv.n → n+1 에 감정 n+1개(Lv.1→2: 2개, 2→3: 3개, 3→4: 4개 …). 달이 바뀌어도 이어진다
    xp: 0, // 새로고침하면 Lv.1, 게이지 빈 상태부터(사용자 요청)
    need(lv) { return lv + 1; },
    lvState() { let lv = 1, x = this.xp; while (x >= this.need(lv)) { x -= this.need(lv); lv++; } return { lv, into: x, need: this.need(lv) }; },
    level() { return this.lvState().lv; },
    lvLeft() { const s = this.lvState(); return s.need - s.into; },
    top() { const e = Object.entries(this.counts).filter(([k]) => k !== '기타').sort((a, b) => b[1] - a[1])[0]; return e && e[1] > 0 ? e[0] : null; },
    restFace() { const t = this.top(); return t ? EMO[t].face : 'base'; },
    addPouch(emo) { this.pouches.push({ emo, id: Math.random().toString(36).slice(2), fresh: true }); this.pts += 10; },
    newMonth() { this.month = this.month === 12 ? 1 : this.month + 1; this.days = 31; this.counts = {}; this.pouches = []; this.fedToday = false; this.monthEnd = false; this.dday = 30; },
  };

  /* 빗줄기: 가는 선을 무작위로 떨어뜨린다 */
  // 비(rain)·눈(snow) 내리는 연출. kind 가 없으면 걷는다
  function makeFall(box, kind) {
    if (!box) return; box.classList.toggle('on', !!kind);
    if (!kind || box.dataset.kind === kind) return;
    box.dataset.kind = kind; box.classList.toggle('snow', kind === 'snow'); box.innerHTML = '';
    const snow = kind === 'snow';
    for (let i = 0; i < (snow ? 40 : 46); i++) {
      const d = document.createElement('i');
      const dur = snow ? rnd(6, 11) : rnd(.6, .95);
      d.style.left = rnd(-5, snow ? 115 : 105) + '%'; d.style.animationDelay = -rnd(0, dur) + 's'; d.style.animationDuration = dur + 's';
      d.style.opacity = snow ? rnd(.55, .95) : rnd(.35, .8);
      if (snow) { const r = rnd(6, 12); d.style.width = d.style.height = r + 'px'; }
      box.append(d);
    }
  }

  /* 실제 현재 날씨: Open-Meteo(키 없이 쓰는 공개 날씨 API). 위치 권한이 없거나 답이 늦으면 서울 날씨를 쓴다 */
  const SEOUL = [37.57, 126.98];
  const wxKind = (c) => ((c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95 ? 'rain' : 'sun');
  async function realWeather() {
    const pos = await Promise.race([
      new Promise((res) => {
        if (!navigator.geolocation) return res(SEOUL);
        navigator.geolocation.getCurrentPosition((p) => res([p.coords.latitude, p.coords.longitude]), () => res(SEOUL), { timeout: 5000, maximumAge: 30 * 60e3 });
      }),
      sleep(6000).then(() => SEOUL),
    ]);
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${pos[0].toFixed(2)}&longitude=${pos[1].toFixed(2)}&current=weather_code`);
    return wxKind((await r.json()).current.weather_code);
  }

  /* ───────── 생김새 ───────── */
  // 공용 필터 (한 번만 넣는다)
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <filter id="sob-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2"/></filter>
    <filter id="sob-line" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation=".35"/></filter>
    <radialGradient id="sob-knit" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#ffd0c4"/><stop offset="1" stop-color="#f29a88"/></radialGradient>
  </defs></svg>`);
  // 소복이 몸은 사용자가 준 원본 이미지(소복_v3.0/*.png 를 캔버스에 앉힌 img/sob/{id}.webp).
  // 감정 6자세 + 감정을 먹는 자세(eat, 감정을 받는 순간). 얼굴을 따로 그려 얹지 않고,
  // 잠깐 짓는 표정(반가움·놀람·졸음 등)도 가장 가까운 이미지로 보여 준다.
  // v3: 소복_v3.0 이미지(점눈 하얀 고양이, 목도리 없음). 별을 든 자세 대신 감정을 먹는 자세(eat)를 쓴다
  const SPRITE = new Set(['base', 'sad', 'stress', 'tired', 'excited', 'reward', 'eat', 'welcome']);
  const ALIAS = { happy: 'excited', wow: 'excited', munch: 'eat', star: 'eat', dizzy: 'stress', sleep: 'tired' };
  const poseOf = (name) => (SPRITE.has(name) ? name : ALIAS[name] || 'base');
  // 표정 = 소복_v3.0 키포즈 한 장(img/sob/{id}.webp). 모든 그림은 같은 789 캔버스에 발바닥 y=663 으로 앉혀 있다
  const POSE_IMG = { base: '01_idle_open', tired: 'face_tired', sad: 'face_sad', stress: 'face_stress', excited: 'face_excited', reward: 'face_reward', eat: '24_eat_down', welcome: '40_onboarding_welcome' };   // welcome: 온보딩 2의 손 흔드는 소복이
  const frameSrc = (id) => `img/sob/${id}.webp`;
  // 동작 = 키포즈를 차례로 바꿔 보여 준다(소복_v3.0/motions.json 을 옮긴 것). 그림 사이를 흐리게 겹치지 않고 바로 바꾼다.
  // [그림 id, 유지 ms]. 오른쪽을 보는 그림이라 왼쪽으로 갈 때는 좌우로 뒤집는다(api.face 의 flip)
  const CLIPS = {
    blink: [['02_blink_half', 75], ['03_blink_closed', 110], ['02_blink_half', 75]],
    tail: [['04_tail_out', 520]],
    look: [['01_idle_open', 500], ['30_look_left', 900], ['01_idle_open', 450], ['31_look_right', 900], ['01_idle_open', 300]],
    stand: [['17_rise_mid', 200], ['05_stand_right', 260]],
    sit: [['05_stand_right', 160], ['17_rise_mid', 200]],
    walk: [['26_walk_a', 180], ['27_walk_b', 180], ['28_walk_c', 180], ['29_walk_d', 180]],
    lie: [['18_lie_mid', 220], ['06_lie_awake', 800]],
    getup: [['06_lie_awake', 200], ['18_lie_mid', 220]],   // 엎드려 있다가 다시 앉는다(끝나면 앉은 그림)
    sleep: [['06_lie_awake', 450], ['19_sleep_mid', 500], ['32_sleep_flat', 0]],
    wake: [['32_sleep_flat', 300], ['19_sleep_mid', 350], ['06_lie_awake', 600], ['18_lie_mid', 220]],
    groom: [['20_groom_lift', 180], ['08_groom_lick', 350], ['20_groom_lift', 170], ['08_groom_lick', 350], ['21_groom_between', 180], ['09_groom_face', 500], ['21_groom_between', 180], ['20_groom_lift', 180]],
    yawn: [['22_yawn_mid', 220], ['10_yawn', 650], ['22_yawn_mid', 220]],
    // 기지개: 반쯤 일어나(17) 바로 앞으로 쭉 편다. 서기(05)를 거치지 않는다(서기를 넣으면 앞뒤로 방향이 바뀌어 보였다)
    stretch: [['17_rise_mid', 220], ['23_stretch_mid', 250], ['11_stretch', 900], ['23_stretch_mid', 250], ['17_rise_mid', 220]],
    // 감정 먹기: 24가 고개를 덜 숙인 그림, 25가 더 숙인 그림이다(원본 이름과 반대). 고개가 차례로 내려가고 올라오게 24 → 25 → 24 순서
    eat: [['24_eat_down', 200], ['25_eat_mid', 300], ['24_eat_down', 160], ['25_eat_mid', 300], ['24_eat_down', 200], ['01_idle_open', 300], ['02_blink_half', 80], ['03_blink_closed', 400], ['02_blink_half', 80]],
    jump: [['17_rise_mid', 140], ['05_stand_right', 200], ['34_jump_crouch', 160], ['35_jump_air', 250], ['34_jump_crouch', 130], ['05_stand_right', 300], ['17_rise_mid', 200]],
  };
  const preload = () => { if (preload.done) return; preload.done = true; const ids = new Set([...Object.values(POSE_IMG), ...Object.values(CLIPS).flat().map((f) => f[0])]); ids.forEach((id) => { new Image().src = frameSrc(id); }); };
  // 그림마다 기준점(번호 앞 두 자리 → [두 눈 가운데 x, y, 눈 간격, 눈 선 기울기(도), 오른쪽 귀 끝 x, y, 목 x, y]). 좌표는 캐릭터 200×240.
  // 그림에서 자동으로 잰 값이다(눈=검은 점 두 개, 귀 끝=머리 위 가장 높은 점, 목=턱 아래 줄의 몸통 가운데. 앉아서 고개만 돌리면 목은 몸 가운데에 남는다).
  // 뒤돌아선 그림(33·36–39)은 눈·목이 없어 null.
  // 그림을 바꾸면 스크래치패드의 marks.py → marks2js.py 로 다시 잰다
  const FR = /*FR*/{ '01':[95.3,104.7,27.5,-0.3,142.2,45,99.5,153], '02':[95.3,104.7,27.5,-0.3,142.2,45,99.5,153], '03':[95.3,104.7,27.5,-0.3,142.2,45,99.5,153], '04':[96,104,27.5,-0.3,141.5,44.6,99.7,152.2], '05':[59.5,116.1,25.1,3.1,119.5,60.6,61.2,160.1], '06':[81.6,128.5,26.2,-0.1,126.5,71.3,83.3,174.4], '07':[75.3,164.4,30.4,-11,112.5,88,77,217.7], '08':[88.8,137.1,29.8,-4.6,138.5,47,100.7,189.5], '09':[98.1,109.9,30.5,-17.2,130.5,36.6,101.8,163.5], '10':[94.3,101.6,30,-0.1,142.5,44.6,98.7,154.3], '11':[64.3,157.4,25,0.3,154.5,71.3,60.2,201.3], '12':[95.2,119.5,28,0,141.5,57.6,101,168.7], '13':[94.6,127.8,27.1,-0.3,137.2,61,101,175.2], '14':[66.1,111.9,24.8,6,147.5,55.6,95.8,155.4], '15':[93.3,101.7,26.7,1.1,144.8,47.6,95.3,148.6], '16':[94.8,103.7,27.7,-8.7,138.5,42.6,100.2,152.3], '17':[86.8,117,27.3,-0.1,134.2,57.3,88.5,164.9], '18':[80.3,135.2,26,0,123.8,75,82,180.8], '19':[75.5,156,27.6,-0.2,121.2,86,77.2,204.5], '20':[88.5,130.6,27.4,-4.4,138.2,47,101.8,178.7], '21':[96.3,110.6,30.2,-15.6,133.2,37,100.5,163.7], '22':[94.7,101.6,30.1,-0.1,141.2,45.3,98.5,154.4], '23':[63.5,153.4,24.9,0,154.5,73.3,63,197.1], '24':[91.7,153.7,27.5,-0.7,135.8,70,110.3,201.9], '25':[89.1,164.4,25.8,0.1,137.8,82.6,80.7,209.7], '26':[59.9,120.1,25.3,2,117.5,65.6,61.6,164.6], '27':[59,117.1,25.1,3.1,120.2,61.6,60.7,161.1], '28':[60.1,120.3,24.9,3.1,118.5,65,61.8,164.1], '29':[58.8,117.5,25.7,2.4,120.5,61.3,60.5,162.5], '30':[72.5,104.5,24,6.9,141.2,41.6,96.8,146.6], '31':[119.3,104.7,25.7,-6.4,140.8,40.6,97.8,149.8], '32':[70.1,169.4,27.4,-0.4,122.5,96,71.8,217.5], '33':[null,null,null,null,159.5,49.3,null,null], '34':[59.3,121.6,25.1,3.1,117.8,65.6,61,165.7], '35':[59.2,102.7,25.7,3.1,119.5,46,60.9,147.9], '36':[null,null,null,null,160.2,48.3,null,null], '37':[null,null,null,null,161.5,48,null,null], '38':[null,null,null,null,158.8,50.6,null,null], '39':[null,null,null,null,159.5,44.3,null,null], '40':[97.2,104.2,27.2,-13.5,132.2,36.3,92.5,152], 'face_excited':[95.3,104.7,27.5,-0.3,142.2,45,99.5,153], 'face_reward':[95.3,104.7,27.5,-0.3,142.2,45,99.5,153], 'face_sad':[95.3,104.7,27.5,-0.3,142.2,45,99.5,153], 'face_stress':[95.3,104.7,27.5,-0.3,142.2,45,99.5,153], 'face_tired':[95.3,104.7,27.5,-0.3,142.2,45,99.5,153] }/*/FR*/;
  const B = FR['01'];   // 소품 좌표의 기준: 기본 자세(01)
  // 땅에 놓는 소품(가방·쥐인형·상자·접힌 우산)이 보이는 앉은 자세. 걷거나 엎드리면 몸이 옆으로 길어져 소품과 겹쳐서 감춘다
  const SEATED = new Set(['01','02','03','04','08','09','10','12','13','14','15','16','20','21','22','24','25','30','31','40','face_tired','face_sad','face_stress','face_excited','face_reward']);
  // 고개를 숙이거나 엎드려 목이 안 보이는 자세(보우타이를 감춘다)
  const NO_NECK = new Set(['07','08','11','19','20','23','24','25','32']);
  // 좌우 뒤집기(.sob-emo.flip, transform-origin 48.67%)와 같은 축: x' = FLIP_X − x
  const FLIP_X = 200.34;
  // 소품. 좌표는 기본 자세(01) 기준 캐릭터 200×240. 그림은 사용자가 준 3D 소품 이미지(소품/*.png → img/item-*.webp)를 얹는다.
  // 소복이(01): 귀 끝 (46.5, 47)·(142.2, 45), 두 눈 (81.6, 104.7)·(109.1, 104.7), 턱 y≈148, 목 x≈66~130, 발바닥 y≈211, 꼬리 오른쪽 x≈150~168
  // at: face(눈을 따라 옮기고 돌리고 키운다) · neck(목을 따라 옮기고 키운다, 목이 안 보이면 감춘다) · ear(오른쪽 귀 끝을 따라간다) · ground(땅, 앉은 자세에서만). front: 몸 앞, back: 몸 뒤, img: 상점 칸 그림
  const pic = (id, x, y, w, h, tf = '') => `<image href="img/item-${id}.webp" x="${x}" y="${y}" width="${w}" height="${h}"${tf ? ` transform="${tf}"` : ''}/>`;
  const ACC = {
    bowtie: { name: '보우타이', price: 100, img: 'bowtie', at: 'neck', front: pic('bowtie', 79.5, 141.5, 40, 22.9) },   // 턱 바로 아래 목(01의 목 99.5, 153)
    glasses: { name: '안경', price: 100, img: 'glasses', at: 'face', front: pic('glasses-on', 58.9, 91.3, 72.8, 30.5) },   // 쓸 때는 앞에서 본 안경(원본 왼쪽 렌즈를 좌우로 뒤집어 만든 것). 렌즈는 투명하게 비우고 바깥쪽 위에만 살짝 반짝임, 테는 진회색. 렌즈 안에 눈이 여유 있게 들어가게 키웠다(작고 뿌연 렌즈는 눈이 툭 튀어나와 보여 우스꽝스러웠다)
    butterfly: { name: '나비', price: 80, img: 'butterfly', at: 'ear', front: pic('butterfly', 127, 19, 32, 31.5, 'rotate(18 143 35)') },
    bag: { name: '가방', price: 120, img: 'bag', at: 'ground', front: pic('bag', 146, 162, 52, 49.6) },
    mouse: { name: '쥐인형', price: 60, img: 'mouse', at: 'ground', front: pic('mouse', 2, 178, 56, 34.7) },
    box: { name: '고양이 상자', price: 100, img: 'box', at: 'ground', back: pic('box', -6, 150, 64, 62) },   // 소품/고양이상자.png. 소복이 왼쪽 뒤 땅에 놓인다
    // 우산: 사용자가 준 접힌 우산(소품/우산.png). 착용하면 접힌 우산을 손에 들고(front), 비 오는 날엔 펴서 쓴다(openFront·openBack, 같은 빨강·은색 손잡이로 그림).
    // 착용하지 않았어도 가지고만 있으면 비 오는 날 펴서 쓴다(Game.hasUmbrella)
    umbrella: { name: '우산', price: 150, note: '비 오면 펴서 써요', img: 'umbrella', at: 'ground',
      // 접힌 우산: 소복이 오른쪽 땅에 끝을 대고 몸에 기대 세운다(back). 그림의 끝(왼쪽 위, 그림 좌표 약 12,12)을 땅에 두고 손잡이가 위로 오게 돌린다
      back: `<g transform="translate(172 210) rotate(-144.4) translate(-3 -3)">${pic('umbrella', 0, 0, 79, 90)}</g>`,
      // 편 우산: 머리 위(가운데 x≈95). 우산대는 머리 뒤에서 끝난다(손잡이까지 그리면 엎드리거나 걸을 때 발 아래로 삐져나온다)
      openBack: `<g transform="translate(-18 0)"><defs><linearGradient id="acc-ums" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9d6d0"/><stop offset=".5" stop-color="#b9b5ae"/><stop offset="1" stop-color="#8f8b85"/></linearGradient></defs>
      <path d="M118 150 L113 -2" stroke="url(#acc-ums)" stroke-width="3" stroke-linecap="round"/></g>`,
      openFront: `<g transform="translate(95 21) scale(1.12) translate(-113 -16)"><defs>
        <radialGradient id="acc-um" cx=".38" cy=".25" r=".9"><stop offset="0" stop-color="#ff5a50"/><stop offset=".55" stop-color="#e2302c"/><stop offset="1" stop-color="#b81d1f"/></radialGradient>
        <linearGradient id="acc-umk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e5e2dc"/><stop offset="1" stop-color="#9e9a93"/></linearGradient></defs>
      <path d="M44 30 C50 -12 176 -12 182 30 Q164.75 22 147.5 30 Q130.25 22 113 30 Q95.75 22 78.5 30 Q61.25 22 44 30 Z" fill="url(#acc-um)"/>
      <path d="M113 -6 Q90 2 78.5 30 Q95.75 22 113 30 Z M113 -6 Q136 2 147.5 30 Q164.75 22 182 30 C181 22 177 14 170 8 Q142 -6 113 -6 Z" fill="#8f1418" opacity=".22"/>
      <path d="M113 -6 Q86 0 62 16 M113 -6 Q100 6 96 22 M113 -6 Q126 6 130 22 M113 -6 Q140 0 164 16" fill="none" stroke="#ff8a80" stroke-width="1.2" stroke-linecap="round" opacity=".45"/>
      <path d="M44 30 Q61.25 22 78.5 30 Q95.75 22 113 30 Q130.25 22 147.5 30 Q164.75 22 182 30" fill="none" stroke="#9e161a" stroke-width="1.4" opacity=".5"/>
      <path d="M66 8 Q84 -3 100 -5.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".5"/>
      <rect x="111.4" y="-14" width="3.2" height="9" rx="1.6" fill="url(#acc-umk)"/>
      <circle cx="78.5" cy="30" r="1.4" fill="#c9c5be"/><circle cx="113" cy="30" r="1.4" fill="#c9c5be"/><circle cx="147.5" cy="30" r="1.4" fill="#c9c5be"/><circle cx="44" cy="30" r="1.4" fill="#c9c5be"/><circle cx="182" cy="30" r="1.4" fill="#c9c5be"/></g>` },
  };
  // 배경 테마: 모두 숲속 언덕 장면을 바탕으로 분위기만 바꾼 그림(시간대 m·n·e × 날씨 맑음·비·눈)
  const THEMES = { forest: { name: '숲속 언덕', price: 0 }, blossom: { name: '벚꽃 언덕', price: 200 }, autumn: { name: '가을 언덕', price: 200 }, lavender: { name: '라벤더 언덕', price: 200 }, snow: { name: '눈 내린 언덕', price: 250 } };
  /** 캐릭터 하나를 host 안에 만든다. host 크기에 맞춰 200×240 비율로 그려진다. */
  function create(host) {
    host.classList.add('sob');
    // 몸은 사용자가 준 3D 이미지 한 장. 감정 표정은 감정별 이미지 그대로, 순간 표정(놀람·어지러움 등)은
    // 얼굴만 지운 기본(차렷)·들뜸(양팔 번쩍) 이미지 위에 SVG 얼굴을 얹는다. 팔을 따로 떼어 돌리지 않는다.
    host.innerHTML = `<div class="sob-shadow"></div><div class="sob-hit"></div>
      <div class="sob-tilt"><div class="sob-body breathe">
        <svg class="sob-lay sob-back" viewBox="0 0 200 240"><g data-acc-back></g><g data-umb-back></g></svg>
        <img class="sob-emo" alt="">
        <svg class="sob-lay sob-face" viewBox="0 0 200 240"><g data-acc></g><g data-umb></g></svg>
      </div></div>`;
    const body = $('.sob-body', host), tilt = $('.sob-tilt', host), emoImg = $('.sob-emo', host);
    const accG = $('[data-acc]', host), accB = $('[data-acc-back]', host), umbG = $('[data-umb]', host), umbB = $('[data-umb-back]', host);
    let rest = 'base', cur = null, accId = null, armsUp = false, umb = false;
    // 동작 재생 상태: clipOn 이면 동작 그림이 표정 그림보다 앞선다. clipTok 이 바뀌면 재생 중인 동작이 멈춘다
    let clipOn = false, clipTok = 0;
    preload();
    // 소품 SVG 의 그라데이션 id 를 캐릭터마다 따로 둔다 (같은 id 가 숨은 화면에 있으면 색이 빠진다)
    const uid = (create.n = (create.n || 0) + 1), own = (svg) => svg.replace(/acc-(\w+)/g, `acc-$1-${uid}`);
    const pose = () => (armsUp ? 'excited' : poseOf(cur));
    let frame = null;   // 지금 보이는 그림: 번호 그림은 앞 두 자리, 감정 얼굴 그림(face_*)은 이름 그대로
    const show = (id) => { const src = frameSrc(id); if (emoImg.getAttribute('src') !== src) emoImg.src = src; frame = /^\d\d/.test(id) ? id.slice(0, 2) : id; place(); };
    const put = (g, h) => { if (g._h !== h) { g.innerHTML = h; g._h = h; } };
    // 소품을 지금 그림에 맞춰 놓는다. 동작 중에도 그림이 바뀔 때마다 다시 놓는다(눈·귀를 따라간다).
    // 같은 소품이면 그림을 다시 넣지 않고 위치만 바꾼다(깜빡임 방지). 비 오는 날 우산을 펴면 세워 둔 접힌 우산은 감춘다
    function place() {
      if (!frame) return;
      const m = FR[frame] || B, hasFace = m[0] !== null;
      const c = accId && ACC[accId] && !(umb && accId === 'umbrella') ? ACC[accId] : null;
      const a = c && (c.at === 'ground' ? SEATED.has(frame) : c.at === 'ear' ? true : hasFace && !(c.at === 'neck' && NO_NECK.has(frame))) ? c : null;
      put(accG, a ? own(a.front || '') : ''); put(accB, a ? own(a.back || '') : '');
      const fl = emoImg.classList.contains('flip') ? `translate(${FLIP_X} 0) scale(-1 1) ` : '';
      const tf = !a || a.at === 'ground' ? '' : a.at === 'ear' ? `translate(${m[4] - B[4]} ${m[5] - B[5]})`
        : a.at === 'neck' ? `translate(${m[6]} ${m[7]}) scale(${m[2] / B[2]}) translate(${-B[6]} ${-B[7]})`
        : `translate(${m[0]} ${m[1]}) rotate(${m[3] - B[3]}) scale(${m[2] / B[2]}) translate(${-B[0]} ${-B[1]})`;
      [accG, accB].forEach((g) => g.setAttribute('transform', fl + tf));
      // 편 우산은 머리를 따라 옮기기만 한다: 가로는 눈(뒤돌아선 그림은 귀 끝), 높이는 귀 끝(고개를 숙여도 우산이 머리에 닿지 않게)
      const u = [hasFace ? m[0] - B[0] : m[4] - B[4], m[5] - B[5]];
      put(umbG, umb ? own(ACC.umbrella.openFront) : ''); put(umbB, umb ? own(ACC.umbrella.openBack) : '');
      [umbG, umbB].forEach((g) => g.setAttribute('transform', `${fl}translate(${u[0]} ${u[1]})`));
    }
    function draw() {
      if (!clipOn) show(POSE_IMG[pose()]);   // 그림은 흐리게 겹치지 않고 바로 바꾼다(두 고양이가 겹쳐 보이지 않게)
      place();
    }
    const api = {
      host, body, tilt,
      acc(id) { accId = id && ACC[id] ? id : null; if (cur) draw(); return api; },
      umbrella(on) { umb = !!on; if (cur) draw(); return api; },
      face(name) { if (cur === name) return api; cur = name; draw(); return api; },
      setRest(name) { rest = name; return api; },
      rest() { return api.face(rest); },
      get restName() { return rest; },
      // 동작 하나를 끝까지 재생한다. hold: 끝난 뒤 마지막 그림을 그대로 둔다(다음 동작으로 이어질 때). loop: stop() 전까지 되풀이
      // rate: 그림마다 보여 주는 시간에 곱한다(걷기 빠르기를 이동 속도에 맞출 때)
      async clip(name, { hold = false, loop = false, rate = 1 } = {}) {
        const t = ++clipTok, fr = CLIPS[name]; clipOn = true;
        do {
          for (const [id, ms] of fr) { if (t !== clipTok) return false; show(id); if (ms) await sleep(ms * rate); }
        } while (loop && t === clipTok);
        if (t !== clipTok) return false;
        if (!hold) { clipOn = false; draw(); }
        return true;
      },
      // 재생 중인 동작을 멈추고 지금 표정 그림으로 돌아간다
      // 그림 한 장을 그대로 세워 둔다(확인·미리 보기용). stop() 으로 풀린다
      hold(id) { clipTok++; clipOn = true; show(id); return api; },
      stop() { clipTok++; clipOn = false; draw(); return api; },
      get moving() { return clipOn; },
      // 좌우 뒤집기: 그림이 오른쪽을 보고 있어서 왼쪽으로 갈 때 뒤집는다. 앉은 뒤에도 그 방향을 본다
      flip(on) { emoImg.classList.toggle('flip', !!on); place(); return api; },
      get flipped() { return emoImg.classList.contains('flip'); },
      // 눈 깜빡임·꼬리: 앉아서 기본 표정일 때만
      blink() { if (!clipOn && pose() === 'base') api.clip('blink'); },
      tail() { if (!clipOn && pose() === 'base') api.clip('tail'); },
      zz() {},      // 졸 때는 잠자는 동작 그림을 쓴다
      walking(on) { host.classList.toggle('walking', on); body.classList.toggle('breathe', !on); },
      play(cls, ms) { body.classList.remove('jump', 'munch', 'breathe'); void body.offsetWidth; body.classList.add(cls); return sleep(ms).then(() => { body.classList.remove(cls); if (!host.classList.contains('walking')) body.classList.add('breathe'); }); },
      // 양팔 번쩍(들뜸 이미지 자세). 불렀을 때 놀람, 첫 인사 때 반가움
      armsUp(ms = 1200) {
        clearTimeout(host._armsT); armsUp = true; if (SPRITE.has(cur)) cur = 'wow'; draw(); body.classList.remove('hop'); void body.offsetWidth; body.classList.add('hop');
        host._armsT = setTimeout(() => { armsUp = false; body.classList.remove('hop'); draw(); }, ms);
      },
      surprise(ms = 1200) { api.armsUp(ms); },
      wave() { api.armsUp(1500); },
      lean() {},   // v3: 몸을 좌우로 기울이는(오뚝이처럼 흔드는) 움직임은 쓰지 않는다(사용자 결정)
    };
    return api.face('base');
  }

  /* ───────── 홈 게임 화면 ───────── */
  const Home = (() => {
    let el, sob, field, bub, started = false, token = 0, busy = false, scene = 0, feeding = false, x = 0, dozing = false, lying = false, kick = false, lastAct = '', timeOfDay = 'n';
    const W = 393, RANGE = 110;
    const LINES = {
      // v3: 사람처럼 묻는 말 대신 고양이다운 짧은 혼잣말(사용자 피드백)
      hungry: ['냐아… 오늘 감정 기다리는 중', '심심하다옹…', '꼬리만 살랑살랑…'],
      pouch: ['반짝이는 게 있다!', '킁킁… 저기 감정 냄새!', '저거 나 줘, 냐앙'],
      m: ['냐아~ 좋은 아침', '햇살 따뜻해', '기지개 쭉~'],
      n: ['햇볕 좋다~', '골골골…', '낮잠 자고 싶다'],
      e: ['밤이다… 하아암', '달이 동그랗다', '졸려…'],
      fed: ['아까 그 감정, 잘 간직하고 있어', '감정이 차곡차곡', '골골… 기분 좋아'],
    };
    const hungry = () => !Game.fedToday && !Game.pouches.length;
    const curX = () => new DOMMatrix(getComputedStyle(sob.host).transform).m41;
    const moveTo = (to, ms) => { sob.host.style.transition = `transform ${ms}ms linear`; sob.host.style.transform = `translateX(${to}px)`; x = to; };
    const freeze = () => { const v = curX(); sob.host.style.transition = 'none'; sob.host.style.transform = `translateX(${v}px)`; x = v; };
    const toast = (t) => { const g = $('[data-g-toast]', el); g.textContent = t; g.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => g.classList.remove('on'), 1900); };

    function placeBub() {
      const cx = W / 2 + curX(), left = Math.max(12, Math.min(W - 12 - bub.offsetWidth, cx - bub.offsetWidth / 2));
      bub.style.left = left + 'px'; bub.style.setProperty('--tail', Math.max(20, Math.min(bub.offsetWidth - 20, cx - left)) + 'px');
    }
    function followBub() { if (followBub.on) return; followBub.on = true; (function f() { if (!bub.classList.contains('on')) { followBub.on = false; return; } placeBub(); requestAnimationFrame(f); })(); }
    function say(text, ms = 2600, go = null, sticky = false) {
      // go.link: 말풍선 자체를 누르면 이동한다 (화살표 표시는 없앴다 · 사용자 요청)
      bub.classList.toggle('link', !!(go && go.link));
      bub.innerHTML = `<span class="tx"></span>`;
      const tx = $('.tx', bub); tx.textContent = text;
      bub.onclick = go && go.link ? go.fn : null;
      bub.classList.remove('on'); void bub.offsetWidth;
      placeBub(); bub.classList.add('on'); followBub();
      clearTimeout(say.t); if (!sticky) say.t = setTimeout(() => bub.classList.remove('on'), ms + text.length * 42);
    }
    const goReport = { link: true, fn: () => App.openReport() };
    // 날씨 한마디. was: 바뀌기 전 날씨 (맑아졌을 때만 쓴다)
    let wxAt = 0;   // 실제 날씨를 마지막으로 받아 온 때
    function weatherLine(was) {
      if (Game.weather === 'snow') { sob.face('happy'); say('눈이다! 발 시려', 2600); setTimeout(() => sob.rest(), 1600); return; }
      if (Game.weather === 'rain') {
        if (Game.hasUmbrella()) { sob.face('happy'); say('비 온다! 우산 있어서 다행', 2600); setTimeout(() => sob.rest(), 1600); }
        else say('비 온다… 털 젖겠다', 2600);
        return;
      }
      if (was === 'rain') say('비 그쳤다! 냐아~', 2200);
      else if (was === 'snow') say('눈이 그쳤다', 2000);
    }
    function monthEndBubble() { if (Game.monthEnd) say('이달의 리포트가 나왔어! 확인해봐', 0, goReport, true); }

    /* 스스로 하는 행동 */
    // 가만히 앉아 있다가 가끔 눈을 깜빡이거나 꼬리를 움직인다
    // 가만히 앉아 있기: 짧게(2~3초) 앉아서 한 번 깜빡이거나 꼬리를 살랑인다. 오래 앉아만 있지 않고 다른 행동으로 넘어간다(사용자 요청)
    async function idle(t) { sob.lean(0); await sleep(rnd(700, 1400)); if (t !== token) return; const r = Math.random(); if (r < .4) sob.tail(); else if (r < .85) sob.blink(); await sleep(rnd(900, 1700)); }
    const wait = async (ms, t) => { const end = Date.now() + ms; while (Date.now() < end && t === token) await sleep(200); return t === token; };
    async function look(t) { sob.lean(0); await sob.clip('look'); }
    // 걷기: 일어서기 → 제자리 걷기 그림을 되풀이하며 옮겨 간다 → 앉기. 걷기 그림은 왼쪽을 본다(오른쪽으로 갈 때 뒤집는다). 걷기 4장 한 바퀴에 앞발이 두 번 내딛어 약 72px 나아가므로,
    // 그림 한 장 시간을 이동 속도에 맞춘다(18000 / 속도 ms). 맞추지 않으면 발은 빨리 움직이는데 몸은 천천히 가서 미끄러져 보인다
    async function stroll(to, speed, t) {
      sob.lean(0); sob.flip(to > x);
      if (!await sob.clip('stand', { hold: true }) || t !== token) return;
      const ms = Math.abs(to - x) / speed * 1000, frame = Math.min(320, Math.max(140, 18000 / speed));
      sob.walking(true); sob.clip('walk', { loop: true, rate: frame / 180 }); moveTo(to, ms); await sleep(ms); sob.walking(false);
      if (t !== token) return;
      await sob.clip('sit');
    }
    async function walk(t, to) {
      if (to === undefined) { do { to = Math.round(rnd(-RANGE, RANGE)); } while (Math.abs(to - x) < 50); }
      await stroll(to, hungry() ? 55 : 75, t);
    }
    // 혼자 하는 몸짓: 그루밍, 하품, 기지개
    async function groom(t) { sob.lean(0); await sob.clip('groom'); }
    async function yawn(t) { sob.lean(0); await sob.clip('yawn'); }
    async function stretch(t) { sob.lean(0); await sob.clip('stretch'); }
    async function talk(t) {
      if (Game.monthEnd) { monthEndBubble(); await sleep(3000); return; }
      if (Game.pouches.length && Math.random() < .7) { sob.face('wow'); say(pick(LINES.pouch), 2600); await sleep(1200); sob.rest(); }
      else if (hungry() && Math.random() < .75) say(pick(LINES.hungry), 3400);
      else say(pick(Game.fedToday && Math.random() < .35 ? LINES.fed : LINES[timeOfDay]));
      await sleep(3400);
    }
    async function hum(t) {
      sob.face('happy');
      for (let k = 0; k < 3; k++) setTimeout(() => { const n = document.createElement('span'); n.className = 'g-note'; n.textContent = pick(['♪', '♫']);
        n.style.left = (W / 2 + curX() + rnd(12, 46)) + 'px'; n.style.setProperty('--dx', rnd(6, 22) + 'px'); n.style.setProperty('--r', rnd(-20, 20) + 'deg'); el.append(n); setTimeout(() => n.remove(), 1900); }, k * 520);
      for (const a of [-4, 4, -3, 0]) { if (t !== token) return; sob.lean(a); await sleep(700); }
      sob.rest();
    }
    // 가끔: 이번 달 가장 많이 기록된 감정의 소복이가 된다 (평소 얼굴은 기본)
    const MOOD = { '스트레스': ['으으, 털이 곤두서', '머리 아파…'], '보상심리': ['나도 간식 사고 싶다', '오늘은 나한테 선물!'], '피곤함': ['하암… 피곤해', '조금만 쉴래'], '우울함': ['조금 울적해…', '괜히 기운이 없어'], '들뜸': ['기분 최고!', '꼬리가 저절로 흔들려'] };
    async function mood(t) {
      const top = Game.top(); if (!top || Game.monthEnd) return idle(t); // 월말엔 리포트 말풍선을 가리지 않는다
      sob.lean(0); sob.face(EMO[top].face); if (Math.random() < .6) say(pick(MOOD[top] || ['…']), 2200);
      const end = Date.now() + rnd(3500, 5500); while (Date.now() < end && t === token) await sleep(300);
      if (t === token) sob.rest();
    }
    // 엎드려 쉬기: 엎드려 웅크리고 잠깐 쉬다가 다시 앉는다. 가끔은 그대로 잠깐 존다(낮에도 한다)
    async function loaf(t) {
      sob.lean(0); lying = true;
      if (!await sob.clip('lie', { hold: true }) || t !== token) return;
      if (!await wait(rnd(2500, 5000), t)) return;
      if (Math.random() < .35) {
        dozing = true;
        if (!await sob.clip('sleep', { hold: true }) || t !== token) return;
        if (!await wait(rnd(2500, 4500), t)) return;
        dozing = false; await sob.clip('wake'); lying = false; return;   // wake 는 엎드림 → 앉기까지 한다
      }
      lying = false; await sob.clip('getup');
    }
    // 졸기: 엎드려 웅크려 잠들었다가 깨어 다시 앉는다
    async function doze(t) {
      sob.lean(0); lying = true;   // 엎드리는 동안은 '엎드림', 잠들기 시작하면 '졸기'(건드리면 그 자세에 맞게 일어난다)
      if (!await sob.clip('lie', { hold: true }) || t !== token) return;
      dozing = true;
      if (!await sob.clip('sleep', { hold: true }) || t !== token) return;
      if (!await wait(rnd(5000, 8000), t)) return;
      dozing = false; await sob.clip('wake'); lying = false;
    }

    async function brain() {
      while (true) {
        const t = token;
        if (busy || App.current !== 'home') { await sleep(250); continue; }
        // 앉아만 있지 않고 엎드려 쉬기·기지개·하품·그루밍 같은 행동을 자주 섞는다(사용자 요청). 홈에 막 들어왔을 때(kick)는 가만히 앉기·말하기를 건너뛰고 바로 움직인다
        const w = [['idle', kick ? 0 : 12], ['look', 9], ['walk', hungry() ? 12 : 18], ['talk', kick ? 0 : hungry() || Game.pouches.length || Game.monthEnd ? 20 : 10], ['hum', hungry() ? 2 : 4], ['mood', !kick && Game.top() && !Game.monthEnd ? 8 : 0],
          ['groom', 16], ['yawn', timeOfDay === 'e' ? 14 : 10], ['stretch', 12], ['loaf', 14]];
        if (timeOfDay === 'e') w.push(['doze', 12]);
        const roll = () => { let r = Math.random() * w.reduce((s, v) => s + v[1], 0); for (const [k, v] of w) if ((r -= v) < 0) return k; return 'idle'; };
        let act = roll(); if (act === lastAct && act !== 'idle') act = roll();   // 같은 행동을 연달아 하지 않게 한 번 더 고른다
        kick = false; lastAct = act;
        await ({ idle, look, walk, talk, hum, doze, mood, groom, yawn, stretch, loaf })[act](t);
        if (t !== token) await sleep(100);
        else await sleep(rnd(300, 900));   // 행동 사이에 잠깐 숨 고르기(기계처럼 바로 이어지지 않게)
      }
    }
    // keep: 자고 있던 그림을 그대로 둔다(톡톡 깨울 때 깨는 동작으로 이어 간다)
    function interrupt(keep = false) { token++; freeze(); sob.walking(false); sob.zz(false); sob.lean(0); dozing = false; lying = false; if (!keep) sob.stop(); }

    /* 톡톡 건드리면 */
    const poke = { n: 0, timer: null, side: 0 };
    function onPoke(e) {
      const r = sob.host.getBoundingClientRect();
      const fr = el.getBoundingClientRect(), sc = fr.width / W;
      const rip = document.createElement('div'); rip.className = 'g-ripple'; rip.style.left = (e.clientX - fr.left) / sc + 'px'; rip.style.top = (e.clientY - fr.top) / sc + 'px'; el.append(rip); setTimeout(() => rip.remove(), 520);
      poke.side = e.clientX - (r.left + r.width / 2) > 0 ? 1 : -1;
      if (feeding || (busy && !poke.n)) return;
      poke.n++; clearTimeout(poke.timer); if (poke.n === 1) { poke.doze = dozing; poke.lie = lying && !dozing; interrupt(dozing || poke.lie); busy = true; }
      poke.timer = setTimeout(react, 420);
    }
    // 깜짝: 제자리에서 살짝 뛰어오른다 (표정은 그대로). v3: 몸을 찌그러뜨리거나 기울이지 않는다
    function startle() {
      sob.body.animate([{ transform: 'none' }, { transform: 'translateY(-12px)', offset: .4 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });
    }
    async function react() {
      const n = poke.n; poke.n = 0; const side = poke.side, sc = ++scene;
      const tail = () => setTimeout(() => {
        if (sc !== scene || busy) return;
        if (Game.monthEnd) monthEndBubble();
        else if (Game.pouches.length) say('저기 감정, 나 줘', 2400);
        else if (hungry()) say('…킁킁', 2000);
      }, 2300);
      if (poke.lie) { poke.lie = false; await sob.clip('getup'); }   // 엎드려 쉬다가 건드리면 먼저 일어나 앉는다
      if (poke.doze) {
        poke.doze = false; await sob.clip('wake'); startle(side); say('냐앗! 깜짝이야… 졸았다', 2200); await sleep(1600); tail(); await sleep(1400);
      } else if (n === 1) {
        startle(side); await sleep(500);
        say(hungry() ? '냐?' : pick({ m: ['냐아~ 좋은 아침', '냐?'], n: ['냐?', '응?'], e: ['냐아… 졸려', '골골…'] }[timeOfDay]), 2200);
        await sleep(1500); tail(); await sleep(600);
      } else if (n === 2) {
        say(pick(['헤헤 간지러워', '골골골~']), 2200); await sob.clip('jump'); tail(); await sleep(600);
      } else {
        say('그만~ 도망갈 거야!', 2200);
        await sleep(800); const to = side > 0 ? -RANGE : RANGE, t = token;
        await stroll(to, 110, t); await sleep(300); tail(); await sleep(800);
      }
      if (sc === scene) { sob.rest(); busy = false; }
    }

    /* 감정(별): 기록하면 바닥에 놓이고, 끌어다 소복이에게 주면 소복이가 간직한다 */
    function renderPouches() {
      const have = new Set($$('.g-pouch', field).map((p) => p.dataset.id));
      Game.pouches.forEach((p) => {
        if (have.has(p.id)) return;
        if (p.x === undefined) { let px, k = 0; do { px = rnd(-150, 150); } while ((Math.abs(px - x) < 80 || Game.pouches.some((q) => q !== p && q.x !== undefined && Math.abs(q.x - px) < 50)) && ++k < 40); p.x = px; p.y = rnd(200, 226); }   // 소복이·다른 별과 겹치지 않게
        // 별은 44px(left 는 가운데에서 22px 왼쪽)
        const b = document.createElement('button'); b.className = 'g-pouch' + (p.fresh ? ' drop' : ''); b.dataset.id = p.id; b.setAttribute('aria-label', p.emo + ' 감정');
        b.style.left = (W / 2 + p.x - 22) + 'px'; b.style.bottom = p.y + 'px'; b.innerHTML = `<img alt="" src="${emoSrc(p.emo)}">`;
        b.addEventListener('pointerdown', (e) => grab(e, p, b)); field.append(b);
      });
      $$('.g-pouch', field).forEach((b) => { if (!Game.pouches.some((p) => p.id === b.dataset.id)) b.remove(); });
    }
    // 감정을 끌어 소복이에게 가져가면 소복이가 간직한다. 그냥 누르면 끌어 달라고 말한다
    function grab(e, p, b) {
      if (feeding || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault(); e.stopPropagation();
      const fr = el.getBoundingClientRect(), sc = fr.width / W, sx = e.clientX, sy = e.clientY;
      let moved = false, near = false, dx = 0, dy = 0;
      try { b.setPointerCapture(e.pointerId); } catch {}
      const over = (cx, cy) => { const r = sob.host.getBoundingClientRect(), m = 16 * sc; return cx > r.left - m && cx < r.right + m && cy > r.top - m && cy < r.bottom + m; };
      const move = (ev) => {
        dx = (ev.clientX - sx) / sc; dy = (ev.clientY - sy) / sc;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        if (!moved) { moved = true; ++scene; interrupt(); busy = true; bub.classList.remove('on'); b.classList.remove('hint', 'drop'); b.classList.add('held'); field.classList.add('dragging'); sob.face('happy'); }
        b.style.transform = `translate(${dx}px, ${dy}px) scale(1.12)`;
        const r = sob.host.getBoundingClientRect(); sob.lean(ev.clientX > r.left + r.width / 2 ? 4 : -4);
        const n = over(ev.clientX, ev.clientY);
        if (n !== near) { near = n; sob.face(n ? 'wow' : 'happy'); }
      };
      const up = (ev) => {
        b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up);
        if (!moved) { // 그냥 눌렀을 때
          b.animate([{ transform: 'none' }, { transform: 'translateY(-8px) rotate(-6deg)' }, { transform: 'rotate(5deg)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
          if (!busy) say('그거 끌어서 나한테 줘!', 2000);
          return;
        }
        b.classList.remove('held'); setTimeout(() => field.classList.remove('dragging'), 340);
        if (ev.type === 'pointerup' && over(ev.clientX, ev.clientY)) eat(p, b, dx, dy);
        else { // 소복이에게 닿지 않으면 제자리로
          b.animate([{ transform: `translate(${dx}px, ${dy}px) scale(1.12)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3, 1.3, .5, 1)' });
          b.style.transform = ''; sob.lean(0); sob.rest(); busy = false;
        }
      };
      b.addEventListener('pointermove', move); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    }
    async function eat(p, b, dx, dy) {
      feeding = busy = true; ++scene; interrupt(); bub.classList.remove('on');
      const fr = el.getBoundingClientRect(), sc = fr.width / W, r = sob.host.getBoundingClientRect(), pr = b.getBoundingClientRect();
      const mx = (r.left + r.width / 2 - (pr.left + pr.width / 2)) / sc, my = (r.top + r.height * .5 - (pr.top + pr.height / 2)) / sc;
      b.classList.add('eaten'); b.style.zIndex = 9;
      b.animate([{ transform: `translate(${dx}px, ${dy}px) scale(1.12)` }, { transform: `translate(${dx + mx}px, ${dy + my}px) scale(.2)`, opacity: .5 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
      await sleep(260);
      Game.pouches = Game.pouches.filter((q) => q.id !== p.id); renderPouches();
      // 건네받은 감정(별)을 먹는다(고개 숙여 먹고 눈을 감는다). 표정은 먹기 전에 그 감정으로 정해 둔다:
      // 먹기가 끝나면 바로 그 감정 얼굴이 나온다(예전 표정이 잠깐 보였다가 바뀌지 않게)
      const emoFace = (EMO[p.emo] || EMO['기타']).face; sob.face(emoFace);
      await sob.clip('eat');
      const lv0 = Game.level();
      Game.counts[p.emo] = (Game.counts[p.emo] || 0) + 1; Game.xp++; Game.fedToday = true; syncHud(true);
      const up = Game.level() > lv0;
      if (up) { $('[data-g-lv]', el).classList.add('up'); setTimeout(() => $('[data-g-lv]', el).classList.remove('up'), 1400); }
      say(up ? `레벨 업! 조금 자랐다` : `${p.emo} 감정, 잘 간직할게`, 2200);
      toast(up ? `레벨 업! 소복이 Lv.${Game.level()}` : `감정 +1 · 다음 레벨까지 ${Game.lvLeft()}개`); if (up) await sob.clip('jump'); else await sob.play('jump', 600);
      await sleep(2600); sob.rest(); feeding = busy = false;
      if (Game.pouches.length) setTimeout(() => !busy && say('킁킁, 하나 더 있다', 1800), 1200);
    }

    function syncHud(pop) {
      $('[data-g-lv]', el).textContent = `Lv.${Game.level()}`;
      const ls = Game.lvState(); $('[data-g-bar]', el).style.width = (ls.into / ls.need * 100) + '%';
      const pt = $('[data-g-pt]', el); pt.textContent = `${Game.pts}P`; if (pop) { pt.classList.remove('pop'); void pt.offsetWidth; pt.classList.add('pop'); }
      $('[data-report-dot]', el).hidden = !Game.monthEnd;
      $('[data-gs-title]', el).textContent = `${Game.month}월 목표 생활비`;
    }
    function setWeather(w) {
      Game.weather = w; const rain = w === 'rain';
      el.classList.toggle('rain', rain); el.classList.toggle('snow', w === 'snow'); makeFall($('[data-g-rain]', el), w === 'sun' ? null : w);
      const umb = rain && Game.hasUmbrella(); el.classList.toggle('umb', umb); sob.umbrella(umb);
      paintBg();
    }
    function setTime(t) {
      timeOfDay = t; el.classList.toggle('night', t === 'e');
      $('.status .time', el).textContent = { m: '7:40', n: '13:10', e: '22:40' }[t];
      paintBg();
    }
    // 배경 = 테마 × 시간대(아침·점심·밤) × 날씨. 비·눈 배경이 따로 있는 테마는 그 그림을 쓰고, 없으면 CSS로 어둡게만 한다
    const WX_BG = new Set(['forest', 'blossom', 'autumn', 'lavender', 'snow']);
    function paintBg() {
      const wx = Game.weather !== 'sun' && WX_BG.has(Game.theme) ? `-${Game.weather}` : '';
      el.classList.toggle('wxbg', !!wx);
      const bg = $('[data-g-bg]', el), src = `img/bg-${Game.theme}-${timeOfDay}${wx}.webp`;
      const top = bg.lastElementChild; if (top && top.getAttribute('src') === src) return;
      const im = new Image(); im.alt = ''; im.src = src; im.className = 'in'; bg.append(im);
      [...bg.children].slice(0, -1).forEach((o) => setTimeout(() => o.remove(), 900));
    }
    const timeQ = new URLSearchParams(location.search).get('t');
    let timeHeld = !!timeQ; // ?t= 로 고정했거나 시계를 눌러 바꿨으면 실제 시각을 따르지 않는다
    const timeNow = () => { if (timeQ) return timeQ; const h = new Date().getHours(); return h >= 6 && h < 11 ? 'm' : h >= 11 && h < 17 ? 'n' : 'e'; };

    function enter() {
      el = el || $('#home');
      if (!sob) {
        field = $('[data-g-field]', el); bub = $('[data-g-bub]', el);
        sob = create($('[data-sob="home"]', el));
        sob.host.addEventListener('pointerdown', onPoke);
        $('.status .time', el).addEventListener('click', () => { timeHeld = true; setTime({ m: 'n', n: 'e', e: 'm' }[timeOfDay]); }); // 시연용: 시계를 누르면 시간대가 바뀐다
        // 홈에 머무는 동안 시간대가 넘어가면(예: 오후 5시) 배경도 바꾼다
        setInterval(() => { if (!timeHeld && el.classList.contains('active') && timeNow() !== timeOfDay) setTime(timeNow()); }, 60e3);
        // 시연용: 상태바 아이콘을 누르면 맑음 → 비 → 눈 순서로 바뀐다
        $('.status .levels', el).addEventListener('click', () => { const was = Game.weather; setWeather({ sun: 'rain', rain: 'snow', snow: 'sun' }[was] || 'sun'); weatherLine(was); });
        // 리포트 탭: 월말이면 완성된 리포트, 그 전에는 지금까지 기록으로 본 리포트(09에 안내가 붙는다)
        $('[data-open-report]', el).addEventListener('click', () => App.openReport());
        // 목표 시트: 목표 생활비가 얼마나 남았는지 보여 주고, 들어가서 목표를 고칠 수 있다
        const gs = $('[data-gs-sheet]', el), gd = $('[data-gs-dim]', el);
        const view = $('[data-gs-view]', el), edit = $('[data-gs-editbox]', el), range = $('[data-gs-editbox] input[type=range]', el);
        const won = (n) => n.toLocaleString('ko-KR');
        const renderGoal = () => {
          const left = Game.goal - Game.spent, over = left < 0;
          $('[data-gs-left]', el).textContent = won(Math.abs(left));
          $('.gs-lbl', el).textContent = over ? '목표보다 더 쓴 금액' : '남은 생활비';
          gs.classList.toggle('over', over);
          $('[data-gs-bar]', el).style.width = Math.min(100, Game.spent / Math.max(1, Game.goal) * 100) + '%';
          $('[data-gs-spent]', el).textContent = won(Game.spent) + '원';
          $('[data-gs-goal]', el).textContent = won(Game.goal) + '원';
          $('[data-gs-tip]', el).innerHTML = over ? '이번 달 목표 생활비를 넘었어요'
            : `남은 ${Game.dday}일 동안 하루 <em>${won(Math.floor(left / Math.max(1, Game.dday) / 100) * 100)}원</em>씩 쓸 수 있어요`;
        };
        const mode = (editing) => { view.hidden = editing; edit.hidden = !editing; };
        const setGs = (o) => { gs.hidden = gd.hidden = !o; if (o) { renderGoal(); mode(false); } };
        $('[data-open-goalsum]', el).addEventListener('click', () => setGs(true));
        gd.addEventListener('click', () => setGs(false)); $('[data-gs-close]', el).addEventListener('click', () => setGs(false));
        $('[data-gs-edit]', el).addEventListener('click', () => { range.value = Game.goal; range.dispatchEvent(new Event('input')); mode(true); });
        $('[data-gs-cancel]', el).addEventListener('click', () => mode(false));
        $('[data-gs-save]', el).addEventListener('click', () => { Game.goal = Number(range.value); renderGoal(); mode(false); toast('목표 생활비를 바꿨어요'); });
      }
      sob.stop().acc(Game.acc).setRest('base').rest();
      // 날씨: 실제 현재 날씨를 30분에 한 번 받아 온다. 받기 전에는 지난번 날씨. ?w=rain|snow|sun 이면 그 날씨로 고정(확인용)
      const wq = new URLSearchParams(location.search).get('w');
      if (wq && !started) Game.weather = wq;
      if (!timeHeld || !started) timeOfDay = timeNow();
      setWeather(Game.weather);
      if (!wq && Date.now() - wxAt > 30 * 60e3) {
        wxAt = Date.now();
        realWeather().then((w) => {
          if (w === Game.weather) return;
          const was = Game.weather; setWeather(w);
          if (el.classList.contains('active') && !busy) weatherLine(was);
        }).catch(() => { wxAt = 0; });
      }
      setTime(timeOfDay);
      syncHud(false); renderPouches(); bub.classList.remove('on');
      const fresh = Game.pouches.filter((p) => p.fresh); Game.pouches.forEach((p) => { p.fresh = false; });
      if (!started) { started = true; brain(); }
      interrupt(); busy = true; kick = true;
      const sc = ++scene, live = () => sc === scene;
      (async () => {
        await sleep(500); if (!live()) return;
        if (Game.first && !Game.greeted) {
          Game.greeted = true; sob.face('happy'); sob.wave(); say('안녕! 나는 소복이야', 1600); await sleep(2600); if (!live()) return;
          say('감정을 모으면서 자라', 1700); await sleep(2400); if (!live()) return; sob.rest();
          say('소비를 기록하면 감정이 별이 돼서 와', 3200); await sleep(3600);
        } else if (fresh.length) {
          sob.face('wow'); await sob.play('jump', 600); say('새 감정이다! 끌어서 나한테 줘', 2600); await sleep(1400); if (!live()) return; sob.rest(); await sleep(1600);
          setTimeout(() => $$('.g-pouch', field).forEach((b) => b.classList.add('hint')), 600);
        } else if (Game.monthEnd) { sob.face('happy'); await sob.play('jump', 600); sob.rest(); monthEndBubble(); }
        else if (Game.weather !== 'sun') { weatherLine(); await sleep(1800); }
        else if (hungry()) { say(pick(LINES.hungry), 3200); await sleep(1600); }   // 말풍선은 소복이를 따라다니니, 말하는 동안 다음 행동을 시작한다
        if (live()) busy = false;
      })();
    }
    return { enter, get sob() { return sob; } };
  })();

  /* ───────── 상점 ───────── */
  // 탭은 배경 · 소품 두 개. v3에는 목도리가 없다
  const Shop = (() => {
    let el, sob, tab = 'bg', sel = null;
    const key = (it) => `${it.kind}:${it.id}`;
    const list = (o, kind) => Object.entries(o).map(([id, v]) => ({ id, kind, ...v }));
    const items = () => tab === 'bg' ? list(THEMES, 'bg') : list(ACC, 'acc');
    const equipped = (it) => it.kind === 'acc' ? Game.acc === it.id : Game.theme === it.id;
    const picked = () => sel && items().find((i) => i.id === sel);
    function thumb(it) {
      if (it.kind === 'bg') return `<span class="th bg" style="background-image:url(img/bg-${it.id}-n.webp)"></span>`;
      // 소품은 소품만 보여 준다. 소복이가 착용한 모습은 눌렀을 때 위쪽 미리 보기에서 보인다
      const src = it.img;
      if (src) return `<span class="th acc"><img alt="" src="img/item-${src}.webp"></span>`;
      const svg = ((it.back || '') + (it.front || '')).replace(/acc-(\w+)/g, 'acc-$1-th');   // 그림이 없는 소품(우산)
      return `<span class="th acc"><svg viewBox="0 0 200 240">${svg}</svg></span>`;
    }
    function render() {
      const grid = $('[data-sh-grid]', el);
      grid.innerHTML = items().map((it) => {
        const own = Game.owned.has(key(it)), on = equipped(it);
        const st = on ? '<em class="on">사용 중</em>' : own ? '<em class="own">보유</em>' : `<em class="pr">${it.price}P</em>`;
        return `<button class="sh-item${sel === it.id ? ' sel' : ''}" data-id="${it.id}">${thumb(it)}<b>${it.name}</b>${st}</button>`;
      }).join('');
      $$('.th.acc svg', grid).forEach((v) => { const b = v.getBBox(), m = 6, w = Math.max(b.width, b.height) + m * 2; v.setAttribute('viewBox', `${b.x + b.width / 2 - w / 2} ${b.y + b.height / 2 - w / 2} ${w} ${w}`); });
      preview(); cta();
      $('[data-sh-pt]', el).textContent = `${Game.pts}P`;
    }
    function preview() {
      const it = picked();
      sob.acc(it && it.kind === 'acc' ? it.id : Game.acc).umbrella(false);
      sob.face(it && it.kind === 'bg' ? 'happy' : 'base');   // 소품은 차렷 자세로 보여 줘야 착용한 모습이 잘 보인다
      $('[data-sh-bg]', el).src = `img/bg-${it && it.kind === 'bg' ? it.id : Game.theme}-n.webp`;
      $('[data-sh-lbl]', el).textContent = it ? '미리 보기' : '현재 모습';
    }
    function cta() {
      const b = $('[data-sh-buy]', el), it = picked();
      b.disabled = false; b.classList.remove('ghost');
      if (!it) { b.textContent = '아이템을 골라보세요'; b.disabled = true; return; }
      const own = Game.owned.has(key(it));
      // 배경은 늘 하나를 쓰고 있어서 벗지 않고 다른 배경으로 바꾼다
      if (equipped(it)) { if (it.kind === 'acc') { b.textContent = '벗기'; b.classList.add('ghost'); } else { b.textContent = '사용 중이에요'; b.disabled = true; } }
      else if (own) b.textContent = it.kind === 'bg' ? '이 배경 쓰기' : '착용하기';
      else if (Game.pts < it.price) { b.textContent = `포인트가 ${it.price - Game.pts}P 부족해요`; b.disabled = true; }
      else b.textContent = `${it.price}P로 사기`;
    }
    function act() {
      const it = picked(); if (!it) return;
      const k = key(it), own = Game.owned.has(k), bg = it.kind === 'bg';
      if (equipped(it)) { if (it.kind === 'acc') { Game.acc = null; App.toast(`${it.name}을(를) 벗었어요`); } }
      else {
        if (!own) { if (Game.pts < it.price) return; Game.pts -= it.price; Game.owned.add(k); }
        if (it.kind === 'acc') Game.acc = it.id; else Game.theme = it.id;
        App.toast(own ? `${it.name}${bg ? ' 배경으로 바꿨어요' : '을(를) 착용했어요'}` : `${it.name}을(를) 샀어요! 바로 ${bg ? '적용' : '착용'}했어요`);
        sob.play('jump', 600);
      }
      render();
    }
    function enter() {
      el = el || $('#shop');
      if (!sob) {
        sob = create($('[data-sob="shop"]', el));
        $('[data-sh-tabs]', el).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.tab; sel = null; $$('button', e.currentTarget).forEach((x) => x.classList.toggle('on', x === b)); render(); });
        $('[data-sh-grid]', el).addEventListener('click', (e) => { const b = e.target.closest('.sh-item'); if (!b) return; sel = sel === b.dataset.id ? null : b.dataset.id; render(); });
        $('[data-sh-buy]', el).addEventListener('click', act);
      }
      sel = null; render();
    }
    return { enter };
  })();

  /* 작은 정적 캐릭터 (온보딩·리포트) */
  function still(host, { face = 'base', blink = true } = {}) {
    if (host._sob) return host._sob;
    const s = create(host).acc(Game.acc).face(face).setRest(face); host._sob = s;
    if (blink) { const loop = () => setTimeout(() => { if (host.offsetParent) s.blink(); loop(); }, rnd(3500, 6500)); loop(); }   // 일정한 박자로 깜빡이지 않게 간격을 섞는다
    return s;
  }

  window.SoB = { Game, EMO, emoSrc, create, Home, Shop, still };
})();
