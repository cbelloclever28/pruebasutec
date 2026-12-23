/* Google Apps Script simulado en memoria: permite correr Codigo.gs sin una cuenta de Google. */
(function (g) {
  const hojas = {}, props = {}, correos = []; let n = 0;
  const conv = (v, f) => f !== '@' && /^\d+\.\d+$/.test(v) ? String(Number(v)) : String(v); // como Sheets: 38.10 -> 38.1
  function Hoja(nombre) {
    const d = [], fmt = {}; let max = 1000;
    const H = { getSheetId: () => 7,
      d, setName(x) { delete hojas[nombre]; nombre = x; hojas[x] = H; return H; },
      getLastRow: () => d.length, getLastColumn: () => Math.max(0, ...d.map(r => r.length)), getMaxRows: () => max, getMaxColumns: () => 26,
      insertRowsAfter(_, k) { max += k; }, insertRowAfter(f) { max++; d.splice(f, 0, []); }, setFrozenRows: () => H, setColumnWidth: () => H,
      getRange(f, c, nf = 1, nc = 1) {
        if (f + nf - 1 > max) throw new Error('Fuera de rango');
        const R = {
          setNumberFormat(x) { for (let i = 0; i < nf; i++) for (let j = 0; j < nc; j++) fmt[(f + i) + ',' + (c + j)] = x; return R; },
          setValues(v) { v.forEach((r, i) => { d[f - 1 + i] = d[f - 1 + i] || []; r.forEach((x, j) => { if (/^=/.test(x)) throw new Error('Se ejecutaría como fórmula: ' + x); d[f - 1 + i][c - 1 + j] = conv(x, fmt[(f + i) + ',' + (c + j)]); }); }); return R; },
          getDisplayValues: () => Array.from({ length: nf }, (_, i) => Array.from({ length: nc }, (_, j) => (d[f - 1 + i] || [])[c - 1 + j] || ''))
        };
        ['setFontWeight', 'setBackground', 'setFontColor', 'setWrap', 'setVerticalAlignment', 'setDataValidation', 'clearDataValidations'].forEach(m => R[m] = () => R);
        R.setNote = x => { H.nota = [f, c, x]; return R; };
        R.insertCheckboxes = () => { d[f - 1][c - 1] = 'FALSO'; return R; };
        return R;
      }
    };
    hojas[nombre] = H; return H;
  }
  const libro = { getId: () => 'libro', getUrl: () => 'https://sheets.example/libro', getSheets: () => Object.values(hojas), insertSheet: Hoja, getSheetByName: x => hojas[x] };
  function Carpeta(nombre) {
    const C = { nombre, sub: [], arch: [], getId: () => 'raiz', getUrl: () => 'https://drive.example/' + nombre,
      createFolder(x) { const s = Carpeta(x); C.sub.push(s); return s; },
      getFoldersByName(x) { const r = C.sub.filter(s => s.nombre === x); return { hasNext: () => r.length > 0, next: () => r.shift() }; },
      createFile(b) { if (g.SIM.fallaDrive) throw new Error('cuota'); const f = { nombre: b.getName(), bytes: b.getBytes(), getUrl: () => 'https://drive.example/f' + (++n), setTrashed() { C.arch.splice(C.arch.indexOf(f), 1); } }; C.arch.push(f); return f; } };
    return C;
  }
  let raiz;
  g.SIM = { hojas, props, correos, usuario: '', get raiz() { return raiz; } };
  g.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperties: o => Object.assign(props, o) }) };
  const val = new Proxy({}, { get: () => () => val });
  g.SpreadsheetApp = { create() { Hoja('Hoja 1'); return libro; }, openById: () => libro, flush() {}, newDataValidation: () => val };
  g.DriveApp = { createFolder: x => raiz = Carpeta(x), getFolderById: () => raiz, getFileById: () => ({ moveTo() {} }) };
  g.Session = { getEffectiveUser: () => ({ getEmail: () => 'responsable@example.com' }), getActiveUser: () => ({ getEmail: () => g.SIM.usuario }) };
  g.ScriptApp = { AuthMode: {}, requireAllScopes() {}, getService: () => ({ getUrl: () => 'https://script.example/exec' }) };
  g.LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
  g.MailApp = { sendEmail(...a) { if (g.SIM.fallaCorreo) throw new Error('sin permiso'); correos.push(a); }, getRemainingDailyQuota: () => 99 };
  g.Utilities = {
    getUuid: () => 'id' + String(++n).padStart(8, '0'),
    base64Decode: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
    newBlob(b, t, nom) { const B = { getBytes: () => b, getName: () => nom, setName(x) { nom = x; return B; } }; return B; },
    formatDate(d, z, f) { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value])); return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); }
  };
  if (g.document) g.google = { script: {
    url: { getLocation: cb => cb({ parameter: Object.fromEntries(new URLSearchParams(location.search)) }) },
    get run() { let ok, mal; const r = { withSuccessHandler(f) { ok = f; return r; }, withFailureHandler(f) { mal = f; return r; } };
      ['obtenerDatos', 'entregar'].forEach(m => r[m] = a => setTimeout(() => { let v; try { v = JSON.parse(JSON.stringify(g[m](a))); } catch (e) { return mal(e); } ok(v); }, 300)); return r; }
  } };
})(globalThis);
