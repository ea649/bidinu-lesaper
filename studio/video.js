// מנוע הסרטון של "סטודיו בידינו לספר": מצייר סרטון אנכי 1080×1920 על קנבס ומקליט אותו לקובץ.
// מבנה: פתיח (לוגו ושם הסניף, בלי פרטים של הילד) ← תמונה לכל שאלה (כיתובים מונפשים, קריינות, מוזיקה) ← שלושה מסכי סיום.
//   BVideo.plan(details, scenes)                         → {parts, total}
//   BVideo.frame(ctx, plan, t)                           → מצייר את הרגע t (לתצוגה מקדימה)
//   BVideo.record({canvas, plan, music, onProgress})     → Promise<{blob, ext}>
(function () {
  const W = 1080, H = 1920;
  const C = { sky: '#8fd4e4', skyL: '#cdeaf2', turq: '#17b9d8', lime: '#b4cb25', pink: '#ee2a6c', purple: '#45298a', ink: '#2f2466' };
  const F = '"Fb Tamlil"', FC = '"Fb Tamlil Condensed"';
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const outBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const outCubic = x => 1 - Math.pow(1 - x, 3);

  const END_TITLE = 'כל אחד יכול להיות מנהיג!';
  const END_TEXT = "מנהיגות לא שמורה לבעלי תפקיד. היא מתחילה ברגע שאדם שם לב למה שחסר, או למישהו שזקוק לעזרה, ובוחר לקחת אחריות - ולהשתמש בכישרון ובכוחות שנתן לו ה' כדי לעזור, בלי לחכות שמישהו אחר יעשה זאת.";
  const QUOTE = '"בִּמְקוֹם שֶׁאֵין אֲנָשִׁים, הִשְׁתַּדֵּל לִהְיוֹת אִישׁ"';
  const QUOTE_SRC = '(פרקי אבות ב, ה)';
  const AI_MARK = 'נוצר בבינה מלאכותית';
  const FOOTER = 'שלהבות חב"ד מובילים בחדשנות פדגוגית';

  const art = {};
  function loadArt() {
    const names = { logo: 'logo.png', mic: 'mic-tip.png', shal: 'shalhavot.png', ill0: 'kid-mic.png', ill1: 'kid-write.png', ill2: 'kid-idea.png', ill3: 'kid-hello.png', ill4: 'kid-thanks.png' };
    return Promise.all(Object.keys(names).map(k => new Promise(ok => {
      if (art[k]) return ok();
      const im = new Image(); im.onload = () => { art[k] = im; ok(); }; im.onerror = ok; im.src = '../assets/img/' + names[k];
    })));
  }
  const fontsReady = () => Promise.all(['400 40px ' + F, '500 40px ' + F, '700 40px ' + F, '900 40px ' + FC].map(f => document.fonts.load(f, 'אבג'))).catch(() => {});

  /* ---------- טקסט: חלוקה לשורות וציור מילה-מילה, מימין לשמאל ---------- */
  const mctx = document.createElement('canvas').getContext('2d');
  function layout(text, font, maxW) {
    mctx.font = font; const sp = mctx.measureText(' ').width, lines = []; let ws = [], lw = 0, n = 0;
    for (const w of String(text || '').trim().split(/\s+/).filter(Boolean)) {
      const ww = mctx.measureText(w).width;
      if (ws.length && lw + sp + ww > maxW) { lines.push({ ws, w: lw }); ws = []; lw = 0; }
      lw += (ws.length ? sp : 0) + ww; ws.push({ t: w, w: ww, i: n++ });
    }
    if (ws.length) lines.push({ ws, w: lw });
    return { lines, sp, count: n, font, maxLine: Math.max(0, ...lines.map(l => l.w)) };
  }
  function fit(text, weight, family, maxW, maxLines, sizes) {
    let L;
    for (const s of sizes) { L = layout(text, `${weight} ${s}px ${family}`, maxW); L.size = s; if (L.lines.length <= maxLines) break; }
    // איזון שורות: מצמצמים את הרוחב כל עוד מספר השורות לא גדל, כדי שלא תישאר מילה בודדת בשורה האחרונה
    if (L.lines.length > 1) for (let w = maxW * 0.95; w > maxW * 0.55; w -= maxW * 0.04) {
      const T = layout(text, L.font, w); if (T.lines.length > L.lines.length) break; T.size = L.size; L = T;
    }
    return L;
  }
  // מצייר את המילים שכבר "נכנסו": כל מילה קופצת פנימה בזמן t0 + i*step
  function drawWords(ctx, L, cx, top, lineH, color, t, t0, step) {
    ctx.font = L.font; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl';
    L.lines.forEach((ln, li) => {
      let x = cx + ln.w / 2; const y = top + li * lineH + lineH / 2;
      ln.ws.forEach(w => {
        const p = clamp((t - (t0 + w.i * step)) / 0.32);
        if (p > 0) {
          const s = 0.55 + 0.45 * outBack(p);
          ctx.save(); ctx.globalAlpha *= clamp(p * 2.2); ctx.translate(x - w.w / 2, y + (1 - outCubic(p)) * 26); ctx.scale(s, s); ctx.fillText(w.t, 0, 0); ctx.restore();
        }
        x -= w.w + L.sp;
      });
    });
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  /* ---------- רקעים וקישוטים ---------- */
  function brandBg(ctx, t, color) {
    ctx.fillStyle = color || C.sky; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W / 2, H * 0.4, 80, W / 2, H * 0.4, 1100);
    g.addColorStop(0, 'rgba(255,255,255,.38)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // גלי קול לבנים, כמו בפוסט
  function waves(ctx, cx, cy, t, scale) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.18); ctx.fillStyle = 'rgba(255,255,255,.75)';
    const hs = [40, 90, 150, 70, 210, 120, 60, 100, 36];
    hs.forEach((h, i) => { const hh = h * scale * (0.72 + 0.28 * Math.sin(t * 4 + i * 1.3)); rr(ctx, (i - 4) * 24 * scale, -hh / 2, 9 * scale, hh, 5 * scale); ctx.fill(); });
    ctx.restore();
  }
  function bh(ctx, color) { ctx.font = `400 30px ${F}`; ctx.fillStyle = color || C.ink; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.direction = 'rtl'; ctx.globalAlpha = 0.8; ctx.fillText('ב"ה', W - 36, 28); ctx.globalAlpha = 1; }
  function pop(ctx, im, cx, cy, w, p) {   // תמונה שקופצת פנימה
    if (!im || p <= 0) return; const s = outBack(clamp(p)), h = w * im.height / im.width;
    ctx.save(); ctx.globalAlpha *= clamp(p * 2); ctx.translate(cx, cy); ctx.scale(s, s); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
  }

  /* ---------- המסכים ---------- */
  function drawIntro(ctx, pt, t) {
    brandBg(ctx, t); bh(ctx);
    waves(ctx, 240, 1010, t, 1.1); waves(ctx, 850, 280, t + 2, 0.7);
    pop(ctx, art.logo, W / 2, 560, 860, (t - 0.15) / 0.6);
    // הדמות עם הנורה – עולה מלמטה
    // כל הדמות בתוך המסך (לא נחתכת למטה); הכרטיסים של השם לא עולים עליה
    if (art.mic) { const p = outCubic(clamp((t - 0.7) / 0.7)), h = 540, w = h * art.mic.width / art.mic.height; ctx.globalAlpha = clamp(p * 1.5); ctx.drawImage(art.mic, 40, H - h - 40 + (1 - p) * 120, w, h); ctx.globalAlpha = 1; }
    // שם הסניף
    const p1 = clamp((t - 1.1) / 0.5);
    if (p1 > 0) {
      const L = fit(pt.school, 700, F, 600, 2, [100, 86, 72, 60]); const lh = L.size * 1.12, bw = Math.max(L.maxLine + 110, 420), bhh = L.lines.length * lh + 64, x = W - 70 - bw, y = 1010;
      ctx.save(); ctx.globalAlpha = clamp(p1 * 2); ctx.translate(x + bw / 2, y + bhh / 2); ctx.scale(outBack(p1), outBack(p1));
      ctx.fillStyle = 'rgba(7,120,150,.2)'; rr(ctx, -bw / 2, -bhh / 2 + 12, bw, bhh, 44); ctx.fill();
      ctx.fillStyle = '#fff'; rr(ctx, -bw / 2, -bhh / 2, bw, bhh, 44); ctx.fill(); ctx.restore();
      drawWords(ctx, L, x + bw / 2, y + 32 - L.size * 0.06, lh, C.purple, t, 1.35, 0.22);
    }
  }

  function drawQ(ctx, pt, t) {
    const k = t / pt.dur, im = pt.img;
    // המקום הפנוי בין השאלה (למעלה) לתשובה (למטה) – שם מוצגת תמונה שהועלתה, כדי שהכרטיסים לא יסתירו אותה
    const qBottom = 250 + pt.Q.lines.length * pt.Q.size * 1.2 + 52, aTop = H - 300 - (pt.A.lines.length * pt.A.size * 1.24 + 60);
    const top = qBottom + 46, bottom = aTop - 46, room = bottom - top;
    // תמונה אף פעם לא נחתכת: תמונה ביחס של המסך (9:16, כמו התמונות שהמערכת יוצרת) ממלאת אותו בדיוק;
    // כל תמונה אחרת (ציור או צילום שהועלו) מוצגת שלמה, במסגרת לבנה, במקום הפנוי.
    if (im) {
      const iw = im.width, ih = im.height;
      if (Math.abs(iw / ih - W / H) < 0.01) ctx.drawImage(im, 0, 0, W, H);
      else {
        brandBg(ctx, t, C.skyL);
        const s = Math.min((W - 110) / iw, room / ih) * (0.95 + 0.05 * k), w = iw * s, h = ih * s, x = (W - w) / 2, y = top + (room - h) / 2;
        ctx.fillStyle = 'rgba(7,120,150,.22)'; rr(ctx, x - 16, y - 2, w + 32, h + 34, 34); ctx.fill();
        ctx.fillStyle = '#fff'; rr(ctx, x - 16, y - 16, w + 32, h + 32, 34); ctx.fill();
        ctx.drawImage(im, x, y, w, h);
      }
    } else {                          // בלי תמונה – רקע שבוע השפה עם איור, גם הוא במקום הפנוי
      brandBg(ctx, t); waves(ctx, 210, 760, t, 1.0); waves(ctx, 880, 1240, t + 1.5, 0.9);
      const il = art['ill' + (pt.idx % 5)];
      if (il) {
        const r = Math.min(360, room / 2), cy = top + room / 2, sc = (0.96 + 0.04 * k) * Math.min(1.56 * r / il.width, 1.56 * r / il.height), w = il.width * sc, h = il.height * sc;
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(W / 2, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.drawImage(il, W / 2 - w / 2, cy - h / 2, w, h);
      }
    }
    if (im && Math.abs(im.width / im.height - W / H) < 0.01) {   // הצללות כדי שהכיתובים ייקראו על תמונה מלאה
      let g = ctx.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, 'rgba(47,36,102,.5)'); g.addColorStop(1, 'rgba(47,36,102,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 640);
      g = ctx.createLinearGradient(0, H - 900, 0, H); g.addColorStop(0, 'rgba(47,36,102,0)'); g.addColorStop(1, 'rgba(47,36,102,.55)'); ctx.fillStyle = g; ctx.fillRect(0, H - 900, W, 900);
    }
    if (art.logo) { const w = 250, h = w * art.logo.height / art.logo.width; ctx.drawImage(art.logo, 30, 26, w, h); }
    if (pt.ai) {   // סימון חובה על כל תמונה שנוצרה, לאורך כל התמונה
      ctx.save(); ctx.font = `500 40px ${F}`; ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const w = ctx.measureText(AI_MARK).width + 64, y = H - 190; ctx.fillStyle = 'rgba(47,36,102,.82)'; rr(ctx, W / 2 - w / 2, y, w, 72, 36); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(AI_MARK, W / 2, y + 34); ctx.restore();
    }
    // השאלה – בפס טורקיז למעלה
    const Q = pt.Q, qlh = Q.size * 1.2, qw = Math.max(Q.maxLine + 100, 360), qh = Q.lines.length * qlh + 52, qy = 250, pq = clamp((t - 0.1) / 0.45);
    if (pq > 0) {
      ctx.save(); ctx.globalAlpha = clamp(pq * 2); ctx.translate(W / 2, qy + qh / 2); ctx.scale(outBack(pq), outBack(pq));
      ctx.fillStyle = 'rgba(0,0,0,.16)'; rr(ctx, -qw / 2, -qh / 2 + 10, qw, qh, 42); ctx.fill();
      ctx.fillStyle = C.turq; rr(ctx, -qw / 2, -qh / 2, qw, qh, 42); ctx.fill(); ctx.restore();
      drawWords(ctx, Q, W / 2, qy + 26 - Q.size * 0.07, qlh, '#fff', t, 0.4, 0.16);
    }
    // התשובה – בכרטיס לבן למטה
    const A = pt.A, alh = A.size * 1.24, aw = Math.max(A.maxLine + 96, 360), ah = A.lines.length * alh + 60, ay = H - 300 - ah, pa = clamp((t - pt.tA) / 0.45);
    if (pa > 0 && A.count) {
      ctx.save(); ctx.globalAlpha = clamp(pa * 2); ctx.translate(W / 2, ay + ah / 2 + (1 - outCubic(pa)) * 80);
      ctx.fillStyle = 'rgba(0,0,0,.16)'; rr(ctx, -aw / 2, -ah / 2 + 12, aw, ah, 44); ctx.fill();
      ctx.fillStyle = '#fff'; rr(ctx, -aw / 2, -ah / 2, aw, ah, 44); ctx.fill();
      ctx.fillStyle = C.lime; rr(ctx, aw / 2 - 150, -ah / 2 - 9, 110, 18, 9); ctx.fill(); ctx.restore();
      drawWords(ctx, A, W / 2, ay + 30 - A.size * 0.07, alh, C.purple, t, pt.tA + 0.3, 0.26);
    }
  }

  function drawEnd1(ctx, pt, t) {
    brandBg(ctx, t); bh(ctx); waves(ctx, 860, 1560, t, 1.0);
    const T = pt.T, p = clamp((t - 0.15) / 0.5), tlh = T.size * 1.02, tw = T.maxLine + 120, th = T.lines.length * tlh + 70;
    if (p > 0) {
      ctx.save(); ctx.translate(W / 2, 470); ctx.rotate(-0.07); ctx.scale(outBack(p), outBack(p)); ctx.globalAlpha = clamp(p * 2);
      ctx.fillStyle = C.pink; rr(ctx, -tw / 2, -th / 2, tw, th, 14); ctx.fill();
      ctx.globalAlpha = 1; drawWords(ctx, T, 0, -th / 2 + 38 - T.size * 0.05, tlh, '#fff', t, 0.3, 0.14); ctx.restore();
    }
    const B = pt.B, blh = B.size * 1.3;
    drawWords(ctx, B, W / 2, 760, blh, C.purple, t, 1.3, 0.2);
  }
  function drawEnd2(ctx, pt, t) {
    brandBg(ctx, t, C.turq); bh(ctx, '#fff'); waves(ctx, 220, 420, t, 1.0); waves(ctx, 860, 1500, t + 1, 1.2);
    const Qt = pt.Qt, lh = Qt.size * 1.55, top = 760 - (Qt.lines.length * lh) / 2 + 80;
    drawWords(ctx, Qt, W / 2, top, lh, '#fff', t, 0.4, 0.42);
    const tS = 0.4 + Qt.count * 0.42 + 0.3, ps = clamp((t - tS) / 0.5);
    if (ps > 0) {
      ctx.save(); ctx.globalAlpha = ps; ctx.font = `500 54px ${F}`; const w = ctx.measureText(QUOTE_SRC).width + 80, y = top + Qt.lines.length * lh + 60;
      ctx.fillStyle = C.lime; rr(ctx, W / 2 - w / 2, y, w, 92, 46); ctx.fill();
      ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl'; ctx.fillText(QUOTE_SRC, W / 2, y + 43); ctx.restore();
    }
  }
  function drawEnd3(ctx, pt, t) {
    brandBg(ctx, t); bh(ctx); waves(ctx, 240, 1330, t, 1.1); waves(ctx, 860, 330, t + 2, 0.8);
    pop(ctx, art.logo, W / 2, 820, 940, (t - 0.1) / 0.6);
    const p = clamp((t - 0.9) / 0.5);
    if (p > 0 && art.shal) { ctx.save(); ctx.globalAlpha = p; const w = 420, h = w * art.shal.height / art.shal.width; ctx.fillStyle = '#fff'; rr(ctx, W / 2 - w / 2 - 40, 1370, w + 80, h + 50, 40); ctx.fill(); ctx.drawImage(art.shal, W / 2 - w / 2, 1395, w, h); ctx.restore(); }
    ctx.fillStyle = C.turq; ctx.fillRect(0, H - 130, W, 130);
    ctx.font = `400 46px ${F}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl'; ctx.fillText(FOOTER, W / 2, H - 68);
  }
  const DRAW = { intro: drawIntro, q: drawQ, end1: drawEnd1, end2: drawEnd2, end3: drawEnd3 };

  /* ---------- תכנון ציר הזמן ---------- */
  function plan(details, scenes) {
    const parts = [];
    parts.push({ type: 'intro', dur: 4.8, school: details.school });
    scenes.forEach((s, i) => {
      const Q = fit(s.q, 700, F, W - 250, 4, [64, 56, 50, 44]);
      const A = fit(s.a, 500, F, W - 230, 8, [62, 56, 50, 44, 40, 36]);
      const tA = 0.4 + Q.count * 0.16 + 0.55;
      const read = tA + 0.3 + A.count * 0.26 + 2.4;
      const narrDur = s.narr ? s.narr.duration : 0;
      parts.push({ type: 'q', idx: i, img: s.img || null, ai: !!(s.img && s.ai), narr: s.narr || null, Q, A, tA, dur: Math.max(5.5, read, narrDur ? narrDur + 1.5 : 0) });
    });
    const B = fit(END_TEXT, 500, F, W - 200, 12, [58, 54, 50]);
    parts.push({ type: 'end1', T: fit(END_TITLE, 900, FC, 760, 2, [130, 116]), B, dur: 1.3 + B.count * 0.2 + 3.2 });
    const Qt = fit(QUOTE, 700, F, W - 220, 4, [92, 84, 76]);
    parts.push({ type: 'end2', Qt, dur: 0.4 + Qt.count * 0.42 + 3.4 });
    parts.push({ type: 'end3', dur: 4.2 });
    let at = 0; parts.forEach(p => { p.at = at; at += p.dur; });
    return { parts, total: at };
  }

  const buf = document.createElement('canvas'); buf.width = W; buf.height = H; const bctx = buf.getContext('2d');
  const FADE = 0.45;
  function frame(ctx, pl, t) {
    t = clamp(t, 0, pl.total - 0.001);
    let i = pl.parts.findIndex(p => t < p.at + p.dur); if (i < 0) i = pl.parts.length - 1;
    const p = pl.parts[i], lt = t - p.at;
    ctx.save(); ctx.globalAlpha = 1;
    if (i > 0 && lt < FADE) {   // מעבר: התמונה החדשה נכנסת מעל הקודמת
      const prev = pl.parts[i - 1]; DRAW[prev.type](ctx, prev, prev.dur);
      bctx.save(); bctx.clearRect(0, 0, W, H); DRAW[p.type](bctx, p, lt); bctx.restore();
      const a = outCubic(lt / FADE); ctx.globalAlpha = a; ctx.drawImage(buf, 0, 0); ctx.globalAlpha = 1;
    } else DRAW[p.type](ctx, p, lt);
    ctx.restore();
  }

  /* ---------- הקלטה ---------- */
  function pickMime() {
    const list = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    return list.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  }
  let stopFlag = null;
  async function record({ canvas, plan: pl, music, onProgress }) {
    await Promise.all([loadArt(), fontsReady()]);
    const mime = pickMime(); if (!mime) throw new Error('הדפדפן הזה לא יודע להקליט סרטון. נסו בכרום.');
    canvas.width = W; canvas.height = H; const ctx = canvas.getContext('2d');
    const AC = window.AudioContext || window.webkitAudioContext, ac = new AC(); await ac.resume();
    const dest = ac.createMediaStreamDestination(), master = ac.createGain(); master.connect(dest); master.connect(ac.destination);
    const t0 = ac.currentTime + 0.35, MUSIC = 0.85;
    if (music) {
      const src = ac.createBufferSource(), mg = ac.createGain(); src.buffer = music; src.loop = true; src.connect(mg); mg.connect(master);
      mg.gain.setValueAtTime(0, t0); mg.gain.linearRampToValueAtTime(MUSIC, t0 + 0.8);
      pl.parts.forEach(p => { if (p.narr) { const s = t0 + p.at + 0.5; mg.gain.setTargetAtTime(0.11, s - 0.2, 0.09); mg.gain.setTargetAtTime(MUSIC, s + p.narr.duration, 0.3); } });
      mg.gain.setTargetAtTime(0, t0 + pl.total - 1.6, 0.45);
      src.start(t0); src.stop(t0 + pl.total + 0.3);
    }
    pl.parts.forEach(p => { if (p.narr) { const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = 1.25; s.buffer = p.narr; s.connect(g); g.connect(master); s.start(t0 + p.at + 0.5); } });

    frame(ctx, pl, 0);
    const stream = canvas.captureStream(30); dest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
    // סרטון ארוך (עם הרבה קריינות) נשמר באיכות מעט נמוכה יותר, כדי שיהיה קטן מספיק לשליחה למורה (עד 32 מ"ב)
    const bits = Math.round(Math.max(400000, Math.min(2500000, 26 * 8 * 1048576 / pl.total - 128000)));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bits, audioBitsPerSecond: 128000 }), chunks = [];
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    let lock = null; try { lock = await navigator.wakeLock.request('screen'); } catch { }
    return new Promise((ok, bad) => {
      let cancelled = false; stopFlag = () => { cancelled = true; };
      rec.onerror = e => bad(e.error || new Error('ההקלטה נכשלה'));
      rec.onstop = () => { ac.close(); if (lock) lock.release().catch(() => { }); stopFlag = null; cancelled ? bad(new Error('בוטל')) : ok({ blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm' }); };
      rec.start(1000);
      (function tick() {
        const t = ac.currentTime - t0;
        if (cancelled || t >= pl.total) { frame(ctx, pl, pl.total); setTimeout(() => rec.stop(), 200); return; }
        frame(ctx, pl, Math.max(0, t)); if (onProgress) onProgress(clamp(t / pl.total));
        requestAnimationFrame(tick);
      })();
    });
  }

  window.BVideo = { W, H, plan, frame, record, cancel() { if (stopFlag) stopFlag(); }, ready: () => Promise.all([loadArt(), fontsReady()]), mp4: () => pickMime().startsWith('video/mp4') };
})();
