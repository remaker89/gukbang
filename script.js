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
  const STAGE_THRESHOLDS = [0, 2, 4, 6]; // attempts required to reach each stage index

  const state = { attempts: 0, stageIndex: 0 };
  let finished = false;

  const taunts = [
    '국방부에서 확인 중입니다...',
    '병무청이 지켜보고 있습니다.',
    '부모님이 서운해하십니다.',
    '이미 신체검사 예약이 잡혔습니다.',
    '도망칠 수 없습니다.',
    '대한민국 남아라면 국방의 의무를.',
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

  function registerAttempt() {
    if (finished) return true;
    state.attempts += 1;
    updateCounter();
    randomTaunt();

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
      setTaunt('앗, 조금 모자랐습니다! 처음부터 다시...');
      registerAttempt();
    }
  }

  // ---------- stage 2: swap positions ----------
  function swapButtons() {
    if (buttonRow.children[0] === noBtn) {
      buttonRow.appendChild(noBtn);
    } else {
      buttonRow.insertBefore(noBtn, yesBtn);
    }
    setTaunt('어? 방금 뭔가 바뀐 것 같은데...');
  }

  // ---------- stage 3: fake system modal ----------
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
    { onAttempt: () => { relocateNoButton(); registerAttempt(); } },       // 0: dodge
    { onAttempt: () => { startHold(); } },                                  // 1: long-press
    { onAttempt: () => { swapButtons(); registerAttempt(); } },             // 2: swap
    { onAttempt: () => { if (!registerAttempt()) showFakeModal(); } },      // 3: fake modal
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
          신체 건강한 대한민국의 아들이여, 국방의 의무를 다하러 갈 시간입니다.<br><br>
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
