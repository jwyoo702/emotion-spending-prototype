/* 감정소비 회고 v3 (SoB, 소복_v3.0 이미지) — 화면 전환과 인터랙션. 캐릭터·홈·상점은 sob.js */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const fmt = (n) => n.toLocaleString('ko-KR');

  /* ───────── 반복 컴포넌트 채우기 ───────── */
  const tpl = (id) => document.getElementById('tpl-' + id).content;

  $$('[data-tpl="status"]').forEach((el) => {
    el.append(tpl('status').cloneNode(true));
    $('.levels', el).src = `../assets/${el.dataset.levels}.svg`;
  });
  $$('[data-tpl="rphead"]').forEach((el) => {
    el.append(tpl('rphead').cloneNode(true));
    $('b', el).textContent = el.dataset.title;
  });
  $$('[data-tpl="summary"]').forEach((el) => {
    el.replaceWith(tpl('summary').cloneNode(true));
  });
  // 요약 카드는 템플릿 한 벌이라 variant 는 교체 후 상위에서 찾아 적용
  $$('[data-tpl="tabbar"]').forEach((el) => el.append(tpl('tabbar').cloneNode(true)));

  /* ───────── 라우터 ───────── */
  const screens = $$('.screen');
  const ids = screens.map((s) => s.id);
  const index = $('#index');
  const indexBtns = {};
  const addIndex = (key, title, fn) => {
    const b = document.createElement('button');
    b.textContent = title;
    b.addEventListener('click', fn);
    index.append(b);
    indexBtns[key] = b;
  };
  screens.forEach((s) => {
    addIndex(s.id, s.dataset.title, () => { if (s.id === 'home') SoB.Game.monthEnd = false; go(s.id, true); });
    if (s.id === 'home') addIndex('homeEnd', '홈 · 월말 (리포트 열림)', () => go('homeEnd', true));
  });

  const onEnter = {};
  let current = null;

  function go(id, force) {
    let key = id;
    if (id === 'homeEnd') { SoB.Game.monthEnd = true; id = 'home'; }
    if (!ids.includes(id)) id = key = ids[0];
    if (current === id && !force && key !== 'homeEnd') return;
    screens.forEach((s) => s.classList.toggle('active', s.id === id));
    Object.entries(indexBtns).forEach(([k, b]) => b.classList.toggle('on', k === (id === 'home' && SoB.Game.monthEnd ? 'homeEnd' : key)));
    const el = document.getElementById(id);
    el.scrollTop = 0;
    current = id;
    if (location.hash !== '#' + key) location.hash = key; // hashchange 는 current === id 라 무시되고, 브라우저 뒤로 가기는 그대로 동작
    onEnter[id]?.(el);
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-go]');
    if (t && !t.disabled) go(t.dataset.go);
    if (e.target.closest('[data-soon]')) toast('준비 중인 화면이에요');
  });
  window.addEventListener('hashchange', () => go(location.hash.slice(1)));
  window.App = { go: (id) => go(id), toast: (m) => toast(m), openReport: () => openReport(), get current() { return current; } };

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
  }

  /* ───────── 슬라이더 (01, 12) ───────── */
  $$('[data-goal]').forEach((card) => {
    const input = $('input[type=range]', card);
    const amount = $('[data-amount]', card);
    const avg = $('[data-avg]', card);
    const slider = $('[data-slider]', card);
    const days = Number(card.dataset.days);
    const max = Number(card.dataset.max);
    const update = () => {
      const v = Number(input.value);
      amount.textContent = fmt(v);
      avg.textContent = fmt(Math.round(v / days / 100) * 100) + '원';
      slider.style.setProperty('--pct', (v / max) * 100 + '%');
    };
    input.addEventListener('input', update);
    update();
  });

  /* ───────── 칩 (소비 항목) ───────── */
  $$('[data-chips]').forEach((box) => {
    box.addEventListener('click', (e) => {
      const chip = e.target.closest('button');
      if (chip) chip.classList.toggle('on');
    });
  });

  /* ───────── 02-1 은행 · 카드 선택 ───────── */
  // [이름, 로고 파일(assets/ 아래, 없으면 이름 첫 글자 원형 아이콘)]
  const BANKS = [
    ['시중은행', [['국민은행', 's03-vector.png'], ['신한은행', 'logo-shinhan-bank.png'], ['우리은행', 's03-vector2.png'], ['하나은행', 's03-vector3.png'], ['SC제일은행', 'logo-sc-bank.png'], ['한국씨티은행', 'logo-citi.png']]],
    ['인터넷전문은행', [['카카오뱅크', 's03-vector4.png'], ['케이뱅크', 'logo-kbank.png'], ['토스뱅크', 'logo-toss-bank.png']]],
    ['특수·국책은행', [['IBK기업은행', 'logo-ibk.png'], ['KDB산업은행', 'logo-kdb.png'], ['한국수출입은행', 'logo-koreaexim.png'], ['NH농협은행', 'logo-nh-bank.png'], ['수협은행', 'logo-suhyup.png']]],
    ['지방은행', [['부산은행', 'logo-bnk.png'], ['경남은행', 'logo-bnk.png'], ['iM뱅크', 'logo-im-bank.png'], ['광주은행', 'logo-kj-bank.png'], ['전북은행', 'logo-jb-bank.png'], ['제주은행', 'logo-jeju-bank.png']]],
    ['기타 금융기관', [['우체국', 'logo-korea-post.png'], ['새마을금고', 'logo-mg.png'], ['신협', 'logo-shinhyup.png']]],
  ];
  const CARDS = [
    ['카드사', [['신한카드', 's03-vector1.png'], ['삼성카드', 'logo-samsung-card.png'], ['현대카드', 'logo-hyundai-card.png'], ['KB국민카드', 's03-vector.png'], ['롯데카드', 'logo-lotte-card.png'], ['하나카드', 'logo-hana-card.png'], ['우리카드', 'logo-woori-card.png'], ['BC카드', 'logo-bc-card.png'], ['NH농협카드', 'logo-nh-bank.png']]],
  ];
  const RADIO = '<span class="radio"><img class="ring" alt="" src="../assets/s03-group.svg"><img class="fill" alt="" src="../assets/s03-group3.svg"><img class="tick" alt="" src="../assets/s03-group4.svg"></span>';
  const bankRow = (name, logo, sub, on) => {
    const b = document.createElement('button');
    b.className = 'bank' + (on ? ' on' : '');
    b.dataset.name = name; b.dataset.logo = logo || ''; b.dataset.sub = sub;
    const mark = logo
      ? `<img class="logo" alt="" src="../assets/${logo}">`
      : `<span class="logo ph" aria-hidden="true">${name[0]}</span>`;
    b.innerHTML = `${mark}<span class="nm"><b>${name}</b><span>${sub}</span></span>${RADIO}`;
    return b;
  };

  const picked = new Map(); // 이름 -> { logo, sub }  (고른 순서 유지)
  const pickList = $('[data-picklist]');
  const pickNext = $('[data-pick-next]');
  let pickTab = 'bank';
  const renderPick = () => {
    pickList.replaceChildren();
    const sub = pickTab === 'bank' ? '입출금 통장' : '신용카드';
    for (const [title, items] of pickTab === 'bank' ? BANKS : CARDS) {
      const h = document.createElement('p');
      h.className = 'grp'; h.textContent = title;
      pickList.append(h);
      for (const [name, logo] of items) pickList.append(bankRow(name, logo, sub, picked.has(name)));
    }
  };
  const syncPickNext = () => {
    pickNext.disabled = picked.size === 0;
    pickNext.textContent = picked.size ? `${picked.size}곳 선택하고 다음` : '은행·카드를 선택해주세요';
  };
  pickList.addEventListener('click', (e) => {
    const row = e.target.closest('.bank');
    if (!row) return;
    const { name, logo, sub } = row.dataset;
    if (picked.has(name)) picked.delete(name); else picked.set(name, { logo, sub });
    row.classList.toggle('on', picked.has(name));
    syncPickNext();
  });
  $('[data-pick-tabs]').addEventListener('click', (e) => {
    const tab = e.target.closest('button');
    if (!tab) return;
    pickTab = tab.dataset.tab;
    $$('button', e.currentTarget).forEach((b) => b.classList.toggle('on', b === tab));
    renderPick();
    pickList.scrollTop = 0;
  });
  renderPick();
  syncPickNext();

  /* ───────── 03 동의 시트 (배경은 02-1 에서 고른 곳) ───────── */
  const s03 = $('#s03');
  const sheet = $('[data-sheet]', s03);
  const sheetDim = $('[data-sheet-dim]', s03);
  const setSheet = (open) => { sheet.hidden = sheetDim.hidden = !open; };
  // 목차에서 바로 들어온 경우(고른 곳이 없을 때)만 보여주는 예시
  const DEMO = [['신한카드', 's03-vector1.png', '신용카드'], ['카카오뱅크', 's03-vector4.png', '입출금 통장']];
  const renderConsentList = () => {
    const list = $('[data-banks]', s03);
    list.replaceChildren();
    const rows = picked.size ? [...picked].map(([n, { logo, sub }]) => [n, logo, sub]) : DEMO;
    rows.forEach(([n, logo, sub]) => list.append(bankRow(n, logo, sub, true)));
  };
  $('[data-sheet-close]', s03).addEventListener('click', () => setSheet(false));
  sheetDim.addEventListener('click', () => setSheet(false));
  $('[data-open-sheet]', s03).addEventListener('click', () => setSheet(true));

  const agreeRows = $$('.agree-row', s03);
  const agreeAll = $('[data-agree-all]', s03);
  const agreeGo = $('[data-agree-go]', s03);
  const syncAgree = () => {
    agreeAll.classList.toggle('on', agreeRows.every((r) => r.classList.contains('on')));
    agreeGo.disabled = !agreeRows.filter((r) => r.dataset.req).every((r) => r.classList.contains('on'));
  };
  agreeRows.forEach((r) => r.addEventListener('click', () => { r.classList.toggle('on'); syncAgree(); }));
  agreeAll.addEventListener('click', () => {
    const next = !agreeAll.classList.contains('on');
    agreeRows.forEach((r) => r.classList.toggle('on', next));
    syncAgree();
  });
  onEnter.s03 = () => { renderConsentList(); setSheet(true); };
  syncAgree();

  /* ───────── 04 알림 스위치 ───────── */
  $('[data-switch]').addEventListener('click', (e) => {
    const sw = e.currentTarget;
    sw.setAttribute('aria-checked', String(sw.getAttribute('aria-checked') !== 'true'));
  });

  $$('[data-first-home]').forEach((b) => b.addEventListener('click', () => { SoB.Game.first = true; }));

  /* ───────── 마우스로 끌어서 스크롤: 데스크톱에서 프로토타입을 폰처럼 넘겨 본다 ───────── */
  (() => {
    const scroller = (el) => { for (; el && el !== document.body; el = el.parentElement) { const oy = getComputedStyle(el).overflowY; if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) return el; } return null; };
    let drag = null, moved = false;
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('input, textarea, .sob, .g-field')) return;
      const el = scroller(e.target); if (!el) return;
      drag = { el, y: e.clientY, top: el.scrollTop, scale: el.getBoundingClientRect().height / el.offsetHeight || 1 }; moved = false;
    });
    document.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dy = (e.clientY - drag.y) / drag.scale;
      if (!moved && Math.abs(dy) < 6) return;
      moved = true; drag.el.scrollTop = drag.top - dy; drag.el.style.cursor = 'grabbing';
    });
    const end = () => { if (drag) drag.el.style.cursor = ''; drag = null; };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
    // 끈 뒤에 손을 떼면 그 자리 카드가 눌리지 않게 한다
    document.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  })();

  /* ───────── 05 기록 항목 선택 ───────── */
  // 감정 태그가 이미 있는 내역은 기록 완료된 것: 고르면 아래 버튼이 "수정하기"가 된다
  let selected = $('#s05 .tx-item.sel');
  const recorded = (item) => !!(item && $('.tx-end em', item).textContent.trim());
  const syncRecordBar = () => { $('[data-record-go]').textContent = recorded(selected) ? '수정하기' : '기록하기'; };
  $('[data-txlist]').addEventListener('click', (e) => {
    const item = e.target.closest('.tx-item');
    if (!item) return;
    selected?.classList.remove('sel');
    selected = item;
    item.classList.add('sel');
    syncRecordBar();
  });
  onEnter.s05 = syncRecordBar;
  $('[data-filters]').addEventListener('click', (e) => {
    const chip = e.target.closest('.fchip');
    if (!chip) return;
    $$('.fchip', e.currentTarget).forEach((c) => c.classList.toggle('on', c === chip));
    $$('#s05 .tx').forEach((tx) => { tx.hidden = chip.dataset.f !== 'all' && tx.dataset.cat !== chip.dataset.f; });
  });

  /* ───────── 06 기록하기 ───────── */
  const memo = $('#s06 [data-memo]');
  const cnt = $('#s06 [data-cnt]');
  memo.addEventListener('input', () => { cnt.textContent = `${memo.value.length}/200자`; });
  let emotion = '스트레스', editing = false;
  const pickEmo = (e) => { emotion = e; $$('#s06 .emo').forEach((b) => b.classList.toggle('on', b.dataset.e === e)); };
  $('#s06 [data-emos]').addEventListener('click', (e) => {
    const btn = e.target.closest('.emo');
    if (btn) pickEmo(btn.dataset.e);
  });
  onEnter.s06 = () => {
    if (!selected) return;
    const d = selected.dataset, s06 = $('#s06'); // 온보딩 1이 06 화면을 복제해 두므로 06 안에서만 찾는다
    const cat = selected.closest('.tx').dataset.cat;
    $('[data-tx-name]', s06).textContent = d.name;
    $('[data-tx-meta]', s06).textContent = `${d.time} · ${cat}`;
    $('[data-tx-amount]', s06).textContent = d.amount;
    $('[data-tx-bg]', s06).style.background = d.bg;
    $('[data-tx-icon]', s06).src = d.big || d.icon;
    // 이미 기록한 내역이면 수정 모드: 남겼던 감정과 메모를 불러온다
    editing = recorded(selected);
    $('[data-rec-title]', s06).textContent = editing ? '기록 수정' : '기록하기';
    $('[data-record-done]', s06).textContent = editing ? '수정 완료' : '기록 완료';
    if (editing) { pickEmo($('.tx-end em', selected).textContent.trim()); memo.value = d.memo || ''; }
    else memo.value = '';
    cnt.textContent = `${memo.value.length}/200자`;
  };
  $('#s06 [data-record-done]').addEventListener('click', () => {
    const tag = selected && $('.tx-end em', selected);
    if (tag) tag.textContent = emotion;
    if (selected) selected.dataset.memo = memo.value;
    if (editing) { go('s05'); toast('감정 기록을 수정했어요'); return; } // 수정은 감정·포인트를 다시 주지 않는다
    SoB.Game.addPouch(emotion);
    go('s07');
  });

  /* ───────── 07 기록 완료: 들어올 때마다 메모장·문구 애니메이션을 처음부터 ───────── */
  const doneBody = $('#s07 .done-body');
  onEnter.s07 = () => { doneBody.classList.remove('play'); void doneBody.offsetWidth; doneBody.classList.add('play'); };

  /* ───────── 홈 · 상점 ───────── */
  onEnter.home = () => SoB.Home.enter();
  onEnter.shop = () => SoB.Shop.enter();

  /* ───────── 월말: 홈에서 바로 09 리포트가 열린다 (카드가 톡톡 올라온다) ───────── */
  const openReport = () => go('s09');
  /* 09 감정 비율 링: 목록(li[data-emo])의 비율로 그린다. 링에 손을 대거나 누르면 그 감정과 비율을 꼬리표에 보여 준다 */
  /* 09 감정 비율 링: 목록(li[data-emo])의 비율로 그린다. 링이나 목록에 손을 대면 그 감정과 비율을 링 가운데에 보여 준다.
     색은 파랑 한 가지의 진하기로(비율이 큰 감정부터 진하게) — 알록달록하지 않게 */
  const RING_BLUE = ['#3182f6', '#86b8fa', '#c4dcfd', '#dfecfe'];
  const ring = (() => {
    const box = $('#s09 [data-emo-ring]'), svg = $('svg', box), mid = $('[data-ring-tag]', box);
    const rows = $$('#s09 .emo-list li[data-emo]');
    const R = 80, CX = 100, CY = 100, C = 2 * Math.PI * R, GAP = 3;   // 조각 사이 틈(둘레 길이)
    let from = 0;
    const segs = rows.map((li) => {
      const pct = +li.dataset.pct, len = C * pct / 100, a0 = from;
      from += pct;
      return { li, key: li.dataset.emo, name: li.dataset.name, pct, a0, a1: from, len };
    });
    [...segs].sort((a, b) => b.pct - a.pct).forEach((s, i) => { s.color = RING_BLUE[Math.min(i, RING_BLUE.length - 1)]; });
    segs.forEach((s) => { $('i', s.li).style.background = s.color; });
    svg.innerHTML = `<circle class="track" cx="${CX}" cy="${CY}" r="${R}"/>` + segs.map((s) => {
      const dash = Math.max(0, s.len - GAP);
      // 12시 방향에서 시계 방향으로
      return `<circle class="seg" data-k="${s.key}" cx="${CX}" cy="${CY}" r="${R}" stroke="${s.color}" stroke-dasharray="${dash} ${C}" stroke-dashoffset="0" style="--len:${dash}" transform="rotate(${-90 + s.a0 * 3.6 + GAP / C * 180} ${CX} ${CY})"/>`;
    }).join('');
    const top = segs.reduce((a, b) => (b.pct > a.pct ? b : a));
    let cur = null;
    function show(s, picking) {
      if (s === cur && !!picking === svg.classList.contains('picking')) return;
      cur = s;
      svg.classList.toggle('picking', !!picking);
      $$('.seg', svg).forEach((c) => c.classList.toggle('on', !!picking && c.dataset.k === s.key));
      rows.forEach((li) => li.classList.toggle('hl', !!picking && li === s.li));
      $('span', mid).textContent = s.name; $('b', mid).textContent = s.pct + '%';
      mid.classList.remove('bump'); void mid.offsetWidth; mid.classList.add('bump');
    }
    // 손가락·마우스 위치의 각도로 조각을 찾는다(링 둘레 근처를 넓게 받아 준다)
    const hit = (e) => {
      const r = svg.getBoundingClientRect(), k = 200 / r.width;
      const x = (e.clientX - r.left) * k - CX, y = (e.clientY - r.top) * k - CY, d = Math.hypot(x, y);
      if (d < R - 30 || d > R + 28) return null;
      const deg = (Math.atan2(y, x) * 180 / Math.PI + 90 + 360) % 360, p = deg / 3.6;
      return segs.find((s) => p >= s.a0 && p < s.a1) || null;
    };
    const move = (e) => { const s = hit(e); if (s) show(s, true); else if (e.pointerType === 'mouse') show(top, false); };
    svg.addEventListener('pointerdown', move); svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerleave', () => show(top, false));
    rows.forEach((li) => {
      const s = segs.find((x) => x.li === li);
      li.addEventListener('pointerenter', () => show(s, true)); li.addEventListener('pointerleave', () => show(top, false));
      li.addEventListener('click', () => show(s, true));
    });
    return { reset(draw) { show(top, false); if (draw) { svg.classList.remove('draw'); void svg.offsetWidth; svg.classList.add('draw'); } } };
  })();
  onEnter.s09 = () => {
    SoB.still($('#s09 [data-sob="report"]'), { face: 'stress' });
    ring.reset(true);
    // v3: 리포트가 열릴 때 카드가 튀어 오르는(두둥) 연출은 뺐다(사용자 결정)
  };

  /* ───────── 12 다음 달 목표 시트 ───────── */
  const s12 = $('#s12');
  const goalSheet = $('[data-goal-sheet]', s12);
  const goalDim = $('[data-goal-dim]', s12);
  const setGoal = (open) => { goalSheet.hidden = goalDim.hidden = !open; };
  const s12Input = $('input[type=range]', s12), aiBtn = $('[data-ai-apply]', s12);
  const setAmount = (v) => { s12Input.value = v; s12Input.dispatchEvent(new Event('input')); aiBtn.classList.toggle('applied', Number(v) === Number(aiBtn.dataset.value)); };
  aiBtn.addEventListener('click', () => setAmount(aiBtn.dataset.value));   // AI 추천 금액으로 실제 조정
  s12Input.addEventListener('input', () => aiBtn.classList.toggle('applied', Number(s12Input.value) === Number(aiBtn.dataset.value)));
  onEnter.s12 = () => { gSet(false); setAmount(800000); sum12(); $$('.pchip', s12).forEach((c) => c.classList.remove('on')); setGoal(true); }; // 11월 목표 그대로, 소비 항목은 선택 없음
  const gSet = (done) => { // 목표를 저장하고 나면 뒤 카드도 "목표 완료" 로 바뀐다
    $('[data-g-h]', s12).textContent = done ? '12월 목표를 세웠어요' : '11월 감정을 모두 확인했어요';
    $('[data-g-p]', s12).textContent = done ? '12월도 차곡차곡 쌓아봐요' : '이제 12월을 준비해볼까요?';
    $('[data-g-mark]', s12).textContent = done ? '12월의 첫 감정을 기다려요' : '11월 감정 분석을 마쳤어요';
    $('[data-open-goal]', s12).textContent = done ? '목표 수정하기' : '다음 달 목표 설정하러 가기';
    $('[data-new-month]', s12).hidden = !done;
  };
  $('[data-new-month]', s12).addEventListener('click', () => { SoB.Game.newMonth(); go('home'); });
  // 12월은 아직 기록이 없어서: 목표 생활비는 가득(100%), 반복 소비·주의 시간대는 비어 있는 상태로 보여 준다
  const sum12 = () => {
    const s = $('.sum', s12); if (!s) return;
    const amt = $('[data-amount]', s12).textContent + '원';
    $('.big', s).textContent = '100%';
    $('.rem b', s).textContent = amt;
    $('.rem span:last-child', s).textContent = '/ ' + amt;
    $('.gauge i', s).style.height = '100%';
    const v = $$('.col2 .v', s);
    v[0].innerHTML = '<b class="s18 mute">기록 없음</b><span>기록이 쌓이면 보여요</span>';
    v[1].innerHTML = '<b class="s18 mute">기록 없음</b><span>기록이 쌓이면 보여요</span>';
  };
  s12Input.addEventListener('input', sum12);
  // v3: 목표를 저장하면 새 달(12월)로 넘어가 바로 홈으로 돌아간다(사용자 요청)
  $('[data-save-goal]', s12).addEventListener('click', () => { setGoal(false); gSet(true); SoB.Game.newMonth(); go('home'); toast('12월 목표를 저장했어요'); });
  $('[data-open-goal]', s12).addEventListener('click', () => setGoal(true));
  goalDim.addEventListener('click', () => setGoal(false));

  /* ───────── 온보딩: 실제 화면을 복제해 줄여서 보여 준다 (iframe 을 쓰지 않아 어디서든 보인다) ───────── */
  ['ob1', 'ob2'].forEach((id) => {
    const host = $('[data-clone]', document.getElementById(id));
    const src = document.getElementById(host.dataset.clone);
    onEnter[id] = () => {
      host.replaceChildren();
      const c = src.cloneNode(true);
      c.removeAttribute('id'); c.dataset.sid = src.id; c.classList.add('active');
      c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
      c.querySelectorAll('[data-go],[data-soon],[data-open-goal],[data-save-goal]').forEach((n) => { n.removeAttribute('data-go'); n.removeAttribute('data-soon'); });
      host.append(c);
    };
  });
  // 온보딩 2: 손 흔드는 소복이(소복_v3.0 40번). 들어올 때 콩 뛰는(뚜둥) 연출은 뺐다(사용자 결정)
  onEnter.obS = () => { SoB.still($('[data-sob="ob"]'), { face: 'welcome' }).rest(); };

  /* ───────── 데스크톱: 창 높이가 작으면 폰 프레임을 통째로 줄여서 한 화면에 맞춘다 ───────── */
  let fitScale = 1;
  const wrapEl = document.querySelector('.wrap');
  const fit = () => {
    const bare = document.body.classList.contains('bare');
    const mobile = innerWidth <= 640;
    wrapEl.style.transformOrigin = '50% 0';
    if (bare) { fitScale = 1; wrapEl.style.transform = wrapEl.style.marginBottom = wrapEl.style.marginTop = ''; return; }
    if (mobile) { // 휴대폰: 가로·세로 중 더 빡빡한 쪽에 맞춰 화면 전체를 한 번에 보여 준다
      fitScale = Math.min(innerWidth / 393, innerHeight / 852);
      wrapEl.style.transform = 'scale(' + fitScale + ')';
      wrapEl.style.marginTop = Math.max(0, (innerHeight - 852 * fitScale) / 2) + 'px';
      wrapEl.style.marginBottom = -(852 * (1 - fitScale)) + 'px';
      return;
    }
    const need = 852 + 20 + 48 + 20; // 프레임 + 테두리 + 위아래 여백
    fitScale = Math.min(1, innerHeight / need);
    wrapEl.style.marginTop = '';
    wrapEl.style.transform = fitScale < 1 ? 'scale(' + fitScale + ')' : '';
    wrapEl.style.marginBottom = fitScale < 1 ? -(wrapEl.offsetHeight * (1 - fitScale)) + 'px' : '';
  };
  addEventListener('resize', fit);

  /* ───────── 시작 ───────── */
  // ?list : 왼쪽 화면 목록 보이기, ?bare : 목록·그림자 없이 프레임만 (디자인 대조용), ?h=1077 : 프레임 높이 지정
  const q = new URLSearchParams(location.search);
  if (q.has('bare')) document.body.classList.add('bare');
  if (q.has('list')) document.body.classList.add('list'); // v3: 왼쪽 화면 목록은 ?list 일 때만 보인다
  fit();
  if (q.get('h')) $('#device').style.height = q.get('h') + 'px';
  // v3: 새로고침하면 늘 온보딩 1부터 시작한다(사용자 요청). #화면id 바로 가기는 확인용 ?list·?bare 일 때만
  const deep = (q.has('list') || q.has('bare')) && location.hash.slice(1);
  if (!deep && location.hash) history.replaceState(null, '', location.pathname + location.search);
  go(deep || 'ob1');
})();
