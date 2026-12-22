// הגדרות משותפות לסטודיו, לגלריה ולמסך המחנכת של "בידינו לספר".
window.BIDINU = {
  // כתובת השרת (Google Apps Script). במחשב המקומי – שרת הבדיקות.
  // במחשב המקומי אפשר לעבוד מול השרת האמיתי: להוסיף ?prod לכתובת (נשמר עד סגירת הלשונית).
  api: (function () {
    var PROD = 'https://script.google.com/macros/s/AKfycbwPxWlL8H_-0K67inBRTU0-7p36ua0FP2F_R_E9M05LaGzzajGqbbnhwrJF7A9n5vI/exec';
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), prod = false;
    try { if (/[?&]prod\b/.test(location.search)) sessionStorage.setItem('bidinu-prod', '1'); prod = sessionStorage.getItem('bidinu-prod') === '1'; } catch (e) { }
    return local && !prod ? '/exec' : PROD;
  })(),

  // 18 הסניפים, והשם הקצר של כל סניף בקישור הישיר לגלריה שלו (‎#gallery/gedera)
  branches: [['אביטל תענ"ך', 'avital-taanach'], ['אור עקיבא', 'or-akiva'], ['אשקלון', 'ashkelon'], ['באר יעקב', 'beer-yaakov'], ['באר שבע', 'beer-sheva'], ['ביאליק', 'bialik'], ['גדרה', 'gedera'], ['גני תקווה', 'ganei-tikva'], ['חולון', 'holon'], ['חיפה', 'haifa'], ['יקנעם', 'yokneam'], ['ירושלים', 'jerusalem'], ['מגדל', 'migdal'], ['מזכרת בתיה', 'mazkeret-batya'], ['נתניה', 'netanya'], ['קרית גת', 'kiryat-gat'], ['ראשל"צ', 'rishon'], ['רמת ישי', 'ramat-yishai']],

  // הסרטון לדוגמה "חיילי האור יוצאים לראיין" – קישור לקובץ וידאו, כשיהיה
  sampleVideo: '',

  grades: ["ד'", "ה'", "ו'"]   // הסטודיו לכיתות ד'–ו' בלבד
};

(function () {
  const B = window.BIDINU;
  // מזהה אקראי של המכשיר – רק כדי להגביל עומס (כמה תמונות ושאלות בשעה). לא מזהה אדם.
  try { B.dev = localStorage.getItem('bidinu-dev') || (Math.random().toString(36).slice(2) + Date.now().toString(36)); localStorage.setItem('bidinu-dev', B.dev); } catch { B.dev = Math.random().toString(36).slice(2); }
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // קריאה לשרת. tries: כמה פעמים לנסות כשהשרת עמוס (לפעולות שאפשר לחזור עליהן בבטחה).
  B.call = async function (action, data, tries) {
    tries = tries || 3;
    for (let i = 0; ; i++) {
      let j;
      try {
        // text/plain – כדי שהדפדפן ישלח את הבקשה ישר לגוגל, בלי בדיקה מקדימה שגוגל לא עונה עליה
        const r = await fetch(B.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, dev: B.dev }, data)) });
        j = JSON.parse(await r.text());   // כשגוגל עמוס חוזר דף שגיאה ולא JSON
      } catch {
        if (i >= tries - 1) throw new Error('השרת עמוס כרגע. נסו שוב בעוד רגע.');
        await sleep(1500 * (i + 1) + Math.random() * 1000); continue;
      }
      if (j && j.error) { const e = new Error(j.error); e.code = j.code; throw e; }
      return j;
    }
  };

  // קוד הכיתה (מהמחנכת): מהקישור ‎?t=קוד, או בהקלדה בסטודיו. נשמר רק עד סגירת הלשונית.
  const ss = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { } }, del: k => { try { sessionStorage.removeItem(k); } catch { } } };
  try { ['bidinu-t', 'bidinu-tinfo', 'bidinu-studio'].forEach(k => localStorage.removeItem(k)); } catch { }   // שאריות מהגרסה הקודמת
  try {
    const q = new URLSearchParams(location.search), t = q.get('t');
    if (t && /^[0-9a-f]{8}$/i.test(t)) { ss.set('bidinu-t', t.toLowerCase()); ss.del('bidinu-class'); B.fromLink = true; }
    if (q.has('t')) { q.delete('t'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }
  } catch { }
  // נכנסים עם קוד: מחזיר {code, school, grade}, או זורק שגיאה
  B.enterClass = async code => { const r = await B.call('tinfo', { t: code }), c = { code, school: r.school, grade: r.grade }; ss.set('bidinu-t', code); ss.set('bidinu-class', JSON.stringify(c)); return c; };
  B.savedCode = () => ss.get('bidinu-t') || '';
  B.savedClass = () => { try { return JSON.parse(ss.get('bidinu-class') || 'null'); } catch { return null; } };
  B.leaveClass = () => { ss.del('bidinu-t'); ss.del('bidinu-class'); };

  // "גדרה" ← "שלהבות חב"ד גדרה"
  B.fullSchool = s => /^שלהבות/.test(s) ? s : 'שלהבות חב"ד ' + s;

  // קובץ → base64 (בלי הקידומת)
  B.b64 = blob => new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => bad(new Error('לא הצלחנו לקרוא את הקובץ.')); r.readAsDataURL(blob); });
})();
