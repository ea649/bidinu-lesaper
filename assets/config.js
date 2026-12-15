// הגדרות משותפות לשלושת הכלים של "בידינו לספר".
window.BIDINU = {
  // כתובת השרת (Google Apps Script). במחשב המקומי – שרת הבדיקות.
  // במחשב המקומי אפשר לעבוד מול השרת האמיתי: להוסיף ?prod לכתובת (נשמר עד סגירת הלשונית).
  api: (function () {
    var PROD = 'https://script.google.com/macros/s/AKfycbwPxWlL8H_-0K67inBRTU0-7p36ua0FP2F_R_E9M05LaGzzajGqbbnhwrJF7A9n5vI/exec';
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), prod = false;
    try { if (/[?&]prod\b/.test(location.search)) sessionStorage.setItem('bidinu-prod', '1'); prod = sessionStorage.getItem('bidinu-prod') === '1'; } catch (e) { }
    return local && !prod ? '/exec' : PROD;
  })(),

  // רשימת בתי הספר והמחנכות מגיעה מהשרת (הלשונית "מחנכות" בגיליון). כל עוד היא ריקה – בטפסים שדה כתיבה חופשי.
  schools: [],
  teachers: {},

  // הסרטון לדוגמה "חיילי האור יוצאים לראיין" – קישור לקובץ וידאו, כשיהיה
  sampleVideo: '',

  grades: ["ג'", "ד'", "ה'", "ו'"],

  // המחוון "מד האור של הכתב" – מילה במילה מהמסמך (חלק 1, סעיף 8)
  rubric: {
    params: ['התוכן', 'המבנה והרצף', 'השפה'],
    columns: {
      'gd-story': {
        label: "ג'–ד' (סיפור)",
        cells: [
          'ברור מי המנהיג, מה עשה כשלקח אחריות ומה היה לו קשה. גם קורא שלא מכיר את הסיפור מבין מה קרה',
          'הסיפור כתוב לפי הסדר: בהתחלה (מה היה לפני), פתאום (מה המנהיג החליט לעשות), אבל (מה היה קשה) ולבסוף (איך זה נגמר), בעזרת 3 מילות זמן',
          'כתיב נכון וכותרת. פיסוק: נקודה, פסיק וסימן שאלה. התאמה במין ובמספר, וזמן עבר עקבי'
        ]
      },
      'hv-article': {
        label: "ה'–ו' כתבה",
        cells: [
          'הפתיח עונה על מי, מה, מתי ואיפה, והכתבה מביאה ציטוט של המנהיג שמחזק את הסיפור',
          'כותרת, פתיח, גוף ומשפט סיום, בסדר הגיוני ובעזרת מילות קישור',
          'משלב כתוב וענייני, בלי לשון דיבור. ציטוט בתוך מרכאות, כתיב ופיסוק נכונים והתאמה דקדוקית'
        ]
      },
      'hv-story': {
        label: "ה'–ו' סיפור",
        cells: [
          'ההשתלשלות מובנת, ומועשרת בתיאור חיצוני ופנימי של המנהיג: מה עשה, מה חשב ומה הרגיש',
          'פתיחה, השתלשלות וסיום ברצף הגיוני של זמן או של סיבה ותוצאה, בעזרת מילות קישור',
          'לשון עשירה ומדויקת עם ביטוי ציורי אחד. כתיב ופיסוק נכונים, התאמה דקדוקית וזמנים עקביים'
        ]
      }
    }
  }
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

  // רשימת בתי הספר והמחנכות
  let cfg;
  B.loadConfig = () => cfg || (cfg = B.call('config').then(c => { B.schools = c.schools || []; B.teachers = c.teachers || {}; return c; }).catch(() => ({})));
  // שדה בית ספר: שדה כתיבה, שהופך לרשימה כשמגיעה רשימת בתי הספר
  B.schoolField = id => '<input class="input" id="' + id + '" placeholder="שם בית הספר" autocomplete="off">';
  B.toSelect = function (id, options, first) {
    const el = document.getElementById(id); if (!el || !options.length) return;
    const sel = document.createElement('select'); sel.className = 'input'; sel.id = id;
    sel.innerHTML = '<option value="">' + first + '</option>'; options.forEach(n => { const o = document.createElement('option'); o.textContent = n; sel.appendChild(o); });
    if (options.includes(el.value)) sel.value = el.value;
    sel.onchange = el.onchange; el.replaceWith(sel);
  };
  B.fillSchools = id => B.loadConfig().then(() => B.toSelect(id, B.schools, 'בחרו בית ספר'));

  // קובץ → base64 (בלי הקידומת)
  B.b64 = blob => new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => bad(new Error('לא הצלחנו לקרוא את הקובץ.')); r.readAsDataURL(blob); });
  // תמונה מהטלפון מוקטנת לפני ההעלאה (עד 2000 פיקסלים), כדי שתעלה מהר
  B.shrink = file => new Promise((ok, bad) => {
    const im = new Image(), url = URL.createObjectURL(file);
    im.onload = () => {
      const s = Math.min(1, 2000 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); c.toBlob(b => b ? ok(b) : bad(new Error('לא הצלחנו לקרוא את התמונה.')), 'image/jpeg', 0.86);
    };
    im.onerror = () => bad(new Error('לא הצלחנו לפתוח את התמונה. נסו תמונה אחרת.')); im.src = url;
  });
})();
