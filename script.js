/**
 * ========================================================
 *  DNA 복제 모델 시뮬레이션 - script.js (6차 수정본 - 간격 조밀화 & 줌 상향)
 *  기능: DNA 렌더링, 줌/팬 인터랙션, 원심분리 튜브 동기화,
 *        세대 분열 애니메이션, 모바일 터치 제스처 구현
 * ========================================================
 */

document.addEventListener('DOMContentLoaded', () => {
  
  // ==========================================
  //  1. DOM 요소 취득 및 글로벌 상태 초기화
  // ==========================================
  
  const canvas = document.getElementById('sim-canvas');
  const ctx = canvas.getContext('2d');
  const canvasContainer = document.getElementById('canvas-container');
  
  // 사이드바 및 테마 토글
  const sidebar = document.getElementById('sidebar');
  const sidebarToggleBtn = document.getElementById('sidebar-toggle-btn');
  const sidebarOpenBtn = document.getElementById('sidebar-open-btn');
  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  
  // 복제 모델 선택 라디오 카드
  const radioCards = document.querySelectorAll('.radio-card');
  const modelBadges = {
    semiconservative: '반보존적 복제',
    conservative: '보존적 복제',
    dispersive: '분산적 복제'
  };
  const currentModelBadge = document.getElementById('current-model-badge');
  
  // 세대 제어
  const genBtns = document.querySelectorAll('.canvas-gen-btn');
  const currentGenBadge = document.getElementById('current-gen-badge');
  
  // 플레이어 제어
  const prevBtn = document.getElementById('prev-btn');
  const playBtn = document.getElementById('play-btn');
  const nextBtn = document.getElementById('next-btn');
  const resetBtn = document.getElementById('reset-btn');
  const speedSlider = document.getElementById('speed-slider');
  const speedVal = document.getElementById('speed-val');
  
  // 화면 조작 버튼 (캔버스 좌측 하단 플로팅 버튼)
  const zoomInBtn = document.getElementById('zoom-in-btn');
  const zoomOutBtn = document.getElementById('zoom-out-btn');
  const zoomResetBtn = document.getElementById('zoom-reset-btn');
  
  // 튜브 패널 제어 및 스케일러
  const tubesPanel = document.getElementById('tubes-panel');
  const tubesMinimizeBtn = document.getElementById('tubes-minimize-btn');
  const tubesPanelBody = document.getElementById('tubes-panel-body');
  const sizeBtns = document.querySelectorAll('.size-btn');
  
  // 텍스트 패널
  const expTitle = document.getElementById('exp-title');
  const expContent = document.getElementById('exp-content');
  const tubeSummaryText = document.getElementById('tube-summary-text');
  
  // ==========================================
  //  2. DNA 배치 상수 및 시뮬레이션 상태 변수 (State)
  // ==========================================
  
  // DNA 가계도 배치 관련 핵심 상수 (간격 조밀화 및 가독성 극대화)
  const START_X = 140;       // P세대의 X 좌표 시작점
  const STEP_X = 270;        // 세대 간 가로 간격 (기존 360에서 270으로 조밀하게 압축)
  const BASE_ZOOM = 1.1;     // 기본 줌 레벨 (완벽 균등 배치 튜닝 반영 1.1배 적용)
  const BASE_DNA_GAP = 18;   // DNA 두 가닥 사이의 기본 간격 (기존 26에서 18로 좁혀 날렵한 나선 구조 완성)
  const COMPACT_DY = 85;     // 3세대(G3) 등간격 배치 상수 (85px 균등 간격으로 겹침 완벽 차단)

  let state = {
    model: 'semiconservative', 
    targetGen: 0,             
    currentGenProgress: 0,    
    isPlaying: false,         
    playbackSpeed: 1.0,       
    
    // 캔버스 기본 줌 레벨 상향 조정 (간격 조밀화에 맞춰 화면을 시원하고 크게 가득 채움)
    zoom: BASE_ZOOM,
    panX: 50,
    panY: 50,
    
    // 카메라 부드러운 움직임 타겟 줌
    targetZoom: BASE_ZOOM,
    targetPanX: 50,
    targetPanY: 50,
    
    // 터치/마우스 드래그 상태
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    activePointers: [],       
    prevTouchDiff: -1,        
    
    // 시뮬레이션 전체 데이터
    dnaData: []
  };

  // ==========================================
  //  3. 테마 및 반응형 초기화
  // ==========================================
  
  themeToggleBtn.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark-mode');
    document.body.classList.toggle('light-mode', !isDark);
    
    const themeIcon = themeToggleBtn.querySelector('i');
    if (isDark) {
      themeIcon.className = 'fa-solid fa-sun';
    } else {
      themeIcon.className = 'fa-solid fa-moon';
    }
  });
  
  sidebarToggleBtn.addEventListener('click', () => {
    sidebar.classList.add('closed');
    sidebarOpenBtn.classList.add('visible');
    setTimeout(resizeCanvas, 450); 
  });
  
  sidebarOpenBtn.addEventListener('click', () => {
    sidebar.classList.remove('closed');
    sidebarOpenBtn.classList.remove('visible');
    setTimeout(resizeCanvas, 450);
  });
  
  tubesMinimizeBtn.addEventListener('click', () => {
    tubesPanel.classList.toggle('minimized');
    const minIcon = tubesMinimizeBtn.querySelector('i');
    if (tubesPanel.classList.contains('minimized')) {
      minIcon.className = 'fa-solid fa-chevron-up';
    } else {
      minIcon.className = 'fa-solid fa-chevron-down';
    }
  });
  
  sizeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      sizeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      const size = btn.getAttribute('data-size');
      
      // 최소화된 상태였다면 크기 변경 시 펼침으로 강제 상태 복원하여 시각 효과 증대
      if (tubesPanel.classList.contains('minimized')) {
        tubesPanel.classList.remove('minimized');
        const minIcon = tubesMinimizeBtn.querySelector('i');
        if (minIcon) minIcon.className = 'fa-solid fa-chevron-down';
      }
      
      if (size === 'full') {
        tubesPanel.classList.add('full-screen');
        tubesPanel.style.removeProperty('--tubes-scale');
      } else {
        tubesPanel.classList.remove('full-screen');
        const scale = size === '160' ? 1.6 : 1.0;
        tubesPanel.style.setProperty('--tubes-scale', scale);
      }
      
      // 즉시 시험관과 밴드를 재렌더링하여 고해상도 확대 스냅 반영!
      updateTubes();
    });
  });
  
  // ==========================================
  //  4. 캔버스 해상도 대응 및 리사이즈
  // ==========================================
  
  let dpr = window.devicePixelRatio || 1;
  
  function resizeCanvas() {
    const rect = canvasContainer.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    
    generateDNATree();
    
    if (state.panY === 50 || state.panY === 0) {
      state.zoom = BASE_ZOOM;
      state.targetZoom = BASE_ZOOM;
      state.panX = 100;
      state.panY = 0; 
    }
    
    focusCameraOnGeneration();
  }
  
  window.addEventListener('resize', resizeCanvas);
  
  // ==========================================
  //  5. DNA 복제 모델 과학 데이터 & 설명 자료
  // ==========================================
  
  const explanations = {
    semiconservative: {
      title: '반보존적 복제 (Semiconservative)',
      content: `실제 생명체의 DNA 복제 방식입니다.<br><br>
                - <strong>어버이(P)</strong>: 두 가닥 모두 무거운 질소(<sup>15</sup>N)로 구성 (파란색)<br>
                - <strong>1세대(G₁)</strong>: 어버이 가닥이 분리되어 각각 주형이 됨. 모두 중간 무게(<sup>14</sup>N-<sup>15</sup>N) DNA 형성 (보라색)<br>
                - <strong>2세대(G₂)</strong>: 중간 무게 DNA(<sup>14</sup>N-<sup>15</sup>N) 2개와 가벼운 DNA(<sup>14</sup>N-<sup>14</sup>N) 2개 형성 (중간:가벼움 = 1:1)<br>
                - <strong>3세대(G₃)</strong>: 중간 무게 DNA(<sup>14</sup>N-<sup>15</sup>N) 2개와 가벼운 DNA(<sup>14</sup>N-<sup>14</sup>N) 6개 형성 (중간:가벼움 = 1:3)`,
      tubeText: `<strong>반보존적 복제 증명:</strong><br>
                 - <strong>1세대(G₁)</strong>: 중간 무게 밴드 1개(100%)만 관찰되어 '보존적 복제설' 기각.<br>
                 - <strong>2세대(G₂)</strong>: 가벼운 밴드(50%)와 중간 밴드(50%)가 관찰되어 '분산적 복제설' 기각.<br>
                 - <strong>3세대(G₃)</strong>: 가벼운 밴드(75%)가 중간 밴드(25%)보다 3배 더 두껍고 뚜렷하게 관찰되어 반보존적 복제를 최종 재확증.`
    },
    conservative: {
      title: '보존적 복제 (Conservative)',
      content: `원본 DNA가 그대로 보존되며 복제된다는 가설입니다.<br><br>
                - <strong>어버이(P)</strong>: 두 가닥 모두 무거운 질소(<sup>15</sup>N)로 구성 (파란색)<br>
                - <strong>1세대(G₁)</strong>: 기존 무거운 DNA가 그대로 유지되며 가벼운 DNA(<sup>14</sup>N-<sup>14</sup>N) 1개가 새로 합성 (무거운:가벼운 = 1:1)<br>
                - <strong>2세대(G₂)</strong>: 무거운 DNA 1개와 가벼운 DNA 3개 형성 (무거운:가벼운 = 1:3)<br>
                - <strong>3세대(G₃)</strong>: 무거운 DNA 1개와 가벼운 DNA 7개 형성 (무거운:가벼운 = 1:7)`,
      tubeText: `<strong>보존적 복제 기각 이유:</strong><br>
                 - <strong>1세대(G₁)</strong>: 가설대로라면 무거운 밴드(50%)와 가벼운 밴드(50%)로 2개 분리되어야 하지만, 실제 실험에서는 중간 무게 밴드 1개만 관찰되었으므로 1세대에서 즉시 기각되었습니다.`
    },
    dispersive: {
      title: '분산적 복제 (Dispersive)',
      content: `원본 DNA가 무작위 조각으로 쪼개져 혼합 복제된다는 가설입니다.<br><br>
                - <strong>어버이(P)</strong>: 두 가닥 모두 무거운 질소(<sup>15</sup>N)로 구성 (파란색)<br>
                - <strong>1세대(G₁)</strong>: 모든 DNA가 기존 가닥 50%, 새 가닥 50% 비율로 혼합되어 중간 무게(50% <sup>15</sup>N) 밀도를 지님<br>
                - <strong>2세대(G₂)</strong>: 모든 DNA가 기존 가닥 25%, 새 가닥 75% 비율로 혼합되어 중간-가벼운(25% <sup>15</sup>N) 밀도를 지님<br>
                - <strong>3세대(G₃)</strong>: 모든 DNA가 기존 가닥 12.5%, 새 가닥 87.5% 비율로 혼합되어 가벼움에 가까운(12.5% <sup>15</sup>N) 밀도를 지님`,
      tubeText: `<strong>분산적 복제 기각 이유:</strong><br>
                 - <strong>2세대(G₂)</strong>: 가설대로라면 25% 밀도의 단일 밴드만 나타나야 하지만, 실제 실험에서는 가벼운 밴드(50%)와 중간 밴드(50%)의 2개로 뚜렷이 분리되었으므로 기각되었습니다.`
    }
  };

  // ==========================================
  //  6. DNA 상태 빌더 & 애니메이션 생성 로직 (조밀화 반영)
  // ==========================================
  
  function createDispersiveSegments(gen) {
    const segments = [];
    const totalSegs = 16;
    
    if (gen === 0) {
      return Array(totalSegs).fill('heavy');
    }
    
    const heavyCount = Math.max(1, Math.round(totalSegs * Math.pow(0.5, gen)));
    const interval = totalSegs / heavyCount;
    
    for (let i = 0; i < totalSegs; i++) {
      if (Math.floor(i / interval) * interval === i || (interval < 2 && i % 2 === 0)) {
        segments.push('heavy');
      } else {
        segments.push('light');
      }
    }
    
    if (!segments.includes('heavy')) {
      segments[0] = 'heavy';
    }
    
    return segments;
  }
  
  // DNA 가계도 세로 분기 오프셋(spanY) 조밀화 및 균등 배치 튜닝 완료!
  function generateDNATree() {
    const dnaList = [];
    const startX = START_X;
    const stepX = STEP_X; 
    
    const rect = canvasContainer.getBoundingClientRect();
    // DNA 가계도 중심 Y축을 상단 버튼들 아래 영역(65px 아래)으로 하향 시프트하여 겹침 원천 제거
    const baseHeight = rect.height > 0 ? (rect.height / 2 + 65) : 450; 
    
    // P 세대 (Gen 0)
    dnaList.push({
      id: 'P_0',
      gen: 0,
      yIndex: 0,
      parentIndex: -1,
      x: startX,
      y: baseHeight,
      leftStrand: { type: 'heavy', segments: Array(16).fill('heavy') },
      rightStrand: { type: 'heavy', segments: Array(16).fill('heavy') }
    });
    
    // G1 ~ G3 세대 생성 (3세대 8개 DNA 분자가 정확하게 동일한 COMPACT_DY 간격으로 배치되는 바텀업 수학 모델 반영)
    for (let g = 1; g <= 3; g++) {
      const numDNA = Math.pow(2, g);
      
      for (let i = 0; i < numDNA; i++) {
        const parentIdx = Math.floor(i / 2);
        const parentDna = dnaList.find(d => d.gen === g - 1 && d.yIndex === parentIdx);
        
        // 3세대 8개 분자 간격이 COMPACT_DY로 완벽하게 동일하도록 세대별 균등 배치 좌표 공식 적용
        const targetY = baseHeight + (i - (numDNA - 1) / 2) * Math.pow(2, 3 - g) * COMPACT_DY;
        
        let left, right;
        
        if (state.model === 'conservative') {
          if (parentDna && parentDna.leftStrand.type === 'heavy' && parentDna.rightStrand.type === 'heavy' && i % 2 === 0) {
            left = { type: 'heavy', segments: Array(16).fill('heavy') };
            right = { type: 'heavy', segments: Array(16).fill('heavy') };
          } else {
            left = { type: 'light', segments: Array(16).fill('light') };
            right = { type: 'light', segments: Array(16).fill('light') };
          }
        } 
        else if (state.model === 'semiconservative') {
          if (parentDna) {
            if (i % 2 === 0) {
              left = { type: parentDna.leftStrand.type, segments: [...parentDna.leftStrand.segments] };
              right = { type: 'light', segments: Array(16).fill('light') };
            } else {
              left = { type: 'light', segments: Array(16).fill('light') };
              right = { type: parentDna.rightStrand.type, segments: [...parentDna.rightStrand.segments] };
            }
          } else {
            left = { type: 'light', segments: Array(16).fill('light') };
            right = { type: 'light', segments: Array(16).fill('light') };
          }
        } 
        else {
          left = { type: 'hybrid', segments: createDispersiveSegments(g) };
          right = { type: 'hybrid', segments: createDispersiveSegments(g) };
        }
        
        dnaList.push({
          id: `G${g}_${i}`,
          gen: g,
          yIndex: i,
          parentIndex: parentIdx,
          x: startX + (g * stepX),
          y: targetY,
          leftStrand: left,
          rightStrand: right
        });
      }
    }
    
    state.dnaData = dnaList;
  }

  // ==========================================
  //  7. UI 컨트롤 및 상태 업데이트 핸들러
  // ==========================================
  
  function updateUI() {
    radioCards.forEach(card => {
      const radio = card.querySelector('input[type="radio"]');
      if (radio.value === state.model) {
        card.classList.add('active');
        radio.checked = true;
      } else {
        card.classList.remove('active');
      }
    });
    
    currentModelBadge.innerText = modelBadges[state.model];
    
    const info = explanations[state.model];
    if (expTitle) expTitle.innerHTML = info.title;
    if (expContent) expContent.innerHTML = info.content;
    
    if (tubeSummaryText) {
      tubeSummaryText.innerHTML = info.tubeText;
    }
    
    genBtns.forEach(btn => {
      const genVal = parseInt(btn.getAttribute('data-gen'));
      if (genVal === state.targetGen) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
    
    const genNames = ['어버이 세대 (P)', '1세대 (G₁)', '2세대 (G₂)', '3세대 (G₃)'];
    currentGenBadge.innerText = genNames[state.targetGen];
    
    const playIcon = playBtn.querySelector('i');
    if (state.isPlaying) {
      playIcon.className = 'fa-solid fa-pause';
      playBtn.title = '일시정지';
    } else {
      playIcon.className = 'fa-solid fa-play';
      playBtn.title = '재생';
    }
    
    speedVal.innerText = `${state.playbackSpeed.toFixed(1)}x`;
    
    updateTubes();
    focusCameraOnGeneration();
  }
  
  function focusCameraOnGeneration() {
    const rect = canvasContainer.getBoundingClientRect();
    const startX = START_X;
    const stepX = STEP_X;
    
    // P세대(0세대)일 때는 전체 오버뷰 샷(P세대가 왼쪽 메뉴에 밀착)을 기본값으로 강제 적용
    if (state.targetGen === 0) {
      const initZoom = 0.85;
      const initPanX = 45;
      state.targetZoom = initZoom;
      state.targetPanX = initPanX;
      // Y축으로 가계도가 65px 내려갔으므로 뷰포트 정렬 계산식 뒤에도 동일 오프셋(65 * initZoom) 가산
      state.targetPanY = (rect.height / 2) - ((rect.height / 2) * initZoom) + (65 * initZoom);
      return;
    }
    
    const targetX = startX + (state.targetGen * stepX);
    // 초점 타겟 Y 좌표를 아래로 이동한 가계도 Y 중심점(rect.height/2 + 65)과 일치시켜 자동 동기화
    const targetY = rect.height / 2 + 65;
    
    state.targetPanX = (rect.width / 2) - (targetX * state.targetZoom);
    state.targetPanY = (rect.height / 2) - (targetY * state.targetZoom);
  }
  
  radioCards.forEach(card => {
    card.addEventListener('click', () => {
      const value = card.querySelector('input[type="radio"]').value;
      if (state.model !== value) {
        state.model = value;
        state.targetGen = 0;
        state.currentGenProgress = 0;
        state.isPlaying = false;
        generateDNATree();
        updateUI();
      }
    });
  });
  
  genBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const genVal = parseInt(btn.getAttribute('data-gen'));
      state.targetGen = genVal;
      state.currentGenProgress = 0;
      state.isPlaying = false;
      updateUI();
    });
  });
  
  playBtn.addEventListener('click', () => {
    state.isPlaying = !state.isPlaying;
    updateUI();
  });
  
  prevBtn.addEventListener('click', () => {
    state.isPlaying = false;
    if (state.targetGen > 0) {
      state.targetGen--;
      state.currentGenProgress = 0;
    } else {
      state.targetGen = 3;
      state.currentGenProgress = 0;
    }
    updateUI();
  });
  
  nextBtn.addEventListener('click', () => {
    state.isPlaying = false;
    if (state.targetGen < 3) {
      state.targetGen++;
      state.currentGenProgress = 0;
    } else {
      state.targetGen = 0;
      state.currentGenProgress = 0;
    }
    updateUI();
  });
  
  resetBtn.addEventListener('click', () => {
    state.isPlaying = false;
    state.targetGen = 0;
    state.currentGenProgress = 0;
    
    // updateUI의 포커스 강제 덮어쓰기를 방지하기 위해 먼저 호출하여 UI 컴포넌트 갱신
    updateUI();
    
    // P세대 DNA가 왼쪽 메뉴(사이드바) 경계선에 바짝 밀착되도록 4세대 0.85배 전체 오버뷰 샷 기본값 튜닝
    const initZoom = 0.85;
    const initPanX = 45; // 왼쪽 메뉴와의 밀착을 보장하는 고정 오프셋
    state.targetZoom = initZoom;
    state.zoom = initZoom;
    
    const rect = canvasContainer.getBoundingClientRect();
    state.targetPanX = initPanX;
    state.targetPanY = (rect.height / 2) - ((rect.height / 2) * initZoom) + (65 * initZoom);
    state.panX = state.targetPanX;
    state.panY = state.targetPanY;
  });
  
  speedSlider.addEventListener('input', (e) => {
    state.playbackSpeed = parseFloat(e.target.value);
    speedVal.innerText = `${state.playbackSpeed.toFixed(1)}x`;
  });
  
  zoomInBtn.addEventListener('click', () => {
    const rect = canvas.getBoundingClientRect();
    applyZoom(rect.width / 2, rect.height / 2, 1.2);
  });
  
  zoomOutBtn.addEventListener('click', () => {
    const rect = canvas.getBoundingClientRect();
    applyZoom(rect.width / 2, rect.height / 2, 0.8);
  });
  
  zoomResetBtn.addEventListener('click', () => {
    const rect = canvasContainer.getBoundingClientRect();
    const initZoom = 0.85;
    const initPanX = 45;
    state.targetZoom = initZoom;
    state.targetPanX = initPanX;
    state.targetPanY = (rect.height / 2) - ((rect.height / 2) * initZoom) + (65 * initZoom);
  });

  // ==========================================
  //  8. 시험관 원심분리 비중 계산 및 동적 표시
  // ==========================================
  
  function updateTubes() {
    const getDensityRatios = (gen) => {
      if (gen === 0) return { light: 0, intermediate: 0, heavy: 100 };
      
      if (state.model === 'conservative') {
        const total = Math.pow(2, gen);
        const heavyRatio = Math.round((1 / total) * 100);
        const lightRatio = 100 - heavyRatio;
        return { light: lightRatio, intermediate: 0, heavy: heavyRatio };
      }
      else if (state.model === 'semiconservative') {
        const total = Math.pow(2, gen);
        const interRatio = Math.round((2 / total) * 100);
        const lightRatio = 100 - interRatio;
        return { light: lightRatio, intermediate: interRatio, heavy: 0 };
      }
      else {
        if (gen === 1) return { light: 0, intermediate: 100, heavy: 0, isDispersiveG2: false, isDispersiveG3: false };
        if (gen === 2) return { light: 0, intermediate: 0, heavy: 0, isDispersiveG2: true, isDispersiveG3: false };
        if (gen === 3) return { light: 0, intermediate: 0, heavy: 0, isDispersiveG2: false, isDispersiveG3: true };
      }
    };
    
    const getStrandRatios = (gen) => {
      if (gen === 0) return { n14: 0, n15: 100 };
      if (gen === 1) return { n14: 50, n15: 50 };
      if (gen === 2) return { n14: 75, n15: 25 };
      return { n14: 87.5, n15: 12.5 };
    };
    
    const tubeIDs = ['P', 'G1', 'G2', 'G3'];
    
    // 현재 활성화된 세대 이하의 튜브만 나타나도록 grid-template-columns 동적 변경
    const activeTubesCount = state.targetGen + 1;
    const gridContainer = document.querySelector('.tubes-flex-container');
    if (gridContainer) {
      gridContainer.style.gridTemplateColumns = `repeat(${activeTubesCount}, 1fr)`;
    }
    
    tubeIDs.forEach((tubeID, idx) => {
      const wrapper = document.getElementById(`tube-${tubeID}`);
      
      // 현재 세대 이하의 튜브들만 flex로 노출, 나머지는 display: none 처리
      if (idx <= state.targetGen) {
        wrapper.style.display = 'flex';
      } else {
        wrapper.style.display = 'none';
      }
      const densityRatios = getDensityRatios(idx);
      const strandRatios = getStrandRatios(idx);
      
      const lightBand = wrapper.querySelector('.band-light');
      const interBand = wrapper.querySelector('.band-intermediate');
      const heavyBand = wrapper.querySelector('.band-heavy');
      
      const lightRatioText = wrapper.querySelector('.l-ratio');
      const interRatioText = wrapper.querySelector('.m-ratio');
      const heavyRatioText = wrapper.querySelector('.h-ratio');
      
      interBand.style.top = '';
      interBand.style.background = '';
      interBand.style.boxShadow = '';
      
      if (densityRatios && densityRatios.isDispersiveG2) {
        const isFullScreen = tubesPanel.classList.contains('full-screen');
        interBand.style.opacity = '1.0';
        interBand.style.top = isFullScreen ? '151px' : '50px'; 
        interBand.style.height = isFullScreen ? '16px' : '7px';
        interBand.style.background = 'var(--hybrid-dna-color)';
        interBand.style.boxShadow = '0 0 10px var(--hybrid-dna-color)';
        
        lightBand.style.opacity = '0';
        heavyBand.style.opacity = '0';
      }
      else if (densityRatios && densityRatios.isDispersiveG3) {
        const isFullScreen = tubesPanel.classList.contains('full-screen');
        interBand.style.opacity = '1.0';
        interBand.style.top = isFullScreen ? '122px' : '40px'; 
        interBand.style.height = isFullScreen ? '18px' : '8px';
        interBand.style.background = 'linear-gradient(90deg, var(--light-dna-color) 70%, var(--hybrid-dna-color) 100%)';
        interBand.style.boxShadow = '0 0 10px var(--light-dna-color)';
        
        lightBand.style.opacity = '0';
        heavyBand.style.opacity = '0';
      }
      else {
        const isFullScreen = tubesPanel.classList.contains('full-screen');
        const baseBandHeight = isFullScreen ? 12 : 4;
        const scaleFactor = isFullScreen ? 10 : 20;
        
        // 전체 화면 여부에 따라 top을 동적으로 매겨 CSS와 스케일을 완벽히 동치
        lightBand.style.top = isFullScreen ? '92px' : '35px';
        interBand.style.top = isFullScreen ? '210px' : '80px';
        heavyBand.style.top = isFullScreen ? '328px' : '125px';

        lightBand.style.opacity = densityRatios.light > 0 ? (densityRatios.light / 100) : 0;
        lightBand.style.height = densityRatios.light > 0 ? `${baseBandHeight + (densityRatios.light / scaleFactor)}px` : `${baseBandHeight}px`;
        
        interBand.style.opacity = densityRatios.intermediate > 0 ? (densityRatios.intermediate / 100) : 0;
        interBand.style.height = densityRatios.intermediate > 0 ? `${baseBandHeight + (densityRatios.intermediate / scaleFactor)}px` : `${baseBandHeight}px`;
        
        heavyBand.style.opacity = densityRatios.heavy > 0 ? (densityRatios.heavy / 100) : 0;
        heavyBand.style.height = densityRatios.heavy > 0 ? `${baseBandHeight + (densityRatios.heavy / scaleFactor)}px` : `${baseBandHeight}px`;
      }
      
      lightRatioText.innerHTML = `<sup>14</sup>N 가닥: ${strandRatios.n14}%`;
      heavyRatioText.innerHTML = `<sup>15</sup>N 가닥: ${strandRatios.n15}%`;
      
      if (interRatioText) {
        interRatioText.style.display = 'none';
      }
    });
  }

  // ==========================================
  //  9. 캔버스 줌 & 패닝 제어 (마우스/터치)
  // ==========================================
  
  function applyZoom(clientX, clientY, factor) {
    const newZoom = Math.min(Math.max(state.zoom * factor, 0.15), 4.0);
    
    const worldX = (clientX - state.panX) / state.zoom;
    const worldY = (clientY - state.panY) / state.zoom;
    
    state.targetZoom = newZoom;
    state.zoom = newZoom;
    
    state.targetPanX = clientX - worldX * newZoom;
    state.targetPanY = clientY - worldY * newZoom;
    
    state.panX = state.targetPanX;
    state.panY = state.targetPanY;
  }
  
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    const factor = e.deltaY < 0 ? 1.08 : 0.92;
    applyZoom(mouseX, mouseY, factor);
  }, { passive: false });
  
  canvas.addEventListener('pointerdown', (e) => {
    state.activePointers.push(e);
    state.isDragging = true;
    
    if (state.activePointers.length === 1) {
      canvas.style.cursor = 'grabbing';
      state.dragStartX = e.clientX - state.panX;
      state.dragStartY = e.clientY - state.panY;
    } else if (state.activePointers.length === 2) {
      const p1 = state.activePointers[0];
      const p2 = state.activePointers[1];
      state.prevTouchDiff = Math.hypot(p1.clientX - p2.clientX, p1.clientY - p2.clientY);
    }
  });
  
  canvas.addEventListener('pointermove', (e) => {
    const index = state.activePointers.findIndex(p => p.pointerId === e.pointerId);
    if (index !== -1) {
      state.activePointers[index] = e;
    }
    
    if (!state.isDragging) return;
    
    if (state.activePointers.length === 1) {
      state.panX = e.clientX - state.dragStartX;
      state.panY = e.clientY - state.dragStartY;
      state.targetPanX = state.panX;
      state.targetPanY = state.panY;
    } else if (state.activePointers.length === 2) {
      const p1 = state.activePointers[0];
      const p2 = state.activePointers[1];
      
      const curDiff = Math.hypot(p1.clientX - p2.clientX, p1.clientY - p2.clientY);
      const midX = (p1.clientX + p2.clientX) / 2;
      const midY = (p1.clientY + p2.clientY) / 2;
      
      if (state.prevTouchDiff > 0) {
        const factor = curDiff / state.prevTouchDiff;
        if (Math.abs(factor - 1) > 0.001) {
          applyZoom(midX, midY, factor);
        }
      }
      state.prevTouchDiff = curDiff;
    }
  });
  
  const endPointer = (e) => {
    state.activePointers = state.activePointers.filter(p => p.pointerId !== e.pointerId);
    
    if (state.activePointers.length < 2) {
      state.prevTouchDiff = -1;
    }
    
    if (state.activePointers.length === 0) {
      state.isDragging = false;
      canvas.style.cursor = 'grab';
    } else {
      const remainingPointer = state.activePointers[0];
      state.dragStartX = remainingPointer.clientX - state.panX;
      state.dragStartY = remainingPointer.clientY - state.panY;
    }
  };
  
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerout', endPointer);
  canvas.addEventListener('pointerleave', endPointer);

  // ==========================================
  //  10. DNA 2D 캔버스 드로잉 코어 엔진
  // ==========================================
  
  function getThemeColors() {
    const isDark = document.body.classList.contains('dark-mode');
    return {
      heavy: isDark ? '#0ea5e9' : '#0284c7',   
      light: isDark ? '#f43f5e' : '#db2777',   
      hybrid: isDark ? '#a78bfa' : '#7c3aed',  
      grid: isDark ? '#1f2a3f' : '#e5e7eb',
      text: isDark ? '#cbd5e1' : '#111827',     
      textLight: isDark ? '#8a99ad' : '#6b7280',
      basePair: isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.25)', 
      branchLine: isDark ? 'rgba(129, 140, 248, 0.45)' : 'rgba(99, 102, 241, 0.35)' 
    };
  }
  
  // HTML 태그(<sup>)를 분석하여 2D 캔버스에 수평이 완벽하게 맞도록 위첨자를 그리는 헬퍼 함수
  function drawTextWithHTMLTags(ctx, text, x, y, baseFont, alignment = 'center') {
    ctx.save(); // 원래의 캔버스 컨텍스트 상태를 보존
    
    const sizeMatch = baseFont.match(/(\d+)px/);
    const baseSize = sizeMatch ? parseInt(sizeMatch[1]) : 15;
    
    const parts = [];
    const regex = /<sup>(.*?)<\/sup>/g;
    let lastIndex = 0;
    let match;
    
    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ text: text.substring(lastIndex, match.index), isSup: false });
      }
      parts.push({ text: match[1], isSup: true });
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < text.length) {
      parts.push({ text: text.substring(lastIndex), isSup: false });
    }
    
    if (parts.length === 1 && !parts[0].isSup) {
      ctx.font = baseFont;
      ctx.fillText(text, x, y);
      ctx.restore();
      return;
    }
    
    // 중요: 일부 브라우저에서 ctx.scale(dpr, dpr) 상태일 때 measureText가 dpr이 곱해진 물리적 너비를 반환하는 버그를 원천 차단하기 위해,
    // 너비를 측정하는 동안 임시로 변환 매트릭스를 초기화합니다.
    const currentTransform = ctx.getTransform();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    
    // 세그먼트별 너비 계산 및 자간 미세 조율
    let totalWidth = 0;
    parts.forEach((part, idx) => {
      if (part.isSup) {
        ctx.font = baseFont.replace(`${baseSize}px`, `${Math.round(baseSize * 0.7)}px`);
      } else {
        ctx.font = baseFont;
      }
      
      part.width = ctx.measureText(part.text).width;
      
      // 위첨자 숫자와 일반 문자(N) 사이의 경계선에 미세 자간 여백을 주어 겹침 방지 및 괄호 밀착성 증대
      part.kerning = 0;
      if (idx > 0) {
        const prevPart = parts[idx - 1];
        if (prevPart.isSup && !part.isSup) {
          // 위첨자 숫자 뒤에 일반 영문자 N 등이 올 때 자간을 넉넉하게 3.0px로 주어 가독성 극대화!
          part.kerning = 3.0;
        } else if (!prevPart.isSup && part.isSup) {
          // 일반 문자(괄호 등) 뒤에 위첨자가 붙을 때는 공백을 0.5px로 좁혀 밀착!
          part.kerning = 0.5;
        }
      }
      
      totalWidth += part.width + part.kerning;
    });
    
    // 측정이 끝나면 변환 매트릭스를 원래대로 복원합니다.
    ctx.setTransform(currentTransform);
    
    // 정렬 방식에 따른 시작 좌표
    let startX = x;
    if (alignment === 'center') {
      startX = x - totalWidth / 2;
    } else if (alignment === 'right') {
      startX = x - totalWidth;
    }
    
    // 중요: 글자를 연속적으로 이어서 그리기 위해 반드시 textAlign을 'left'로 강제 고정!!
    // 이렇게 해야 (와 14N 사이의 비정상적인 공백이 완벽하게 소멸됩니다.
    ctx.textAlign = 'left';
    
    // 순차 렌더링
    let currentX = startX;
    parts.forEach(part => {
      currentX += part.kerning;
      
      if (part.isSup) {
        ctx.font = baseFont.replace(`${baseSize}px`, `${Math.round(baseSize * 0.7)}px`);
        ctx.fillText(part.text, currentX, y - baseSize * 0.35); // 위첨자 높이 오프셋
      } else {
        ctx.font = baseFont;
        ctx.fillText(part.text, currentX, y);
      }
      currentX += part.width;
    });
    
    ctx.restore(); // 원래의 textAlign 및 font 상태로 안전 복원
  }
  
  function drawDNA(dna, renderParams, colors) {
    const dnaWidth = 220;    
    const strandHeight = 14; 
    
    const { 
      x, 
      y, 
      gap, 
      opacity, 
      leftStrandOpacity, 
      rightStrandOpacity, 
      hydrogenOpacity, 
      showText 
    } = renderParams;
    
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.translate(x, y);
    
    const halfW = dnaWidth / 2;
    
    if (hydrogenOpacity > 0.01) {
      ctx.save();
      ctx.globalAlpha = opacity * hydrogenOpacity;
      ctx.strokeStyle = colors.basePair;
      ctx.lineWidth = 3.5; 
      
      const numPairs = 10;
      const pairInterval = dnaWidth / (numPairs - 1);
      
      for (let j = 0; j < numPairs; j++) {
        const px = -halfW + (j * pairInterval);
        ctx.beginPath();
        ctx.moveTo(px, -gap);
        ctx.lineTo(px, gap);
        ctx.stroke();
      }
      ctx.restore();
    }
    
    ctx.save();
    ctx.globalAlpha = opacity * leftStrandOpacity;
    drawStrand(-gap, dna.leftStrand, halfW, strandHeight, colors);
    ctx.restore();
    
    ctx.save();
    ctx.globalAlpha = opacity * rightStrandOpacity;
    drawStrand(gap, dna.rightStrand, halfW, strandHeight, colors);
    ctx.restore();
    
    if (showText) {
      ctx.fillStyle = colors.text;
      ctx.textAlign = 'center';
      
      let dnaLabel = '';
      if (state.model === 'conservative') {
        dnaLabel = dna.leftStrand.type === 'heavy' ? '무거운 DNA (<sup>15</sup>N)' : '가벼운 DNA (<sup>14</sup>N)';
      } else if (state.model === 'semiconservative') {
        if (dna.leftStrand.type !== dna.rightStrand.type) {
          dnaLabel = '중간 무게 DNA (<sup>14</sup>N-<sup>15</sup>N)';
        } else {
          dnaLabel = dna.leftStrand.type === 'heavy' ? '무거운 DNA (<sup>15</sup>N)' : '가벼운 DNA (<sup>14</sup>N)';
        }
      } else {
        if (dna.gen === 0) dnaLabel = '무거운 DNA (100% <sup>15</sup>N)';
        else if (dna.gen === 1) dnaLabel = '중간형 (50% <sup>15</sup>N)';
        else if (dna.gen === 2) dnaLabel = '중간-가벼움 (25% <sup>15</sup>N)';
        else dnaLabel = '가벼움-중간 (12.5% <sup>15</sup>N)';
      }
      
      drawTextWithHTMLTags(ctx, dnaLabel, 0, gap + 30, '900 15px "Noto Sans KR", sans-serif', 'center');
    }
    
    ctx.restore();
  }
  
  function drawStrand(yOffset, strandData, halfW, thickness, colors) {
    ctx.save();
    ctx.translate(0, yOffset);
    
    if (strandData.type === 'heavy') {
      ctx.strokeStyle = colors.heavy;
      ctx.lineWidth = thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-halfW, 0);
      ctx.lineTo(halfW, 0);
      ctx.stroke();
    } 
    else if (strandData.type === 'light') {
      ctx.strokeStyle = colors.light;
      ctx.lineWidth = thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-halfW, 0);
      ctx.lineTo(halfW, 0);
      ctx.stroke();
    } 
    else {
      const segWidth = (halfW * 2) / strandData.segments.length;
      ctx.lineWidth = thickness;
      
      strandData.segments.forEach((segType, idx) => {
        const startX = -halfW + (idx * segWidth);
        const endX = startX + segWidth;
        
        ctx.strokeStyle = segType === 'heavy' ? colors.heavy : colors.light;
        ctx.lineCap = (idx === 0 || idx === strandData.segments.length - 1) ? 'round' : 'butt';
        
        ctx.beginPath();
        ctx.moveTo(startX, 0);
        ctx.lineTo(endX, 0);
        ctx.stroke();
      });
    }
    
    ctx.restore();
  }
  
  function drawBranchLines(colors) {
    ctx.save();
    ctx.strokeStyle = colors.branchLine;
    ctx.lineWidth = 6.0; 
    ctx.lineCap = 'round';
    
    state.dnaData.forEach(dna => {
      if (dna.gen === 0) return;
      
      if (state.targetGen < dna.gen) {
        ctx.globalAlpha = 0.05;
      } else if (state.targetGen === dna.gen) {
        ctx.globalAlpha = state.currentGenProgress;
      } else {
        ctx.globalAlpha = 1.0;
      }
      
      const parentDna = state.dnaData.find(d => d.gen === dna.gen - 1 && d.yIndex === dna.parentIndex);
      
      if (parentDna) {
        const pEndX = parentDna.x + 110; 
        const pEndY = parentDna.y;
        const cStartX = dna.x - 110;
        const cStartY = dna.y;
        
        ctx.beginPath();
        ctx.moveTo(pEndX, pEndY);
        ctx.lineTo(cStartX, cStartY);
        ctx.stroke();
      }
    });
    
    ctx.restore();
  }
  
  function drawBackground(colors) {
    const rect = canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1.0;
    
    const gridSize = 50;
    const startX = state.panX % gridSize;
    const startY = state.panY % gridSize;
    
    for (let x = startX; x < width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    
    for (let y = startY; y < height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    
    const gens = [
      { name: '어버이 세대 (P)', desc: '<sup>15</sup>N 배지 배양', x: START_X },
      { name: '1세대 (G₁)', desc: '<sup>14</sup>N 배지 1회 분열', x: START_X + STEP_X },
      { name: '2세대 (G₂)', desc: '<sup>14</sup>N 배지 2회 분열', x: START_X + 2 * STEP_X },
      { name: '3세대 (G₃)', desc: '<sup>14</sup>N 배지 3회 분열', x: START_X + 3 * STEP_X }
    ];
    
    ctx.save();
    
    // 캔버스 상단 플로팅 버튼의 가로 영역 내 이탈 감지용 바운딩 영역
    const containerRect = canvasContainer.getBoundingClientRect();
    
    gens.forEach((gen, idx) => {
      const screenX = gen.x * state.zoom + state.panX;
      
      if (state.targetGen === idx) {
        ctx.globalAlpha = 1.0;
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.5)';
        ctx.lineWidth = 3.0; 
      } else {
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = colors.grid;
        ctx.lineWidth = 1.5;
      }
      
      ctx.beginPath();
      ctx.setLineDash([8, 6]);
      ctx.moveTo(screenX, 0);
      ctx.lineTo(screenX, height);
      ctx.stroke();
      ctx.setLineDash([]); 
      
      // 캔버스 상단 동적 세대 선택 플로팅 버튼들 실시간 위치 연동 및 이탈 방지
      const btn = genBtns[idx];
      if (btn) {
        btn.style.left = `${screenX}px`;
        
        // 캔버스 가로 영역 밖으로 이탈하거나, 줌이 특정 임계값(1.25) 이상으로 커지면 내용을 가리지 않도록 숨김 처리
        if (screenX < -120 || screenX > containerRect.width + 120 || state.zoom > 1.25) {
          btn.classList.add('hidden');
        } else {
          btn.classList.remove('hidden');
        }
        
        // 캔버스가 일정 수준 이하(0.95)로 축소되면 버튼이 서로 겹치지 않게 컴팩트 숏네임 모드로 동적 전환
        if (state.zoom < 0.95) {
          btn.classList.add('compact');
          const titleEl = btn.querySelector('.gen-title');
          if (titleEl) {
            const shortTitles = ['P 세대', 'G₁ 세대', 'G₂ 세대', 'G₃ 세대'];
            titleEl.innerText = shortTitles[idx];
          }
        } else {
          btn.classList.remove('compact');
          const titleEl = btn.querySelector('.gen-title');
          if (titleEl) {
            const longTitles = ['어버이 세대 (P)', '1세대 (G₁)', '2세대 (G₂)', '3세대 (G₃)'];
            titleEl.innerText = longTitles[idx];
          }
        }
      }
    });
    
    ctx.restore();
  }

  // ==========================================
  //  11. 실시간 메인 애니메이션 루프 (Render Loop)
  // ==========================================
  
  let lastTime = performance.now(); 
  
  function draw(time) {
    if (time === undefined) {
      time = performance.now();
    }
    
    const delta = Math.min((time - lastTime) / 1000, 0.1); 
    lastTime = time;
    
    const lerpFactor = 0.08; 
    state.zoom += (state.targetZoom - state.zoom) * lerpFactor;
    state.panX += (state.targetPanX - state.panX) * lerpFactor;
    state.panY += (state.targetPanY - state.panY) * lerpFactor;
    
    if (state.isPlaying) {
      state.currentGenProgress += delta * 0.15 * state.playbackSpeed; 
      
      if (state.currentGenProgress >= 1.0) {
        state.currentGenProgress = 0.0;
        
        if (state.targetGen < 3) {
          state.targetGen++;
          updateUI();
        } else {
          state.isPlaying = false;
          state.currentGenProgress = 1.0;
          updateUI();
        }
      }
    } else {
      state.currentGenProgress += (1.0 - state.currentGenProgress) * 0.15;
      if (Math.abs(1.0 - state.currentGenProgress) < 0.001) {
        state.currentGenProgress = 1.0;
      }
    }
    
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    
    const colors = getThemeColors();
    drawBackground(colors);
    
    ctx.save();
    ctx.translate(state.panX, state.panY);
    ctx.scale(state.zoom, state.zoom);
    
    drawBranchLines(colors);
    
    const activeGen = state.targetGen;
    const progress = state.currentGenProgress;
    
    state.dnaData.forEach(dna => {
      let renderParams = {
        x: dna.x,
        y: dna.y,
        gap: BASE_DNA_GAP,
        opacity: 1.0,
        leftStrandOpacity: 1.0,
        rightStrandOpacity: 1.0,
        hydrogenOpacity: 1.0,
        showText: true
      };
      
      if (dna.gen < activeGen - 1) {
        renderParams.opacity = 1.0;
      }
      else if (dna.gen === activeGen - 1) {
        if (activeGen > 0 && progress < 0.99) {
          // DNA 두 가닥 사이 gap의 긴밀화(기본 18px)에 맞춰 분열 시 벌어지는 가닥 간의 최대 간격을 18+40=58px로 정밀 조정
          renderParams.gap = BASE_DNA_GAP + (40 * progress); 
          renderParams.hydrogenOpacity = Math.max(0, 1.0 - (progress * 1.5)); 
          renderParams.opacity = 1.0 - (progress * 0.65); 
          renderParams.showText = progress < 0.4; 
        }
      }
      else if (dna.gen === activeGen) {
        const parentDna = state.dnaData.find(d => d.gen === dna.gen - 1 && d.yIndex === dna.parentIndex);
        
        if (parentDna && progress < 0.99) {
          renderParams.x = parentDna.x + (dna.x - parentDna.x) * progress;
          renderParams.y = parentDna.y + (dna.y - parentDna.y) * progress;
          // 부모 DNA가 벌어진 상태(gap: 58px)에서 자식 DNA들이 생성되면서 18px로 오므라들며 결합하는 프레임 완벽 동기화
          renderParams.gap = 40 * (1.0 - progress) + BASE_DNA_GAP;
          renderParams.opacity = progress; 
          renderParams.showText = progress > 0.85; 
          
          const isUpper = (dna.yIndex % 2 === 0);
          
          if (state.model === 'conservative') {
            if (parentDna.leftStrand.type === 'heavy' && parentDna.rightStrand.type === 'heavy' && isUpper) {
              renderParams.leftStrandOpacity = 1.0;
              renderParams.rightStrandOpacity = 1.0;
              renderParams.hydrogenOpacity = progress; 
            } else {
              renderParams.leftStrandOpacity = progress;
              renderParams.rightStrandOpacity = progress;
              renderParams.hydrogenOpacity = progress;
            }
          }
          else if (state.model === 'semiconservative') {
            if (isUpper) {
              renderParams.leftStrandOpacity = 1.0;
              renderParams.rightStrandOpacity = progress; 
              renderParams.hydrogenOpacity = progress; 
            } else {
              renderParams.leftStrandOpacity = progress; 
              renderParams.rightStrandOpacity = 1.0; 
              renderParams.hydrogenOpacity = progress;
            }
          }
          else {
            renderParams.leftStrandOpacity = progress;
            renderParams.rightStrandOpacity = progress;
            renderParams.hydrogenOpacity = progress;
          }
        }
      }
      else {
        renderParams.opacity = 0.15;
        renderParams.showText = false;
      }
      
      drawDNA(dna, renderParams, colors);
    });
    
    ctx.restore();
    
    requestAnimationFrame(draw);
  }

  // ==========================================
  //  12. 서비스 부팅 및 기동 (Init)
  // ==========================================
  
  function initialize() {
    resizeCanvas();
    generateDNATree();
    
    // 포커스 자동이동보다 우선하여 테마 및 UI 뱃지를 기본 갱신
    updateUI();
    
    requestAnimationFrame(draw); 
    
    const rect = canvasContainer.getBoundingClientRect();
    const initZoom = 0.85;
    const initPanX = 45; // P세대 DNA를 왼쪽 사이드바 경계에 완전 밀착
    state.targetZoom = initZoom;
    state.zoom = initZoom;
    state.targetPanX = initPanX;
    state.targetPanY = (rect.height / 2) - ((rect.height / 2) * initZoom) + (65 * initZoom);
    state.panX = state.targetPanX;
    state.panY = state.targetPanY;
  }
  
  initialize();
  
});
