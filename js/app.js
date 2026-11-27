(function () {
  'use strict';

  const CURRICULUM = window.CURRICULUM || [];
  const I18N = window.I18N;
  const PC = window.PhyConst;
  const canvas = document.getElementById('simCanvas');
  const topicTreeEl = document.getElementById('topicTree');
  const searchInput = document.getElementById('searchInput');
  const gradeTabsEl = document.getElementById('gradeTabs');
  const topicCountBadge = document.getElementById('topicCountBadge');
  const progressText = document.getElementById('progressText');
  const progressFill = document.getElementById('progressFill');
  const topicBreadcrumb = document.getElementById('topicBreadcrumb');
  const topicTitle = document.getElementById('topicTitle');
  const telemetryBar = document.getElementById('telemetryBar');
  const controlsList = document.getElementById('controlsList');
  const formulasList = document.getElementById('formulasList');
  const summaryText = document.getElementById('summaryText');
  const experimentText = document.getElementById('experimentText');
  const simEngineBadge = document.getElementById('simEngineBadge');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const resetSimBtn = document.getElementById('resetSimBtn');
  const resetParamsBtn = document.getElementById('resetParamsBtn');
  const speedSelect = document.getElementById('speedSelect');
  const prevTopicBtn = document.getElementById('prevTopicBtn');
  const nextTopicBtn = document.getElementById('nextTopicBtn');
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const sidebar = document.getElementById('sidebar');
  const openSidebarBtn = document.getElementById('openSidebarBtn');
  const closeSidebarBtn = document.getElementById('closeSidebarBtn');
  const langSwitchEl = document.getElementById('langSwitch');
  const constGSwitch = document.getElementById('constGSwitch');
  const constPiSwitch = document.getElementById('constPiSwitch');

  let activeGrade = 'all';
  let searchQuery = '';
  let activeTopic = CURRICULUM[0] || null;
  let visited = new Set(JSON.parse(localStorage.getItem('phy_visited') || '[]'));
  const collapsedChapters = new Set();

  function syncConstantsUi() {
    if (!PC) return;
    if (constGSwitch) {
      constGSwitch.querySelectorAll('.const-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.g === PC.gMode);
        b.title = I18N ? I18N.ui(b.dataset.g === 'real' ? 'constRealTitle' : 'constApproxTitle') : '';
      });
    }
    if (constPiSwitch) {
      constPiSwitch.querySelectorAll('.const-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.pi === PC.piMode);
        b.title = I18N ? I18N.ui(b.dataset.pi === 'real' ? 'constRealTitle' : 'constApproxTitle') : '';
      });
    }
  }

  function applyStaticUiI18n() {
    if (!I18N) return;
    document.documentElement.lang = I18N.lang;
    document.title = I18N.ui('pageTitle');
    const setText = (id, key) => {
      const el = document.getElementById(id);
      if (el) el.textContent = I18N.ui(key);
    };
    setText('brandTitle', 'brandTitle');
    setText('brandSubtitle', 'brandSubtitle');
    setText('progressLabelText', 'progressLabel');
    setText('canvasHint', 'canvasHint');
    setText('formulasHeader', 'formulasHeader');
    setText('theoryHeader', 'theoryHeader');
    setText('experimentLabel', 'experimentLabel');
    setText('paramsHeader', 'paramsHeader');
    setText('constGLabel', 'constGLabel');
    setText('constPiLabel', 'constPiLabel');
    syncConstantsUi();
    searchInput.placeholder = I18N.ui('searchPlaceholder');
    prevTopicBtn.textContent = I18N.ui('prevBtn');
    nextTopicBtn.textContent = I18N.ui('nextBtn');
    resetSimBtn.textContent = I18N.ui('resetBtn');
    resetParamsBtn.textContent = I18N.ui('defaultsBtn');
    playPauseBtn.textContent = engine.playing ? I18N.ui('pauseBtn') : I18N.ui('playBtn');

    const allTab = gradeTabsEl.querySelector('[data-grade="all"]');
    if (allTab) allTab.textContent = I18N.ui('gradeAll');

    if (langSwitchEl) {
      langSwitchEl.querySelectorAll('.lang-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.lang === I18N.lang);
      });
    }
  }

  function renderTelemetry(items) {
    if (!items || !items.length) {
      telemetryBar.innerHTML = '';
      return;
    }
    telemetryBar.innerHTML = items.map(it => {
      const lbl = I18N ? I18N.trText(it.label) : it.label;
      const val = I18N ? I18N.trText(it.value) : it.value;
      return `
      <div class="tele-item">
        <span class="tele-label">${lbl}</span>
        <span class="tele-val">${val}</span>
      </div>
    `;
    }).join('');
  }

  const engine = new window.PhysicsEngine(canvas, renderTelemetry);

  function updateProgress() {
    const total = CURRICULUM.length || 1;
    const count = visited.size;
    progressText.textContent = `${count} / ${CURRICULUM.length}`;
    progressFill.style.width = `${Math.round((count / total) * 100)}%`;
  }

  function getFilteredTopics() {
    const q = searchQuery.trim().toLowerCase();
    return CURRICULUM.filter(t => {
      if (activeGrade !== 'all' && t.grade !== activeGrade) return false;
      if (!q) return true;
      const loc = I18N ? I18N.trTopic(t) : t;
      const ch = I18N ? I18N.trChapter(t.chapter) : t.chapter;
      return (
        loc.title.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        ch.toLowerCase().includes(q) ||
        t.num.toLowerCase().includes(q) ||
        t.formulas.some(f => f.toLowerCase().includes(q))
      );
    });
  }

  function renderTree() {
    const list = getFilteredTopics();
    topicCountBadge.textContent = list.length;

    const groups = new Map();
    for (const t of list) {
      const gr = I18N ? I18N.trGrade(t.gradeLabel) : t.gradeLabel;
      const ch = I18N ? I18N.trChapter(t.chapter) : t.chapter;
      const key = `${gr} · ${ch}`;
      if (!groups.has(key)) groups.set(key, { rawKey: `${t.gradeLabel} · ${t.chapter}`, items: [] });
      groups.get(key).items.push(t);
    }

    topicTreeEl.innerHTML = '';
    for (const [groupTitle, entry] of groups.entries()) {
      const rawKey = entry.rawKey;
      const items = entry.items;
      const groupEl = document.createElement('div');
      groupEl.className = 'chapter-group' + (collapsedChapters.has(rawKey) && !searchQuery ? ' collapsed' : '');

      const btn = document.createElement('button');
      btn.className = 'chapter-btn';
      btn.innerHTML = `<span>${groupTitle}</span><span class="chapter-meta">${items.length}</span>`;
      btn.addEventListener('click', () => {
        if (collapsedChapters.has(rawKey)) collapsedChapters.delete(rawKey);
        else collapsedChapters.add(rawKey);
        groupEl.classList.toggle('collapsed');
      });

      const itemsWrap = document.createElement('div');
      itemsWrap.className = 'chapter-items';

      for (const topic of items) {
        const loc = I18N ? I18N.trTopic(topic) : topic;
        const itemBtn = document.createElement('button');
        itemBtn.className = 'topic-item' + (activeTopic && activeTopic.id === topic.id ? ' active' : '');
        itemBtn.innerHTML = `
          <span class="topic-num">${topic.num}</span>
          <span>${loc.title}</span>
          ${visited.has(topic.id) ? '<span class="topic-visited-dot"></span>' : ''}
        `;
        itemBtn.addEventListener('click', () => {
          selectTopic(topic);
          sidebar.classList.remove('open');
        });
        itemsWrap.appendChild(itemBtn);
      }

      groupEl.appendChild(btn);
      groupEl.appendChild(itemsWrap);
      topicTreeEl.appendChild(groupEl);
    }
  }

  function renderControls(topic) {
    controlsList.innerHTML = '';
    if (!topic.controls || !topic.controls.length) {
      controlsList.innerHTML = `<p class="summary-text">${I18N ? I18N.ui('noControls') : ''}</p>`;
      return;
    }

    for (const ctrl of topic.controls) {
      const row = document.createElement('div');
      row.className = 'control-row';
      const lbl = I18N ? I18N.trControl(ctrl.label) : ctrl.label;

      if (ctrl.type === 'range') {
        const val = engine.params[ctrl.key] ?? 0;
        const trU = I18N ? I18N.trUnit(ctrl.unit) : (ctrl.unit || '');
        const unit = trU ? ` ${trU}` : '';
        row.innerHTML = `
          <div class="control-top">
            <span class="control-label">${lbl}</span>
            <span class="control-val" id="val-${ctrl.key}">${val}${unit}</span>
          </div>
          <input type="range" min="${ctrl.min}" max="${ctrl.max}" step="${ctrl.step}" value="${val}" />
        `;
        const input = row.querySelector('input');
        const valSpan = row.querySelector('.control-val');
        input.addEventListener('input', () => {
          const num = Number(input.value);
          valSpan.textContent = `${num}${unit}`;
          engine.setParam(ctrl.key, num);
        });
      } else if (ctrl.type === 'select') {
        const val = engine.params[ctrl.key];
        row.innerHTML = `<div class="control-top"><span class="control-label">${lbl}</span></div>`;
        const sel = document.createElement('select');
        sel.className = 'control-select';
        for (const opt of ctrl.options) {
          const o = document.createElement('option');
          o.value = opt.value;
          let optLabel = I18N ? I18N.trOption(opt.label) : opt.label;
          if (ctrl.key === 'g' && PC && Math.abs(Number(opt.value) - 9.81) < 0.005) {
            optLabel = optLabel.replace('9.81', String(PC.g));
          }
          o.textContent = optLabel;
          if (String(opt.value) === String(val)) o.selected = true;
          sel.appendChild(o);
        }
        sel.addEventListener('change', () => {
          const parsed = isNaN(Number(sel.value)) ? sel.value : Number(sel.value);
          engine.setParam(ctrl.key, parsed);
        });
        row.appendChild(sel);
      } else if (ctrl.type === 'toggle') {
        let on = Boolean(engine.params[ctrl.key]);
        const btn = document.createElement('button');
        btn.className = 'toggle-btn' + (on ? ' on' : '');
        const renderToggle = () => {
          btn.className = 'toggle-btn' + (on ? ' on' : '');
          const onTxt = I18N ? I18N.ui('on') : 'ВКЛ';
          const offTxt = I18N ? I18N.ui('off') : 'ВЫКЛ';
          btn.innerHTML = `<span>${lbl}</span><span>${on ? onTxt : offTxt}</span>`;
        };
        renderToggle();
        btn.addEventListener('click', () => {
          on = !on;
          engine.setParam(ctrl.key, on);
          renderToggle();
        });
        row.appendChild(btn);
      } else if (ctrl.type === 'button') {
        const btn = document.createElement('button');
        btn.className = 'action-btn';
        btn.textContent = lbl;
        btn.addEventListener('click', () => engine.triggerAction(ctrl.action));
        row.appendChild(btn);
      }

      controlsList.appendChild(row);
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function extractBraced(src, pos) {
    if (src[pos] !== '{') return null;
    let depth = 0;
    for (let i = pos; i < src.length; i++) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}') {
        depth--;
        if (depth === 0) return { content: src.slice(pos + 1, i), next: i + 1 };
      }
    }
    return null;
  }

  function latexToFallbackHtml(tex) {
    let s = escapeHtml(tex);
    const greek = {
      '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\Delta': 'Δ', '\\delta': 'δ',
      '\\varepsilon': 'ε', '\\epsilon': 'ε', '\\eta': 'η', '\\theta': 'θ', '\\lambda': 'λ',
      '\\mu': 'μ', '\\nu': 'ν', '\\pi': 'π', '\\rho': 'ρ', '\\sigma': 'σ', '\\tau': 'τ',
      '\\varphi': 'φ', '\\phi': 'φ', '\\omega': 'ω', '\\Omega': 'Ω', '\\Phi': 'Φ',
      '\\mathcal{E}': 'ℰ', '\\cdot': '·', '\\times': '×', '\\pm': '±', '\\approx': '≈',
      '\\neq': '≠', '\\ge': '≥', '\\le': '≤', '\\to': '→', '\\Rightarrow': '⇒',
      '\\perp': '⊥', '\\sim': '~', '\\infty': '∞', '\\sum': '∑', '\\max': 'max',
      '\\sin': 'sin', '\\cos': 'cos', '\\operatorname{tg}': 'tg', '\\text{const}': 'const',
      '\\circ': '°', '\\ell': 'l', '\\,': ' ', '\\;': ' '
    };
    for (const [k, v] of Object.entries(greek)) {
      s = s.split(k).join(v);
    }

    // Handle \frac{a}{b}, \sqrt{a}, \vec{a}, \text{a} recursively (up to 4 passes for nested expressions)
    for (let pass = 0; pass < 4; pass++) {
      let out = '';
      let i = 0;
      while (i < s.length) {
        if (s.startsWith('\\frac{', i)) {
          const num = extractBraced(s, i + 5);
          const den = num ? extractBraced(s, num.next) : null;
          if (num && den) {
            out += `<span class="m-frac"><span class="m-num">${num.content}</span><span class="m-den">${den.content}</span></span>`;
            i = den.next;
            continue;
          }
        } else if (s.startsWith('\\sqrt{', i)) {
          const rad = extractBraced(s, i + 5);
          if (rad) {
            out += `<span class="m-sqrt">√<span class="m-rad">${rad.content}</span></span>`;
            i = rad.next;
            continue;
          }
        } else if (s.startsWith('\\vec{', i)) {
          const arg = extractBraced(s, i + 4);
          if (arg) {
            out += `<span class="m-vec">${arg.content}</span>`;
            i = arg.next;
            continue;
          }
        } else if (s.startsWith('\\text{', i)) {
          const arg = extractBraced(s, i + 5);
          if (arg) {
            out += `<span style="font-family:inherit;font-style:normal">${arg.content}</span>`;
            i = arg.next;
            continue;
          }
        }
        out += s[i++];
      }
      s = out;
    }

    s = s.replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>').replace(/\^([A-Za-z0-9+\-′])/g, '<sup>$1</sup>');
    s = s.replace(/_\{([^}]+)\}/g, '<sub>$1</sub>').replace(/_([A-Za-z0-9А-Яа-яЁё]+)/g, '<sub>$1</sub>');
    return s;
  }

  function renderFormula(tex) {
    if (window.katex && typeof window.katex.renderToString === 'function') {
      try {
        return window.katex.renderToString(tex, { displayMode: false, throwOnError: false });
      } catch (_) {
        // fall through to offline renderer
      }
    }
    return latexToFallbackHtml(tex);
  }

  function renderFormulasForTopic(topic) {
    formulasList.innerHTML = (topic.formulas || [])
      .map(f => `<div class="formula-pill">${renderFormula(I18N ? I18N.trFormula(f) : f)}</div>`)
      .join('');
  }

  window.onKatexLoaded = function () {
    if (activeTopic) renderFormulasForTopic(activeTopic);
  };

  function selectTopic(topic, keepState = false) {
    if (!topic) return;
    activeTopic = topic;
    visited.add(topic.id);
    localStorage.setItem('phy_visited', JSON.stringify([...visited]));
    updateProgress();

    const gr = I18N ? I18N.trGrade(topic.gradeLabel) : topic.gradeLabel;
    const ch = I18N ? I18N.trChapter(topic.chapter) : topic.chapter;
    const loc = I18N ? I18N.trTopic(topic) : topic;

    topicBreadcrumb.textContent = `${gr} · ${ch}`;
    topicTitle.textContent = `${topic.num}. ${loc.title}`;
    simEngineBadge.textContent = topic.sim;
    summaryText.textContent = loc.summary;
    experimentText.textContent = loc.experiment;

    renderFormulasForTopic(topic);

    if (!keepState) engine.load(topic.sim, topic.params);
    else engine._emitTelemetry();
    renderControls(topic);
    renderTree();
  }

  if (langSwitchEl && I18N) {
    langSwitchEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.lang-btn');
      if (!btn) return;
      I18N.setLang(btn.dataset.lang);
      applyStaticUiI18n();
      if (activeTopic) selectTopic(activeTopic, true);
    });
  }

  if (constGSwitch && PC) {
    constGSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('.const-btn');
      if (!btn) return;
      PC.setGMode(btn.dataset.g);
      syncConstantsUi();
      if (activeTopic) renderControls(activeTopic);
      engine._emitTelemetry();
    });
  }

  if (constPiSwitch && PC) {
    constPiSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('.const-btn');
      if (!btn) return;
      PC.setPiMode(btn.dataset.pi);
      syncConstantsUi();
      engine._emitTelemetry();
    });
  }

  // Event listeners
  gradeTabsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.grade-tab');
    if (!btn) return;
    gradeTabsEl.querySelectorAll('.grade-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeGrade = btn.dataset.grade;
    renderTree();
  });

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    renderTree();
  });

  playPauseBtn.addEventListener('click', () => {
    engine.playing = !engine.playing;
    playPauseBtn.textContent = I18N
      ? (engine.playing ? I18N.ui('pauseBtn') : I18N.ui('playBtn'))
      : (engine.playing ? '⏸ Пауза' : '▶ Пуск');
  });

  resetSimBtn.addEventListener('click', () => engine.reset());
  resetParamsBtn.addEventListener('click', () => {
    if (activeTopic) selectTopic(activeTopic);
  });

  speedSelect.addEventListener('change', () => {
    engine.speed = Number(speedSelect.value) || 1;
  });

  prevTopicBtn.addEventListener('click', () => {
    const list = getFilteredTopics();
    const idx = list.findIndex(t => activeTopic && t.id === activeTopic.id);
    if (idx > 0) selectTopic(list[idx - 1]);
  });

  nextTopicBtn.addEventListener('click', () => {
    const list = getFilteredTopics();
    const idx = list.findIndex(t => activeTopic && t.id === activeTopic.id);
    if (idx >= 0 && idx < list.length - 1) selectTopic(list[idx + 1]);
  });

  themeToggleBtn.addEventListener('click', () => {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight) {
      document.documentElement.removeAttribute('data-theme');
      themeToggleBtn.textContent = '☀';
      localStorage.setItem('phy_theme', 'dark');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
      themeToggleBtn.textContent = '☾';
      localStorage.setItem('phy_theme', 'light');
    }
  });

  openSidebarBtn.addEventListener('click', () => sidebar.classList.add('open'));
  closeSidebarBtn.addEventListener('click', () => sidebar.classList.remove('open'));
  window.addEventListener('resize', () => {
    if (window.innerWidth > 860) sidebar.classList.remove('open');
    engine.resize();
  });

  // Init theme, language & load first topic
  if (localStorage.getItem('phy_theme') === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
    themeToggleBtn.textContent = '☾';
  }
  applyStaticUiI18n();
  updateProgress();
  if (activeTopic) selectTopic(activeTopic);
})();
