(() => {
  const buttonRow = document.getElementById('buttonRow');
  const yesBtn = document.getElementById('yesBtn');
  const noBtn = document.getElementById('noBtn');
  const noProgress = document.getElementById('noProgress');
  const taunt = document.getElementById('taunt');
  const counter = document.getElementById('counter');
  const modalRoot = document.getElementById('modalRoot');
  const endingRoot = document.getElementById('endingRoot');
  const bgLayer = document.getElementById('bgLayer');

  const FORCE_ENDING_AT = 7;
  const STAGE_THRESHOLDS = [0, 1, 2, 3, 4]; // attempts required to reach each stage index

  const state = { attempts: 0, stageIndex: 0 };
  let finished = false;

  const taunts = [
    '국방부에서 확인 중입니다...',
    '병무청이 지켜보고 있습니다.',
    '도망칠 수 없습니다.',
    '다시 시도해보세요. (안 될 겁니다)',
  ];

  const modalMessages = [
    '이 작업은 수행할 수 없습니다.<br>(오류 코드: 0x입대2024)',
    '"아니오"는 현재 국가 정책상<br>선택하실 수 없는 항목입니다.',
    '관할 병무청 서버가<br>이 요청을 거부했습니다.',
  ];

  function setTaunt(msg) {
    taunt.textContent = msg;
  }

  function randomTaunt() {
    setTaunt(taunts[Math.floor(Math.random() * taunts.length)]);
  }

  function updateCounter() {
    counter.textContent = `시도 횟수: ${state.attempts}회`;
  }

  function computeStage(attempts) {
    let idx = 0;
    for (let i = 0; i < STAGE_THRESHOLDS.length; i++) {
      if (attempts >= STAGE_THRESHOLDS[i]) idx = i;
    }
    return idx;
  }

  function registerAttempt(customTaunt) {
    if (finished) return true;
    state.attempts += 1;
    updateCounter();
    if (customTaunt) {
      setTaunt(customTaunt);
    } else {
      randomTaunt();
    }

    if (state.attempts >= FORCE_ENDING_AT) {
      showForcedEnding();
      return true;
    }

    const nextStage = computeStage(state.attempts);
    if (nextStage !== state.stageIndex) {
      state.stageIndex = nextStage;
      applyStage(state.stageIndex);
    }
    return false;
  }

  // ---------- stage 0: dodge on approach ----------
  let dodgeActive = false;

  function enableDodge() {
    dodgeActive = true;
  }

  function disableDodge() {
    dodgeActive = false;
    noBtn.classList.remove('dodging', 'panic');
    noBtn.style.left = '';
    noBtn.style.top = '';
  }

  function relocateNoButton() {
    const margin = 90;
    const w = noBtn.offsetWidth;
    const h = noBtn.offsetHeight;
    const maxX = Math.max(margin, window.innerWidth - w - margin);
    const maxY = Math.max(margin, window.innerHeight - h - margin);
    const x = margin + Math.random() * (maxX - margin);
    const y = margin + Math.random() * (maxY - margin);
    noBtn.classList.add('dodging', 'panic');
    noBtn.style.left = `${x}px`;
    noBtn.style.top = `${y}px`;
  }

  function dodgeIfNear(clientX, clientY) {
    if (!dodgeActive || finished) return;
    const rect = noBtn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dist = Math.hypot(clientX - cx, clientY - cy);
    if (dist < 110) relocateNoButton();
  }

  // ---------- stage 1: long-press that resets near completion ----------
  let holdActive = false;
  let holdInterval = null;
  let holdStart = 0;
  const HOLD_DURATION = 3000;
  const HOLD_FAIL_AT = 0.9;
  const HOLD_TICK_MS = 30;

  function startHold() {
    holdActive = true;
    holdStart = Date.now();
    if (holdInterval) clearInterval(holdInterval);
    holdInterval = setInterval(tickHold, HOLD_TICK_MS);
  }

  function tickHold() {
    if (!holdActive) return;
    const elapsed = Date.now() - holdStart;
    const ratio = Math.min(1, elapsed / HOLD_DURATION);
    noProgress.style.width = `${ratio * 100}%`;
    if (ratio >= HOLD_FAIL_AT) {
      finishHold(true);
    }
  }

  function finishHold(failed) {
    holdActive = false;
    if (holdInterval) clearInterval(holdInterval);
    holdInterval = null;
    noProgress.style.width = '0%';
    if (failed) {
      registerAttempt('앗, 조금 모자랐습니다! 처음부터 다시...');
    }
  }

  // ---------- stage 2: terms-of-service scroll + checkbox gauntlet ----------
  function showTosModal() {
    const checkLabels = [
      '본인은 신체 건강한 대한민국 국민(또는 이에 준하는 자)임에 동의합니다.',
      '본인은 "아니오"가 이론상으로만 존재하는 선택지임에 동의합니다.',
      '부모님, 애인, 반려동물을 대신하여 본인이 일괄 동의합니다. (실제로 물어보지는 않았습니다)',
      '이 팝업이 뜬 시점에서 이미 늦었다는 사실에 동의합니다.',
      '이 약관을 정말로 끝까지 다 읽었습니다. (안 읽으셨어도 체크는 하셔야 합니다)',
    ];

    modalRoot.innerHTML = `
      <div class="modal-overlay">
        <div class="tos-dialog">
          <div class="tos-dialog-title">입대 서비스 이용약관 동의</div>
          <div class="tos-scroll" id="tosScroll">
            <p class="tos-clause"><strong>제1조 (목적)</strong> 이 약관은 이용자가 "아니오"를 선택하고자 할 때 적용되는 절차와 조건을 정함을 목적으로 한다.</p>
            <p class="tos-clause"><strong>제2조 (동의의 추정)</strong> 이용자가 이 창을 닫지 않고 일정 시간 바라보는 경우, 본 약관 전체에 실질적으로 동의한 것으로 추정한다.</p>
            <label class="tos-check"><input type="checkbox" data-tos-check="0"><span>${checkLabels[0]}</span></label>
            <p class="tos-clause"><strong>제3조 (적용 범위)</strong> 본 약관은 이용자 본인은 물론, 부모님, 애인, 반려동물, 옆집 강아지에게도 동일하게 적용된다.</p>
            <p class="tos-clause"><strong>제4조 (선택지의 성질)</strong> "아니오"는 화면에 표시되어 있으나, 이는 시각적 장식에 가까우며 실제 기능을 보장하지 않는다.</p>
            <label class="tos-check"><input type="checkbox" data-tos-check="1"><span>${checkLabels[1]}</span></label>
            <p class="tos-clause"><strong>제5조 (대리 동의)</strong> 이용자는 본인 외 관계인의 동의 절차를 생략하고 일괄 동의할 권한을 본 서비스에 위임한 것으로 본다.</p>
            <label class="tos-check"><input type="checkbox" data-tos-check="2"><span>${checkLabels[2]}</span></label>
            <p class="tos-clause"><strong>제6조 (취소 및 철회)</strong> 동의 이후의 취소, 철회, 재고, 후회는 모두 감정의 영역으로 분류되며 시스템적으로 처리되지 않는다.</p>
            <p class="tos-clause"><strong>제7조 (고지 시점)</strong> 본 팝업이 화면에 노출된 시점을 기준으로, 이미 결정은 내려진 것으로 본다.</p>
            <label class="tos-check"><input type="checkbox" data-tos-check="3"><span>${checkLabels[3]}</span></label>
            <p class="tos-clause"><strong>제8조 (분쟁 해결)</strong> 본 약관과 관련한 모든 해석상 다툼은 이용자에게 불리한 방향으로 해결함을 원칙으로 한다.</p>
            <p class="tos-clause"><strong>제9조 (최종 확인)</strong> 여기까지 스크롤하셨다면, 이용자는 이미 이 약관을 정독할 의지가 있었던 것으로 간주된다.</p>
            <label class="tos-check"><input type="checkbox" data-tos-check="4"><span>${checkLabels[4]}</span></label>
            <p class="tos-clause tos-clause-end">끝까지 읽어주셔서 감사합니다. 물론 안 읽으셨어도 상관은 없습니다.</p>
          </div>
          <div class="tos-footer">
            <span class="tos-progress" id="tosProgress">0 / 5 동의함</span>
            <button type="button" class="tos-confirm" id="tosConfirmBtn" disabled>전체 동의하고 계속하기</button>
          </div>
        </div>
      </div>`;

    const checks = Array.from(modalRoot.querySelectorAll('[data-tos-check]'));
    const progress = document.getElementById('tosProgress');
    const confirmBtn = document.getElementById('tosConfirmBtn');

    function refresh() {
      const checked = checks.filter((c) => c.checked).length;
      progress.textContent = `${checked} / ${checks.length} 동의함`;
      confirmBtn.disabled = checked < checks.length;
    }

    checks.forEach((c) => c.addEventListener('change', refresh));
    refresh();

    confirmBtn.addEventListener('click', () => {
      if (confirmBtn.disabled) return;
      modalRoot.innerHTML = '';
      registerAttempt('다 동의하셨네요. 그래도 "아니오"는 안 됩니다.');
    });
  }

  // ---------- stage 3: swap positions (+ confusing color swap) ----------
  function swapButtons() {
    if (buttonRow.children[0] === noBtn) {
      buttonRow.appendChild(noBtn);
    } else {
      buttonRow.insertBefore(noBtn, yesBtn);
    }
    noBtn.classList.toggle('gold-swap');
  }

  // ---------- stage 4: fake system modal ----------
  function showFakeModal() {
    const msg = modalMessages[Math.floor(Math.random() * modalMessages.length)];
    modalRoot.innerHTML = `
      <div class="modal-overlay">
        <div class="fake-dialog">
          <div class="fake-dialog-title">시스템</div>
          <div class="fake-dialog-body">${msg}</div>
          <div class="fake-dialog-actions"><button type="button" id="fakeOkBtn">확인</button></div>
        </div>
      </div>`;
    const okBtn = document.getElementById('fakeOkBtn');
    okBtn.addEventListener('click', () => {
      modalRoot.innerHTML = '';
    });
  }

  // ---------- stage handlers ----------
  const TRICKS = [
    { onAttempt: () => { relocateNoButton(); registerAttempt(); } },                          // 0: dodge
    { onAttempt: () => { startHold(); } },                                                     // 1: long-press
    { onAttempt: () => { showTosModal(); } },                                                  // 2: terms-of-service gauntlet
    { onAttempt: () => { swapButtons(); registerAttempt('어? 방금 뭔가 바뀐 것 같은데...'); } }, // 3: swap
    { onAttempt: () => { if (!registerAttempt()) showFakeModal(); } },                         // 4: fake modal
  ];

  function applyStage(idx) {
    if (idx === 0) {
      enableDodge();
    } else {
      disableDodge();
    }
  }

  function handleNoPointerDown(e) {
    if (finished) return;
    e.preventDefault();
    TRICKS[state.stageIndex].onAttempt(e);
  }

  noBtn.addEventListener('pointerdown', handleNoPointerDown);
  noBtn.addEventListener('click', (e) => e.preventDefault());

  document.addEventListener('pointerup', () => {
    if (holdActive) finishHold(false);
  });

  document.addEventListener('mousemove', (e) => {
    dodgeIfNear(e.clientX, e.clientY);
    const relX = (e.clientX / window.innerWidth - 0.5) * 2;
    const relY = (e.clientY / window.innerHeight - 0.5) * 2;
    bgLayer.style.transform = `translate(${relX * -14}px, ${relY * -14}px)`;
  });

  // ---------- endings ----------
  function teardown() {
    finished = true;
    disableDodge();
    finishHold(false);
    modalRoot.innerHTML = '';
  }

  function showYesEnding() {
    teardown();
    endingRoot.innerHTML = `
      <div class="ending-overlay">
        <h2 class="ending-title">입영을 진심으로 환영합니다</h2>
        <div class="ending-body">
          선택하신 순간, 이미 결정은 내려져 있었습니다.<br>
          미래의 간호장교여, 국방의 의무를 다하러 갈 시간입니다.<br><br>
          (부모님께는 알아서 전화드리세요.)
        </div>
      </div>`;
  }

  function showForcedEnding() {
    teardown();
    endingRoot.innerHTML = `
      <div class="ending-overlay">
        <h2 class="ending-title">입영통지서 발급 완료</h2>
        <div class="ending-body">
          "아니오"를 ${state.attempts}번이나 시도하셨군요.<br>
          안타깝지만 이 나라에 "아니오"라는 선택지는 없습니다.<br><br>
          국방부는 이미 당신의 답을 알고 있었습니다.
        </div>
        <div class="ending-note">
          진짜 입대일: <strong>8월 24일</strong><br>
          그날까지, 그리고 그날부터도 — 항상 화이팅!
        </div>
      </div>`;
  }

  yesBtn.addEventListener('click', () => {
    if (finished) return;
    showYesEnding();
  });

  // ---------- init ----------
  updateCounter();
  applyStage(state.stageIndex);
})();
