/* ============================================================
   Focus Quest — Store: state, persistence, game logic
   ============================================================ */
(function () {
  const KEY = 'focus-quest-v2';
  const ACCENTS = ['#22c55e', '#8b5cf6', '#38bdf8', '#f43f5e', '#fb923c', '#eab308'];

  const RANKS = [
    { min: 1,  name: 'Novice',      color: '#94a3b8' },
    { min: 3,  name: 'Apprentice',  color: '#38bdf8' },
    { min: 5,  name: 'Adept',       color: '#22c55e' },
    { min: 8,  name: 'Expert',      color: '#a78bfa' },
    { min: 12, name: 'Master',      color: '#fb923c' },
    { min: 17, name: 'Grandmaster', color: '#f43f5e' },
    { min: 25, name: 'Legend',      color: '#fbbf24' }
  ];

  // Skill tree definition — 15 skills, 5 per branch, ~27 SP to max (~level 28)
  const SKILLS = {
    // --- Concentrare ---
    focus_1:   { branch:'focus',    name:'Claritate I',    icon:'brain',    cost:1, req:null,         desc:'+5% XP din quest-uri completate.' },
    focus_2:   { branch:'focus',    name:'Claritate II',   icon:'brain',    cost:1, req:'focus_1',    desc:'+12% XP din quest-uri (înlocuiește I).' },
    focus_3:   { branch:'focus',    name:'Claritate III',  icon:'brain',    cost:2, req:'focus_2',    desc:'+20% XP din quest-uri (înlocuiește II).' },
    deepwork:  { branch:'focus',    name:'Deep Work',      icon:'focus',    cost:2, req:'focus_3',    desc:'+20% XP din sesiuni Pomodoro finalizate.' },
    flowstate: { branch:'focus',    name:'Flow State',     icon:'sparkles', cost:3, req:'deepwork',   desc:'+10% XP din toate sursele. Sesiunile Pomodoro dau +2 monede bonus.' },
    // --- Avere ---
    hustle_1:  { branch:'wealth',   name:'Hustler I',      icon:'coins',    cost:1, req:null,         desc:'+10% monede din quest-uri.' },
    hustle_2:  { branch:'wealth',   name:'Hustler II',     icon:'coins',    cost:1, req:'hustle_1',   desc:'+20% monede (înlocuiește I).' },
    hustle_3:  { branch:'wealth',   name:'Hustler III',    icon:'coins',    cost:2, req:'hustle_2',   desc:'+35% monede (înlocuiește II).' },
    goalgetter:{ branch:'wealth',   name:'Goal Getter',    icon:'target',   cost:2, req:'hustle_3',   desc:'Fiecare obiectiv atins dă +1 skill point bonus.' },
    empire:    { branch:'wealth',   name:'Imperiu',        icon:'crown',    cost:3, req:'goalgetter', desc:'Quest-urile urgente dau +5 monede bonus.' },
    // --- Vitalitate ---
    vigor:     { branch:'vitality', name:'Vigor I',        icon:'heart',    cost:1, req:null,         desc:'+5 HP recuperat la fiecare quest completat.' },
    vigor_2:   { branch:'vitality', name:'Vigor II',       icon:'heart',    cost:1, req:'vigor',      desc:'+10 HP recuperat (înlocuiește I).' },
    streaker:  { branch:'vitality', name:'Streak Master',  icon:'flame',    cost:2, req:'vigor_2',    desc:'Bonus de streak dublat (XP suplimentar pe zi de streak).' },
    ironwill:  { branch:'vitality', name:'Iron Will',      icon:'shield',   cost:2, req:'streaker',   desc:'HP nu poate scădea sub 15.' },
    overdrive: { branch:'vitality', name:'Overdrive',      icon:'rocket',   cost:3, req:'ironwill',   desc:'Quest-urile urgente dau +40% XP.' }
  };

  const BRANCHES = {
    focus:    { name:'Concentrare', sub:'XP & deep work', icon:'brain',  color:'#8b5cf6' },
    wealth:   { name:'Avere',       sub:'Monede & obiective', icon:'coins', color:'#fbbf24' },
    vitality: { name:'Vitalitate',  sub:'HP, streak & urgență', icon:'heart', color:'#f43f5e' }
  };

  const CATEGORIES = [
    { id:'freelance',  name:'Freelance',  color:'#22c55e' },
    { id:'portfolio',  name:'Portofoliu', color:'#8b5cf6' },
    { id:'learning',   name:'Învățare',   color:'#38bdf8' },
    { id:'fitness',    name:'Fitness',    color:'#fb923c' },
    { id:'personal',   name:'Personal',   color:'#f43f5e' },
    { id:'other',      name:'Altele',     color:'#94a3b8' }
  ];

  const BOSS_NAMES = ['Umbra Amânării','Lord-ul Distragerii','Hoțul de Timp','Maestrul Haosului','Baronul Lenevirii','Cronicarul Scuzelor'];

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,6); }
  function todayKey(d) { return (d || new Date()).toISOString().slice(0,10); }

  function defaults() {
    return {
      version: 2,
      profile: { name: 'Player', onboarded: false, createdAt: Date.now() },
      stats: {
        totalXp: 0, level: 1, xp: 0, skillPoints: 0,
        coins: 0, hp: 100,
        streak: 0, bestStreak: 0, lastActiveDate: null,
        totalFocusMin: 0, totalCompleted: 0
      },
      quests: [
        { id: uid(), name: 'Adună 3 proiecte vechi într-un folder pentru portofoliu',
          notes: 'Caută cod/scripturi/modele 3D pe care le poți arăta. Le folosim apoi la README-uri.',
          category:'portfolio', priority:'urgent', xp:30, coins:15, recurrence:'none',
          subtasks:[
            { id:uid(), text:'Caută proiectele pe PC', done:false },
            { id:uid(), text:'Copiază-le într-un folder', done:false },
            { id:uid(), text:'Notează ce face fiecare', done:false }
          ],
          pomodoro:25, done:false, createdAt:Date.now(), completedAt:null, lastReset: todayKey() },
        { id: uid(), name: 'Trimite 3 propuneri de freelance',
          notes:'Upwork / grupuri Facebook / anunțuri locale. Folosește Claude pentru text.',
          category:'freelance', priority:'urgent', xp:25, coins:10, recurrence:'daily',
          subtasks:[], pomodoro:25, done:false, createdAt:Date.now(), completedAt:null, lastReset: todayKey() }
      ],
      goals: [
        { id: uid(), name:'Strânge primii bani', target:2000, current:0, unit:'MDL', color:'#22c55e', createdAt:Date.now(), done:false }
      ],
      rewards: [
        { id: uid(), emoji:'🎮', name:'30 min gaming',  cost:30, bought:0 },
        { id: uid(), emoji:'📺', name:'30 min YouTube', cost:25, bought:0 },
        { id: uid(), emoji:'☕', name:'Pauză cafea',    cost:15, bought:0 },
        { id: uid(), emoji:'🍕', name:'Mâncare bună',   cost:60, bought:0 }
      ],
      skills: [],
      history: [],
      activity: {}, // { 'YYYY-MM-DD': {xp, completed, focusMin} }
      settings: { sound:true, notifications:true, pomodoro:25, breakMin:5, accent:'#22c55e' },
      brainDump: [],
      dailyFocus: { date: null, questIds: [] },
      energy: { date: null, level: null },
      lootBoxes: { pending: 0, completedSince: 0 },
      weeklyBoss: null
    };
  }

  let state = defaults();

  function loadAsync() {
    return fetch('/api/state/')
      .then(res => {
        if (!res.ok) throw new Error("Server error " + res.status);
        return res.json();
      })
      .then(raw => {
        console.log("State loaded successfully from Django server API.");
        state = migrate(raw || defaults());
        return state;
      })
      .catch(err => {
        console.warn("Could not load state from Django server (offline/file mode). Checking alternative storage.", err);
        
        if (window.pywebview && window.pywebview.api && typeof window.pywebview.api.get_state === 'function') {
          return window.pywebview.api.get_state().then(raw => {
            state = migrate(raw || defaults());
            return state;
          }).catch(err2 => {
            console.error("Failed to load state from Python bridge:", err2);
            state = defaults();
            return state;
          });
        } else {
          try {
            const raw = JSON.parse(localStorage.getItem(KEY));
            if (raw && raw.version === 2) {
              state = migrate(raw);
              return state;
            }
          } catch (e) {}
          state = defaults();
          return state;
        }
      });
  }

  function migrate(s) {
    const d = defaults();
    // ensure all keys exist
    s.stats = Object.assign({}, d.stats, s.stats);
    s.settings = Object.assign({}, d.settings, s.settings);
    s.profile = Object.assign({}, d.profile, s.profile);
    if (!s.activity) s.activity = {};
    if (!s.skills) s.skills = [];
    if (!s.history) s.history = [];
    if (!s.goals) s.goals = [];
    if (!s.rewards) s.rewards = [];
    if (!s.brainDump) s.brainDump = [];
    if (!s.dailyFocus) s.dailyFocus = { date: null, questIds: [] };
    if (!s.energy) s.energy = { date: null, level: null };
    if (!s.lootBoxes) s.lootBoxes = { pending: 0, completedSince: 0 };
    if (s.weeklyBoss === undefined) s.weeklyBoss = null;
    if (!s.quests) s.quests = [];
    s.quests.forEach(q => { if (!q.subtasks) q.subtasks = []; });
    return s;
  }

  let saveTimeout = null;
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {}

    if (window.pywebview && window.pywebview.api && typeof window.pywebview.api.save_state === 'function') {
      try {
        window.pywebview.api.save_state(state);
      } catch (e) {}
    }

    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
      fetch('/api/state/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(state)
      })
      .then(res => {
        if (!res.ok) throw new Error("Server error " + res.status);
        return res.json();
      })
      .then(data => {
        if (data.error) {
          console.error("Error saving state to server:", data.error);
        } else {
          console.log("State synced with Django server successfully.");
        }
      })
      .catch(err => {
        console.warn("Failed to sync state with server (offline/file mode):", err);
      });
    }, 400);
  }

  // ---- XP / Level ----
  function xpToNext(level) { return 100 + (level - 1) * 60; }

  function hasSkill(id) { return state.skills.includes(id); }

  function xpMultiplier() {
    let m = 1;
    if (hasSkill('focus_3'))      m += 0.20;
    else if (hasSkill('focus_2')) m += 0.12;
    else if (hasSkill('focus_1')) m += 0.05;
    if (hasSkill('flowstate'))    m += 0.10;
    return m;
  }
  function coinMultiplier() {
    let m = 1;
    if (hasSkill('hustle_3'))      m += 0.35;
    else if (hasSkill('hustle_2')) m += 0.20;
    else if (hasSkill('hustle_1')) m += 0.10;
    return m;
  }

  function logActivity(field, amount) {
    const k = todayKey();
    if (!state.activity[k]) state.activity[k] = { xp:0, completed:0, focusMin:0 };
    state.activity[k][field] += amount;
  }

  function pushHistory(type, text, xp, coins) {
    state.history.push({ id: uid(), type, text, xp: xp||0, coins: coins||0, ts: Date.now() });
    if (state.history.length > 300) state.history = state.history.slice(-300);
  }

  // Returns {leveledTo: newLevel|null, gainedXp, gainedCoins}
  function grantXp(rawXp, rawCoins, opts) {
    opts = opts || {};
    let xpMul = xpMultiplier();
    if (opts.pomodoro && hasSkill('deepwork'))  xpMul += 0.20;
    if (opts.urgent   && hasSkill('overdrive')) xpMul += 0.40;

    const gainedXp = Math.round(rawXp * xpMul);
    let coinBonus = 0;
    if (opts.pomodoro && hasSkill('flowstate')) coinBonus += 2;
    if (opts.urgent   && hasSkill('empire'))    coinBonus += 5;
    const gainedCoins = Math.round((rawCoins||0) * coinMultiplier()) + coinBonus;

    state.stats.totalXp += gainedXp;
    state.stats.xp += gainedXp;
    state.stats.coins += gainedCoins;
    logActivity('xp', gainedXp);

    let leveledTo = null;
    while (state.stats.xp >= xpToNext(state.stats.level)) {
      state.stats.xp -= xpToNext(state.stats.level);
      state.stats.level++;
      state.stats.skillPoints++;
      leveledTo = state.stats.level;
    }
    return { leveledTo, gainedXp, gainedCoins };
  }

  function rankFor(level) {
    let r = RANKS[0];
    for (const x of RANKS) if (level >= x.min) r = x;
    return r;
  }

  // ---- Revert / recompute (used when un-completing a quest) ----
  function spentSkillPoints() {
    return state.skills.reduce((s, id) => s + (SKILLS[id] ? SKILLS[id].cost : 0), 0);
  }
  // Rebuild level / xp-in-level / skillPoints from totalXp (single source of truth)
  function recomputeFromTotal() {
    let lvl = 1, xp = Math.max(0, state.stats.totalXp);
    while (xp >= xpToNext(lvl)) { xp -= xpToNext(lvl); lvl++; }
    state.stats.level = lvl;
    state.stats.xp = xp;
    state.stats.skillPoints = Math.max(0, (lvl - 1) - spentSkillPoints());
  }
  // Subtract a previously granted reward (for accidental completions)
  function revertGrant(xp, coins) {
    state.stats.totalXp = Math.max(0, state.stats.totalXp - (xp || 0));
    state.stats.coins   = Math.max(0, state.stats.coins   - (coins || 0));
    logActivity('xp', -(xp || 0));
    recomputeFromTotal();
  }

  // ---- Streak ----
  function touchStreak() {
    const today = todayKey();
    if (state.stats.lastActiveDate === today) return;
    const yest = todayKey(new Date(Date.now() - 86400000));
    if (state.stats.lastActiveDate === yest) state.stats.streak++;
    else state.stats.streak = 1;
    state.stats.lastActiveDate = today;
    if (state.stats.streak > state.stats.bestStreak) state.stats.bestStreak = state.stats.streak;
  }

  // ---- Recurring reset ----
  function resetRecurring() {
    const today = todayKey();
    const now = new Date();
    const weekId = `${now.getFullYear()}-W${getWeek(now)}`;
    let changed = false;
    state.quests.forEach(q => {
      if (!q.done) return;
      if (q.recurrence === 'daily' && q.lastReset !== today) {
        q.done = false; q.completedAt = null; q.lastReset = today;
        q.subtasks.forEach(s => s.done = false);
        changed = true;
      } else if (q.recurrence === 'weekly' && q.lastResetWeek !== weekId) {
        q.done = false; q.completedAt = null; q.lastResetWeek = weekId;
        q.subtasks.forEach(s => s.done = false);
        changed = true;
      } else if (q.recurrence === 'interval' && q.done && q.completedAt) {
        const ms = (q.intervalHours || 2) * 3600000;
        if (Date.now() - q.completedAt >= ms) {
          q.done = false; q.completedAt = null;
          q.subtasks.forEach(s => s.done = false);
          changed = true;
        }
      }
    });
    if (changed) save();
  }
  function getWeek(d) {
    const date = new Date(d.getTime());
    date.setHours(0,0,0,0);
    date.setDate(date.getDate() + 3 - ((date.getDay()+6)%7));
    const week1 = new Date(date.getFullYear(),0,4);
    return 1 + Math.round(((date - week1)/86400000 - 3 + ((week1.getDay()+6)%7))/7);
  }

  function generateWeeklyBoss() {
    const wk = `${new Date().getFullYear()}-W${getWeek(new Date())}`;
    if (state.weeklyBoss && state.weeklyBoss.weekId === wk) return;
    const hp = 30 + state.stats.level * 5;
    state.weeklyBoss = {
      name: BOSS_NAMES[Math.floor(Math.random() * BOSS_NAMES.length)],
      hp, maxHp: hp, weekId: wk, defeated: false,
      reward: { xp: hp * 2, coins: Math.round(hp / 3) }
    };
    save();
  }

  function damageBoss(dmg) {
    if (!state.weeklyBoss || state.weeklyBoss.defeated) return null;
    state.weeklyBoss.hp = Math.max(0, state.weeklyBoss.hp - (dmg || 1));
    if (state.weeklyBoss.hp <= 0) { state.weeklyBoss.defeated = true; save(); return 'defeated'; }
    save();
    return 'damaged';
  }

  window.Store = {
    ACCENTS, RANKS, SKILLS, BRANCHES, CATEGORIES,
    get state() { return state; },
    save, uid, todayKey, xpToNext, hasSkill, grantXp, rankFor,
    loadAsync,
    revertGrant, recomputeFromTotal,
    touchStreak, resetRecurring, logActivity, pushHistory,
    xpMultiplier, coinMultiplier,
    generateWeeklyBoss, damageBoss,
    catById(id) { return CATEGORIES.find(c => c.id === id) || CATEGORIES[CATEGORIES.length-1]; },
    reset() { state = defaults(); save(); },
    replace(newState) { state = migrate(Object.assign(defaults(), newState)); save(); },
    export() { return JSON.stringify(state, null, 2); }
  };
})();
