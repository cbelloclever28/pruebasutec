// node --test transparencia/pruebas/servidor.test.js
const { test, beforeEach } = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const leer = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let c;
const b64 = s => Buffer.from(s).toString('base64');
const base = { num: '38.14', area: 'Dirección de Servicios Corporativos', persona: 'Ana', correo: 'ana@example.com', tipo: 'Archivo', archivos: [{ nombre: 'viaticos.xlsx', tipo: '', base64: b64('hola') }] };
const ent = x => c.entregar({ ...base, ...x });
const art = (n, d = c.obtenerDatos()) => d.articulos.find(a => a.num === n);
const filas = () => c.SIM.hojas.Entregas.d;
beforeEach(() => {
  c = vm.createContext({ console: { log() {}, warn() {} }, atob, Uint8Array, Intl });
  vm.runInContext(leer('simulador.js') + '\n' + leer('../Codigo.gs'), c); c.instalar();
});

test('carga 26 filas y no confunde 38.1 con 38.10', () => {
  const d = c.obtenerDatos();
  assert.equal(new Set(d.articulos.map(a => a.num)).size, 26);
  ent({ num: '38.10' });
  assert.equal(art('38.10').estado, 'Enviado'); assert.equal(art('38.1').entregas.length, 0);
});
test('instalar dos veces no pisa nada', () => { ent(); c.instalar(); assert.equal(filas().length, 2); });
test('guarda el archivo en ronda/artículo, registra y avisa', () => {
  ent();
  const f = c.SIM.raiz.sub[0].sub[0];
  assert.equal(c.SIM.raiz.sub[0].nombre, 'Primera carga'); assert.equal(f.nombre, '38.14 - Viáticos');
  assert.match(f.arch[0].nombre, /^38\.14 - Dirección de Servicios Corporativos - .* - viaticos\.xlsx$/);
  assert.equal(Buffer.from(f.arch[0].bytes).toString(), 'hola');
  assert.equal(c.SIM.correos.length, 1);
});
test('lo que ya está en la web no se pide; lo incompleto sí', () => {
  assert.equal(art('38.1').estado, 'Publicado'); assert.equal(art('38.16').estado, 'Incompleto');
  assert.equal(art('38.2').estado, 'Incompleto'); assert.equal(art('38.14').estado, 'Pendiente');
  ent({ num: '38.1', area: 'Secretaría General' }); assert.equal(art('38.1').estado, 'Enviado');
});
test('con «todas» tienen que entregar las dos áreas', () => {
  const f = c.SIM.hojas['Artículos'].d.find(r => r[0] === '38.10'), otra = 'Centro de Desarrollo de Personas';
  f[4] = 'todas'; ent({ num: '38.10' });
  assert.equal(art('38.10').estado, 'Pendiente'); assert.equal(art('38.10').porArea[base.area], 'Enviado');
  ent({ num: '38.10', area: otra }); assert.equal(art('38.10').estado, 'Enviado');
});
test('actualizarPlanilla corrige una instalación vieja, sin duplicar ni tocar el resto', () => {
  const d = c.SIM.hojas['Artículos'].d, i = d.findIndex(r => r[0] === '38.16'), nueva = JSON.stringify(d);
  ent();
  d.splice(i + 1, 1); d[i][3] = 'Unidad de Comunicación y Difusión; Dirección de Servicios Corporativos'; d[i][4] = 'todas'; d[i][7] = '';
  c.actualizarPlanilla(); assert.equal(JSON.stringify(d), nueva);
  c.actualizarPlanilla(); assert.equal(JSON.stringify(d), nueva);
  assert.equal(filas().length, 2); assert.equal(art('38.16').estado, 'Incompleto'); assert.equal(art('38.16b').estado, 'Publicado');
});
test('estado y devolución salen de la planilla; reentregar vuelve a Enviado', () => {
  ent(); filas()[1][12] = 'Corregir'; filas()[1][13] = 'Falta 2025';
  assert.equal(art('38.14').estado, 'Corregir'); assert.equal(art('38.14').entregas[0].devolucion, 'Falta 2025');
  ent(); assert.equal(art('38.14').estado, 'Enviado');
});
test('cambiar la ronda reinicia los estados y conserva lo anterior', () => {
  ent(); c.SIM.hojas.Config.d[1][1] = 'Segunda';
  assert.equal(art('38.14').estado, 'Pendiente'); assert.equal(filas().length, 2);
});
test('tildar la casilla confirma la recepción', () => {
  ent(); assert.equal(art('38.14').estado, 'Enviado'); assert.equal(art('38.14').entregas[0].confirmada, false);
  for (const v of ['TRUE', 'VERDADERO']) { filas()[1][14] = v; assert.equal(art('38.14').estado, 'Recibido'); }
  filas()[1][12] = 'Publicado'; assert.equal(art('38.14').estado, 'Publicado');
});
test('el aviso llega con el enlace a la fila', () => {
  ent(); assert.equal(c.SIM.correos[0][0], 'responsable@example.com'); assert.match(c.SIM.correos[0][2], /#gid=7&range=A2:O2/);
});
test('si falla el correo, la entrega queda y el error se ve en la fila', () => {
  c.SIM.fallaCorreo = true; ent();
  assert.equal(filas().length, 2); assert.equal(c.SIM.hojas.Entregas.nota[0], 2); assert.match(c.SIM.hojas.Entregas.nota[2], /sin permiso/);
  assert.throws(() => c.probarAviso(), /sin permiso/);
});
test('probarAviso avisa si falta la dirección', () => {
  c.probarAviso(); assert.equal(c.SIM.correos[0][0], 'responsable@example.com');
  c.SIM.hojas.Config.d[3][1] = ''; assert.throws(() => c.probarAviso(), /vacío/);
});
test('actualizarPlanilla agrega la casilla a entregas viejas y respeta lo ya hecho', () => {
  ent(); ent(); ent();
  filas()[0].length = 14; filas()[1].length = 14; filas()[1][12] = 'Recibido'; filas()[2].length = 14; filas()[2][12] = 'Publicado'; filas()[3][14] = 'TRUE';
  const f16 = c.SIM.hojas['Artículos'].d.find(r => r[0] === '38.16'); f16[7] = 'Texto editado a mano';
  c.actualizarPlanilla(); c.actualizarPlanilla();
  assert.equal(filas()[0][14], 'Recepción confirmada');
  assert.deepEqual(filas().slice(1).map(r => r[12] + r[14]), ['EnviadoFALSO', 'PublicadoFALSO', 'EnviadoTRUE']);
  assert.equal(f16[7], 'Texto editado a mano');
});
test('rechaza entradas inválidas sin guardar nada', () => {
  const malas = [{ num: '99' }, { area: 'Centro Global' }, { persona: '' }, { correo: 'x' }, { archivos: [] },
    { archivos: [base.archivos[0], { nombre: 'v.exe', base64: b64('x') }] }, { tipo: 'Enlace', enlace: 'javascript:alert(1)' }, { tipo: 'Sin cambios' }, { tipo: 'otro' }];
  malas.forEach(m => assert.throws(() => ent(m), undefined, JSON.stringify(m)));
  c.SIM.fallaDrive = true; assert.throws(() => ent());
  assert.equal(filas().length, 1);
});
test('neutraliza fórmulas y no expone correos ni notas internas', () => {
  ent({ comentario: '=IMPORTRANGE("x")' });
  const s = JSON.stringify(c.obtenerDatos());
  assert.ok(!s.includes('ana@example.com') && !s.includes('definir un único') && !s.includes('drive.example'));
});
test('con sesión de UTEC usa el correo real, no el declarado', () => { c.SIM.usuario = 'real@example.com'; ent(); assert.equal(filas()[1][7], 'real@example.com'); });
test('sigue funcionando pasadas las 1000 filas', () => { for (let i = 0; i < 1005; i++) ent({ tipo: 'Enlace', enlace: 'https://x.uy' }); assert.equal(filas().length, 1006); });
