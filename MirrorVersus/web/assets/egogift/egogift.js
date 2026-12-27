(() => {
  'use strict';

  const KEYWORD_LABELS = {
    ALL: '全部',
    Combustion: '烧伤',
    Laceration: '流血',
    Vibration: '震颤',
    Burst: '破裂',
    Sinking: '沉沦',
    Breath: '呼吸',
    Charge: '充能',
    Slash: '斩击',
    Penetrate: '突刺',
    Hit: '打击',
    NONE: '通用'
  };

  function normalizeKeyword(raw) {
    if (!raw) return 'NONE';
    const s = String(raw).trim();
    if (!s || s.toUpperCase() === 'NONE') return 'NONE';
    if (s === 'Bleed' || s.toUpperCase() === 'BLEED' || s.toUpperCase() === 'LACERATION') return 'Laceration';
    return s;
  }

  const ATTR_LABELS = {
    CRIMSON: '暴怒',
    SCARLET: '色欲',
    AMBER: '怠惰',
    SHAMROCK: '暴食',
    AZURE: '忧郁',
    INDIGO: '傲慢',
    VIOLET: '嫉妒',
    NONE: '无属性'
  };

  const TIER_ROMAN = { 1: 'Ⅰ', 2: 'Ⅱ', 3: 'Ⅲ', 4: 'Ⅳ', 5: 'EX' };

  const DESC_TAG_MAP = {
    Combustion: '烧伤',
    Laceration: '流血',
    Bleed: '流血',
    Vibration: '震颤',
    Burst: '破裂',
    Sinking: '沉沦',
    Breath: '呼吸法',
    Charge: '充能',
    AttackUp: '攻击等级提升',
    AttackDown: '攻击等级降低',
    DefenseUp: '防御等级提升',
    DefenseDown: '防御等级降低',
    AttackDmgUp: '伤害强化',
    Vulnerable: '易损',
    Protection: '守护',
    Binding: '束缚',
    Agility: '迅捷',
    Paralysis: '麻痹',
    Enhancement: '强壮',
    Reduction: '虚弱',
    PlusCoinValueUp: '加算硬币威力提升',
    MinusCoinValueUp: '减算硬币威力提升',
    SlashResultUp: '斩击威力提升',
    PenetrateResultUp: '突刺威力提升',
    HitResultUp: '打击威力提升',
    SlashDamageUp: '斩击伤害强化',
    PenetrateDamageUp: '突刺伤害强化',
    HitDamageUp: '打击伤害强化',
    TakeHpHealIncrease: '体力恢复量提升',
    HpHeal: '体力恢复',
    MpHeal: '理智值恢复'
  };

  const ZOOM_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';

  const ui = {
    gifts: [],
    giftMap: new Map(),
    loaded: false,
    loading: false,
    revision: 0,
    loadError: '',
    side: 'ally', // 'ally' | 'enemy'
    keyword: 'ALL',
    tier: 0, // 0 = all, 1..5
    sort: (function () {
      try {
        const s = localStorage.getItem('mv_egogift_sort');
        return (s === 'tier' || s === 'oldest' || s === 'newest') ? s : 'newest';
      } catch (e) { return 'newest'; }
    })(),
    search: '',
    visibleLimit: 60,
    modalGiftId: 0,
    modalLevel: 0
  };

  function getConfig() {
    return (typeof state !== 'undefined' && state && state.config) ? state.config : null;
  }

  function ensureGiftArrays() {
    const cfg = getConfig();
    if (!cfg) return null;
    if (!Array.isArray(cfg.allyEgoGifts)) cfg.allyEgoGifts = [];
    if (!Array.isArray(cfg.enemyEgoGifts)) cfg.enemyEgoGifts = [];
    if (typeof cfg.allyEgoGiftsEnabled !== 'boolean') cfg.allyEgoGiftsEnabled = true;
    if (typeof cfg.enemyEgoGiftsEnabled !== 'boolean') cfg.enemyEgoGiftsEnabled = true;
    return cfg;
  }

  function isSideGiftsEnabled(side) {
    const cfg = ensureGiftArrays();
    if (!cfg) return true;
    return side === 'enemy' ? cfg.enemyEgoGiftsEnabled !== false : cfg.allyEgoGiftsEnabled !== false;
  }

  function setSideGiftsEnabled(side, enabled) {
    const cfg = ensureGiftArrays();
    if (!cfg) return;
    if (side === 'enemy') cfg.enemyEgoGiftsEnabled = !!enabled;
    else cfg.allyEgoGiftsEnabled = !!enabled;
    notifyDirty();
    renderAllGiftUi();
  }

  function getSideList(side) {
    const cfg = ensureGiftArrays();
    if (!cfg) return [];
    return side === 'enemy' ? cfg.enemyEgoGifts : cfg.allyEgoGifts;
  }

  function findEntry(side, giftId) {
    return getSideList(side).find(x => x && x.giftId === giftId) || null;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function giftArtUrl(id) {
    return '/api/art/gift/' + id;
  }

  function classifyBuffTone(label) {
    const t = String(label || '');
    if (/烧伤|流血|震颤|破裂|沉沦|黑炎|余烬|钉|易损|脆弱|虚弱|麻痹|束缚|降低|减少|减弱|受损|失血|出血|恐慌|眩晕|眩惑|迟缓|混乱|诅咒|毒/.test(t)) return 'neg';
    if (/迅捷|强壮|守护|呼吸|充能|护盾|屏障|提升|强化|恢复|增益|免疫|挑衅|暴击伤害|忍耐|再生/.test(t)) return 'pos';
    if (/火傷|出血|振動|破裂|沈潜|黒炎|釘|脆弱|麻痺|束縛|減少|低下|混乱|呪い|毒|화상|출혈|진동|파열|침잠|흑염|못|취약|마비|속박|감소|위력 감소|혼란|저주/i.test(t)) return 'neg';
    if (/クイック|保護|呼吸|充電|バリア|増加|威力増加|回復|免疫|挑発|再生|신속|보호|호흡|충전|보호막|증가|회복|면역|도발|재생/i.test(t)) return 'pos';
    if (/\b(burn|bleed|tremor|rupture|sinking|dark flame|nails|fragile|paraly[sz]|bind|down|penalty|debuff|curse|panic|stagger|laceration|combustion|vibration|burst|binding|vulnerable|reduction)\b/i.test(t)) return 'neg';
    if (/\b(haste|poise|charge|protection|shield|barrier|power up|damage up|level up|heal|regen|aggro|taunt|immune|agility|enhancement|breath|up)\b/i.test(t)) return 'pos';
    return 'neutral';
  }

  function formatGiftDesc(raw) {
    if (!raw) return '暂无效果描述';
    const isChineseDesc = /[\u4e00-\u9fff]/.test(raw) && !/[\u3040-\u30ff\uac00-\ud7a3]/.test(raw);
    let s = escapeHtml(raw);
    // Highlight upgrade tags: <style="upgradeHighlight">...</style>
    s = s.replace(/&lt;style=&quot;[^&]*&quot;&gt;([\s\S]*?)&lt;\/style&gt;/gi, '<span class="egogift-hl-up">$1</span>');
    // Clean any remaining rich-text tags like <color=...> or <b>
    s = s.replace(/&lt;\/?(?:color|size|sprite|b|i|u)(?:=[^&]*)?&gt;/gi, '');
    // Highlight localized [Buff] and remaining ASCII [Keyword] tokens with semantic colors;
    // only translate ASCII keyword IDs into Chinese when the description itself is Chinese.
    s = s.replace(/\[([^\[\]\n]{1,36})\]/g, (_, inner) => {
      const label = isChineseDesc ? (DESC_TAG_MAP[inner] || KEYWORD_LABELS[inner] || inner) : inner;
      const tone = classifyBuffTone(label);
      return '<span class="egogift-hl-kw tone-' + tone + '">[' + label + ']</span>';
    });
    return s;
  }

  function updateNavBadge() {
    const cfg = ensureGiftArrays();
    const badge = document.getElementById('egogiftCountBadge');
    if (!badge || !cfg) return;
    const total = (cfg.allyEgoGiftsEnabled !== false ? cfg.allyEgoGifts.length : 0)
      + (cfg.enemyEgoGiftsEnabled !== false ? cfg.enemyEgoGifts.length : 0);
    badge.textContent = String(total);
  }

  function notifyDirty() {
    updateNavBadge();
    if (typeof markDirty === 'function') markDirty(true);
  }

  let catalogRetryTimer = null;

  async function ensureCatalogLoaded(force) {
    if ((ui.loaded && !force) || ui.loading) return;
    if (catalogRetryTimer) {
      clearTimeout(catalogRetryTimer);
      catalogRetryTimer = null;
    }
    ui.loading = true;
    ui.loadError = '';
    renderCatalogGrid();
    try {
      const res = await fetch('/api/egogifts');
      if (!res.ok) {
        throw new Error('HTTP ' + res.status);
      }
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.gifts)) {
        if (data.gifts.length > 0) {
          ui.gifts = data.gifts;
          ui.giftMap.clear();
          for (const g of ui.gifts) {
            g.keyword = normalizeKeyword(g.keyword);
            ui.giftMap.set(g.id, g);
          }
          ui.loaded = true;
          ui.revision = typeof data.revision === 'number' ? data.revision : ui.revision;
          ui.loadError = '';
        } else {
          // Game StaticDataManager is still initializing; keep retrying until ready
          ui.loaded = false;
          ui.loadError = '';
          catalogRetryTimer = setTimeout(() => {
            catalogRetryTimer = null;
            if (!ui.loaded) ensureCatalogLoaded(true);
          }, 2000);
        }
      } else {
        throw new Error('接口返回异常');
      }
    } catch (err) {
      console.error('[EgoGift] load failed:', err);
      ui.loadError = (err && err.message === 'HTTP 404')
        ? '未检测到新版插件接口 (404)，请确认已更新 DLL 并重启游戏'
        : ('加载失败：' + (err && err.message ? err.message : '网络错误'));
    } finally {
      ui.loading = false;
      renderAllGiftUi();
    }
  }

  function toggleGift(side, giftId) {
    const list = getSideList(side);
    const idx = list.findIndex(x => x && x.giftId === giftId);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push({ giftId, upgradeLevel: 0 });
    }
    notifyDirty();
    renderAllGiftUi();
    if (ui.modalGiftId === giftId) renderModal();
  }

  function setGiftUpgrade(side, giftId, level) {
    const entry = findEntry(side, giftId);
    if (!entry) return;
    const g = ui.giftMap.get(giftId);
    const maxUp = g ? Math.max(0, Math.min(2, g.maxUpgrade || 0)) : 2;
    entry.upgradeLevel = Math.max(0, Math.min(maxUp, level | 0));
    notifyDirty();
    renderEquippedPanel();
    if (ui.modalGiftId === giftId) {
      ui.modalLevel = entry.upgradeLevel;
      renderModal();
    }
  }

  function clearSideGifts(side) {
    const cfg = ensureGiftArrays();
    if (!cfg) return;
    if (side === 'enemy') cfg.enemyEgoGifts = [];
    else cfg.allyEgoGifts = [];
    notifyDirty();
    renderAllGiftUi();
  }

  function swapSideGifts() {
    const cfg = ensureGiftArrays();
    if (!cfg) return;
    const tmp = cfg.allyEgoGifts;
    cfg.allyEgoGifts = cfg.enemyEgoGifts;
    cfg.enemyEgoGifts = tmp;
    const tmpOn = cfg.allyEgoGiftsEnabled !== false;
    cfg.allyEgoGiftsEnabled = cfg.enemyEgoGiftsEnabled !== false;
    cfg.enemyEgoGiftsEnabled = tmpOn;
    notifyDirty();
    renderAllGiftUi();
    if (typeof showToast === 'function') showToast('已互换蓝方与红方饰品');
  }

  function openDetailModal(giftId, preferredSide) {
    const g = ui.giftMap.get(giftId);
    if (!g) return;
    ui.modalGiftId = giftId;
    const pref = preferredSide === 'enemy' ? 'enemy' : (preferredSide === 'ally' ? 'ally' : ui.side);
    const eq = findEntry(pref, giftId) || findEntry(pref === 'ally' ? 'enemy' : 'ally', giftId);
    ui.modalLevel = eq ? Math.min(eq.upgradeLevel || 0, g.maxUpgrade || 0) : 0;
    renderModal();
    const bd = document.getElementById('egogiftModalBackdrop');
    if (bd) bd.classList.add('open');
  }

  function closeDetailModal() {
    ui.modalGiftId = 0;
    const bd = document.getElementById('egogiftModalBackdrop');
    if (bd) bd.classList.remove('open');
  }

  window.__mvGiftArtError = (img, id) => {
    if (!img) return;
    const retries = parseInt(img.dataset.retries || '0', 10);
    if (retries < 3) {
      img.dataset.retries = String(retries + 1);
      setTimeout(() => {
        if (!img.isConnected) return;
        img.src = giftArtUrl(id) + '?t=' + Date.now();
      }, 1200 * (retries + 1));
      return;
    }
    img.style.display = 'none';
    const fb = img.nextElementSibling;
    if (fb) fb.style.display = 'block';
  };

  function renderIconHtml(gift) {
    const tier = gift.tier || 1;
    const roman = TIER_ROMAN[tier] || 'Ⅰ';
    const fallbackChar = escapeHtml((gift.name || '?').slice(0, 1));
    return (
      '<div class="egogift-icon-wrap tier-' + tier + '">' +
        '<img src="' + giftArtUrl(gift.id) + '" alt="" loading="lazy" ' +
          'onerror="window.__mvGiftArtError(this,' + Number(gift.id) + ')" />' +
        '<span class="egogift-icon-fallback" style="display:none;">' + fallbackChar + '</span>' +
        '<span class="egogift-tier-tag tier-' + tier + '">' + roman + '</span>' +
      '</div>'
    );
  }

  function getLevelData(gift, lv) {
    if (!gift || !Array.isArray(gift.levels) || gift.levels.length === 0) {
      return { level: 0, name: gift ? gift.name : '', desc: '' };
    }
    return gift.levels.find(x => x.level === lv) || gift.levels[0];
  }

  function renderEquippedPanel() {
    const cfg = ensureGiftArrays();
    const listEl = document.getElementById('egogiftEquippedList');
    const allyCnt = document.getElementById('egogiftAllyCount');
    const enemyCnt = document.getElementById('egogiftEnemyCount');
    if (!cfg || !listEl) return;

    if (allyCnt) allyCnt.textContent = String(cfg.allyEgoGifts.length);
    if (enemyCnt) enemyCnt.textContent = String(cfg.enemyEgoGifts.length);

    document.querySelectorAll('.egogift-side-tab').forEach(btn => {
      const s = btn.dataset.side === 'enemy' ? 'enemy' : 'ally';
      btn.classList.toggle('active', s === ui.side);
      btn.classList.toggle('is-off', !isSideGiftsEnabled(s));
    });

    const sideOn = isSideGiftsEnabled(ui.side);
    const enRow = document.getElementById('egogiftEnableRow');
    const enLbl = document.getElementById('egogiftEnableLabel');
    const enChk = document.getElementById('egogiftSideEnabledToggle');
    if (enRow) {
      enRow.classList.toggle('enemy', ui.side === 'enemy');
      enRow.classList.toggle('is-off', !sideOn);
    }
    if (enLbl) enLbl.textContent = ui.side === 'enemy' ? '应用红方饰品' : '应用蓝方饰品';
    if (enChk) enChk.checked = sideOn;
    listEl.classList.toggle('is-disabled', !sideOn);

    const catPanel = document.getElementById('egogiftCatalogPanel');
    if (catPanel) catPanel.classList.toggle('enemy-mode', ui.side === 'enemy');

    const entries = getSideList(ui.side);
    if (entries.length === 0) {
      listEl.innerHTML = '<div class="egogift-empty">暂无已选饰品</div>';
      return;
    }

    const html = entries.map(entry => {
      const g = ui.giftMap.get(entry.giftId) || {
        id: entry.giftId,
        name: '饰品 #' + entry.giftId,
        tier: 1,
        maxUpgrade: 0,
        levels: []
      };
      const lv = Math.min(entry.upgradeLevel || 0, g.maxUpgrade || 0);
      const lvInfo = getLevelData(g, lv);
      const displayName = lvInfo.name || g.name;

      let upHtml = '';
      if (g.maxUpgrade > 0) {
        const labels = ['0', '+', '++'];
        upHtml = '<div class="egogift-up-seg">' +
          [0, 1, 2].filter(l => l <= g.maxUpgrade).map(l =>
            '<button type="button" class="egogift-up-btn' + (lv === l ? ' active' : '') + '" ' +
              'data-eg-up="' + g.id + '" data-lv="' + l + '">' + labels[l] + '</button>'
          ).join('') +
        '</div>';
      } else {
        upHtml = '<span class="egogift-kw-pill">' + escapeHtml(KEYWORD_LABELS[g.keyword] || '通用') + '</span>';
      }

      return (
        '<div class="egogift-eq-item ' + ui.side + '">' +
          renderIconHtml(g) +
          '<div class="egogift-eq-info">' +
            '<div class="egogift-name-row">' +
              '<span class="egogift-name-text" title="' + escapeHtml(displayName) + '">' + escapeHtml(displayName) + '</span>' +
              '<button type="button" class="egogift-zoom-btn" data-eg-zoom="' + g.id + '" title="查看效果">' + ZOOM_SVG + '</button>' +
            '</div>' +
            '<div class="egogift-eq-controls">' +
              upHtml +
              '<span class="egogift-kw-pill">#' + g.id + '</span>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="egogift-rm-btn" data-eg-rm="' + g.id + '" title="移除">×</button>' +
        '</div>'
      );
    }).join('');

    listEl.innerHTML = html;
  }

  function renderCatalogGrid() {
    const gridEl = document.getElementById('egogiftGrid');
    const countEl = document.getElementById('egogiftMatchCount');
    if (!gridEl) return;

    if (!ui.loaded) {
      if (ui.loadError) {
        gridEl.innerHTML =
          '<div class="egogift-empty" style="grid-column:1/-1;">' +
            '<div style="margin-bottom:8px;">' + escapeHtml(ui.loadError) + '</div>' +
            '<button type="button" class="egogift-mini-btn" id="egogiftRetryBtn">重新加载</button>' +
          '</div>';
        if (countEl) countEl.textContent = '0';
      } else {
        gridEl.innerHTML =
          '<div class="egogift-empty" style="grid-column:1/-1;">' +
            '<div style="margin-bottom:8px;">正在等待游戏加载镜牢饰品库...</div>' +
            '<button type="button" class="egogift-mini-btn" id="egogiftRetryBtn">立即重试</button>' +
          '</div>';
        if (countEl) countEl.textContent = '...';
      }
      return;
    }

    const q = ui.search.trim().toLowerCase();
    const filtered = ui.gifts.filter(g => {
      if (ui.tier > 0 && g.tier !== ui.tier) return false;
      if (ui.keyword !== 'ALL') {
        const kw = normalizeKeyword(g.keyword);
        if (ui.keyword === 'NONE') {
          if (kw !== 'NONE' && KEYWORD_LABELS[kw]) return false;
        } else if (kw !== ui.keyword) {
          return false;
        }
      }
      if (q) {
        const nameHit = (g.name || '').toLowerCase().includes(q);
        const idHit = String(g.id).includes(q);
        if (!nameHit && !idHit) return false;
      }
      return true;
    });

    if (ui.sort === 'newest' || ui.sort === 'oldest') {
      const asc = ui.sort === 'oldest';
      filtered.sort((a, b) => {
        const oa = typeof a.order === 'number' ? a.order : 0;
        const ob = typeof b.order === 'number' ? b.order : 0;
        if (oa !== ob) return asc ? (oa - ob) : (ob - oa);
        return asc ? (a.id - b.id) : (b.id - a.id);
      });
    } else {
      filtered.sort((a, b) => (a.tier - b.tier) || (a.id - b.id));
    }

    if (countEl) countEl.textContent = filtered.length + ' / ' + ui.gifts.length;

    if (filtered.length === 0) {
      gridEl.innerHTML = '<div class="egogift-empty" style="grid-column:1/-1;">无匹配饰品</div>';
      return;
    }

    const allySet = new Set(getSideList('ally').map(x => x.giftId));
    const enemySet = new Set(getSideList('enemy').map(x => x.giftId));
    const shown = filtered.slice(0, ui.visibleLimit);

    let html = shown.map(g => {
      const hasAlly = allySet.has(g.id);
      const hasEnemy = enemySet.has(g.id);
      const isCurrentSelected = ui.side === 'ally' ? hasAlly : hasEnemy;
      const cls = 'egogift-card' + (isCurrentSelected ? (' selected-' + ui.side) : '');
      const kwText = KEYWORD_LABELS[g.keyword] || '通用';

      let dotsHtml = '';
      if (hasAlly || hasEnemy) {
        dotsHtml = '<span class="egogift-side-dots">' +
          (hasAlly ? '<span class="egogift-side-dot ally">蓝</span>' : '') +
          (hasEnemy ? '<span class="egogift-side-dot enemy">红</span>' : '') +
        '</span>';
      }

      return (
        '<div class="' + cls + '" data-eg-toggle="' + g.id + '">' +
          renderIconHtml(g) +
          '<div class="egogift-card-body">' +
            '<div class="egogift-name-row">' +
              '<span class="egogift-name-text" title="' + escapeHtml(g.name) + '">' + escapeHtml(g.name) + '</span>' +
              '<button type="button" class="egogift-zoom-btn" data-eg-zoom="' + g.id + '" title="查看效果">' + ZOOM_SVG + '</button>' +
            '</div>' +
            '<div class="egogift-card-meta">' +
              '<span class="egogift-kw-pill">' + escapeHtml(kwText) + '</span>' +
              dotsHtml +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    if (filtered.length > shown.length) {
      html += '<div style="grid-column:1/-1;text-align:center;padding:8px 0;">' +
        '<button type="button" class="egogift-mini-btn" id="egogiftMoreBtn">加载更多（已显示 ' + shown.length + ' / ' + filtered.length + '）</button>' +
      '</div>';
    }

    gridEl.innerHTML = html;
  }

  function renderModal() {
    const g = ui.giftMap.get(ui.modalGiftId);
    if (!g) return;

    const lv = Math.min(ui.modalLevel || 0, g.maxUpgrade || 0);
    const lvInfo = getLevelData(g, lv);

    const iconEl = document.getElementById('egogiftModalIcon');
    const titleEl = document.getElementById('egogiftModalTitle');
    const tagsEl = document.getElementById('egogiftModalTags');
    const lvEl = document.getElementById('egogiftModalLevels');
    const bodyEl = document.getElementById('egogiftModalBody');
    const footEl = document.getElementById('egogiftModalFoot');

    if (iconEl) {
      iconEl.innerHTML = '<img src="' + giftArtUrl(g.id) + '" alt="" onerror="this.style.display=\'none\';" />';
    }
    if (titleEl) {
      titleEl.textContent = lvInfo.name || g.name;
    }
    if (tagsEl) {
      const tierStr = '阶位 ' + (TIER_ROMAN[g.tier] || 'Ⅰ');
      const kwStr = KEYWORD_LABELS[g.keyword] || '通用';
      const attrStr = ATTR_LABELS[g.attribute] || '';
      tagsEl.innerHTML =
        '<span class="egogift-kw-pill">' + escapeHtml(tierStr) + '</span>' +
        '<span class="egogift-kw-pill">' + escapeHtml(kwStr) + '</span>' +
        (attrStr && attrStr !== '无属性' ? '<span class="egogift-kw-pill">' + escapeHtml(attrStr) + '</span>' : '') +
        '<span class="egogift-kw-pill">#' + g.id + '</span>';
    }
    if (lvEl) {
      if (g.maxUpgrade > 0) {
        const labels = ['原版', '+', '++'];
        lvEl.style.display = 'flex';
        lvEl.innerHTML = [0, 1, 2].filter(l => l <= g.maxUpgrade).map(l =>
          '<button type="button" class="egogift-chip' + (lv === l ? ' active' : '') + '" data-modal-lv="' + l + '">' + labels[l] + '</button>'
        ).join('');
      } else {
        lvEl.style.display = 'none';
        lvEl.innerHTML = '';
      }
    }
    if (bodyEl) {
      bodyEl.innerHTML = formatGiftDesc(lvInfo.desc);
    }
    if (footEl) {
      const hasAlly = !!findEntry('ally', g.id);
      const hasEnemy = !!findEntry('enemy', g.id);
      footEl.innerHTML =
        '<button type="button" class="egogift-action-btn ally' + (hasAlly ? ' on' : '') + '" data-modal-side="ally">' +
          (hasAlly ? '已装备蓝方' : '装备给蓝方') +
        '</button>' +
        '<button type="button" class="egogift-action-btn enemy' + (hasEnemy ? ' on' : '') + '" data-modal-side="enemy">' +
          (hasEnemy ? '已装备红方' : '装备给红方') +
        '</button>';
    }
  }

  function renderVsSideGifts(side) {
    const el = document.getElementById(side === 'enemy' ? 'vsEnemyGifts' : 'vsAllyGifts');
    if (!el) return;
    const cfg = ensureGiftArrays();
    const list = cfg ? getSideList(side) : [];
    const enabled = isSideGiftsEnabled(side);
    if (!enabled || !list.length) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }

    const iconsHtml = list.map(entry => {
      const id = Number(entry.giftId) || 0;
      const g = ui.giftMap.get(id);
      const tier = g?.tier || 1;
      const rawLv = Math.max(0, Math.min(2, entry.upgradeLevel || 0));
      const lv = g ? Math.min(rawLv, Math.max(0, g.maxUpgrade || 0)) : rawLv;
      const lvInfo = g ? getLevelData(g, lv) : null;
      const name = (lvInfo && lvInfo.name) || (g && g.name) || ('饰品 #' + id);
      const upTag = lv > 0 ? (lv >= 2 ? '++' : '+') : '';
      const tip = upTag ? (name + ' (' + upTag + ')') : name;
      const fallbackChar = escapeHtml((name || '?').slice(0, 1));
      return (
        '<button type="button" class="vs-gift-item tier-' + tier + '" ' +
          'onclick="window.__mvEgoGiftOpenDetail(' + id + ',\'' + side + '\')" title="' + escapeHtml(tip) + '">' +
          '<img src="' + giftArtUrl(id) + '" alt="" loading="lazy" ' +
            'onerror="window.__mvGiftArtError(this,' + id + ')" />' +
          '<span class="egogift-icon-fallback" style="display:none;">' + fallbackChar + '</span>' +
          (upTag ? '<span class="vs-gift-up">' + upTag + '</span>' : '') +
        '</button>'
      );
    }).join('');

    el.style.display = '';
    el.innerHTML =
      '<button type="button" class="vs-gift-head ' + side + '" ' +
        'onclick="window.__mvEgoGiftOpenSide(\'' + side + '\')" title="配置饰品">' +
        '饰品 <span class="vs-gift-cnt">' + list.length + '</span>' +
      '</button>' +
      '<div class="vs-gift-icons">' + iconsHtml + '</div>';
  }

  function renderAllGiftUi() {
    updateNavBadge();
    renderEquippedPanel();
    renderCatalogGrid();
    renderVsSideGifts('ally');
    renderVsSideGifts('enemy');
  }

  function buildShell() {
    const pane = document.getElementById('tab-egogift');
    if (!pane || pane.dataset.built === '1') return;
    pane.dataset.built = '1';

    const kwOrder = ['ALL', 'Combustion', 'Laceration', 'Vibration', 'Burst', 'Sinking', 'Breath', 'Charge', 'Slash', 'Penetrate', 'Hit', 'NONE'];
    const tierOrder = [
      { v: 0, t: '全阶' },
      { v: 1, t: 'Ⅰ' },
      { v: 2, t: 'Ⅱ' },
      { v: 3, t: 'Ⅲ' },
      { v: 4, t: 'Ⅳ' },
      { v: 5, t: 'EX' }
    ];

    pane.innerHTML =
      '<div class="egogift-layout">' +
        '<section class="glass-card egogift-side-panel">' +
          '<div class="egogift-side-tabs">' +
            '<button type="button" class="egogift-side-tab ally active" data-side="ally">蓝方饰品 <span class="egogift-side-count" id="egogiftAllyCount">0</span></button>' +
            '<button type="button" class="egogift-side-tab enemy" data-side="enemy">红方饰品 <span class="egogift-side-count" id="egogiftEnemyCount">0</span></button>' +
          '</div>' +
          '<div class="egogift-enable-row" id="egogiftEnableRow">' +
            '<span class="egogift-enable-label" id="egogiftEnableLabel">应用蓝方饰品</span>' +
            '<label class="switch">' +
              '<input type="checkbox" id="egogiftSideEnabledToggle" checked />' +
              '<span class="switch-track"></span>' +
            '</label>' +
          '</div>' +
          '<div class="egogift-side-actions">' +
            '<button type="button" class="egogift-mini-btn" id="egogiftSwapBtn">红蓝互换</button>' +
            '<button type="button" class="egogift-mini-btn danger" id="egogiftClearBtn">清空当前方</button>' +
          '</div>' +
          '<div class="egogift-equipped-list" id="egogiftEquippedList"></div>' +
        '</section>' +

        '<section class="glass-card egogift-catalog-panel" id="egogiftCatalogPanel">' +
          '<div class="egogift-toolbar">' +
            '<div class="egogift-toolbar-top">' +
              '<input type="search" class="egogift-search" id="egogiftSearchInput" placeholder="搜索饰品名称或 ID..." autocomplete="off" />' +
              '<div class="egogift-sort-seg" id="egogiftSortSeg">' +
                '<button type="button" class="egogift-sort-btn' + (ui.sort !== 'tier' ? ' active' : '') + '" data-eg-sort="time" title="按上线先后排序（再次点击切换新旧）">' + (ui.sort === 'oldest' ? '最早 ↑' : '最新 ↓') + '</button>' +
                '<button type="button" class="egogift-sort-btn' + (ui.sort === 'tier' ? ' active' : '') + '" data-eg-sort="tier">阶位</button>' +
              '</div>' +
              '<span class="egogift-count-label" id="egogiftMatchCount">0 / 0</span>' +
            '</div>' +
            '<div class="egogift-filter-row" id="egogiftKwRow">' +
              kwOrder.map(k =>
                '<button type="button" class="egogift-chip' + (k === 'ALL' ? ' active' : '') + '" data-kw="' + k + '">' + KEYWORD_LABELS[k] + '</button>'
              ).join('') +
              '<span class="egogift-chip-sep"></span>' +
              tierOrder.map(t =>
                '<button type="button" class="egogift-chip' + (t.v === 0 ? ' active' : '') + '" data-tier="' + t.v + '">' + t.t + '</button>'
              ).join('') +
            '</div>' +
          '</div>' +
          '<div class="egogift-grid" id="egogiftGrid"></div>' +
        '</section>' +
      '</div>';

    // Create Detail Modal once in document.body
    if (!document.getElementById('egogiftModalBackdrop')) {
      const modalWrap = document.createElement('div');
      modalWrap.id = 'egogiftModalBackdrop';
      modalWrap.className = 'egogift-modal-backdrop';
      modalWrap.innerHTML =
        '<div class="egogift-modal" role="dialog" aria-modal="true">' +
          '<div class="egogift-modal-head">' +
            '<div class="egogift-modal-icon" id="egogiftModalIcon"></div>' +
            '<div class="egogift-modal-title-wrap">' +
              '<div class="egogift-modal-title" id="egogiftModalTitle"></div>' +
              '<div class="egogift-modal-tags" id="egogiftModalTags"></div>' +
            '</div>' +
            '<button type="button" class="egogift-modal-close" id="egogiftModalClose">×</button>' +
          '</div>' +
          '<div class="egogift-modal-levels" id="egogiftModalLevels"></div>' +
          '<div class="egogift-modal-body" id="egogiftModalBody"></div>' +
          '<div class="egogift-modal-foot" id="egogiftModalFoot"></div>' +
        '</div>';
      document.body.appendChild(modalWrap);

      modalWrap.addEventListener('click', e => {
        if (e.target === modalWrap) { closeDetailModal(); return; }
        const lvBtn = e.target.closest('[data-modal-lv]');
        if (lvBtn) {
          ui.modalLevel = Number(lvBtn.dataset.modalLv) || 0;
          renderModal();
          return;
        }
        const sideBtn = e.target.closest('[data-modal-side]');
        if (sideBtn && ui.modalGiftId > 0) {
          toggleGift(sideBtn.dataset.modalSide, ui.modalGiftId);
        }
      });

      const closeBtn = document.getElementById('egogiftModalClose');
      if (closeBtn) closeBtn.addEventListener('click', closeDetailModal);
    }

    // Event delegation inside pane
    pane.addEventListener('click', e => {
      const zoomBtn = e.target.closest('[data-eg-zoom]');
      if (zoomBtn) {
        e.stopPropagation();
        openDetailModal(Number(zoomBtn.dataset.egZoom));
        return;
      }
      const upBtn = e.target.closest('[data-eg-up]');
      if (upBtn) {
        e.stopPropagation();
        setGiftUpgrade(ui.side, Number(upBtn.dataset.egUp), Number(upBtn.dataset.lv));
        return;
      }
      const rmBtn = e.target.closest('[data-eg-rm]');
      if (rmBtn) {
        e.stopPropagation();
        toggleGift(ui.side, Number(rmBtn.dataset.egRm));
        return;
      }
      const sideTab = e.target.closest('.egogift-side-tab');
      if (sideTab) {
        ui.side = sideTab.dataset.side === 'enemy' ? 'enemy' : 'ally';
        renderAllGiftUi();
        return;
      }
      const kwBtn = e.target.closest('[data-kw]');
      if (kwBtn) {
        ui.keyword = kwBtn.dataset.kw || 'ALL';
        ui.visibleLimit = 60;
        pane.querySelectorAll('[data-kw]').forEach(b => b.classList.toggle('active', b === kwBtn));
        renderCatalogGrid();
        return;
      }
      const tierBtn = e.target.closest('[data-tier]');
      if (tierBtn) {
        ui.tier = Number(tierBtn.dataset.tier) || 0;
        ui.visibleLimit = 60;
        pane.querySelectorAll('[data-tier]').forEach(b => b.classList.toggle('active', b === tierBtn));
        renderCatalogGrid();
        return;
      }
      const sortBtn = e.target.closest('[data-eg-sort]');
      if (sortBtn) {
        const mode = sortBtn.dataset.egSort;
        if (mode === 'time') {
          ui.sort = ui.sort === 'newest' ? 'oldest' : 'newest';
        } else {
          ui.sort = 'tier';
        }
        try { localStorage.setItem('mv_egogift_sort', ui.sort); } catch (err) {}
        ui.visibleLimit = 60;
        const timeBtn = pane.querySelector('[data-eg-sort="time"]');
        const tBtn = pane.querySelector('[data-eg-sort="tier"]');
        if (timeBtn) {
          timeBtn.classList.toggle('active', ui.sort !== 'tier');
          timeBtn.textContent = ui.sort === 'oldest' ? '最早 ↑' : '最新 ↓';
        }
        if (tBtn) tBtn.classList.toggle('active', ui.sort === 'tier');
        renderCatalogGrid();
        return;
      }
      if (e.target.closest('#egogiftRetryBtn')) {
        ensureCatalogLoaded(true);
        return;
      }
      if (e.target.closest('#egogiftMoreBtn')) {
        ui.visibleLimit += 60;
        renderCatalogGrid();
        return;
      }
      const card = e.target.closest('[data-eg-toggle]');
      if (card) {
        toggleGift(ui.side, Number(card.dataset.egToggle));
      }
    });

    const gridEl = document.getElementById('egogiftGrid');
    if (gridEl) {
      gridEl.addEventListener('scroll', () => {
        if (gridEl.scrollTop + gridEl.clientHeight >= gridEl.scrollHeight - 160) {
          const moreBtn = document.getElementById('egogiftMoreBtn');
          if (moreBtn) {
            ui.visibleLimit += 60;
            renderCatalogGrid();
          }
        }
      });
    }

    const searchInput = document.getElementById('egogiftSearchInput');
    if (searchInput) {
      let egoSearchTimer = null;
      searchInput.addEventListener('input', () => {
        ui.search = searchInput.value || '';
        ui.visibleLimit = 60;
        clearTimeout(egoSearchTimer);
        egoSearchTimer = setTimeout(renderCatalogGrid, 110);
      });
    }

    const swapBtn = document.getElementById('egogiftSwapBtn');
    if (swapBtn) swapBtn.addEventListener('click', swapSideGifts);

    const clearBtn = document.getElementById('egogiftClearBtn');
    if (clearBtn) clearBtn.addEventListener('click', () => clearSideGifts(ui.side));

    const enToggle = document.getElementById('egogiftSideEnabledToggle');
    if (enToggle) enToggle.addEventListener('change', () => setSideGiftsEnabled(ui.side, enToggle.checked));

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && ui.modalGiftId > 0) closeDetailModal();
    });
  }

  window.__mvEgoGiftSyncRevision = rev => {
    if (typeof rev === 'number' && rev > ui.revision && !ui.loading) {
      ensureCatalogLoaded(true);
    }
  };

  window.__mvEgoGiftOnTabShow = () => {
    buildShell();
    renderAllGiftUi();
    ensureCatalogLoaded();
  };

  window.__mvEgoGiftRender = () => {
    updateNavBadge();
    renderVsSideGifts('ally');
    renderVsSideGifts('enemy');
    const pane = document.getElementById('tab-egogift');
    if (pane && pane.classList.contains('active')) {
      buildShell();
      renderAllGiftUi();
    }
  };

  window.__mvEgoGiftRenderVsSide = side => {
    renderVsSideGifts(side === 'enemy' ? 'enemy' : 'ally');
  };

  window.__mvEgoGiftOpenSide = side => {
    ui.side = side === 'enemy' ? 'enemy' : 'ally';
    if (typeof switchTab === 'function') switchTab('egogift');
  };

  window.__mvEgoGiftOpenDetail = (giftId, side) => {
    buildShell();
    openDetailModal(Number(giftId), side);
  };

  // Preload catalog immediately on page init (just like /api/catalog) so tab switch is instant
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { buildShell(); updateNavBadge(); ensureCatalogLoaded(false); });
  } else {
    buildShell();
    updateNavBadge();
    ensureCatalogLoaded(false);
  }
})();
