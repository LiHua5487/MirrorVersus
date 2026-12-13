/* MirrorVersus 随机抽取 · 原生融入 VS 对阵与抽取设置 Tab */
(function () {
  if (window.__MV_DRAFT_MOUNTED__) return;
  window.__MV_DRAFT_MOUNTED__ = true;

  // Inject lightweight SVG vertical motion-blur filters for the VS draw reel
  (function injectSvgBlur() {
    if (document.getElementById('mv-draft-vblur-fast')) return;
    const d = document.createElement('div');
    d.innerHTML = `<svg style="position:absolute;width:0;height:0;pointer-events:none" aria-hidden="true"><defs>
      <filter id="mv-draft-vblur-fast" x="-5%" y="-15%" width="110%" height="130%"><feGaussianBlur in="SourceGraphic" stdDeviation="0 7" /></filter>
      <filter id="mv-draft-vblur-mid"  x="-5%" y="-10%" width="110%" height="120%"><feGaussianBlur in="SourceGraphic" stdDeviation="0 2.5" /></filter>
    </defs></svg>`;
    document.body.appendChild(d.firstElementChild);
  })();

  const DEFAULT_SETTINGS = {
    pool: 'all_sinners',          // 'all_sinners' | 'presets'
    mode: 'custom',               // 'custom' (战力匹配) | 'random' (完全随机)
    tolerance: 1,
    minPower: null,               // 双方单队最低总战力（null = 不限）
    maxPower: null,               // 双方单队最高总战力（null = 不限）
    minCount: 5,
    maxCount: 7,
    equalCount: false,
    allowDuplicateSinners: false, // 允许同队罪人重复
    includeMod: false,
    identityWeights: {},
    identityPool: {},
    presetWeights: {},
    presetPool: {}
  };

  const SINNERS_LIST = [
    { id: 0, name: '全部' },
    { id: 1, name: '李箱' }, { id: 2, name: '浮士德' }, { id: 3, name: '堂吉诃德' },
    { id: 4, name: '良秀' }, { id: 5, name: '默尔索' }, { id: 6, name: '鸿璐' },
    { id: 7, name: '希斯克利夫' }, { id: 8, name: '以实玛利' }, { id: 9, name: '罗佳' },
    { id: 10, name: '辛克莱' }, { id: 11, name: '奥提斯' }, { id: 12, name: '格里高尔' }
  ];

  const escH = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const clampN = (v, lo, hi, fb) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fb; };
  const fmtP = (v) => { const n = Number(v); if (!Number.isFinite(n)) return '0'; return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10); };
  const isModId = (id) => id < 10000 || id > 99999;

  const draft = {
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    loadedSettings: false,
    presetCache: new Map(),
    presetsLoading: false,
    rolling: false,
    editorTab: 'presets', // 'presets' | 'identities'
    sinnerFilter: 0,
    searchQuery: '',
    saveTimer: null
  };

  /* ---- Subtle WebAudio Ticks & Crystal Lock Chime ---- */
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playTick() {
    try {
      const ctx = getAudioCtx(), now = ctx.currentTime;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(860, now);
      osc.frequency.exponentialRampToValueAtTime(460, now + 0.024);
      g.gain.setValueAtTime(0.026, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.032);
    } catch {}
  }

  function playLockDing(high = false) {
    try {
      const ctx = getAudioCtx(), now = ctx.currentTime, base = high ? 1567.98 : 1318.51;
      [[1, 0.09, 0.65], [2.76, 0.032, 0.34]].forEach(([mul, amp, dur]) => {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * mul, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      });
    } catch {}
  }

  /* ---- Settings & Power Helpers ---- */
  function parseOptPower(v) {
    if (v === null || v === undefined) return null;
    const s = String(v).trim();
    if (s === '') return null;
    const n = Number(s);
    if (!Number.isFinite(n) || n < 0) return null;
    return Math.round(Math.min(999, n) * 10) / 10;
  }

  function hasPowerRange() {
    return draft.settings.minPower !== null || draft.settings.maxPower !== null;
  }

  function powerRangeDist(p) {
    const lo = draft.settings.minPower;
    const hi = draft.settings.maxPower;
    if (lo !== null && p < lo - 1e-6) return lo - p;
    if (hi !== null && p > hi + 1e-6) return p - hi;
    return 0;
  }

  function mergeSettings(raw) {
    const s = Object.assign({}, DEFAULT_SETTINGS, raw || {});
    s.pool = s.pool === 'presets' ? 'presets' : 'all_sinners';
    s.mode = s.mode === 'random' ? 'random' : 'custom';
    s.tolerance = clampN(s.tolerance, 0, 100, 1);
    s.minPower = parseOptPower(s.minPower);
    s.maxPower = parseOptPower(s.maxPower);
    if (s.minPower !== null && s.maxPower !== null && s.maxPower < s.minPower) {
      s.maxPower = s.minPower;
    }
    s.minCount = Math.round(clampN(s.minCount, 1, 12, 5));
    s.maxCount = Math.round(clampN(s.maxCount, s.minCount, 12, Math.max(s.minCount, 7)));
    s.equalCount = !!s.equalCount;
    s.allowDuplicateSinners = !!s.allowDuplicateSinners;
    s.includeMod = !!s.includeMod;
    s.identityWeights = (s.identityWeights && typeof s.identityWeights === 'object') ? s.identityWeights : {};
    s.identityPool = (s.identityPool && typeof s.identityPool === 'object') ? s.identityPool : {};
    s.presetWeights = (s.presetWeights && typeof s.presetWeights === 'object') ? s.presetWeights : {};
    s.presetPool = (s.presetPool && typeof s.presetPool === 'object') ? s.presetPool : {};
    return s;
  }

  function defaultIdPower(meta) {
    const rank = Number(meta?.rank) || 3;
    const rawS = Number(meta?.season);
    const s = (Number.isFinite(rawS) && rawS >= 1 && rawS < 100) ? Math.floor(rawS) : 1;
    if (rank <= 1) return 1; // LCB 初始罪人
    if (rank === 2) {        // 00 二星
      if (s <= 1) return 1;
      if (s <= 3) return 2;
      if (s <= 6) return 3;
      return s - 3;
    }
    // 000 三星：S1=2，S2–S3=3，S4–S6=4，S7 起每新赛季 +1（S7=5，S8=6，S9=7...）
    if (s <= 1) return 2;
    if (s <= 3) return 3;
    if (s <= 6) return 4;
    return s - 2;
  }

  function hasIdOverride(id) {
    const v = draft.settings.identityWeights[String(id)];
    return v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v));
  }

  function getIdPower(id) {
    if (hasIdOverride(id)) return Math.max(0, Number(draft.settings.identityWeights[String(id)]));
    const meta = typeof getIdentityMeta === 'function' ? getIdentityMeta(id) : state.identityMap?.get(id);
    return defaultIdPower(meta);
  }

  function isPresetInPool(name) {
    return draft.settings.presetPool[name] !== false;
  }

  function isIdentityInPool(id) {
    return draft.settings.identityPool[String(id)] !== false;
  }

  function defaultPresetPower(entry) {
    if (!entry || !Array.isArray(entry.rawUnits)) return 0;
    let sum = 0;
    for (const u of entry.rawUnits) sum += getIdPower(u.personalityId);
    return Math.round(sum * 10) / 10;
  }

  function hasPresetOverride(name) {
    const v = draft.settings.presetWeights[name];
    return v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v));
  }

  function getPresetPower(name) {
    if (hasPresetOverride(name)) return Math.max(0, Number(draft.settings.presetWeights[name]));
    return defaultPresetPower(draft.presetCache.get(name));
  }

  async function loadSettings() {
    if (draft.loadedSettings) return;
    draft.loadedSettings = true;
    try {
      const res = await fetch('/api/draft/settings');
      if (res.ok) draft.settings = mergeSettings(await res.json());
    } catch {}
  }

  function persistSettings() {
    clearTimeout(draft.saveTimer);
    draft.saveTimer = setTimeout(async () => {
      try {
        await fetch('/api/draft/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(draft.settings)
        });
      } catch {}
    }, 300);
  }

  async function loadAllPresets(force = false) {
    if (draft.presetsLoading) return;
    const names = (state.presets || []).slice();
    const missing = force ? names : names.filter(n => !draft.presetCache.has(n));
    for (const k of Array.from(draft.presetCache.keys())) {
      if (!names.includes(k)) draft.presetCache.delete(k);
    }
    if (!missing.length) return;
    draft.presetsLoading = true;
    try {
      await Promise.all(missing.map(async (name) => {
        try {
          const r = await fetch('/api/preset/load?name=' + encodeURIComponent(name));
          const d = await r.json();
          if (d.ok && d.config) {
            const rawUnits = (d.config.enemies && d.config.enemies.length) ? d.config.enemies : (d.config.allies || []);
            draft.presetCache.set(name, { name, rawConfig: d.config, rawUnits });
          }
        } catch {}
      }));
    } finally {
      draft.presetsLoading = false;
    }
  }

  /* ---- Drawing Engine ---- */
  function randInt(lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function makeRandomUnit(pid) {
    return {
      personalityId: pid,
      level: 65,
      syncLevel: 4,
      startSlots: 1,
      maxSlots: 0,
      hpMultiplier: 1.0,
      hpOffset: 0,
      initialSanity: 0,
      useGacksungIllust: true,
      aiMode: 'Vanilla',
      allowEgo: false,
      allowDefense: true,
      defenseChance: 0,
      egoChance: 0,
      formationSlot: -1,
      egos: []
    };
  }

  function getEligiblePresets() {
    const out = [];
    for (const name of (state.presets || [])) {
      if (!isPresetInPool(name)) continue;
      const entry = draft.presetCache.get(name);
      if (entry && entry.rawUnits.length > 0) out.push(entry);
    }
    return out;
  }

  function getEligibleIdentities() {
    const list = [];
    const buckets = new Map();
    for (const m of (state.identities || [])) {
      if (!draft.settings.includeMod && isModId(m.id)) continue;
      if (m.characterId < 1 || m.characterId > 12) continue;
      if (!isIdentityInPool(m.id)) continue;
      list.push(m);
      if (!buckets.has(m.characterId)) buckets.set(m.characterId, []);
      buckets.get(m.characterId).push(m);
    }
    return { list, buckets };
  }

  function sampleSide(count, allList, buckets, avoidIds) {
    if (draft.settings.allowDuplicateSinners) {
      const pref = avoidIds ? allList.filter(m => !avoidIds.has(m.id)) : allList;
      const src = pref.length >= count ? pref : allList;
      if (src.length >= count) return shuffle(src).slice(0, count);
      const out = [];
      for (let i = 0; i < count; i++) out.push(src[Math.floor(Math.random() * src.length)]);
      return out;
    }
    const sinners = shuffle(Array.from(buckets.keys())).slice(0, count);
    return sinners.map(cid => {
      const list = buckets.get(cid);
      const pref = avoidIds ? list.filter(m => !avoidIds.has(m.id)) : list;
      const src = pref.length ? pref : list;
      return src[Math.floor(Math.random() * src.length)];
    });
  }

  function drawPresetPair() {
    const allEligible = getEligiblePresets();
    if (allEligible.length < 2) {
      showToast('预设池至少需要勾选 2 支编队', true);
      return null;
    }
    const eligible = hasPowerRange()
      ? allEligible.filter(e => powerRangeDist(getPresetPower(e.name)) <= 1e-6)
      : allEligible;
    if (eligible.length < 2) {
      showToast('符合战力范围的预设不足 2 支', true);
      return null;
    }
    const prevB = state.activePresetBySide?.ally || '';
    const prevR = state.activePresetBySide?.enemy || '';

    const pairs = [];
    for (let i = 0; i < eligible.length; i++) {
      for (let j = 0; j < eligible.length; j++) {
        if (i === j) continue;
        const a = eligible[i], b = eligible[j];
        const pA = getPresetPower(a.name), pB = getPresetPower(b.name);
        pairs.push({ a, b, pA, pB, diff: Math.abs(pA - pB) });
      }
    }

    let pool = pairs;
    if (draft.settings.mode === 'custom') {
      const tol = draft.settings.tolerance;
      let valid = pairs.filter(p => p.diff <= tol + 1e-6);
      if (!valid.length) {
        const minD = Math.min(...pairs.map(p => p.diff));
        valid = pairs.filter(p => p.diff <= minD + 1e-6);
      }
      pool = valid;
    }

    const fresh = pool.filter(p => !(p.a.name === prevB && p.b.name === prevR));
    const finalPool = fresh.length ? fresh : pool;
    const pick = finalPool[Math.floor(Math.random() * finalPool.length)];
    const extractPresetGifts = (rawCfg) => {
      const src = (Array.isArray(rawCfg?.enemyEgoGifts) && rawCfg.enemyEgoGifts.length)
        ? rawCfg.enemyEgoGifts
        : (Array.isArray(rawCfg?.allyEgoGifts) ? rawCfg.allyEgoGifts : []);
      return src
        .filter(g => g && Number(g.giftId) > 0)
        .map(g => ({ giftId: Number(g.giftId), upgradeLevel: Math.max(0, Math.min(2, Number(g.upgradeLevel) || 0)) }));
    };

    return {
      allyUnits: pick.a.rawUnits.map(toAllyUnit),
      enemyUnits: pick.b.rawUnits.map(toEnemyUnit),
      allyMaxActive: typeof pick.a.rawConfig?.enemyMaxActive === 'number' ? pick.a.rawConfig.enemyMaxActive : 0,
      enemyMaxActive: typeof pick.b.rawConfig?.enemyMaxActive === 'number' ? pick.b.rawConfig.enemyMaxActive : 0,
      allyGifts: extractPresetGifts(pick.a.rawConfig),
      enemyGifts: extractPresetGifts(pick.b.rawConfig),
      allyPreset: pick.a.name,
      enemyPreset: pick.b.name,
      allyPower: pick.pA,
      enemyPower: pick.pB
    };
  }

  function drawRandomSinnerPair() {
    const { list: allList, buckets } = getEligibleIdentities();
    if (!allList.length) {
      showToast((state.identities || []).length ? '请至少勾选 1 名人格' : '人格目录尚未就绪', true);
      return null;
    }

    const maxAvail = draft.settings.allowDuplicateSinners ? 12 : buckets.size;
    const lo = Math.min(draft.settings.minCount, maxAvail);
    const hi = Math.min(Math.max(lo, draft.settings.maxCount), maxAvail);

    const useTol = draft.settings.mode === 'custom';
    const tol = draft.settings.tolerance;
    const useRange = hasPowerRange();

    const evalPair = (bM, rM) => {
      const pB = bM.reduce((a, m) => a + getIdPower(m.id), 0);
      const pR = rM.reduce((a, m) => a + getIdPower(m.id), 0);
      const diff = Math.abs(pB - pR);
      const rangeErr = useRange ? (powerRangeDist(pB) + powerRangeDist(pR)) : 0;
      const diffErr = useTol ? Math.max(0, diff - tol) : 0;
      return { bM, rM, pB, pR, diff, rangeErr, diffErr };
    };

    const isBetter = (a, b) => {
      if (!b) return true;
      if (a.rangeErr < b.rangeErr - 1e-6) return true;
      if (a.rangeErr > b.rangeErr + 1e-6) return false;
      if (!useTol) return false;
      if (a.diffErr < b.diffErr - 1e-6) return true;
      if (a.diffErr > b.diffErr + 1e-6) return false;
      return a.diff < b.diff - 1e-6;
    };

    const samplePair = () => {
      const nB = randInt(lo, hi);
      const nR = draft.settings.equalCount ? nB : randInt(lo, hi);
      const bM = sampleSide(nB, allList, buckets, null);
      const avoid = new Set(bM.map(m => m.id));
      const rM = sampleSide(nR, allList, buckets, avoid);
      return evalPair(bM, rM);
    };

    let chosen;
    if (!useTol && !useRange) {
      chosen = samplePair();
    } else {
      const valid = [];
      let best = null;
      const maxSamples = useRange ? 260 : 140;
      for (let i = 0; i < maxSamples; i++) {
        const cand = samplePair();
        if (isBetter(cand, best)) best = cand;
        if (cand.rangeErr <= 1e-6 && cand.diffErr <= 1e-6) {
          valid.push(cand);
          if (valid.length >= 24) break;
        }
      }
      if (valid.length) {
        chosen = valid[Math.floor(Math.random() * valid.length)];
      } else {
        chosen = best;
        for (let step = 0; step < 80 && (chosen.rangeErr > 1e-6 || chosen.diffErr > 1e-6); step++) {
          const bDist = useRange ? powerRangeDist(chosen.pB) : 0;
          const rDist = useRange ? powerRangeDist(chosen.pR) : 0;
          let isBlue;
          if (bDist > 1e-6 && rDist <= 1e-6) isBlue = true;
          else if (rDist > 1e-6 && bDist <= 1e-6) isBlue = false;
          else isBlue = Math.random() < 0.5;

          const side = isBlue ? chosen.bM : chosen.rM;
          const idx = Math.floor(Math.random() * side.length);
          const cur = side[idx];
          const curP = getIdPower(cur.id);
          const usedSinners = draft.settings.allowDuplicateSinners
            ? null
            : new Set(side.map(m => m.characterId));
          const usedIds = new Set(side.map(m => m.id));

          let bestAlt = null;
          let bestNext = null;
          const tries = Math.min(allList.length, 48);
          for (let t = 0; t < tries; t++) {
            const alt = tries === allList.length
              ? allList[t]
              : allList[Math.floor(Math.random() * allList.length)];
            if (alt.id === cur.id) continue;
            if (usedSinners && alt.characterId !== cur.characterId && usedSinners.has(alt.characterId)) continue;
            if (draft.settings.allowDuplicateSinners && allList.length > side.length && usedIds.has(alt.id)) continue;

            const delta = getIdPower(alt.id) - curP;
            const nextPB = isBlue ? chosen.pB + delta : chosen.pB;
            const nextPR = isBlue ? chosen.pR : chosen.pR + delta;
            const nextDiff = Math.abs(nextPB - nextPR);
            const nextRangeErr = useRange ? (powerRangeDist(nextPB) + powerRangeDist(nextPR)) : 0;
            const nextDiffErr = useTol ? Math.max(0, nextDiff - tol) : 0;
            const nextScore = { pB: nextPB, pR: nextPR, diff: nextDiff, rangeErr: nextRangeErr, diffErr: nextDiffErr };
            if (isBetter(nextScore, bestNext || chosen)) {
              bestAlt = alt;
              bestNext = nextScore;
            }
          }
          if (bestAlt && bestNext) {
            side[idx] = bestAlt;
            chosen.pB = bestNext.pB;
            chosen.pR = bestNext.pR;
            chosen.diff = bestNext.diff;
            chosen.rangeErr = bestNext.rangeErr;
            chosen.diffErr = bestNext.diffErr;
          }
        }
      }
    }

    return {
      allyUnits: chosen.bM.map(m => toAllyUnit(makeRandomUnit(m.id))),
      enemyUnits: chosen.rM.map(m => toEnemyUnit(makeRandomUnit(m.id))),
      allyMaxActive: 0,
      enemyMaxActive: 0,
      allyPreset: '',
      enemyPreset: '',
      allyPower: Math.round(chosen.pB * 10) / 10,
      enemyPower: Math.round(chosen.pR * 10) / 10,
      rangeFallback: useRange && chosen.rangeErr > 1e-6
    };
  }

  /* ---- Optical Rolling Draw Animation inside Native VS Wings ---- */
  function buildPreviewSteps(side, count, finalUnits, finalPreset, finalMaxActive, finalGifts) {
    const steps = [];
    const toUnit = side === 'ally' ? toAllyUnit : toEnemyUnit;
    if (draft.settings.pool === 'presets') {
      const allEligible = getEligiblePresets();
      const ranged = hasPowerRange()
        ? allEligible.filter(e => powerRangeDist(getPresetPower(e.name)) <= 1e-6)
        : allEligible;
      const eligible = ranged.length >= 2 ? ranged : allEligible;
      let prev = '';
      for (let i = 0; i < count - 1; i++) {
        const cands = eligible.filter(e => e.name !== prev && (i < count - 2 || e.name !== finalPreset));
        const p = cands[Math.floor(Math.random() * cands.length)] || eligible[0];
        steps.push({
          units: p.rawUnits.map(toUnit),
          preset: p.name,
          maxActive: typeof p.rawConfig?.enemyMaxActive === 'number' ? p.rawConfig.enemyMaxActive : 0
        });
        prev = p.name;
      }
    } else {
      const { list: allList, buckets } = getEligibleIdentities();
      const maxAvail = draft.settings.allowDuplicateSinners ? 12 : Math.max(1, buckets.size);
      const lo = Math.min(draft.settings.minCount, maxAvail);
      const hi = Math.min(Math.max(lo, draft.settings.maxCount), maxAvail);
      for (let i = 0; i < count - 1; i++) {
        const cnt = randInt(lo, hi);
        const ms = sampleSide(cnt, allList, buckets, null);
        steps.push({ units: ms.map(m => toUnit(makeRandomUnit(m.id))), preset: '', maxActive: 0 });
      }
    }
    steps.push({ units: finalUnits, preset: finalPreset, maxActive: finalMaxActive, gifts: finalGifts });
    return steps;
  }

  function animateWingRoll(side, steps, durationMs, onDone) {
    const wing = document.querySelector(`#tab-vs .vs-wing.${side}`);
    const grid = document.getElementById(side === 'ally' ? 'vsAllyGrid' : 'vsEnemyGrid');
    const totalSteps = Math.max(1, steps.length - 1);
    const easeOut = (x) => 1 - Math.pow(1 - x, 2.8);
    const settleFrac = 0.95;

    if (wing) {
      wing.classList.remove('draft-locked', 'blur-mid');
      wing.classList.add('draft-rolling', 'blur-fast');
    }

    let t0 = null;
    let lastIdx = -1;

    function patchVsGridInPlace(units) {
      if (!grid || !units || !units.length) return false;
      const cards = grid.querySelectorAll('.vs-unit-card');
      if (cards.length !== units.length) return false;
      grid.classList.toggle('dense', units.length > 6);
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        const card = cards[i];
        const meta = typeof getIdentityMeta === 'function' ? getIdentityMeta(u.personalityId) : { title: '#' + u.personalityId };
        const img = card.querySelector('img');
        const nextSrc = typeof artUrl === 'function' ? artUrl(u.personalityId, 'card') : `/api/art/personality/${u.personalityId}?mode=card`;
        if (img && img.getAttribute('src') !== nextSrc) img.src = nextSrc;
        const nameEl = card.querySelector('.vs-unit-name');
        if (nameEl) nameEl.textContent = meta.title || '';
      }
      return true;
    }

    function applyStep(step, isFinal) {
      if (side === 'ally') {
        state.config.allies = step.units;
        state.config.allyMaxActive = step.maxActive;
        if (isFinal && Array.isArray(step.gifts)) state.config.allyEgoGifts = step.gifts;
      } else {
        state.config.enemies = step.units;
        state.config.enemyMaxActive = step.maxActive;
        if (isFinal && Array.isArray(step.gifts)) state.config.enemyEgoGifts = step.gifts;
      }
      setActivePresetName(side, step.preset);
      if (!isFinal && patchVsGridInPlace(step.units)) return;
      renderVsSideGrid(side);
      if (isFinal && Array.isArray(step.gifts) && typeof window.__mvEgoGiftRender === 'function') {
        window.__mvEgoGiftRender();
      }
    }

    function frame(now) {
      if (t0 === null) t0 = now;
      const elapsed = now - t0;

      if (elapsed < durationMs) {
        const pos = (elapsed / durationMs) * totalSteps;
        const idx = Math.min(totalSteps - 1, Math.floor(pos));
        const frac = pos - Math.floor(pos);
        if (idx !== lastIdx) {
          lastIdx = idx;
          applyStep(steps[idx], false);
          playTick();
        }
        if (grid) {
          const offsetPx = ((0.5 - frac) * 24).toFixed(1);
          grid.style.transform = `translate3d(0, ${offsetPx}px, 0)`;
        }
        requestAnimationFrame(frame);
      } else {
        if (grid) grid.style.transform = '';
        applyStep(steps[totalSteps], true);
        if (wing) {
          wing.classList.remove('draft-rolling', 'blur-fast', 'blur-mid');
          void wing.offsetWidth;
          wing.classList.add('draft-locked');
          setTimeout(() => wing.classList.remove('draft-locked'), 850);
        }
        playLockDing(side === 'enemy');
        if (onDone) onDone();
      }
    }

    requestAnimationFrame(frame);
  }

  async function runDrawOnVs() {
    if (!state.config || draft.rolling) return;
    await loadSettings();
    if (draft.settings.pool === 'presets') await loadAllPresets();
    const res = draft.settings.pool === 'presets' ? drawPresetPair() : drawRandomSinnerPair();
    if (!res) return;

    draft.rolling = true;
    const emblem = document.querySelector('#tab-vs .vs-emblem');
    const drawBtn = document.querySelector('#tab-vs button[onclick*="__mvDraftRunOnVs"]');
    if (emblem) emblem.classList.add('draft-overdrive');
    if (drawBtn) drawBtn.disabled = true;

    const blueDurMs = 1350;
    const redDurMs = 2150;
    const allySteps = buildPreviewSteps('ally', Math.round(blueDurMs / 95), res.allyUnits, res.allyPreset, res.allyMaxActive, res.allyGifts);
    const enemySteps = buildPreviewSteps('enemy', Math.round(redDurMs / 95), res.enemyUnits, res.enemyPreset, res.enemyMaxActive, res.enemyGifts);

    animateWingRoll('ally', allySteps, blueDurMs, null);
    animateWingRoll('enemy', enemySteps, redDurMs, () => {
      draft.rolling = false;
      if (emblem) emblem.classList.remove('draft-overdrive');
      if (drawBtn) drawBtn.disabled = false;
      markDirty(true);
      const ab = document.getElementById('allyCountBadge');
      const eb = document.getElementById('rosterCountBadge');
      if (ab) ab.textContent = state.config.allies.length;
      if (eb) eb.textContent = state.config.enemies.length;
      if (typeof renderGameStatusUi === 'function') renderGameStatusUi();

      const label = res.allyPreset && res.enemyPreset
        ? `${res.allyPreset} vs ${res.enemyPreset} · 战力 ${fmtP(res.allyPower)} / ${fmtP(res.enemyPower)}`
        : res.rangeFallback
          ? `战力范围无法完全满足，已取最接近阵容 · 战力 ${fmtP(res.allyPower)} / ${fmtP(res.enemyPower)}`
          : `已随机抽取 · 战力 ${fmtP(res.allyPower)} / ${fmtP(res.enemyPower)}`;
      showToast(label, !!res.rangeFallback);
    });
  }

  /* ---- Native Draft Settings Tab (#tab-draft) ---- */
  function renderDraftTab() {
    const pane = document.getElementById('tab-draft');
    if (!pane) return;
    const s = draft.settings;

    pane.innerHTML = `
      <div class="draft-layout">
        <div class="glass-panel">
          <div class="rule-card-title"><span class="accent-bar"></span>抽取规则</div>
          <div class="tiles-stack">
            <div class="setting-tile row-mode">
              <div class="tile-label">抽取池</div>
              <div class="seg-group draft-seg-inline">
                <button type="button" class="seg-btn${s.pool === 'all_sinners' ? ' active' : ''}" data-opt="pool" data-val="all_sinners">全罪人</button>
                <button type="button" class="seg-btn${s.pool === 'presets' ? ' active' : ''}" data-opt="pool" data-val="presets">预设池</button>
              </div>
            </div>

            <div class="setting-tile row-mode">
              <div class="tile-label">匹配方式</div>
              <div class="seg-group draft-seg-inline">
                <button type="button" class="seg-btn${s.mode === 'custom' ? ' active' : ''}" data-opt="mode" data-val="custom">战力匹配</button>
                <button type="button" class="seg-btn${s.mode === 'random' ? ' active' : ''}" data-opt="mode" data-val="random">完全随机</button>
              </div>
            </div>

            <div class="setting-tile row-mode">
              <div class="tile-label">战力差上限</div>
              <div class="stepper">
                <button type="button" class="step-btn" data-step="tolerance" data-d="-1">−</button>
                <input type="text" inputmode="decimal" class="step-input" value="${s.tolerance}" data-num="tolerance" />
                <button type="button" class="step-btn" data-step="tolerance" data-d="1">+</button>
              </div>
            </div>

            <div class="setting-tile row-mode">
              <div class="tile-label" title="限制蓝红双方各自总战力的下限与上限，留空表示不限">战力范围</div>
              <div class="draft-range-inputs">
                <input type="text" inputmode="decimal" class="draft-power-input draft-range-input${s.minPower !== null ? ' custom' : ''}" value="${s.minPower !== null ? fmtP(s.minPower) : ''}" placeholder="不限" title="最低战力（留空不限）" data-range="minPower" />
                <span class="draft-range-sep">–</span>
                <input type="text" inputmode="decimal" class="draft-power-input draft-range-input${s.maxPower !== null ? ' custom' : ''}" value="${s.maxPower !== null ? fmtP(s.maxPower) : ''}" placeholder="不限" title="最高战力（留空不限）" data-range="maxPower" />
              </div>
            </div>

            <div class="setting-tile row-mode">
              <div class="tile-label">最少人数</div>
              <div class="stepper">
                <button type="button" class="step-btn" data-step="minCount" data-d="-1">−</button>
                <input type="text" inputmode="numeric" class="step-input" value="${s.minCount}" data-num="minCount" />
                <button type="button" class="step-btn" data-step="minCount" data-d="1">+</button>
              </div>
            </div>

            <div class="setting-tile row-mode">
              <div class="tile-label">最多人数</div>
              <div class="stepper">
                <button type="button" class="step-btn" data-step="maxCount" data-d="-1">−</button>
                <input type="text" inputmode="numeric" class="step-input" value="${s.maxCount}" data-num="maxCount" />
                <button type="button" class="step-btn" data-step="maxCount" data-d="1">+</button>
              </div>
            </div>

            <div class="setting-tile row-mode">
              <div class="tile-label">双方同人数</div>
              <label class="switch">
                <input type="checkbox" ${s.equalCount ? 'checked' : ''} data-chk="equalCount" />
                <span class="switch-track"></span>
              </label>
            </div>

            <div class="setting-tile row-mode">
              <div class="tile-label">允许同队罪人重复</div>
              <label class="switch">
                <input type="checkbox" ${s.allowDuplicateSinners ? 'checked' : ''} data-chk="allowDuplicateSinners" />
                <span class="switch-track"></span>
              </label>
            </div>

            <div class="setting-tile row-mode">
              <div class="tile-label">包含MOD人格</div>
              <label class="switch">
                <input type="checkbox" ${s.includeMod ? 'checked' : ''} data-chk="includeMod" />
                <span class="switch-track"></span>
              </label>
            </div>
          </div>
        </div>

        <div class="glass-panel">
          <div class="rule-card-title"><span class="accent-bar violet"></span>战力设置</div>
          <div class="tiles-stack">
            <div class="draft-panel-bar">
              <div class="seg-group">
                <button type="button" class="seg-btn${draft.editorTab === 'presets' ? ' active' : ''}" data-etab="presets">预设战力</button>
                <button type="button" class="seg-btn${draft.editorTab === 'identities' ? ' active' : ''}" data-etab="identities">人格战力</button>
              </div>
              <input type="text" class="text-input" id="draftSearchInput" placeholder="搜索..." value="${escH(draft.searchQuery)}" />
              <button type="button" class="btn btn-ghost" style="padding:6px 11px;font-size:12px" id="draftPoolAll">全选</button>
              <button type="button" class="btn btn-ghost" style="padding:6px 11px;font-size:12px" id="draftPoolNone">全不选</button>
            </div>
            <div id="draftRightContent"></div>
          </div>
        </div>
      </div>`;

    renderRightContent();
  }

  function renderRightContent() {
    const host = document.getElementById('draftRightContent');
    if (!host) return;
    const q = draft.searchQuery.trim().toLowerCase();

    if (draft.editorTab === 'presets') {
      const names = (state.presets || []).filter(n => !q || n.toLowerCase().includes(q));
      if (!names.length) {
        host.innerHTML = `<div style="color:var(--ink-muted);font-size:13px;padding:12px 2px">暂无预设</div>`;
        return;
      }
      host.innerHTML = `<div class="draft-preset-grid">${names.map(name => {
        const inc = isPresetInPool(name);
        const entry = draft.presetCache.get(name);
        const defP = defaultPresetPower(entry);
        const hasOv = hasPresetOverride(name);
        const valStr = hasOv ? String(draft.settings.presetWeights[name]) : '';
        const avs = (entry?.rawUnits || []).slice(0, 5).map(u =>
          `<img class="draft-mini-av" src="/api/art/personality/${u.personalityId}?mode=info" loading="lazy" decoding="async" alt="" onerror="handleArtError(this,${u.personalityId},'info')" />`
        ).join('');
        return `
          <div class="draft-row${inc ? '' : ' excluded'}">
            <input type="checkbox" ${inc ? 'checked' : ''} data-pchk="${escH(name)}" />
            <div class="draft-row-name" title="${escH(name)}">${escH(name)}</div>
            <div class="draft-mini-avs">${avs}</div>
            <div class="draft-num-wrap">
              <input type="text" inputmode="decimal"
                class="draft-power-input${hasOv ? ' custom' : ''}"
                value="${escH(valStr)}"
                placeholder="${fmtP(defP)}"
                title="默认战力 ${fmtP(defP)}"
                data-pw="${escH(name)}" />
              ${hasOv ? `<button type="button" class="draft-clr-btn" data-pclr="${escH(name)}" title="恢复默认">×</button>` : ''}
            </div>
          </div>`;
      }).join('')}</div>`;
      return;
    }

    const chips = SINNERS_LIST.map(sn =>
      `<button type="button" class="filter-pill${draft.sinnerFilter === sn.id ? ' active' : ''}" data-sinner="${sn.id}">${escH(sn.name)}</button>`
    ).join('');

    const list = (state.identities || []).filter(m => {
      if (!draft.settings.includeMod && isModId(m.id)) return false;
      if (draft.sinnerFilter > 0 && m.characterId !== draft.sinnerFilter) return false;
      if (q && !(m.display || '').toLowerCase().includes(q)) return false;
      return true;
    });

    host.innerHTML = `
      <div class="chip-row" style="margin-bottom:10px">${chips}</div>
      <div class="draft-id-grid">
        ${list.map(m => {
          const inc = isIdentityInPool(m.id);
          const defP = defaultIdPower(m);
          const hasOv = hasIdOverride(m.id);
          const valStr = hasOv ? String(draft.settings.identityWeights[String(m.id)]) : '';
          return `
            <div class="draft-row${inc ? '' : ' excluded'}">
              <input type="checkbox" ${inc ? 'checked' : ''} data-idchk="${m.id}" />
              <img class="draft-thumb" src="/api/art/personality/${m.id}?mode=info" loading="lazy" decoding="async" alt="" onerror="handleArtError(this,${m.id},'info')" />
              <div class="draft-row-name" title="${escH(m.display)}">${escH(m.title)}</div>
              <div class="draft-num-wrap">
                <input type="text" inputmode="decimal"
                  class="draft-power-input${hasOv ? ' custom' : ''}"
                  value="${escH(valStr)}"
                  placeholder="${defP}"
                  title="默认战力 ${defP}"
                  data-idw="${m.id}" />
                ${hasOv ? `<button type="button" class="draft-clr-btn" data-idclr="${m.id}" title="恢复默认">×</button>` : ''}
              </div>
            </div>`;
        }).join('')}
      </div>`;
  }

  /* ---- Delegated Events on #tab-draft ---- */
  function bindPaneEvents() {
    const pane = document.getElementById('tab-draft');
    if (!pane || pane.dataset.draftBound) return;
    pane.dataset.draftBound = '1';

    pane.addEventListener('click', (e) => {
      const optBtn = e.target.closest('[data-opt]');
      if (optBtn) {
        draft.settings[optBtn.dataset.opt] = optBtn.dataset.val;
        persistSettings();
        renderDraftTab();
        return;
      }
      const stepBtn = e.target.closest('[data-step]');
      if (stepBtn) {
        const k = stepBtn.dataset.step;
        const d = Number(stepBtn.dataset.d);
        if (k === 'tolerance') draft.settings.tolerance = clampN(draft.settings.tolerance + d, 0, 100, 2);
        else if (k === 'minCount') {
          draft.settings.minCount = Math.round(clampN(draft.settings.minCount + d, 1, 12, 5));
          if (draft.settings.maxCount < draft.settings.minCount) draft.settings.maxCount = draft.settings.minCount;
        } else if (k === 'maxCount') {
          draft.settings.maxCount = Math.round(clampN(draft.settings.maxCount + d, 1, 12, 7));
          if (draft.settings.minCount > draft.settings.maxCount) draft.settings.minCount = draft.settings.maxCount;
        }
        persistSettings();
        renderDraftTab();
        return;
      }
      const etab = e.target.closest('[data-etab]');
      if (etab) {
        draft.editorTab = etab.dataset.etab;
        draft.searchQuery = '';
        renderDraftTab();
        return;
      }
      const sinBtn = e.target.closest('[data-sinner]');
      if (sinBtn) {
        draft.sinnerFilter = Number(sinBtn.dataset.sinner);
        renderRightContent();
        return;
      }
      if (e.target.id === 'draftPoolAll' || e.target.id === 'draftPoolNone') {
        const chk = e.target.id === 'draftPoolAll';
        const q = draft.searchQuery.trim().toLowerCase();
        if (draft.editorTab === 'presets') {
          (state.presets || [])
            .filter(n => !q || n.toLowerCase().includes(q))
            .forEach(n => { draft.settings.presetPool[n] = chk; });
        } else {
          (state.identities || [])
            .filter(m => {
              if (!draft.settings.includeMod && isModId(m.id)) return false;
              if (draft.sinnerFilter > 0 && m.characterId !== draft.sinnerFilter) return false;
              if (q && !(m.display || '').toLowerCase().includes(q)) return false;
              return true;
            })
            .forEach(m => { draft.settings.identityPool[String(m.id)] = chk; });
        }
        persistSettings();
        renderRightContent();
        return;
      }
      const pclr = e.target.closest('[data-pclr]');
      if (pclr) {
        delete draft.settings.presetWeights[pclr.dataset.pclr];
        persistSettings();
        renderRightContent();
        return;
      }
      const idclr = e.target.closest('[data-idclr]');
      if (idclr) {
        delete draft.settings.identityWeights[idclr.dataset.idclr];
        persistSettings();
        renderRightContent();
      }
    });

    pane.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.chk) {
        draft.settings[t.dataset.chk] = t.checked;
        persistSettings();
        renderRightContent();
        return;
      }
      if (t.dataset.range) {
        const k = t.dataset.range;
        draft.settings[k] = parseOptPower(t.value);
        if (draft.settings.minPower !== null && draft.settings.maxPower !== null && draft.settings.maxPower < draft.settings.minPower) {
          if (k === 'minPower') draft.settings.maxPower = draft.settings.minPower;
          else draft.settings.minPower = draft.settings.maxPower;
        }
        persistSettings();
        renderDraftTab();
        return;
      }
      if (t.dataset.num) {
        const k = t.dataset.num;
        if (k === 'tolerance') draft.settings.tolerance = clampN(t.value, 0, 100, 2);
        else if (k === 'minCount') {
          draft.settings.minCount = Math.round(clampN(t.value, 1, 12, 5));
          if (draft.settings.maxCount < draft.settings.minCount) draft.settings.maxCount = draft.settings.minCount;
        } else if (k === 'maxCount') {
          draft.settings.maxCount = Math.round(clampN(t.value, 1, 12, 7));
          if (draft.settings.minCount > draft.settings.maxCount) draft.settings.minCount = draft.settings.maxCount;
        }
        persistSettings();
        renderDraftTab();
        return;
      }
      if (t.dataset.pchk) {
        draft.settings.presetPool[t.dataset.pchk] = t.checked;
        persistSettings();
        const row = t.closest('.draft-row');
        if (row) row.classList.toggle('excluded', !t.checked);
        return;
      }
      if (t.dataset.idchk) {
        draft.settings.identityPool[String(t.dataset.idchk)] = t.checked;
        persistSettings();
        const row = t.closest('.draft-row');
        if (row) row.classList.toggle('excluded', !t.checked);
        return;
      }
      if (t.dataset.pw) {
        const name = t.dataset.pw;
        const v = String(t.value ?? '').trim();
        let hasOv = false;
        if (v === '') delete draft.settings.presetWeights[name];
        else if (Number.isFinite(Number(v)) && Number(v) >= 0) {
          draft.settings.presetWeights[name] = Math.round(Number(v) * 10) / 10;
          t.value = String(draft.settings.presetWeights[name]);
          hasOv = true;
        }
        persistSettings();
        t.classList.toggle('custom', hasOv);
        const wrap = t.closest('.draft-num-wrap');
        if (wrap) {
          let clr = wrap.querySelector('.draft-clr-btn');
          if (hasOv && !clr) {
            clr = document.createElement('button');
            clr.type = 'button'; clr.className = 'draft-clr-btn'; clr.dataset.pclr = name; clr.title = '恢复默认'; clr.textContent = '×';
            wrap.appendChild(clr);
          } else if (!hasOv && clr) clr.remove();
        }
        return;
      }
      if (t.dataset.idw) {
        const id = t.dataset.idw;
        const v = String(t.value ?? '').trim();
        let hasOv = false;
        if (v === '') delete draft.settings.identityWeights[id];
        else if (Number.isFinite(Number(v)) && Number(v) >= 0) {
          draft.settings.identityWeights[id] = Math.round(Number(v) * 10) / 10;
          t.value = String(draft.settings.identityWeights[id]);
          hasOv = true;
        }
        persistSettings();
        t.classList.toggle('custom', hasOv);
        const wrap = t.closest('.draft-num-wrap');
        if (wrap) {
          let clr = wrap.querySelector('.draft-clr-btn');
          if (hasOv && !clr) {
            clr = document.createElement('button');
            clr.type = 'button'; clr.className = 'draft-clr-btn'; clr.dataset.idclr = id; clr.title = '恢复默认'; clr.textContent = '×';
            wrap.appendChild(clr);
          } else if (!hasOv && clr) clr.remove();
        }
      }
    });

    let draftSearchTimer = null;
    pane.addEventListener('input', (e) => {
      if (e.target.id === 'draftSearchInput') {
        draft.searchQuery = e.target.value;
        clearTimeout(draftSearchTimer);
        draftSearchTimer = setTimeout(renderRightContent, 110);
      }
    });
  }

  /* ---- Public Hooks ---- */
  window.__mvDraftRunOnVs = runDrawOnVs;
  window.__mvDraftInvalidatePreset = function (name) {
    if (name) draft.presetCache.delete(name);
    else draft.presetCache.clear();
  };
  window.__mvDraftOnTabShow = async function () {
    bindPaneEvents();
    await loadSettings();
    await loadAllPresets(true);
    renderDraftTab();
  };
  window.__mvDraftOnDataReady = async function () {
    await loadSettings();
    if (state.currentTab === 'draft') {
      bindPaneEvents();
      await loadAllPresets();
      renderDraftTab();
    }
  };
})();
