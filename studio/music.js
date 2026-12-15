// מוזיקת רקע לסטודיו: ארבע מנגינות מקוריות שנוצרות בדפדפן (בלי קבצים ובלי זכויות יוצרים).
// BMusic.list → [{id, name}],  BMusic.buffer(id) → Promise<AudioBuffer> (לולאה של 8 תיבות)
(function () {
  const TUNES = [
    { id: 'happy', name: 'שמחה', bpm: 116, root: 60, chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], style: 'arp', clap: true },
    { id: 'calm', name: 'רגועה', bpm: 84, root: 65, chords: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]], style: 'pad' },
    { id: 'moving', name: 'מרגשת', bpm: 96, root: 57, chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], style: 'piano' },
    { id: 'bouncy', name: 'קופצנית', bpm: 128, root: 55, chords: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]], style: 'bounce', hat: true }
  ];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const cache = {};

  function note(ac, out, type, midi, t, dur, vol, attack) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = hz(midi);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + (attack || 0.012));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(ac, out, t, dur, vol, freq) {
    const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(out); s.start(t);
  }

  async function build(tn) {
    const beat = 60 / tn.bpm, bars = 8, len = bars * 4 * beat, sr = 44100;
    const ac = new OfflineAudioContext(2, Math.ceil(len * sr), sr);
    const out = ac.createGain(); out.gain.value = 0.9;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    out.connect(lp); lp.connect(ac.destination);
    for (let bar = 0; bar < bars; bar++) {
      const ch = tn.chords[bar % 4].map(n => tn.root + n), t0 = bar * 4 * beat, second = bar >= 4;
      // בס
      note(ac, out, 'sine', ch[0] - 12, t0, beat * 1.8, 0.30);
      note(ac, out, 'sine', ch[0] - 12, t0 + 2 * beat, beat * 1.6, 0.24);
      // רקע רך
      ch.forEach(n => note(ac, out, 'sine', n, t0, 4 * beat * 0.98, tn.style === 'pad' || tn.style === 'piano' ? 0.075 : 0.04, 0.25));
      if (tn.style === 'arp' || tn.style === 'bounce') {
        const order = second ? [0, 2, 1, 2, 0, 1, 2, 1] : [0, 1, 2, 1, 0, 1, 2, 1];
        order.forEach((k, i) => {
          if (tn.style === 'bounce' && i % 4 === 3) return;
          note(ac, out, 'triangle', ch[k] + 12, t0 + i * beat / 2, tn.style === 'bounce' ? beat * 0.3 : beat * 0.55, 0.15);
        });
        if (second && bar % 2 === 1) note(ac, out, 'triangle', ch[2] + 24, t0 + 3 * beat, beat * 0.9, 0.10);
      } else if (tn.style === 'pad') {
        [0, 1, 2, 1].forEach((k, i) => note(ac, out, 'triangle', ch[k] + 12, t0 + i * beat, beat * 1.4, 0.10, 0.03));
        if (second) note(ac, out, 'sine', ch[2] + 24, t0 + 2 * beat, beat * 2, 0.06, 0.05);
      } else if (tn.style === 'piano') {
        const mel = second ? [2, 1, 0, 1, 2, 2] : [0, 1, 2, 2, 1, 0];
        [0, 1, 1.5, 2, 3, 3.5].forEach((b, i) => note(ac, out, 'triangle', ch[mel[i]] + 12, t0 + b * beat, beat * 1.1, 0.12, 0.008));
      }
      for (let b = 0; b < 4; b++) {
        if (tn.clap && (b === 1 || b === 3)) noise(ac, out, t0 + b * beat, 0.12, 0.10, 1800);
        if (tn.hat) noise(ac, out, t0 + (b + 0.5) * beat, 0.06, 0.07, 7000);
      }
    }
    const buf = await ac.startRendering();
    // דהייה קצרה בקצוות כדי שהלולאה לא "תקפוץ"
    const f = Math.floor(sr * 0.03);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < f; i++) { d[i] *= i / f; d[d.length - 1 - i] *= i / f; } }
    return buf;
  }

  window.BMusic = {
    list: TUNES.map(t => ({ id: t.id, name: t.name })),
    buffer(id) { const tn = TUNES.find(t => t.id === id); if (!tn) return Promise.resolve(null); return cache[id] || (cache[id] = build(tn)); }
  };
})();
