/* Web Audio sound engine — retro game feedback */
(function () {
  let ctx = null;
  function ac() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, type, dur, vol, when) {
    try {
      const c = ac();
      const t0 = c.currentTime + (when || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.connect(g); g.connect(c.destination);
      o.type = type; o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.start(t0); o.stop(t0 + dur);
    } catch (e) {}
  }
  function slide(f1, f2, type, dur, vol) {
    try {
      const c = ac(); const t0 = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.connect(g); g.connect(c.destination);
      o.type = type;
      o.frequency.setValueAtTime(f1, t0);
      o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.start(t0); o.stop(t0 + dur);
    } catch (e) {}
  }

  const Sound = {
    enabled: true,
    complete() { if (!this.enabled) return; [523,659,784,1047].forEach((f,i)=>tone(f,'square',.14,.13,i*0.07)); },
    levelup()  { if (!this.enabled) return; [392,523,659,784,1047,1319].forEach((f,i)=>tone(f,'square',.2,.16,i*0.06)); },
    buy()      { if (!this.enabled) return; tone(880,'sine',.12,.12); tone(1245,'sine',.14,.1,.1); },
    unlock()   { if (!this.enabled) return; slide(440,880,'triangle',.25,.14); tone(1175,'sine',.2,.1,.2); },
    tick()     { if (!this.enabled) return; tone(660,'sine',.05,.06); },
    add()      { if (!this.enabled) return; tone(587,'sine',.08,.1); },
    error()    { if (!this.enabled) return; tone(180,'sawtooth',.18,.12); },
    damage()   { if (!this.enabled) return; slide(300,90,'sawtooth',.3,.14); },
    timerEnd() { if (!this.enabled) return; [880,1108,880,1108].forEach((f,i)=>tone(f,'square',.18,.15,i*0.18)); },
    goal()     { if (!this.enabled) return; [659,784,988,1319,1568].forEach((f,i)=>tone(f,'triangle',.25,.15,i*0.08)); }
  };
  window.Sound = Sound;
})();
