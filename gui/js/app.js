/* ============================================================
   Focus Quest — App: UI rendering, interactions, pomodoro
   ============================================================ */
(function () {
  const S = window.Store;
  const $  = (s, r) => (r||document).querySelector(s);
  const $$ = (s, r) => Array.from((r||document).querySelectorAll(s));
  const esc = (s) => String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const reduced = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  const A = (cfg) => { if (window.anime && !reduced) return anime(cfg); if (cfg.complete) cfg.complete(); };

  let currentPage = 'dashboard';
  let pomodoro = null; // active timer object

  const DIFFICULTIES = [
    { id:'rapid',     label:'Rapid',     time:'< 15 min',  xp:10,  coins:5  },
    { id:'normal',    label:'Normal',    time:'15–60 min', xp:30,  coins:12 },
    { id:'challenge', label:'Provocare', time:'1–3 ore',   xp:60,  coins:22 },
    { id:'epic',      label:'Epic',      time:'3+ ore',    xp:120, coins:45 }
  ];
  function detectDiff(xp) {
    if (!xp || xp <= 15) return 'rapid';
    if (xp <= 45)        return 'normal';
    if (xp <= 85)        return 'challenge';
    return 'epic';
  }
  function timeSince(ts) {
    const m = Math.floor((Date.now() - ts) / 60000);
    if (m < 1) return 'acum';
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60), rm = m % 60;
    return rm ? `${h}h ${rm}m` : `${h}h`;
  }
  function timeUntil(ts) {
    const m = Math.max(0, Math.floor((ts - Date.now()) / 60000));
    if (m < 1) return 'curând';
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60), rm = m % 60;
    return rm ? `${h}h ${rm}m` : `${h}h`;
  }

  // Notification timers for interval quests
  const _notifTimers = {};
  function scheduleNotif(q) {
    if (!q.notifyInterval || !q.done || !q.completedAt) return;
    clearTimeout(_notifTimers[q.id]);
    const nextMs = q.completedAt + (q.intervalHours || 2) * 3600000;
    const delay = nextMs - Date.now();
    if (delay <= 0) return;
    const midnight = new Date(); midnight.setHours(23, 59, 0, 0);
    if (nextMs > midnight.getTime()) return;
    _notifTimers[q.id] = setTimeout(() => {
      if (Notification.permission === 'granted') {
        new Notification('Focus Quest', { body: `E timpul: ${q.name}` });
      }
      delete _notifTimers[q.id];
    }, delay);
  }

  // ====================== ENERGY THEME ======================
  function applyEnergyTheme(level) {
    if (level) document.body.dataset.energy = level;
    else delete document.body.dataset.energy;
  }

  // ====================== AVATAR ======================
  const AVATAR_EMOJIS = { warrior:'⚔️', mage:'🧙', rogue:'🗡️', ranger:'🏹', paladin:'🛡️', necro:'💀', druid:'🌿', bard:'🎸' };

  function updateAvatarDisplay() {
    const p = S.state.profile;
    const el = $('#hero-avatar');
    if (!el) return;
    if (p.avatarCustom) {
      el.innerHTML = `<img src="${p.avatarCustom}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
    } else if (p.avatar && AVATAR_EMOJIS[p.avatar]) {
      el.textContent = AVATAR_EMOJIS[p.avatar];
    } else {
      el.textContent = (p.name||'P').slice(0,1).toUpperCase();
    }
  }

  // ====================== ACCENT ======================
  function applyAccent(hex) {
    const root = document.documentElement.style;
    root.setProperty('--accent', hex);
    root.setProperty('--accent-dim', shade(hex, -18));
    root.setProperty('--accent-soft', hexA(hex, .12));
    root.setProperty('--accent-border', hexA(hex, .30));
  }
  function hexA(hex, a) { const n=parseInt(hex.slice(1),16); return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`; }
  function shade(hex, p) {
    let n=parseInt(hex.slice(1),16), r=(n>>16)&255, g=(n>>8)&255, b=n&255;
    r=Math.max(0,Math.min(255,r+p)); g=Math.max(0,Math.min(255,g+p)); b=Math.max(0,Math.min(255,b+p));
    return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
  }

  // ====================== TOAST ======================
  function toast(msg, kind) {
    kind = kind || 'ok';
    const ic = kind==='ok'?'check':kind==='warn'?'bell':'x';
    const wrap = $('#toast-wrap');
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = icon(ic) + '<span>' + esc(msg) + '</span>';
    wrap.appendChild(el);
    A({ targets: el, translateY:[20,0], opacity:[0,1], scale:[.9,1], duration:360, easing:'spring(1,80,12,0)' });
    setTimeout(() => {
      A({ targets: el, translateY:[0,12], opacity:[1,0], duration:240, easing:'easeInCubic', complete:()=>el.remove() });
    }, 2600);
  }

  // ====================== PARTICLES ======================
  function burst(x, y, set) {
    if (reduced || !window.anime) return;
    const texts = set || ['+XP','★','◆','✦'];
    const N = 14, parts = [];
    const col = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#22c55e';
    for (let i=0;i<N;i++){
      const d=document.createElement('div');
      d.textContent = texts[i%texts.length];
      d.style.cssText=`position:fixed;left:${x}px;top:${y}px;font-family:'Fira Code';font-weight:700;font-size:${11+Math.random()*7}px;color:${col};pointer-events:none;z-index:9999;transform:translate(-50%,-50%);opacity:0`;
      document.body.appendChild(d); parts.push(d);
    }
    anime({ targets:parts,
      translateX:(_,i)=>{const a=(i/N)*6.28+(Math.random()-.5);return Math.cos(a)*(55+Math.random()*75);},
      translateY:(_,i)=>{const a=(i/N)*6.28+(Math.random()-.5);return Math.sin(a)*(55+Math.random()*55)-25;},
      scale:[{value:1.25,duration:110},{value:0.1,easing:'easeInQuad'}],
      opacity:[{value:1,duration:80},{value:0,easing:'easeInQuad'}],
      rotate:()=>(Math.random()-.5)*70, duration:()=>700+Math.random()*300,
      delay:anime.stagger(22,{from:'center'}), easing:'easeOutExpo',
      complete:()=>parts.forEach(p=>p.remove()) });
  }

  function showXpFloat(amount, ev, type) {
    if (reduced) return;
    const el = document.createElement('div');
    el.className = 'xp-float' + (type ? ' ' + type : '');
    el.textContent = type === 'coins' ? `+${amount} 🪙` : `+${amount} XP`;
    const x = ev ? ev.clientX : window.innerWidth / 2;
    const y = ev ? ev.clientY - 10 : window.innerHeight / 2;
    el.style.cssText += `left:${x - 28}px;top:${y}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }

  function animCount(el, from, to, dur, fmt) {
    if (!el) return; fmt = fmt || (v=>Math.round(v));
    const o={v:from};
    A({ targets:o, v:to, duration:dur||600, easing:'easeOutQuart',
      update:()=>{el.textContent=fmt(o.v);},
      complete:()=>{el.textContent=fmt(to);} });
  }

  // ====================== NOTIFY ======================
  function notify(title, body) {
    if (!S.state.settings.notifications) return;
    if (window.pywebview && window.pywebview.api) {
      window.pywebview.api.notify(title, body);
    }
  }

  // ====================== LEVEL UP ======================
  function showLevelUp(level) {
    const rank = S.rankFor(level);
    $('#lu-num').textContent = level;
    $('#lu-rank').textContent = rank.name;
    $('#lu-rank').style.color = rank.color;
    $('#lu-reward').textContent = '+1 Skill Point câștigat';
    const ov = $('#levelup'); ov.classList.add('show');
    Sound.levelup();
    notify('Level Up! ⚡', `Ai atins nivelul ${level} — ${rank.name}. +1 Skill Point!`);
    burst(window.innerWidth/2, window.innerHeight/2, ['★','LEVEL','UP','◆','✦','+SP']);
    A({ targets:'#lu-num', scale:[.4,1.12,1], opacity:[0,1], duration:700, easing:'spring(1,60,9,0)' });
    A({ targets:['.lu-burst','.lu-rank','.lu-reward'], opacity:[0,1], translateY:[14,0], delay:anime.stagger(90,{start:150}), duration:400 });
    setTimeout(()=>{
      A({ targets:'.lu-card', opacity:[1,0], scale:[1,.92], duration:300, easing:'easeInCubic', complete:()=>{ ov.classList.remove('show'); $('.lu-card').style.opacity=''; } });
    }, 2600);
    ov.onclick = () => { ov.classList.remove('show'); };
  }

  // ====================== MODAL ======================
  function openModal(title, bodyHTML, onConfirm, confirmLabel) {
    $('#modal-title').textContent = title;
    $('#modal-body').innerHTML = bodyHTML;
    $('#modal-confirm').innerHTML = icon('check') + (confirmLabel || 'Salvează');
    const bg = $('#modal-bg'); bg.classList.add('show');
    A({ targets:'#modal-bg .modal', scale:[.94,1], opacity:[0,1], translateY:[10,0], duration:280, easing:'spring(1,82,12,0)' });
    $('#modal-confirm').onclick = () => { if (onConfirm() !== false) closeModal(); };
    setTimeout(()=>{ const f=$('#modal-body input,#modal-body textarea'); if(f) f.focus(); }, 100);
  }
  function closeModal() { $('#modal-bg').classList.remove('show'); }

  // ====================== SIDEBAR / HERO ======================
  function renderHero() {
    const st = S.state.stats, p = S.state.profile;
    const rank = S.rankFor(st.level);
    const need = S.xpToNext(st.level);
    updateAvatarDisplay();
    $('#hero-name').textContent = p.name || 'Player';
    $('#hero-rank').innerHTML = icon('crown') + `Nivel ${st.level} · ${rank.name}`;
    $('#hero-rank').style.color = rank.color;
    $('#hero-xp-cur').textContent = st.xp;
    $('#hero-xp-max').textContent = need;
    const xpPct = Math.min(100, st.xp/need*100);
    $('#hero-xp-bar').style.width = xpPct + '%';
    const ring = $('#hero-avatar-ring');
    if (ring) ring.style.setProperty('--xp-pct', xpPct.toFixed(1));
    $('#hero-hp-val').textContent = st.hp;
    $('#hero-hp-bar').style.width = st.hp + '%';
    $('#chip-coin').textContent = st.coins;
    $('#chip-streak').textContent = st.streak;
    $('#chip-sp').textContent = st.skillPoints;
    // nav badges
    const active = S.state.quests.filter(q=>!q.done).length;
    $('#badge-quests').textContent = active;
    $('#badge-skills').textContent = st.skillPoints || '';
    $('#badge-skills').style.display = st.skillPoints ? '' : 'none';
  }

  // ====================== DASHBOARD ======================
  function renderDashboard() {
    const st = S.state.stats;
    const hour = new Date().getHours();
    const greet = hour<5?'Noapte bună':hour<12?'Bună dimineața':hour<18?'Salut':'Bună seara';
    const active = S.state.quests.filter(q=>!q.done);
    const top = [...active].sort(byPriority).slice(0,4);
    const todayAct = S.state.activity[S.todayKey()] || {xp:0,completed:0,focusMin:0};

    $('#dash-greet').textContent = `${greet}, ${esc(S.state.profile.name)} 👋`;
    const energy = document.body.dataset.energy || '';
    const firstQ = top[0] ? `Începe cu „${esc(top[0].name).slice(0,35)}${top[0].name.length>35?'…':''}".` : '';
    const subMsg = {
      low:    active.length ? `Energie scăzută azi 🌱 Un pas mic contează. ${active.length} quest${active.length!==1?'uri':''} te așteaptă.` : 'Odihnă meritat. Adaugă un quest mic când ești gata 💙',
      medium: active.length ? `Ai ${active.length} quest-uri active. ${firstQ}` : 'Niciun quest activ. Adaugă unul ca să începi!',
      high:   active.length ? `🔥 ENERGIA E MAXIMĂ! ${active.length} quest-uri te așteaptă. Zdrobește-le!` : '🎉 Toate completate! Ești absolut de neoprit!',
    };
    $('#dash-sub').textContent = subMsg[energy] || subMsg.medium;

    $('#dash-stats').innerHTML = `
      ${statCard('XP azi', todayAct.xp, 'azi câștigat', 'zap','ico-xp')}
      ${statCard('Completate azi', todayAct.completed, 'quest-uri', 'check','ico-accent')}
      ${statCard('Focus azi', todayAct.focusMin+'m', 'minute concentrare', 'timer','ico-orange')}
      ${statCard('Streak', st.streak+'🔥', 'record: '+st.bestStreak, 'flame','ico-hp')}
    `;

    // goals mini
    const goals = S.state.goals.filter(g=>!g.done).slice(0,3);
    $('#dash-goals').innerHTML = goals.length ? goals.map(goalMini).join('')
      : `<div class="empty">${icon('target')}<p>Niciun obiectiv activ.</p></div>`;

    // boss card
    renderBossCard();

    // daily focus or top quests
    const focused = getFocusedQuests();
    const showFocused = focused.length > 0;
    const displayTop = showFocused ? focused : top;
    const titleEl = $('#dash-quest-title');
    if (titleEl) titleEl.textContent = showFocused ? 'Azi fac asta 🎯' : 'Quest-uri prioritare';

    // daily focus pin indicator
    const dfc = $('#dash-daily-focus');
    if (dfc) {
      if (showFocused) {
        dfc.style.display='';
        dfc.innerHTML=`<div style="font-size:12px;color:var(--text-4);margin-bottom:6px;display:flex;align-items:center;gap:6px">${icon('star','width="14" height="14" style="flex-shrink:0"')}<span>Ai ${focused.length} quest-uri pinuite pentru azi · <a href="#" id="dash-unpin-all" style="color:var(--accent)">Scoate toate</a></span></div>`;
        const up=$('#dash-unpin-all');
        if(up) up.onclick=e=>{e.preventDefault(); S.state.dailyFocus={date:null,questIds:[]}; S.save(); renderActive();};
      } else { dfc.style.display='none'; }
    }

    $('#dash-quests').innerHTML = (displayTop.length ? displayTop.map(q=>questCard(q,true)).join('')
      : `<div class="empty">${icon('trophy')}<p>Toate quest-urile sunt completate! 🎉</p></div>`)
      + (showFocused ? `<button class="btn btn-ghost btn-sm" id="btn-show-all-dash" style="width:100%;margin-top:8px">${icon('list')} Arată toate quest-urile</button>` : '');
    bindQuests($('#dash-quests'));
    const sa=$('#btn-show-all-dash'); if(sa) sa.onclick=()=>go('quests');
    renderDashBrainDump();
  }

  function statCard(label, val, sub, ic, icoClass) {
    return `<div class="stat">
      <div class="s-top"><span class="s-label">${label}</span><span class="s-ico ${icoClass}">${icon(ic)}</span></div>
      <div class="s-val">${val}</div><div class="s-sub">${esc(sub)}</div>
    </div>`;
  }
  function goalMini(g) {
    const pct = Math.min(100, g.current/g.target*100);
    return `<div class="goal" style="padding:14px">
      <div class="goal-name" style="font-size:13.5px;margin-bottom:8px"><span class="goal-dot" style="background:${g.color}"></span>${esc(g.name)}</div>
      <div class="goal-bar"><span style="width:${pct}%;background:${g.color}"></span></div>
      <div class="goal-foot"><span class="goal-pct mono">${g.current} / ${g.target} ${esc(g.unit)}</span><span class="goal-pct">${pct.toFixed(0)}%</span></div>
    </div>`;
  }

  // ====================== QUESTS ======================
  const PRIO_ORDER = { urgent:0, normal:1, anytime:2 };
  function byPriority(a,b) { return (PRIO_ORDER[a.priority]-PRIO_ORDER[b.priority]) || (a.createdAt-b.createdAt); }

  let questFilter = { cat:'all', prio:'all' };
  let questsViewMode = 'list';

  function renderQuests() {
    if (questsViewMode === 'matrix') {
      $('#quests-list-view').style.display = 'none';
      $('#quests-matrix-view').style.display = '';
      renderEisenhowerMatrix();
    } else {
      $('#quests-list-view').style.display = '';
      $('#quests-matrix-view').style.display = 'none';
      renderQuestList();
    }
  }

  function renderQuestList() {
    let list = S.state.quests.filter(q=>!q.done);
    if (questFilter.cat!=='all') list = list.filter(q=>q.category===questFilter.cat);
    if (questFilter.prio!=='all') list = list.filter(q=>q.priority===questFilter.prio);
    list.sort(byPriority);
    const done = S.state.quests.filter(q=>q.done);

    // filter chips
    const cats = [{id:'all',name:'Toate'}].concat(S.CATEGORIES);
    $('#quest-filters').innerHTML = cats.map(c=>
      `<button class="dur-preset ${questFilter.cat===c.id?'on':''}" data-cat="${c.id}">${esc(c.name)}</button>`
    ).join('');
    $$('#quest-filters [data-cat]').forEach(b=>b.onclick=()=>{ questFilter.cat=b.dataset.cat; renderQuests(); });

    renderBrainDump();

    $('#quests-active').innerHTML = list.length ? list.map(q=>questCard(q,false)).join('')
      : `<div class="empty">${icon('sword')}<p>Niciun quest aici. Apasă „Quest nou".</p></div>`;
    bindQuests($('#quests-active'));

    if (done.length) {
      $('#quests-done-wrap').style.display='';
      $('#quests-done-count').textContent = done.length;
      $('#quests-done').innerHTML = done.slice(-10).reverse().map(q=>questCard(q,false)).join('');
      bindQuests($('#quests-done'));
    } else { $('#quests-done-wrap').style.display='none'; }
  }

  function renderEisenhowerMatrix() {
    const activeQuests = S.state.quests.filter(q => !q.done);
    
    // Q1: Urgent & Important -> priority === 'urgent'
    // Q2: Important & Neurgent -> priority === 'normal'
    // Q3: Urgent & Neimportant -> priority === 'anytime' && recurrence !== 'none'
    // Q4: Neurgent & Neimportant -> priority === 'anytime' && recurrence === 'none'
    const q1List = activeQuests.filter(q => q.priority === 'urgent');
    const q2List = activeQuests.filter(q => q.priority === 'normal');
    const q3List = activeQuests.filter(q => q.priority === 'anytime' && q.recurrence !== 'none');
    const q4List = activeQuests.filter(q => q.priority === 'anytime' && q.recurrence === 'none');

    const renderQuad = (elId, list, emptyMsg) => {
      const el = $(elId);
      if (!el) return;
      if (list.length === 0) {
        el.innerHTML = `<div class="empty-compact" style="text-align:center;padding:12px;font-size:11px;color:var(--text-4);">${emptyMsg}</div>`;
        return;
      }
      el.innerHTML = list.map(q => matrixQuestItem(q)).join('');
      bindMatrixQuests(el);
    };

    renderQuad('#quad-urgent-important', q1List, 'Niciun quest urgent și important');
    renderQuad('#quad-important-noturgent', q2List, 'Niciun quest important neurgent');
    renderQuad('#quad-urgent-notimportant', q3List, 'Niciun routine quest neimportant');
    renderQuad('#quad-noturgent-notimportant', q4List, 'Niciun quest neimportant');
  }

  function matrixQuestItem(q) {
    const cat = S.catById(q.category);
    return `<div class="matrix-quest-item" data-id="${q.id}">
      <div class="m-quest-left">
        <div class="check" data-act="toggle">${icon('check')}</div>
        <span class="m-quest-title">${esc(q.name)}</span>
      </div>
      <div class="m-quest-meta">
        <span class="tag tag-xp">${icon('zap')}${q.xp}</span>
        <span class="tag tag-cat" style="color:${cat.color}">${esc(cat.name)}</span>
      </div>
    </div>`;
  }

  function bindMatrixQuests(root) {
    $$('.matrix-quest-item', root).forEach(card => {
      const id = card.dataset.id;
      const q = S.state.quests.find(x => x.id === id);
      if (!q) return;

      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-act="toggle"]')) return;
        editQuest(q);
      });

      const checkBtn = card.querySelector('[data-act="toggle"]');
      if (checkBtn) {
        checkBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (q.done) {
            uncompleteQuest(q);
          } else {
            completeQuest(q, e);
          }
        });
      }
    });
  }

  function questCard(q, compact) {
    if (!q.subtasks) q.subtasks = [];
    const cat = S.catById(q.category);
    const subDone = q.subtasks.filter(s=>s.done).length;
    const recLabel = q.recurrence==='daily'?'Zilnic':q.recurrence==='weekly'?'Săptămânal':q.recurrence==='interval'?`/${q.intervalHours||2}h`:'';
    const pinned = isPinned(q.id);
    const energyMatch = !q.done && energyMatchesQuest(q);
    return `<div class="quest ${q.done?'done':''} ${q.priority==='urgent'&&!q.done?'urgent':''} ${energyMatch?'energy-match':''}" data-id="${q.id}">
      <div class="quest-row">
        <div class="check" data-act="toggle">${icon('check')}</div>
        <div class="q-main">
          <div class="q-name">${esc(q.name)}</div>
          <div class="q-meta">
            <span class="pdot ${q.priority}"></span>
            <span class="tag tag-cat" style="color:${cat.color}">${esc(cat.name)}</span>
            <span class="tag tag-xp">${icon('zap')}${q.xp}</span>
            ${q.coins?`<span class="tag tag-coin">${icon('coin')}${q.coins}</span>`:''}
            ${recLabel?`<span class="tag tag-rec">${icon('repeat')}${recLabel}</span>`:''}
            ${q.subtasks.length?`<span class="tag tag-cat">${icon('list')}${subDone}/${q.subtasks.length}</span>`:''}
            ${q._wheelBonus&&!q.done?`<span class="quest-wheel-bonus">🎲 +10%</span>`:''}
          </div>
          ${q.recurrence==='interval'&&q.done&&q.completedAt?`<div class="interval-badge">${icon('check','width="11" height="11"')} Bifat ${timeSince(q.completedAt)} · Resetare în ${timeUntil(q.completedAt+(q.intervalHours||2)*3600000)}</div>`:''}
        </div>
        <div class="q-side">
          ${!compact&&!q.done?`<button class="pin-btn ${pinned?'pinned':''}" data-act="pin" title="${pinned?'Scoate din Azi':'Adaugă la Azi'}">${icon('star')}</button>`:''}
          <span class="q-expand" data-act="expand">${icon('chevron')}</span>
        </div>
      </div>
      <div class="q-detail"><div class="q-detail-inner">
        ${q.notes?`<div class="q-notes">${esc(q.notes)}</div>`:''}
        <div class="subtasks">${q.subtasks.map(s=>`
          <div class="subtask ${s.done?'done':''}" data-sub="${s.id}">
            <div class="sc" data-act="subtoggle">${icon('check')}</div>
            <span>${esc(s.text)}</span>
            <button class="icon-btn danger del" data-act="subdel">${icon('x')}</button>
          </div>`).join('')}</div>
        <div class="subtask-add">
          <input class="input btn-sm" data-sub-input placeholder="Adaugă un pas...">
          <button class="btn btn-soft btn-sm" data-act="subadd">${icon('plus')}</button>
        </div>
        <div class="q-actions">
          ${!q.done
            ? `<button class="btn btn-primary btn-sm" data-act="complete">${icon('check')}Completează</button>`
            : `<button class="btn btn-ghost btn-sm" data-act="uncomplete">${icon('rotate')}Reia (nu l-am făcut)</button>`}
          <button class="btn btn-ghost btn-sm" data-act="focus">${icon('timer')}Focus</button>
          <button class="btn btn-soft btn-sm" data-act="edit">${icon('pencil')}Editează</button>
          <button class="btn btn-danger btn-sm" data-act="delete">${icon('trash')}Șterge</button>
        </div>
      </div></div>
    </div>`;
  }

  function bindQuests(root) {
    $$('.quest', root).forEach(card => {
      const id = card.dataset.id;
      const q = S.state.quests.find(x=>x.id===id);
      if (!q) return;
      // expand toggle (row click except check)
      $('.quest-row', card).addEventListener('click', (e)=>{
        if (e.target.closest('[data-act="toggle"]')) return;
        card.classList.toggle('open');
      });
      $('[data-act="toggle"]', card).addEventListener('click', (e)=>{ e.stopPropagation(); if (q.done) uncompleteQuest(q); else completeQuest(q, e); });
      const exp = $('[data-act="expand"]', card);
      $$('[data-act]', card).forEach(btn=>{
        const act = btn.dataset.act;
        if (['toggle','expand'].includes(act)) return;
        btn.addEventListener('click', (e)=>{
          e.stopPropagation();
          if (act==='pin') togglePin(q.id);
          else if (act==='complete') completeQuest(q, e);
          else if (act==='uncomplete') uncompleteQuest(q);
          else if (act==='delete') deleteQuest(q);
          else if (act==='edit') editQuest(q);
          else if (act==='focus') startFocusFor(q);
          else if (act==='subtoggle') { const sid=btn.closest('[data-sub]').dataset.sub; const s=q.subtasks.find(x=>x.id===sid); s.done=!s.done; S.save(); renderActive(); }
          else if (act==='subdel') { const sid=btn.closest('[data-sub]').dataset.sub; q.subtasks=q.subtasks.filter(x=>x.id!==sid); S.save(); renderActive(); }
          else if (act==='subadd') { const inp=$('[data-sub-input]',card); const t=inp.value.trim(); if(t){ q.subtasks.push({id:S.uid(),text:t,done:false}); S.save(); Sound.add(); renderActive(); } }
        });
      });
      $('[data-sub-input]', card)?.addEventListener('keydown', (e)=>{
        if (e.key==='Enter'){ const t=e.target.value.trim(); if(t){ q.subtasks.push({id:S.uid(),text:t,done:false}); S.save(); Sound.add(); renderActive(); } }
      });
    });
  }

  function renderActive() {
    // re-render whichever quest views are visible, preserving open state would be nice; simple re-render
    if (currentPage==='quests') renderQuests();
    if (currentPage==='dashboard') renderDashboard();
    renderHero();
  }

  function completeQuest(q, ev) {
    if (q.done) return;
    q.done = true; q.completedAt = Date.now();
    if (q.recurrence==='daily') q.lastReset = S.todayKey();

    S.touchStreak();
    // Streak milestone celebration
    const newStreak = S.state.stats.streak;
    if ([3,7,14,21,30,50,100].includes(newStreak)) {
      setTimeout(() => toast(`🔥 Streak de ${newStreak} zile! Ești fantastic!`, 'ok'), 600);
    }
    const res = S.grantXp(q.xp, q.coins, { urgent: q.priority==='urgent' });
    S.state.stats.totalCompleted++;
    S.logActivity('completed', 1);
    // HP regen
    let hpGain = 4;
    if (S.hasSkill('vigor_2'))   hpGain += 10;
    else if (S.hasSkill('vigor')) hpGain += 5;
    S.state.stats.hp = Math.min(100, S.state.stats.hp + hpGain);
    if (S.hasSkill('ironwill')) S.state.stats.hp = Math.max(15, S.state.stats.hp);
    // streak bonus xp
    const streakBonus = S.state.stats.streak * (S.hasSkill('streaker')?2:1);
    if (streakBonus>0) { S.state.stats.totalXp+=streakBonus; S.state.stats.xp+=streakBonus; S.logActivity('xp',streakBonus); }

    // wheel bonus: extra 10% XP if quest was picked by wheel
    if (q._wheelBonus) {
      const bonus = Math.round(res.gainedXp * 0.1);
      S.state.stats.totalXp += bonus; S.state.stats.xp += bonus;
      S.logActivity('xp', bonus);
      delete q._wheelBonus;
    }

    // Surprise XP bonus — 8% chance of extra 25–50%
    let surpriseXp = 0;
    if (Math.random() < 0.08) {
      surpriseXp = Math.round(res.gainedXp * (0.25 + Math.random() * 0.25));
      S.state.stats.totalXp += surpriseXp; S.state.stats.xp += surpriseXp;
      S.logActivity('xp', surpriseXp);
      setTimeout(() => {
        toast(`🎲 Bonus surpriză! +${surpriseXp} XP extra!`, 'ok');
        if (ev) { showXpFloat(surpriseXp, ev, 'surprise'); burst(ev.clientX, ev.clientY - 50, ['★','🎲','✦','+XP']); }
      }, 900);
    }

    // remember exactly what was granted, so an accidental completion can be undone
    q._grant = { xp: res.gainedXp + streakBonus, coins: res.gainedCoins, hp: hpGain };

    // loot box counter
    S.state.lootBoxes.completedSince = (S.state.lootBoxes.completedSince||0) + 1;
    const lootEarned = S.state.lootBoxes.completedSince >= 5;
    if (lootEarned) { S.state.lootBoxes.pending = (S.state.lootBoxes.pending||0)+1; S.state.lootBoxes.completedSince=0; }

    S.pushHistory('quest', `Completat: ${q.name}`, res.gainedXp, res.gainedCoins);
    S.save();
    scheduleNotif(q);

    // boss damage
    const bossResult = S.damageBoss(Math.max(1, Math.round(q.xp / 8)));
    if (bossResult==='defeated') setTimeout(showBossDefeated, res.leveledTo ? 3500 : 900);
    else if (bossResult==='damaged' && currentPage==='dashboard') setTimeout(renderBossCard, 400);

    Sound.complete();
    if (lootEarned) setTimeout(checkLootBox, res.leveledTo ? 3800 : 1400);
    if (ev) {
      burst(ev.clientX, ev.clientY);
      showXpFloat(res.gainedXp + streakBonus, ev);
      if (res.gainedCoins) setTimeout(() => showXpFloat(res.gainedCoins, ev, 'coins'), 280);
    }
    toast(`+${res.gainedXp} XP${res.gainedCoins?' · +'+res.gainedCoins+' monede':''}${lootEarned?' · 📦 Loot Box!':''}`, 'ok');

    const card = ev && ev.target.closest('.quest');
    if (card) A({ targets:card, scale:[1,1.02,1], duration:400, easing:'easeOutBack' });

    setTimeout(()=>{
      if (res.leveledTo) showLevelUp(res.leveledTo);
      renderActive();
      if (currentPage==='quests') renderQuests();
    }, 350);
  }

  function uncompleteQuest(q) {
    if (!q.done) return;
    const g = q._grant || { xp: q.xp, coins: q.coins, hp: 0 };
    S.revertGrant(g.xp, g.coins);
    S.state.stats.hp = Math.max(0, Math.min(100, S.state.stats.hp - (g.hp||0)));
    if (S.state.stats.totalCompleted > 0) S.state.stats.totalCompleted--;
    S.logActivity('completed', -1);
    q.done = false; q.completedAt = null; delete q._grant;
    S.pushHistory('quest', `Anulat: ${q.name}`, -(g.xp||0), -(g.coins||0));
    S.save();
    Sound.tick();
    toast(`Quest reactivat · -${g.xp||0} XP`, 'warn');
    renderActive(); if (currentPage==='quests') renderQuests();
  }

  function deleteQuest(q) {
    confirmDialog('Ștergi quest-ul?', `„${esc(q.name)}" va fi eliminat definitiv.`, ()=>{
      S.state.quests = S.state.quests.filter(x=>x.id!==q.id);
      S.save(); renderActive(); if(currentPage==='quests') renderQuests();
      toast('Quest șters', 'warn');
    });
  }

  // ---- Add / Edit quest modal ----
  function questForm(q) {
    q = q || {};
    const cats = S.CATEGORIES.map(c=>`<option value="${c.id}" ${q.category===c.id?'selected':''}>${c.name}</option>`).join('');
    const prio = q.priority || 'normal';
    return `<div class="form-grid">
      <div class="field"><label>Nume quest</label>
        <input class="input" id="f-name" placeholder="ex: Termină landing page-ul" value="${esc(q.name||'')}"></div>
      <div class="field"><label>Note (opțional)</label>
        <textarea class="textarea" id="f-notes" placeholder="Detalii, context, link-uri...">${esc(q.notes||'')}</textarea></div>
      <div class="field"><label>Prioritate</label>
        <div class="seg" id="f-prio">
          <button data-p="urgent"  class="urgent ${prio==='urgent'?'on':''}"><span class="pdot urgent"></span>Urgent</button>
          <button data-p="normal"  class="normal ${prio==='normal'?'on':''}"><span class="pdot normal"></span>Normal</button>
          <button data-p="anytime" class="anytime ${prio==='anytime'?'on':''}"><span class="pdot anytime"></span>Oricând</button>
        </div></div>
      <div class="input-row">
        <div class="field" style="flex:2"><label>Categorie</label><select class="select" id="f-cat">${cats}</select></div>
        <div class="field" style="flex:2"><label>Recurență</label>
          <select class="select" id="f-rec">
            <option value="none" ${q.recurrence==='none'||!q.recurrence?'selected':''}>O singură dată</option>
            <option value="daily" ${q.recurrence==='daily'?'selected':''}>Zilnic</option>
            <option value="weekly" ${q.recurrence==='weekly'?'selected':''}>Săptămânal</option>
            <option value="interval" ${q.recurrence==='interval'?'selected':''}>La fiecare ore</option>
          </select>
          <div id="f-interval-opts" style="${q.recurrence==='interval'?'':'display:none'};margin-top:7px">
            <div style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--text-2)">
              La fiecare <input class="input mono" id="f-ihours" type="number" min="1" max="23" value="${q.intervalHours||2}" style="width:52px;text-align:center"> ore
              <label style="display:flex;align-items:center;gap:5px;cursor:pointer;margin-left:4px">
                <input type="checkbox" id="f-notify" ${q.notifyInterval?'checked':''}> Notificare
              </label>
            </div>
          </div>
        </div>
      </div>
      <div class="input-row">
        <div class="field" style="flex:3">
          <label>Dificultate</label>
          <div class="seg diff-seg" id="f-diff">${DIFFICULTIES.map(d=>`<button data-d="${d.id}" class="${d.id}${detectDiff(q.xp||20)===d.id?' on':''}"><strong>${d.label}</strong><small>${d.time}</small></button>`).join('')}</div>
          <div class="diff-preview" id="f-diff-preview">${(()=>{const t=DIFFICULTIES.find(d=>d.id===detectDiff(q.xp||20));return `${t.xp} XP &middot; ${t.coins} monede`;})()}</div>
        </div>
        <div class="field" style="flex:1"><label>Pomodoro (min)</label><input class="input mono" id="f-pomo" type="number" min="1" value="${q.pomodoro||25}"></div>
      </div>
    </div>`;
  }
  function bindPrioSeg() {
    $$('#f-prio button').forEach(b=>b.onclick=()=>{ $$('#f-prio button').forEach(x=>x.classList.remove('on')); b.classList.add('on'); });
  }
  function bindDiffSeg() {
    $$('#f-diff button').forEach(b=>b.onclick=()=>{
      $$('#f-diff button').forEach(x=>x.classList.remove('on'));
      b.classList.add('on');
      const t = DIFFICULTIES.find(d=>d.id===b.dataset.d);
      if (t) { const p=$('#f-diff-preview'); if(p) p.innerHTML=`${t.xp} XP &middot; ${t.coins} monede`; }
    });
  }
  function bindIntervalSel() {
    const sel=$('#f-rec'), opts=$('#f-interval-opts');
    if (!sel||!opts) return;
    sel.onchange=()=>{ opts.style.display = sel.value==='interval' ? '' : 'none'; };
  }
  function readQuestForm() {
    const prio = $('#f-prio .on')?.dataset.p || 'normal';
    const diffId = $('#f-diff .on')?.dataset.d || 'normal';
    const tier = DIFFICULTIES.find(d=>d.id===diffId) || DIFFICULTIES[1];
    const rec = $('#f-rec').value;
    return {
      name: $('#f-name').value.trim(),
      notes: $('#f-notes').value.trim(),
      category: $('#f-cat').value,
      priority: prio,
      recurrence: rec,
      intervalHours: rec==='interval' ? Math.max(1, parseInt($('#f-ihours')?.value)||2) : null,
      notifyInterval: rec==='interval' ? ($('#f-notify')?.checked ?? false) : false,
      xp: tier.xp,
      coins: tier.coins,
      pomodoro: Math.max(1, parseInt($('#f-pomo').value)||25)
    };
  }
  function newQuest() {
    openModal('Quest nou', questForm(), ()=>{
      const d = readQuestForm();
      if (!d.name) { toast('Scrie un nume','err'); Sound.error(); return false; }
      S.state.quests.push(Object.assign({ id:S.uid(), subtasks:[], done:false, createdAt:Date.now(), completedAt:null, lastReset:S.todayKey() }, d));
      S.save(); Sound.add(); renderActive(); if(currentPage==='quests') renderQuests();
      toast('Quest adăugat','ok');
    }, 'Adaugă quest');
    bindPrioSeg(); bindDiffSeg(); bindIntervalSel();
  }
  function editQuest(q) {
    openModal('Editează quest', questForm(q), ()=>{
      const d = readQuestForm();
      if (!d.name) { toast('Scrie un nume','err'); Sound.error(); return false; }
      Object.assign(q, d);
      S.save(); renderActive(); if(currentPage==='quests') renderQuests();
      toast('Quest actualizat','ok');
    });
    bindPrioSeg(); bindDiffSeg(); bindIntervalSel();
  }

  // ====================== GOALS ======================
  function renderGoals() {
    const goals = S.state.goals;
    $('#goals-grid').innerHTML = goals.length ? goals.map(goalCard).join('')
      : `<div class="empty" style="grid-column:1/-1">${icon('target')}<p>Niciun obiectiv. Adaugă scopul tău financiar sau personal.</p></div>`;
    $$('#goals-grid [data-act]').forEach(btn=>{
      const id = btn.closest('[data-gid]').dataset.gid;
      const g = S.state.goals.find(x=>x.id===id);
      btn.onclick = ()=>{
        const act = btn.dataset.act;
        if (act==='add') adjustGoal(g, 1);
        else if (act==='edit') editGoal(g);
        else if (act==='del') confirmDialog('Ștergi obiectivul?', `„${esc(g.name)}" va fi eliminat.`, ()=>{ S.state.goals=S.state.goals.filter(x=>x.id!==g.id); S.save(); renderGoals(); renderDashboard(); });
      };
    });
  }
  function goalCard(g) {
    const pct = Math.min(100, g.current/g.target*100);
    return `<div class="goal ${g.done?'done':''}" data-gid="${g.id}">
      <div class="goal-top">
        <div class="goal-name"><span class="goal-dot" style="background:${g.color}"></span>${esc(g.name)}${g.done?' ✓':''}</div>
        <div class="goal-actions">
          <button class="icon-btn" data-act="edit">${icon('pencil')}</button>
          <button class="icon-btn danger" data-act="del">${icon('trash')}</button>
        </div>
      </div>
      <div class="goal-nums"><span class="goal-cur" style="color:${g.color}">${g.current}</span><span class="goal-tgt">/ ${g.target} ${esc(g.unit)}</span></div>
      <div class="goal-bar"><span style="width:${pct}%;background:${g.color}"></span></div>
      <div class="goal-foot">
        <span class="goal-pct">${pct.toFixed(0)}% complet</span>
        <button class="btn btn-soft btn-sm" data-act="add">${icon('plus')}Adaugă sumă</button>
      </div>
    </div>`;
  }
  function adjustGoal(g, sign) {
    openModal('Actualizează progres', `<div class="form-grid">
      <div class="field"><label>Cât adaugi la „${esc(g.name)}"? (${esc(g.unit)})</label>
        <input class="input mono" id="g-amt" type="number" placeholder="ex: 250" autofocus></div>
      <div class="muted" style="font-size:12px">Curent: ${g.current} / ${g.target} ${esc(g.unit)}</div>
    </div>`, ()=>{
      const amt = parseFloat($('#g-amt').value);
      if (isNaN(amt)) { toast('Introdu o sumă','err'); return false; }
      const wasDone = g.current >= g.target;
      g.current = Math.max(0, g.current + amt*sign);
      if (!wasDone && g.current >= g.target) {
        g.done = true; Sound.goal();
        toast(`🎉 Obiectiv atins: ${g.name}!`,'ok');
        notify('Obiectiv atins! 🎯', `${g.name} — ${g.target} ${g.unit} complet!`);
        if (S.hasSkill('goalgetter')) { S.state.stats.skillPoints++; toast('+1 Skill Point (Goal Getter)','ok'); }
        burst(window.innerWidth/2, 200, ['🎯','★','◆','+SP']);
      } else { g.done = g.current >= g.target; }
      S.pushHistory('goal', `${amt>=0?'+':''}${amt} ${g.unit} → ${g.name}`, 0, 0);
      S.save(); renderGoals(); renderDashboard(); renderHero();
      toast(`Progres actualizat`,'ok');
    }, 'Salvează');
  }
  function goalForm(g) {
    g = g || {};
    const sw = S.ACCENTS.map(c=>`<div class="swatch ${g.color===c?'on':''}" data-c="${c}" style="background:${c}"></div>`).join('');
    return `<div class="form-grid">
      <div class="field"><label>Nume obiectiv</label><input class="input" id="g-name" placeholder="ex: Economii laptop" value="${esc(g.name||'')}"></div>
      <div class="input-row">
        <div class="field" style="flex:2"><label>Țintă</label><input class="input mono" id="g-target" type="number" min="1" value="${g.target||1000}"></div>
        <div class="field" style="flex:2"><label>Curent</label><input class="input mono" id="g-current" type="number" min="0" value="${g.current||0}"></div>
        <div class="field" style="flex:1"><label>Unitate</label><input class="input" id="g-unit" value="${esc(g.unit||'MDL')}"></div>
      </div>
      <div class="field"><label>Culoare</label><div class="accent-swatches" id="g-swatches">${sw}</div></div>
    </div>`;
  }
  let goalColor = '#22c55e';
  function bindSwatches(sel, init) { goalColor = init||'#22c55e'; $$(sel+' .swatch').forEach(s=>s.onclick=()=>{ $$(sel+' .swatch').forEach(x=>x.classList.remove('on')); s.classList.add('on'); goalColor=s.dataset.c; }); }
  function newGoal() {
    openModal('Obiectiv nou', goalForm(), ()=>{
      const name=$('#g-name').value.trim();
      if(!name){toast('Scrie un nume','err');return false;}
      S.state.goals.push({ id:S.uid(), name, target:Math.max(1,parseFloat($('#g-target').value)||1000), current:Math.max(0,parseFloat($('#g-current').value)||0), unit:$('#g-unit').value.trim()||'MDL', color:goalColor, createdAt:Date.now(), done:false });
      S.save(); Sound.add(); renderGoals(); renderDashboard();
      toast('Obiectiv adăugat','ok');
    }, 'Adaugă obiectiv');
    bindSwatches('#g-swatches', '#22c55e');
  }
  function editGoal(g) {
    openModal('Editează obiectiv', goalForm(g), ()=>{
      const name=$('#g-name').value.trim();
      if(!name){toast('Scrie un nume','err');return false;}
      Object.assign(g,{ name, target:Math.max(1,parseFloat($('#g-target').value)||1), current:Math.max(0,parseFloat($('#g-current').value)||0), unit:$('#g-unit').value.trim()||'MDL', color:goalColor });
      g.done = g.current>=g.target;
      S.save(); renderGoals(); renderDashboard();
      toast('Obiectiv actualizat','ok');
    });
    bindSwatches('#g-swatches', g.color);
  }

  // ====================== SKILL TREE ======================
  function renderSkills() {
    $('#skills-sp').textContent = S.state.stats.skillPoints;
    const branches = {};
    Object.keys(S.BRANCHES).forEach(b=>branches[b]=[]);
    Object.entries(S.SKILLS).forEach(([id,sk])=>branches[sk.branch].push({id,...sk}));

    $('#skills-tree').innerHTML = Object.entries(S.BRANCHES).map(([bid,br])=>{
      const nodes = branches[bid].map((sk,i)=>{
        const unlocked = S.hasSkill(sk.id);
        const reqMet = !sk.req || S.hasSkill(sk.req);
        const canBuy = !unlocked && reqMet && S.state.stats.skillPoints>=sk.cost;
        const status = unlocked?'unlocked':reqMet?'available':'locked';
        return `${i>0?'<div class="branch-line"></div>':''}
        <div class="skill-node ${status}" data-skill="${sk.id}">
          <div class="sn-top">
            <span class="sn-name">${icon(unlocked?sk.icon:'lock')}${esc(sk.name)}</span>
            <span class="sn-cost">${unlocked?'★':sk.cost+' SP'}</span>
          </div>
          <div class="sn-desc">${esc(sk.desc)}</div>
          ${unlocked?'<div class="btn btn-soft btn-sm sn-btn" style="cursor:default">Activat ✓</div>'
            :`<button class="btn ${canBuy?'btn-primary':'btn-soft'} btn-sm sn-btn" data-buy="${sk.id}" ${canBuy?'':'disabled'}>${reqMet?'Deblochează':'Necesită '+esc(S.SKILLS[sk.req].name)}</button>`}
        </div>`;
      }).join('');
      return `<div class="branch">
        <div class="branch-head">
          <span class="b-ico" style="background:${br.color}22;color:${br.color}">${icon(br.icon)}</span>
          <div><h4>${esc(br.name)}</h4><div class="b-sub">${esc(br.sub)}</div></div>
        </div>${nodes}</div>`;
    }).join('');

    $$('#skills-tree [data-buy]').forEach(btn=>btn.onclick=()=>buySkill(btn.dataset.buy));
  }
  function buySkill(id) {
    const sk = S.SKILLS[id];
    if (S.hasSkill(id)) return;
    if (sk.req && !S.hasSkill(sk.req)) { toast('Deblochează întâi cerința','err'); return; }
    if (S.state.stats.skillPoints < sk.cost) { toast('Skill Points insuficiente','err'); Sound.error(); return; }
    S.state.stats.skillPoints -= sk.cost;
    S.state.skills.push(id);
    S.pushHistory('skill', `Skill deblocat: ${sk.name}`, 0, 0);
    S.save(); Sound.unlock();
    const node = $(`[data-skill="${id}"]`);
    if (node) { const r=node.getBoundingClientRect(); burst(r.left+r.width/2, r.top+30, ['★','◆','+']); A({targets:node,scale:[1,1.05,1],duration:400,easing:'easeOutBack'}); }
    toast(`${sk.name} activat!`,'ok');
    renderSkills(); renderHero();
  }

  // ====================== SHOP ======================
  function renderShop() {
    $('#shop-balance').textContent = S.state.stats.coins;
    const rw = S.state.rewards;
    $('#shop-grid').innerHTML = rw.length ? rw.map(r=>{
      const cant = S.state.stats.coins < r.cost;
      return `<div class="reward ${cant?'cant':''}" data-rid="${r.id}">
        <div class="r-tools">
          <button class="icon-btn" data-act="edit">${icon('pencil')}</button>
          <button class="icon-btn danger" data-act="del">${icon('trash')}</button>
        </div>
        <div class="r-emoji">${esc(r.emoji||'🎁')}</div>
        <div class="r-name">${esc(r.name)}</div>
        <div class="r-bought">${r.bought?'cumpărat de '+r.bought+'×':'încă necumpărat'}</div>
        <div class="r-cost">${icon('coin')}${r.cost}</div>
        <button class="btn ${cant?'btn-soft':'btn-primary'} btn-sm btn-block" data-act="buy" ${cant?'disabled':''}>${cant?'Lipsesc '+(r.cost-S.state.stats.coins):'Cumpără'}</button>
      </div>`;
    }).join('') : `<div class="empty" style="grid-column:1/-1">${icon('cart')}<p>Niciun reward. Adaugă recompense reale pe care le „cumperi" cu monede.</p></div>`;

    $$('#shop-grid [data-act]').forEach(btn=>{
      const r = S.state.rewards.find(x=>x.id===btn.closest('[data-rid]').dataset.rid);
      btn.onclick=(e)=>{
        const act=btn.dataset.act;
        if(act==='buy') buyReward(r,e);
        else if(act==='edit') editReward(r);
        else if(act==='del') confirmDialog('Ștergi recompensa?', `„${esc(r.name)}"`, ()=>{ S.state.rewards=S.state.rewards.filter(x=>x.id!==r.id); S.save(); renderShop(); });
      };
    });
  }
  function buyReward(r, ev) {
    if (S.state.stats.coins < r.cost) { toast('Monede insuficiente','err'); Sound.error(); return; }
    S.state.stats.coins -= r.cost; r.bought++;
    S.pushHistory('reward', `Cumpărat: ${r.name}`, 0, -r.cost);
    S.save(); Sound.buy();
    if (ev) burst(ev.clientX, ev.clientY, ['🎉','✓','★']);
    toast(`Te-ai răsplătit cu „${r.name}"! 🎉`,'ok');
    renderShop(); renderHero();
  }
  function rewardForm(r) {
    r = r || {};
    return `<div class="form-grid">
      <div class="input-row">
        <div class="field" style="flex:0 0 70px"><label>Emoji</label><input class="input center" id="r-emoji" maxlength="2" value="${esc(r.emoji||'🎁')}" style="font-size:20px"></div>
        <div class="field" style="flex:1"><label>Nume recompensă</label><input class="input" id="r-name" placeholder="ex: 1h gaming" value="${esc(r.name||'')}"></div>
      </div>
      <div class="field"><label>Cost (monede)</label><input class="input mono" id="r-cost" type="number" min="1" value="${r.cost||30}"></div>
    </div>`;
  }
  function newReward() {
    openModal('Recompensă nouă', rewardForm(), ()=>{
      const name=$('#r-name').value.trim();
      if(!name){toast('Scrie un nume','err');return false;}
      S.state.rewards.push({ id:S.uid(), emoji:$('#r-emoji').value.trim()||'🎁', name, cost:Math.max(1,parseInt($('#r-cost').value)||30), bought:0 });
      S.save(); Sound.add(); renderShop();
      toast('Recompensă adăugată','ok');
    }, 'Adaugă');
  }
  function editReward(r) {
    openModal('Editează recompensă', rewardForm(r), ()=>{
      const name=$('#r-name').value.trim();
      if(!name){toast('Scrie un nume','err');return false;}
      Object.assign(r,{ emoji:$('#r-emoji').value.trim()||'🎁', name, cost:Math.max(1,parseInt($('#r-cost').value)||1) });
      S.save(); renderShop();
      toast('Recompensă actualizată','ok');
    });
  }

  // ====================== STATS ======================
  function renderStats() {
    const st = S.state.stats;
    // totals
    $('#stats-totals').innerHTML = `
      ${statCard('XP total', st.totalXp, 'de la început', 'zap','ico-xp')}
      ${statCard('Quest-uri', st.totalCompleted, 'completate total', 'check','ico-accent')}
      ${statCard('Focus total', Math.round(st.totalFocusMin/60*10)/10+'h', st.totalFocusMin+' min', 'timer','ico-orange')}
      ${statCard('Best streak', st.bestStreak+'🔥', 'recordul tău', 'flame','ico-hp')}
    `;
    // weekly bars (last 7 days)
    const days = [];
    for (let i=6;i>=0;i--) { const d=new Date(Date.now()-i*86400000); days.push({ key:S.todayKey(d), label:['D','L','Ma','Mi','J','V','S'][d.getDay()] }); }
    const max = Math.max(10, ...days.map(d=>(S.state.activity[d.key]||{}).xp||0));
    $('#stats-bars').innerHTML = days.map((d,i)=>{
      const v=(S.state.activity[d.key]||{}).xp||0;
      const h=Math.max(4, v/max*150);
      return `<div class="bar-col ${i===6?'today':''}"><div class="bcol" data-v="${v} XP" style="height:0px" data-h="${h}"></div><div class="blabel">${d.label}</div></div>`;
    }).join('');
    setTimeout(()=>$$('#stats-bars .bcol').forEach(b=>{ A({targets:b,height:b.dataset.h+'px',duration:600,easing:'easeOutCubic'}); }), 50);

    // category breakdown (from completed history could be complex; use quests done counts by category)
    const catTotals = {};
    S.CATEGORIES.forEach(c=>catTotals[c.id]=0);
    S.state.quests.forEach(q=>{ if(q.done) catTotals[q.category]=(catTotals[q.category]||0)+1; });
    const catMax = Math.max(1, ...Object.values(catTotals));
    const cats = S.CATEGORIES.filter(c=>catTotals[c.id]>0);
    $('#stats-cats').innerHTML = cats.length ? cats.map(c=>`
      <div class="cat-bar"><div class="cb-top"><span>${esc(c.name)}</span><span class="cb-val">${catTotals[c.id]}</span></div>
      <div class="cb-track"><span style="width:${catTotals[c.id]/catMax*100}%;background:${c.color}"></span></div></div>
    `).join('') : `<div class="empty">${icon('chart')}<p>Completează quest-uri ca să vezi statistici pe categorii.</p></div>`;

    // streak calendar (last ~10 weeks)
    const cells = [];
    for (let i=69;i>=0;i--) {
      const d=new Date(Date.now()-i*86400000);
      const a=S.state.activity[S.todayKey(d)];
      const xp=a?a.xp:0;
      const lvl = xp===0?'':xp<20?'l1':xp<50?'l2':xp<100?'l3':'l4';
      cells.push(`<div class="cal-cell ${lvl}" title="${S.todayKey(d)}: ${xp} XP"></div>`);
    }
    $('#stats-cal').innerHTML = cells.join('');
  }

  // ====================== SETTINGS ======================
  function renderSettings() {
    const s = S.state.settings;
    $('#set-name').value = S.state.profile.name;
    $('#set-sound').checked = s.sound;
    $('#set-notif').checked = s.notifications;
    $('#set-pomo').value = s.pomodoro;
    $('#set-break').value = s.breakMin;
    $('#set-swatches').innerHTML = S.ACCENTS.map(c=>`<div class="swatch ${s.accent===c?'on':''}" data-c="${c}" style="background:${c}"></div>`).join('');
    $$('#set-swatches .swatch').forEach(sw=>sw.onclick=()=>{ $$('#set-swatches .swatch').forEach(x=>x.classList.remove('on')); sw.classList.add('on'); s.accent=sw.dataset.c; applyAccent(sw.dataset.c); S.save(); });
    renderAvatarPicker();
  }
  function bindSettings() {
    $('#set-name').addEventListener('change', e=>{ S.state.profile.name=e.target.value.trim()||'Player'; S.save(); renderHero(); renderDashboard(); toast('Nume salvat','ok'); });
    $('#set-sound').addEventListener('change', e=>{ S.state.settings.sound=e.target.checked; Sound.enabled=e.target.checked; S.save(); if(e.target.checked) Sound.tick(); });
    $('#set-notif').addEventListener('change', e=>{ S.state.settings.notifications=e.target.checked; S.save(); });
    $('#set-pomo').addEventListener('change', e=>{ S.state.settings.pomodoro=Math.max(1,parseInt(e.target.value)||25); S.save(); });
    $('#set-break').addEventListener('change', e=>{ S.state.settings.breakMin=Math.max(1,parseInt(e.target.value)||5); S.save(); });
    $('#set-export').onclick = exportData;
    $('#set-import').onclick = importDataNative;
    $('#set-import-file').addEventListener('change', importDataBrowser);
    $('#set-reset').onclick = ()=>confirmDialog('Resetezi tot?', 'Toate datele (quest-uri, XP, obiective) vor fi șterse definitiv. Această acțiune nu poate fi anulată.', ()=>{ S.reset(); applyAccent(S.state.settings.accent); Sound.enabled=S.state.settings.sound; fullRender(); go('dashboard'); toast('Date resetate','warn'); });
  }
  function exportData() {
    if (window.pywebview && window.pywebview.api) {
      window.pywebview.api.export_backup().then(res => {
        if (res.success) {
          toast('Backup salvat cu succes!', 'ok');
        } else if (res.error !== 'Cancelled') {
          toast('Eroare la salvare: ' + res.error, 'err');
        }
      });
    } else {
      const blob = new Blob([S.export()], {type:'application/json'});
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `focus-quest-backup-${S.todayKey()}.json`;
      a.click(); URL.revokeObjectURL(a.href);
      toast('Backup descărcat','ok');
    }
  }
  function importDataNative() {
    if (window.pywebview && window.pywebview.api) {
      window.pywebview.api.import_backup().then(res => {
        if (res.success) {
          S.replace(res.state);
          applyAccent(S.state.settings.accent);
          Sound.enabled = S.state.settings.sound;
          fullRender();
          go('dashboard');
          toast('Date importate cu succes!', 'ok');
        } else if (res.error !== 'Cancelled') {
          toast('Import eșuat: ' + res.error, 'err');
        }
      });
    } else {
      $('#set-import-file').click();
    }
  }
  function importDataBrowser(e) {
    const file = e.target.files[0]; if(!file) return;
    const r = new FileReader();
    r.onload = () => { try { S.replace(JSON.parse(r.result)); applyAccent(S.state.settings.accent); Sound.enabled=S.state.settings.sound; fullRender(); go('dashboard'); toast('Date importate','ok'); } catch(err){ toast('Fișier invalid','err'); } };
    r.readAsText(file); e.target.value='';
  }

  // ====================== POMODORO ======================
  function startFocusFor(q) {
    pomodoro = pomodoro || {};
    pomodoro.questId = q ? q.id : null;
    go('focus');
    setPomoDuration(q ? q.pomodoro : S.state.settings.pomodoro);
    renderFocus();
  }
  function setPomoDuration(min) {
    if (pomodoro && pomodoro.running) return;
    pomodoro = { min, secLeft: min*60, total: min*60, running:false, mode:'focus', questId: pomodoro?pomodoro.questId:null };
    renderFocus();
  }
  function renderFocus() {
    if (!pomodoro) pomodoro = { min:S.state.settings.pomodoro, secLeft:S.state.settings.pomodoro*60, total:S.state.settings.pomodoro*60, running:false, mode:'focus', questId:null };
    const m = Math.floor(pomodoro.secLeft/60), s = pomodoro.secLeft%60;
    $('#timer-time').textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    $('#timer-state').textContent = pomodoro.mode==='focus'?'Concentrare':'Pauză';
    const circ = 2*Math.PI*130;
    const off = circ * (1 - pomodoro.secLeft/pomodoro.total);
    const pc = $('#timer-prog'); pc.style.strokeDasharray=circ; pc.style.strokeDashoffset=off;
    pc.style.stroke = pomodoro.mode==='focus' ? 'var(--accent)' : 'var(--coin)';
    $('#timer-play').innerHTML = icon(pomodoro.running?'pause':'play');
    const q = pomodoro.questId ? S.state.quests.find(x=>x.id===pomodoro.questId) : null;
    $('#timer-quest').textContent = q ? '⚔ '+q.name : 'Sesiune liberă';
    $$('#dur-presets .dur-preset').forEach(b=>b.classList.toggle('on', parseInt(b.dataset.min)===pomodoro.min && pomodoro.mode==='focus'));
    // body double
    const bdEl = $('#body-double');
    if (bdEl) { if(pomodoro.running && pomodoro.mode==='focus') startBodyDouble(); else stopBodyDouble(); }

    // quest picker
    const active = S.state.quests.filter(x=>!x.done);
    $('#focus-picker').innerHTML = `<option value="">Sesiune liberă (fără quest)</option>` +
      active.map(x=>`<option value="${x.id}" ${pomodoro.questId===x.id?'selected':''}>${esc(x.name)}</option>`).join('');
  }
  function togglePomo() {
    if (!pomodoro) renderFocus();
    if (pomodoro.running) { pausePomo(); }
    else {
      pomodoro.running = true;
      $('#timer-play').innerHTML = icon('pause');
      pomodoro.timer = setInterval(tickPomo, 1000);
    }
  }
  function pausePomo() {
    pomodoro.running = false;
    clearInterval(pomodoro.timer);
    $('#timer-play').innerHTML = icon('play');
  }
  function updateMiniTimer() {
    if (!pomodoro) return;
    const m = Math.floor(pomodoro.secLeft/60), s = pomodoro.secLeft%60;
    const mtTime = $('#mini-time');
    if (mtTime) mtTime.textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    const mp = $('#mini-prog');
    if (mp) {
      const circ = 2*Math.PI*80;
      mp.style.strokeDasharray = circ;
      mp.style.strokeDashoffset = circ * (1 - pomodoro.secLeft/pomodoro.total);
      mp.style.stroke = pomodoro.mode==='focus' ? 'var(--accent)' : 'var(--coin)';
    }
  }

  function tickPomo() {
    pomodoro.secLeft--;
    if (pomodoro.secLeft <= 5 && pomodoro.secLeft>0) Sound.tick();
    if (pomodoro.secLeft <= 0) { finishPomo(); return; }
    renderFocus();
    updateMiniTimer();
  }
  function finishPomo() {
    clearInterval(pomodoro.timer); pomodoro.running=false;
    Sound.timerEnd();
    if (pomodoro.mode==='focus') {
      const mins = pomodoro.min;
      S.state.stats.totalFocusMin += mins;
      S.logActivity('focusMin', mins);
      S.touchStreak();
      const xp = Math.round(mins * 0.8);
      const res = S.grantXp(xp, 0, { pomodoro:true });
      S.pushHistory('focus', `Sesiune focus ${mins} min`, res.gainedXp, 0);
      S.save();
      notify('Sesiune completă! 🎯', `${mins} minute de concentrare. +${res.gainedXp} XP. Ia o pauză!`);
      toast(`Focus complet! +${res.gainedXp} XP`,'ok');
      burst(window.innerWidth/2, window.innerHeight/2, ['+XP','★','◆']);
      if (res.leveledTo) setTimeout(()=>showLevelUp(res.leveledTo), 400);
      // switch to break
      pomodoro = { min:S.state.settings.breakMin, secLeft:S.state.settings.breakMin*60, total:S.state.settings.breakMin*60, running:false, mode:'break', questId:pomodoro.questId };
      renderFocus(); renderHero();
    } else {
      notify('Pauză terminată', 'Înapoi la treabă! Pornește o nouă sesiune.');
      toast('Pauză gata — hai din nou!','ok');
      pomodoro = { min:S.state.settings.pomodoro, secLeft:S.state.settings.pomodoro*60, total:S.state.settings.pomodoro*60, running:false, mode:'focus', questId:pomodoro.questId };
      renderFocus();
    }
  }
  function resetPomo() {
    if (!pomodoro) return;
    pausePomo();
    pomodoro.secLeft = pomodoro.total;
    renderFocus();
  }
  function skipPomo() { if(!pomodoro) return; pomodoro.secLeft=1; tickPomo(); }

  function bindFocus() {
    $('#timer-play').onclick = togglePomo;
    $('#timer-reset').onclick = resetPomo;
    $('#timer-skip').onclick = skipPomo;
    $$('#dur-presets .dur-preset').forEach(b=>b.onclick=()=>setPomoDuration(parseInt(b.dataset.min)));
    $('#focus-picker').onchange = e=>{ pomodoro.questId = e.target.value||null; renderFocus(); };
  }

  // ====================== ENERGY CHECK-IN ======================
  function checkEnergy() {
    const e = S.state.energy;
    if (e && e.date === S.todayKey() && e.level) return;
    setTimeout(() => {
      const ov = $('#energy-overlay');
      ov.classList.add('show');
      A({ targets:'.energy-card', scale:[.88,1], opacity:[0,1], duration:380, easing:'spring(1,80,12,0)' });
      $$('.energy-btn').forEach(btn => {
        btn.onclick = () => {
          S.state.energy = { date: S.todayKey(), level: btn.dataset.energy };
          S.save();
          A({ targets:'.energy-card', scale:[1,.88], opacity:[1,0], duration:220, easing:'easeInCubic', complete:()=>ov.classList.remove('show') });
          applyEnergyTheme(btn.dataset.energy);
          const labels = { low:'Energie scăzută — quest-uri ușoare recomandate', medium:'Energie medie — hai!', high:'Energie ridicată — dă tot! 🔥' };
          setTimeout(()=>toast(labels[btn.dataset.energy],'ok'), 280);
          setTimeout(renderActive, 300);
        };
      });
    }, 900);
  }

  function energyMatchesQuest(q) {
    const e = S.state.energy;
    const lvl = e && e.date === S.todayKey() ? e.level : null;
    if (!lvl || lvl === 'medium') return false;
    if (lvl === 'low')  return q.xp <= 20 || q.priority === 'anytime';
    if (lvl === 'high') return q.priority === 'urgent';
    return false;
  }

  // ====================== BRAIN DUMP ======================
  function openBrainDump() {
    openModal('Brain Dump · Captează rapid',
      `<div class="field" style="position:relative">
        <label>Ce îți trece prin minte? (Enter = salvează)</label>
        <textarea class="textarea" id="bd-input" rows="3" placeholder="Scrie fără să te gândești la categorie... sau folosește dictarea vocală." style="padding-right:45px"></textarea>
        <button id="bd-mic-btn" class="icon-btn" style="position:absolute;right:12px;bottom:12px;font-size:18px;background:none;border:none;color:var(--accent);cursor:pointer;z-index:10;" title="Vorbește (Dictare vocală)">🎤</button>
      </div>`,
      () => {
        const text = $('#bd-input').value.trim();
        if (!text) return false;
        S.state.brainDump.push({ id: S.uid(), text, ts: Date.now() });
        S.save(); Sound.add();
        toast('Gând capturat în Brain Dump', 'ok');
        if (currentPage === 'quests') renderBrainDump();
      }, 'Captează'
    );
    setTimeout(() => {
      const ta = $('#bd-input');
      if (!ta) return;
      ta.focus();
      ta.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#modal-confirm').click(); }
      });

      const micBtn = $('#bd-mic-btn');
      if (micBtn) {
        micBtn.onclick = () => {
          micBtn.textContent = '⏳';
          micBtn.style.color = '#fb923c';
          ta.placeholder = "Ascult... vorbește acum în română sau engleză.";
          if (window.pywebview && window.pywebview.api) {
            window.pywebview.api.start_listening('ro-RO').then(res => {
              micBtn.textContent = '🎤';
              micBtn.style.color = 'var(--accent)';
              ta.placeholder = "Scrie fără să te gândești la categorie...";
              if (res.success) {
                const currentText = ta.value.trim();
                ta.value = currentText ? currentText + " " + res.text : res.text;
                ta.focus();
              } else {
                toast("Dictare eșuată: " + res.error, "warn");
              }
            });
          } else {
            setTimeout(() => {
              micBtn.textContent = '🎤';
              micBtn.style.color = 'var(--accent)';
              ta.placeholder = "Scrie fără să te gândești la categorie...";
              toast("Dictarea nu este disponibilă în browser.", "warn");
            }, 1000);
          }
        };
      }
    }, 120);
  }

  function renderBrainDump() {
    const wrap = $('#quests-brain-dump');
    if (!wrap) return;
    const items = S.state.brainDump;
    if (!items.length) { wrap.style.display = 'none'; return; }
    wrap.style.display = '';
    const ago = ts => { const m = Math.floor((Date.now()-ts)/60000); return m<60?m+'m':'acum'; };
    wrap.innerHTML = `<div class="section-head" style="margin-top:0">
      <h3>Brain Dump (${items.length})</h3>
      <button class="btn btn-ghost btn-sm" id="btn-bd-clear">${icon('trash')}Șterge tot</button>
    </div>
    ${items.map(it=>`<div class="brain-item" data-bd="${it.id}">
      <span class="brain-item-text">${esc(it.text)}</span>
      <span class="brain-item-ts">${ago(it.ts)}</span>
      <button class="btn btn-soft btn-sm" data-bd-act="convert" data-bd-id="${it.id}">${icon('plus')}Quest</button>
      <button class="icon-btn danger" data-bd-act="del" data-bd-id="${it.id}">${icon('x')}</button>
    </div>`).join('')}`;

    $$('[data-bd-act]', wrap).forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        const id = btn.dataset.bdId;
        const item = S.state.brainDump.find(x=>x.id===id);
        if (!item) return;
        if (btn.dataset.bdAct === 'del') {
          S.state.brainDump = S.state.brainDump.filter(x=>x.id!==id);
          S.save(); renderBrainDump();
        } else {
          S.state.brainDump = S.state.brainDump.filter(x=>x.id!==id);
          S.save(); newQuestPrefill(item.text);
        }
      };
    });
    const clr = $('#btn-bd-clear');
    if (clr) clr.onclick = () => { S.state.brainDump=[]; S.save(); renderBrainDump(); };
  }

  function newQuestPrefill(name) {
    openModal('Quest nou', questForm({ name }), () => {
      const d = readQuestForm();
      if (!d.name) { toast('Scrie un nume','err'); Sound.error(); return false; }
      S.state.quests.push(Object.assign({ id:S.uid(), subtasks:[], done:false, createdAt:Date.now(), completedAt:null, lastReset:S.todayKey() }, d));
      S.save(); Sound.add(); renderActive(); if (currentPage==='quests') renderQuests();
      toast('Quest adăugat din Brain Dump','ok');
    }, 'Adaugă quest');
    bindPrioSeg(); bindDiffSeg(); bindIntervalSel();
  }

  // ====================== QUEST WHEEL ======================
  function showQuestWheel() {
    const active = S.state.quests.filter(q=>!q.done);
    if (!active.length) { toast('Nu ai quest-uri active!','err'); Sound.error(); return; }
    const picked = active[Math.floor(Math.random()*active.length)];
    let wheelAccepted = false;

    openModal('Surprinde-mă! 🎲',
      `<div class="wheel-pick">
        <div class="wheel-mystery" id="wh-icon">🎲</div>
        <div class="wheel-quest-name" id="wh-name">Se alege...</div>
        <div class="wheel-quest-meta" id="wh-meta"></div>
      </div>`,
      () => {
        if (!wheelAccepted) return false;
        picked._wheelBonus = true;
        S.save();
        toast('Quest selectat! Completează-l pentru +10% XP bonus','ok');
        if (currentPage==='quests') renderQuests();
      }, 'Acceptă (+10% XP)'
    );
    $('#modal-confirm').disabled = true;

    const names = active.map(q=>q.name);
    let i=0, interval = setInterval(()=>{
      const el=$('#wh-name'); if(el) el.textContent=names[i++%names.length];
    }, 75);

    setTimeout(()=>{
      clearInterval(interval);
      const cat = S.catById(picked.category);
      const n=$('#wh-name'), m=$('#wh-meta'), ic=$('#wh-icon');
      if(n) n.textContent=picked.name;
      if(m) m.textContent=`${cat.name} · ${picked.xp} XP · ${picked.coins} monede`;
      if(ic) ic.textContent='⚔️';
      A({targets:'#wh-name', scale:[1.2,1], duration:400, easing:'easeOutBack'});
      A({targets:'#wh-icon', rotate:['-15deg','0deg'], scale:[.5,1.15,1], duration:500, easing:'spring(1,65,10,0)'});
      Sound.complete();
      const btn=$('#modal-confirm');
      if(btn) { btn.disabled=false; }
      wheelAccepted = true;
    }, 1800);
  }

  // ====================== DAILY FOCUS PIN ======================
  function isPinned(questId) {
    const df = S.state.dailyFocus;
    if (df.date !== S.todayKey()) return false;
    return df.questIds.includes(questId);
  }

  function togglePin(questId) {
    const df = S.state.dailyFocus;
    const today = S.todayKey();
    if (df.date !== today) { df.date=today; df.questIds=[]; }
    const idx = df.questIds.indexOf(questId);
    if (idx>=0) { df.questIds.splice(idx,1); Sound.tick(); }
    else if (df.questIds.length < 3) { df.questIds.push(questId); Sound.add(); }
    else { toast('Maxim 3 quest-uri pentru azi!','warn'); return; }
    S.save(); renderActive();
  }

  function getFocusedQuests() {
    const df = S.state.dailyFocus;
    if (df.date !== S.todayKey()) return [];
    return df.questIds.map(id=>S.state.quests.find(q=>q.id===id && !q.done)).filter(Boolean);
  }

  // ====================== BOSS ======================
  function renderBossCard() {
    const el = $('#dash-boss');
    if (!el) return;
    const b = S.state.weeklyBoss;
    if (!b) { el.style.display='none'; return; }
    el.style.display='';
    if (b.defeated) {
      el.innerHTML=`<div class="boss-card"><div class="boss-defeated">${icon('trophy')} Boss înfrânt! Revin săptămâna viitoare.</div></div>`;
      return;
    }
    const pct = Math.max(0,(b.hp/b.maxHp)*100);
    el.innerHTML=`<div class="boss-card">
      <div class="boss-head">
        <div class="boss-skull">💀</div>
        <div class="boss-info">
          <div class="boss-name">${esc(b.name)}</div>
          <div class="boss-sub">Boss săptămânal · Quest-urile îi scad HP</div>
        </div>
        <div style="text-align:right">
          <div class="boss-reward-label">Recompensă înfrângere</div>
          <div class="boss-reward-val">${icon('zap')}${b.reward.xp} XP &nbsp;${icon('coin')}${b.reward.coins}</div>
        </div>
      </div>
      <div class="boss-hp-bar"><div class="boss-hp-fill" style="width:${pct}%"></div></div>
      <div class="boss-hp-text">${b.hp} / ${b.maxHp} HP</div>
    </div>`;
  }

  function showBossDefeated() {
    const b = S.state.weeklyBoss;
    if (!b || !b.defeated) return;
    const res = S.grantXp(b.reward.xp, b.reward.coins);
    S.pushHistory('boss', `Boss înfrânt: ${b.name}`, b.reward.xp, b.reward.coins);
    S.save();
    Sound.levelup();
    burst(window.innerWidth/2, window.innerHeight/2, ['💀','★','BOSS','◆','+XP']);
    toast(`Boss înfrânt! +${b.reward.xp} XP · +${b.reward.coins} monede 💀`,'ok');
    notify('Boss înfrânt! 💀', `${b.name} a fost învins! +${b.reward.xp} XP`);
    if (res.leveledTo) setTimeout(()=>showLevelUp(res.leveledTo), 700);
    renderBossCard(); renderHero();
  }

  // ====================== LOOT BOX ======================
  const LOOT_TABLE = [
    { icon:'⚡', label:'+15 XP bonus',        xp:15, coins:0  },
    { icon:'⚡', label:'+25 XP bonus',        xp:25, coins:0  },
    { icon:'⚡', label:'+40 XP bonus',        xp:40, coins:0  },
    { icon:'🪙', label:'+10 monede',           xp:0,  coins:10 },
    { icon:'🪙', label:'+20 monede',           xp:0,  coins:20 },
    { icon:'💎', label:'+50 XP + 15 monede',  xp:50, coins:15 },
    { icon:'🌟', label:'+30 XP + 10 monede',  xp:30, coins:10 },
  ];

  function checkLootBox() {
    if ((S.state.lootBoxes.pending||0) > 0) {
      S.state.lootBoxes.pending--;
      S.save();
      openLootBox();
    }
  }

  function openLootBox() {
    const reward = LOOT_TABLE[Math.floor(Math.random()*LOOT_TABLE.length)];
    const ov = $('#lootbox-overlay');
    $('#lb-box').textContent='📦';
    $('#lb-title').textContent='5 quest-uri completate!';
    $('#lb-sub').textContent='Deschide cutia misterioasă...';
    $('#lb-reward').textContent='';
    $('#lb-collect').style.display='none';
    ov.classList.add('show');
    Sound.levelup();
    A({targets:'#lb-box', scale:[.3,1.15,1], opacity:[0,1], duration:600, easing:'spring(1,65,10,0)'});
    setTimeout(()=>{
      A({targets:'#lb-box', rotate:[0,15,-15,0], duration:400, easing:'easeInOutSine'});
    }, 700);
    setTimeout(()=>{
      $('#lb-box').textContent=reward.icon;
      $('#lb-title').textContent='Loot Box deschisă!';
      $('#lb-sub').textContent='';
      $('#lb-reward').textContent=reward.label;
      $('#lb-collect').style.display='';
      A({targets:'#lb-box', scale:[.4,1.3,1], duration:500, easing:'spring(1,70,8,0)'});
      A({targets:'#lb-reward', opacity:[0,1], translateY:[12,0], duration:350, delay:80});
      Sound.complete();
      burst(window.innerWidth/2, window.innerHeight/3, [reward.icon,'+XP','★','◆']);
      const res = S.grantXp(reward.xp, reward.coins);
      S.pushHistory('loot', `Loot Box: ${reward.label}`, reward.xp, reward.coins);
      S.save(); renderHero();
      if (res.leveledTo) setTimeout(()=>showLevelUp(res.leveledTo), 400);
    }, 1600);
    $('#lb-collect').onclick = ()=>ov.classList.remove('show');
    ov.onclick = e=>{ if(e.target===ov && $('#lb-collect').style.display!=='none') ov.classList.remove('show'); };
  }

  // ====================== BODY DOUBLE ======================
  let _bdAnim = null;
  function startBodyDouble() {
    const bd=$('#body-double'); if(!bd) return;
    bd.classList.add('active');
    if(_bdAnim) return;
    _bdAnim = A({targets:'.bd-arm.left', rotate:['-22deg','8deg'], duration:650, easing:'easeInOutSine', loop:true, direction:'alternate'});
    A({targets:'.bd-arm.right', rotate:['8deg','-22deg'], duration:650, delay:80, easing:'easeInOutSine', loop:true, direction:'alternate'});
  }
  function stopBodyDouble() {
    const bd=$('#body-double'); if(bd) bd.classList.remove('active');
    _bdAnim=null;
  }

  // ====================== AMBIENT SOUNDS ======================
  let _ambCtx = null, _ambNodes = {}, _ambActive = null, _ambVol = 0.4;

  function getAmbCtx() {
    if (!_ambCtx) _ambCtx = new (window.AudioContext || window.webkitAudioContext)();
    return _ambCtx;
  }

  function buildNoiseBuffer(ctx, type) {
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    if (type === 'lofi' || type === 'forest') {
      let last = 0;
      for (let i=0; i<len; i++) { const w=Math.random()*2-1; d[i]=(last+(0.02*w))/1.02; last=d[i]; d[i]*=3.5; }
    } else {
      for (let i=0; i<len; i++) d[i]=Math.random()*2-1;
    }
    return buf;
  }

  function playAmbient(type) {
    stopAmbient();
    const ctx = getAmbCtx();
    if (ctx.state === 'suspended') ctx.resume();
    const src = ctx.createBufferSource();
    src.buffer = buildNoiseBuffer(ctx, type);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    const profiles = { rain:{type:'bandpass',freq:800,q:0.8}, white:{type:'lowpass',freq:3000,q:1}, forest:{type:'bandpass',freq:350,q:0.5}, cafe:{type:'lowpass',freq:600,q:1}, lofi:{type:'lowpass',freq:1200,q:1} };
    const p = profiles[type] || profiles.white;
    filter.type = p.type; filter.frequency.value = p.freq; filter.Q.value = p.q;
    const gain = ctx.createGain();
    gain.gain.value = _ambVol;
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    src.start();
    _ambNodes = { src, gain }; _ambActive = type;
    $$('.ambient-track').forEach(t=>t.classList.toggle('playing', t.dataset.src===type));
  }

  function stopAmbient() {
    if (_ambNodes.src) { try { _ambNodes.src.stop(); } catch(e){} _ambNodes={}; }
    _ambActive = null;
    $$('.ambient-track').forEach(t=>t.classList.remove('playing'));
  }

  function bindAmbient() {
    $$('.ambient-track').forEach(btn=>{
      btn.onclick=()=>{ if(_ambActive===btn.dataset.src) stopAmbient(); else playAmbient(btn.dataset.src); };
    });
    const vol=$('#ambient-vol-slider');
    if(vol) vol.oninput=e=>{ _ambVol=parseInt(e.target.value)/100; if(_ambNodes.gain) _ambNodes.gain.gain.value=_ambVol; };
  }

  // ====================== DASH BRAIN DUMP ======================
  function renderDashBrainDump() {
    const list=$('#dash-bd-list'); if(!list) return;
    const items=S.state.brainDump.slice().reverse().slice(0,5);
    list.innerHTML=items.map(it=>`<div class="brain-item" data-bd="${it.id}">
      <span class="brain-item-text">${esc(it.text)}</span>
      <button class="icon-btn danger" data-bd-del="${it.id}">${icon('x')}</button>
    </div>`).join('');
    $$('[data-bd-del]',list).forEach(btn=>{
      btn.onclick=()=>{ S.state.brainDump=S.state.brainDump.filter(x=>x.id!==btn.dataset.bdDel); S.save(); renderDashBrainDump(); if(currentPage==='quests') renderBrainDump(); };
    });
  }

  function bindDashBrainDump() {
    const inp=$('#dash-bd-input'), btn=$('#dash-bd-save');
    if(!inp||!btn) return;
    function save(){ const t=inp.value.trim(); if(!t) return; S.state.brainDump.push({id:S.uid(),text:t,ts:Date.now()}); S.save(); Sound.add(); inp.value=''; toast('Gând salvat','ok'); renderDashBrainDump(); if(currentPage==='quests') renderBrainDump(); }
    btn.onclick=save;
    inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){e.preventDefault();save();} });
  }

  // ====================== AVATAR PICKER ======================
  function bindAvatarPicker() {
    $$('.avatar-option').forEach(btn=>{
      btn.onclick=()=>{
        $$('.avatar-option').forEach(b=>b.classList.remove('selected'));
        btn.classList.add('selected');
        S.state.profile.avatar=btn.dataset.avatar;
        S.state.profile.avatarCustom=null;
        S.save(); updateAvatarDisplay(); toast('Avatar actualizat','ok');
      };
    });
    const uploadBtn=$('#avatar-upload-btn'), fileInput=$('#avatar-file-input');
    if(uploadBtn) uploadBtn.onclick=()=>fileInput.click();
    if(fileInput) fileInput.onchange=e=>{
      const file=e.target.files[0]; if(!file) return;
      const r=new FileReader();
      r.onload=ev=>{ S.state.profile.avatarCustom=ev.target.result; S.state.profile.avatar=null; S.save(); updateAvatarDisplay(); $$('.avatar-option').forEach(b=>b.classList.remove('selected')); toast('Avatar actualizat','ok'); };
      r.readAsDataURL(file); e.target.value='';
    };
  }

  function renderAvatarPicker() {
    const av = S.state.profile.avatar || 'warrior';
    $$('.avatar-option').forEach(btn=>btn.classList.toggle('selected', btn.dataset.avatar===av));
  }

  // ====================== CONFIRM DIALOG ======================
  function confirmDialog(title, msg, onYes) {
    openModal(title, `<p style="color:var(--text-2);line-height:1.6">${esc(msg)}</p>`, ()=>{ onYes(); }, 'Confirmă');
    $('#modal-confirm').className = 'btn btn-danger';
    const restore=()=>{ $('#modal-confirm').className='btn btn-primary'; };
    $('#modal-cancel').addEventListener('click', restore, {once:true});
    const oc=$('#modal-confirm').onclick;
    $('#modal-confirm').onclick=()=>{ oc(); restore(); };
  }

  // ====================== NAVIGATION ======================
  function go(page) {
    currentPage = page;
    $$('.nav-item').forEach(n=>n.classList.toggle('active', n.dataset.page===page));
    $$('.page').forEach(p=>p.classList.toggle('active', p.id==='page-'+page));
    const pg = $('#page-'+page);
    if (pg) A({ targets:pg, opacity:[0,1], translateY:[8,0], duration:260, easing:'easeOutCubic' });
    if (page==='dashboard') renderDashboard();
    if (page==='quests') renderQuests();
    if (page==='goals') renderGoals();
    if (page==='skills') renderSkills();
    if (page==='shop') renderShop();
    if (page==='stats') renderStats();
    if (page==='settings') renderSettings();
    if (page==='focus') { renderFocus(); const mt=$('#mini-timer'); if(mt) mt.style.display='none'; }
    else if (pomodoro && pomodoro.running) {
      const mt=$('#mini-timer'); if(mt){ mt.style.display='flex'; updateMiniTimer(); }
    }
    $('#main').scrollTop = 0;
  }

  function fullRender() { renderHero(); renderDashboard(); }

  // ====================== INIT ======================
  function init() {
    // accent + sound
    applyAccent(S.state.settings.accent);
    Sound.enabled = S.state.settings.sound;
    S.resetRecurring();

    // window controls
    $('#tb-min').onclick = () => {
      if (window.pywebview && window.pywebview.api) window.pywebview.api.minimize();
    };
    $('#tb-max').onclick = () => {
      if (window.pywebview && window.pywebview.api) {
        window.pywebview.api.toggle_maximize().then(isMax => {
          $('#tb-max').innerHTML = icon(isMax ? 'restore' : 'maximize');
        });
      }
    };
    $('#tb-close').onclick = () => {
      if (window.pywebview && window.pywebview.api) window.pywebview.api.close();
    };

    // nav
    $$('.nav-item').forEach(n=>n.onclick=()=>go(n.dataset.page));

    // global buttons
    $('#btn-new-quest').onclick = newQuest;
    $('#btn-new-quest-2').onclick = newQuest;
    $('#btn-new-goal').onclick = newGoal;
    $('#btn-new-reward').onclick = newReward;
    $('#dash-focus-btn').onclick = ()=>startFocusFor(null);

    // quests view toggles
    $('#btn-view-list').onclick = () => {
      questsViewMode = 'list';
      $('#btn-view-list').classList.add('active');
      $('#btn-view-matrix').classList.remove('active');
      renderQuests();
    };
    $('#btn-view-matrix').onclick = () => {
      questsViewMode = 'matrix';
      $('#btn-view-list').classList.remove('active');
      $('#btn-view-matrix').classList.add('active');
      renderQuests();
    };

    // modal close
    $('#modal-cancel').onclick = closeModal;
    $('#modal-x').onclick = closeModal;
    $('#modal-bg').addEventListener('click', e=>{ if(e.target===$('#modal-bg')) closeModal(); });
    document.addEventListener('keydown', e=>{ if(e.key==='Escape'){ closeModal(); $('#levelup').classList.remove('show'); } });

    bindFocus();
    bindSettings();
    bindAmbient();
    bindDashBrainDump();
    bindAvatarPicker();

    // mini-timer expand button
    const miniExp = $('#mini-expand');
    if (miniExp) miniExp.onclick = ()=>go('focus');

    // apply saved energy theme on startup
    const savedEnergy = S.state.energy;
    if (savedEnergy && savedEnergy.date === S.todayKey() && savedEnergy.level) {
      applyEnergyTheme(savedEnergy.level);
    }

    const wheelBtn = $('#btn-wheel');
    if (wheelBtn) wheelBtn.onclick = showQuestWheel;

    // sidebar collapse toggle (persisted)
    const sbToggle = $('#sb-toggle');
    if (localStorage.getItem('fq_sidebar') === 'collapsed') {
      document.body.classList.add('sidebar-collapsed');
    }
    if (sbToggle) sbToggle.onclick = () => {
      const collapsed = document.body.classList.toggle('sidebar-collapsed');
      localStorage.setItem('fq_sidebar', collapsed ? 'collapsed' : 'open');
    };

    // brain dump FAB + keyboard shortcut
    const fab = $('#fab-brain');
    if (fab) fab.onclick = openBrainDump;
    document.addEventListener('keydown', e=>{
      if (e.ctrlKey && e.code==='Space') { e.preventDefault(); openBrainDump(); }
    });

    // populate static icons
    $$('[data-ico]').forEach(el=>el.innerHTML = icon(el.dataset.ico));

    // generate weekly boss
    S.generateWeeklyBoss();

    fullRender();
    go('dashboard');

    // streak greeting
    if (S.state.stats.streak>1) setTimeout(()=>toast(`🔥 Streak de ${S.state.stats.streak} zile! Continuă!`,'ok'), 800);

    // energy check-in (after short delay so UI loads first)
    checkEnergy();

    // notifications for interval quests
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
    S.state.quests.filter(q=>q.recurrence==='interval'&&q.done&&q.notifyInterval).forEach(scheduleNotif);

    // periodic reset check — re-render if interval quests became active
    setInterval(() => {
      const snap = S.state.quests.map(q=>q.done).join(',');
      S.resetRecurring();
      if (S.state.quests.map(q=>q.done).join(',') !== snap) {
        renderActive();
        if (currentPage==='quests') renderQuests();
        if (currentPage==='dashboard') renderDashboard();
      }
    }, 60000);
  }

  function startApp() {
    S.loadAsync().then(() => {
      init();
    }).catch(err => {
      console.error("Start app error:", err);
      init();
    });
  }

  if (document.readyState !== 'loading') {
    if (window.pywebview) {
      startApp();
    } else {
      window.addEventListener('pywebviewready', startApp);
      setTimeout(() => { if (!window.pywebview) startApp(); }, 600);
    }
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      if (window.pywebview) {
        startApp();
      } else {
        window.addEventListener('pywebviewready', startApp);
        setTimeout(() => { if (!window.pywebview) startApp(); }, 600);
      }
    });
  }
})();
