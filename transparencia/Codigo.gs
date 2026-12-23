/**
 * Transparencia Activa UTEC: recepción interna de archivos.
 *
 * Primera vez: ejecutar la función instalar(). Crea en tu Drive una carpeta y
 * una planilla. Después, todo se administra desde esa planilla.
 * Pasos completos en LEEME.md.
 */

const ZONA = 'America/Montevideo';
const SIN_AREA = 'Sin asignar';
const MAX_MB = 25;
const EXTENSIONES = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'ods', 'odt', 'ppt', 'pptx', 'txt', 'json', 'png', 'jpg', 'jpeg', 'zip'];
const ESTADOS = ['Enviado', 'Corregir', 'Publicado'];

const COL_ARTICULOS = ['Art.', 'Título corto', 'Texto de la norma', 'Áreas responsables (separadas por ;)', 'Entrega de (una / todas)', 'Publicado hoy', 'Enlace actual', 'Qué falta', 'Nota interna (no se muestra)'];
const COL_ENTREGAS = ['ID', 'Fecha', 'Ronda', 'Art.', 'Título', 'Área', 'Persona', 'Correo', 'Tipo', 'Archivos', 'Enlaces', 'Comentario', 'Estado', 'Devolución para el área', 'Recepción confirmada'];
const COL_CONFIRMADA = COL_ENTREGAS.length;

/* ---------- Instalación ---------- */

function instalar() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('PLANILLA')) {
    console.log('Ya estaba instalado. Planilla: ' + abrirPlanilla_().getUrl());
    return;
  }
  const carpeta = DriveApp.createFolder('Transparencia Activa UTEC - Entregas');
  const libro = SpreadsheetApp.create('Transparencia Activa UTEC - Control');
  DriveApp.getFileById(libro.getId()).moveTo(carpeta);

  const entregas = libro.getSheets()[0].setName('Entregas');
  escribir_(entregas, 1, [COL_ENTREGAS]);
  const articulos = libro.insertSheet('Artículos');
  escribir_(articulos, 1, [COL_ARTICULOS].concat(ARTICULOS_INICIALES));
  const config = libro.insertSheet('Config');
  escribir_(config, 1, [
    ['Ajuste', 'Valor', 'Para qué sirve'],
    ['Ronda', 'Primera carga', 'Al cambiar este nombre, empieza una ronda nueva: se vuelve a pedir lo que no figure como publicado en la hoja Artículos. Lo anterior queda guardado.'],
    ['Fecha límite', '', 'Texto libre que se muestra a las áreas. Ejemplo: viernes 30 de enero'],
    ['Avisar a', Session.getEffectiveUser().getEmail(), 'Correo que recibe un aviso por cada entrega. Vacío = sin avisos.']
  ]);

  [entregas, articulos, config].forEach(function (h) {
    h.setFrozenRows(1);
    h.getRange(1, 1, 1, h.getLastColumn()).setFontWeight('bold').setBackground('#5B2C82').setFontColor('#ffffff');
    h.getRange(1, 1, h.getMaxRows(), h.getMaxColumns()).setWrap(true).setVerticalAlignment('top');
  });
  articulos.setColumnWidth(2, 220).setColumnWidth(3, 420).setColumnWidth(4, 240).setColumnWidth(7, 240).setColumnWidth(9, 260);
  entregas.setColumnWidth(5, 220).setColumnWidth(6, 200).setColumnWidth(10, 240).setColumnWidth(11, 300).setColumnWidth(12, 240).setColumnWidth(14, 260);
  config.setColumnWidth(2, 240).setColumnWidth(3, 520);

  props.setProperties({ PLANILLA: libro.getId(), CARPETA: carpeta.getId() });
  console.log('Listo. Planilla de control: ' + libro.getUrl());
  console.log('Carpeta de archivos: ' + carpeta.getUrl());
}

/**
 * Para una planilla ya instalada: ejecutar una vez. Agrega la casilla de recepción en Entregas
 * y separa el 38.16b (Memorias anuales) si todavía no está. Se puede repetir sin riesgo.
 */
function actualizarPlanilla() {
  const entregas = abrirPlanilla_().getSheetByName('Entregas');
  escribir_(entregas, 1, [COL_ENTREGAS]);
  entregas.getRange(1, COL_CONFIRMADA).setFontWeight('bold').setBackground('#5B2C82').setFontColor('#ffffff').setWrap(true);
  leerFilasSinCasilla_(entregas).forEach(function (fila) {
    if (entregas.getRange(fila, 13).getDisplayValues()[0][0] === 'Recibido') {
      entregas.getRange(fila, 13).clearDataValidations().setValues([['Enviado']]);
    }
    controles_(entregas, fila);
  });

  const hoja = abrirPlanilla_().getSheetByName('Artículos');
  const inicial = function (num) { return ARTICULOS_INICIALES.filter(function (a) { return a[0] === num; })[0]; };
  const filaDe = function (num) {
    const nums = hoja.getRange(1, 1, hoja.getLastRow(), 1).getDisplayValues().map(function (f) { return f[0].trim(); });
    return nums.indexOf(num) + 1;
  };
  const fila = filaDe('38.16');
  if (!fila) throw new Error('No encontré la fila 38.16 en la hoja Artículos.');
  if (!filaDe('38.16b')) {
    escribir_(hoja, fila, [inicial('38.16')]);
    hoja.insertRowAfter(fila);
    escribir_(hoja, fila + 1, [inicial('38.16b')]);
  }
  console.log('Listo: planilla actualizada.');
}

function leerFilasSinCasilla_(hoja) {
  const n = hoja.getLastRow() - 1;
  if (n < 1) return [];
  return hoja.getRange(2, 1, n, COL_CONFIRMADA).getDisplayValues()
    .map(function (f, i) { return f[0] && !f[COL_CONFIRMADA - 1] ? i + 2 : 0; }).filter(Boolean);
}

/** Si no llegan los avisos: ejecutar esta función. Pide los permisos que falten y manda un correo de prueba. */
function probarAviso() {
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  const destino = leerConfig_(abrirPlanilla_()).avisar;
  if (!destino) throw new Error('En la hoja Config, «Avisar a» está vacío. Escribí ahí tu correo y ejecutá de nuevo.');
  MailApp.sendEmail(destino, 'Prueba de aviso: Transparencia Activa', 'Si te llegó este correo, los avisos funcionan.');
  console.log('Correo de prueba enviado a: ' + destino + '. Correos que quedan por hoy: ' + MailApp.getRemainingDailyQuota());
}

/* ---------- Página ---------- */

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Transparencia Activa UTEC')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Todo lo que la página necesita. No incluye correos, notas internas ni enlaces a los archivos. */
function obtenerDatos() {
  const libro = abrirPlanilla_();
  const config = leerConfig_(libro);
  const entregas = leer_(libro, 'Entregas', COL_ENTREGAS.length)
    .filter(function (f) { return f[2] === config.ronda; });

  const articulos = leerArticulos_(libro).map(function (a) {
    const suyas = entregas.filter(function (f) { return f[3] === a.num; });
    return {
      num: a.num, titulo: a.titulo, texto: a.texto, areas: a.areas, todas: a.todas,
      hoy: a.hoy, enlace: a.enlace, falta: a.falta,
      estado: estadoArticulo_(a, suyas),
      porArea: a.areas.reduce(function (o, area) { o[area] = ultimoEstado_(a, suyas, area); return o; }, {}),
      entregas: suyas.map(function (f) {
        return { fecha: f[1], area: f[5], persona: f[6], tipo: f[8], archivos: f[9], comentario: f[11], estado: estadoEntrega_(f), confirmada: confirmada_(f), devolucion: f[13] };
      }).reverse()
    };
  });
  return {
    ronda: config.ronda, limite: config.limite, articulos: articulos,
    correo: Session.getActiveUser().getEmail() || '',
    url: ScriptApp.getService().getUrl() || '',
    maxMb: MAX_MB, extensiones: EXTENSIONES
  };
}

/** Recibe una entrega: { num, area, persona, correo, tipo, enlace, comentario, archivos: [{nombre, tipo, base64}] } */
function entregar(e) {
  const libro = abrirPlanilla_();
  const config = leerConfig_(libro);
  const art = leerArticulos_(libro).filter(function (a) { return a.num === String(e.num); })[0];
  if (!art) throw new Error('Ese artículo ya no existe. Recargá la página.');
  if ((art.areas.length ? art.areas : [SIN_AREA]).indexOf(e.area) < 0) throw new Error('Esa área no figura como responsable del artículo. Recargá la página.');

  const persona = limpio_(e.persona, 120);
  const correo = Session.getActiveUser().getEmail() || limpio_(e.correo, 160);
  if (!persona) throw new Error('Falta tu nombre.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new Error('Revisá el correo: no parece válido.');

  const comentario = limpio_(e.comentario, 2000);
  let nombres = [], enlaces = [], creados = [], enlaceFila = '', filaNueva = 0;

  if (e.tipo === 'Archivo') {
    const archivos = e.archivos || [];
    if (!archivos.length) throw new Error('No elegiste ningún archivo.');
    // Se valida todo antes de guardar nada.
    const blobs = archivos.map(function (a) {
      const nombre = limpio_(a.nombre, 180).replace(/[\\/]/g, '-');
      if (EXTENSIONES.indexOf(nombre.split('.').pop().toLowerCase()) < 0) throw new Error('No se acepta el formato de «' + nombre + '».');
      return Utilities.newBlob(Utilities.base64Decode(a.base64), a.tipo || 'application/octet-stream', nombre);
    });
    const peso = blobs.reduce(function (t, b) { return t + b.getBytes().length; }, 0);
    if (peso > MAX_MB * 1024 * 1024) throw new Error('Los archivos superan ' + MAX_MB + ' MB en total. Subilos a Drive y pasá el enlace.');

    const destino = conBloqueo_(function () { return carpetaDe_(config.ronda, art); });
    const prefijo = art.num + ' - ' + e.area + ' - ' + Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd HHmm') + ' - ';
    try {
      blobs.forEach(function (b) {
        nombres.push(b.getName());
        creados.push(destino.createFile(b.setName(prefijo + b.getName())));
      });
    } catch (err) {
      creados.forEach(function (f) { f.setTrashed(true); });
      throw new Error('No se pudo guardar en Drive. No quedó nada cargado: probá de nuevo.');
    }
    enlaces = creados.map(function (f) { return f.getUrl(); });
  } else if (e.tipo === 'Enlace') {
    const url = limpio_(e.enlace, 1500);
    if (!/^https?:\/\/\S+$/i.test(url)) throw new Error('El enlace tiene que empezar con https://');
    enlaces = [url];
  } else if (e.tipo === 'Sin cambios') {
    if (!art.hoy && !art.enlace) throw new Error('Este artículo todavía no tiene nada publicado: hace falta un archivo o un enlace.');
  } else {
    throw new Error('Tipo de entrega desconocido.');
  }

  try {
    conBloqueo_(function () {
      const hoja = libro.getSheetByName('Entregas');
      const fila = hoja.getLastRow() + 1;
      escribir_(hoja, fila, [[
        Utilities.getUuid().slice(0, 8), Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd HH:mm'), config.ronda,
        art.num, art.titulo, e.area, persona, correo, e.tipo, nombres.join('\n'), enlaces.join('\n'), comentario, 'Enviado', ''
      ]]);
      filaNueva = fila;
      controles_(hoja, fila);
      SpreadsheetApp.flush();
      enlaceFila = libro.getUrl().split('#')[0] + '#gid=' + hoja.getSheetId() + '&range=A' + fila + ':O' + fila;
    });
  } catch (err) {
    creados.forEach(function (f) { f.setTrashed(true); });
    throw new Error('No se pudo registrar la entrega. No quedó nada cargado: probá de nuevo.');
  }

  if (config.avisar) {
    try {
      MailApp.sendEmail(config.avisar, 'Transparencia ' + art.num + ': entrega de ' + e.area,
        [art.num + ' - ' + art.titulo, 'Área: ' + e.area, 'Persona: ' + persona + ' (' + correo + ')', 'Tipo: ' + e.tipo,
          nombres.join('\n'), enlaces.join('\n'), comentario && 'Comentario: ' + comentario, 'Confirmar la recepción (última casilla de la fila): ' + enlaceFila]
          .filter(String).join('\n\n'));
    } catch (err) {
      // La entrega ya está guardada: el error queda como nota en la fila para que no pase inadvertido.
      console.warn('La entrega quedó registrada, pero falló el aviso: ' + err);
      libro.getSheetByName('Entregas').getRange(filaNueva, 1).setNote('No se pudo enviar el correo de aviso: ' + err);
    }
  }
  return obtenerDatos();
}

/* ---------- Estados ---------- */

/** Sin entregas en la ronda: lo que ya está en la web no se vuelve a pedir, salvo que tenga algo anotado en «Qué falta». */
function estadoBase_(art) {
  if (!art.hoy && !art.enlace) return 'Pendiente';
  return art.falta ? 'Incompleto' : 'Publicado';
}

/** Estado de la última entrega de un área (o de cualquiera, si no se indica). */
function ultimoEstado_(art, entregas, area) {
  const f = entregas.filter(function (x) { return !area || x[5] === area; }).pop();
  return f ? estadoEntrega_(f) : estadoBase_(art);
}

/** «Corregir» y «Publicado» se eligen en Estado; «Recibido» sale de tildar la casilla. */
function estadoEntrega_(f) {
  if (f[12] === 'Corregir' || f[12] === 'Publicado') return f[12];
  return confirmada_(f) ? 'Recibido' : 'Enviado';
}

function confirmada_(f) { return /^(true|verdadero)$/i.test(f[COL_CONFIRMADA - 1]); }

/** Desplegable de Estado y casilla de recepción. */
function controles_(hoja, fila) {
  hoja.getRange(fila, 13).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(ESTADOS, true).setAllowInvalid(false).build());
  hoja.getRange(fila, COL_CONFIRMADA).insertCheckboxes();
}

/** Si tienen que entregar todas las áreas, manda el estado más atrasado. */
function estadoArticulo_(art, entregas) {
  if (!art.todas || art.areas.length < 2) return ultimoEstado_(art, entregas);
  const lista = art.areas.map(function (a) { return ultimoEstado_(art, entregas, a); });
  return ['Corregir', 'Pendiente', 'Incompleto', 'Enviado', 'Recibido', 'Publicado'].filter(function (s) { return lista.indexOf(s) >= 0; })[0];
}

/* ---------- Planilla y Drive ---------- */

function abrirPlanilla_() {
  const id = PropertiesService.getScriptProperties().getProperty('PLANILLA');
  if (!id) throw new Error('Falta ejecutar la función instalar().');
  return SpreadsheetApp.openById(id);
}

function leer_(libro, nombre, columnas) {
  const hoja = libro.getSheetByName(nombre);
  const filas = hoja.getLastRow() - 1;
  if (filas < 1) return [];
  return hoja.getRange(2, 1, filas, columnas).getDisplayValues()
    .map(function (f) { return f.map(function (c) { return c.trim(); }); })
    .filter(function (f) { return f[0]; });
}

function leerArticulos_(libro) {
  return leer_(libro, 'Artículos', COL_ARTICULOS.length).map(function (f) {
    return {
      num: f[0], titulo: f[1] || f[0], texto: f[2],
      areas: f[3].split(';').map(function (s) { return s.trim(); }).filter(String),
      todas: f[4].toLowerCase() === 'todas', hoy: f[5],
      enlace: /^(https?:\/\/|mailto:)/i.test(f[6]) ? f[6] : '', falta: f[7]
    };
  });
}

function leerConfig_(libro) {
  const c = {};
  leer_(libro, 'Config', 2).forEach(function (f) { c[f[0]] = f[1]; });
  return { ronda: c['Ronda'] || 'Sin nombre', limite: c['Fecha límite'] || '', avisar: c['Avisar a'] || '' };
}

/**
 * Escribe como texto plano. Es imprescindible: si no, Sheets convierte 38.10 en 38.1
 * y mezcla dos artículos. El espacio inicial evita que un texto se ejecute como fórmula.
 */
function escribir_(hoja, fila, valores) {
  const faltan = fila + valores.length - 1 - hoja.getMaxRows();
  if (faltan > 0) hoja.insertRowsAfter(hoja.getMaxRows(), faltan);
  hoja.getRange(fila, 1, valores.length, valores[0].length).setNumberFormat('@').setValues(valores.map(function (f) {
    return f.map(function (v) { return /^[=+\-@]/.test(v) ? ' ' + v : v; });
  }));
}

function carpetaDe_(ronda, art) {
  const raiz = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('CARPETA'));
  return subcarpeta_(subcarpeta_(raiz, ronda), art.num + ' - ' + art.titulo);
}

function subcarpeta_(padre, nombre) {
  const it = padre.getFoldersByName(nombre);
  return it.hasNext() ? it.next() : padre.createFolder(nombre);
}

function conBloqueo_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function limpio_(v, max) { return String(v || '').trim().slice(0, max); }

/* ---------- Carga inicial (del Excel). Después se edita en la planilla, no acá. ---------- */

const ARTICULOS_INICIALES = [
  ["38.1", "Creación e historia de UTEC", "Creación y evolución histórica del sujeto obligado conjuntamente con sus cometidos.", "Secretaría General", "una", "Creación de UTEC", "https://utec.edu.uy/es/transparencia/documentos-de-interes/creacion-de-utec/", "", ""],
  ["38.2", "Organigrama y facultades de cada área", "Estructura orgánica en un formato que habilite la vinculación de cada oficina con ésta, las facultades y responsabilidades que le corresponden de conformidad con la normativa vigente.", "Centro de Desarrollo de Personas", "una", "Organigrama", "https://utec.edu.uy/assets-front/static/new/conoce-utec/organigrama-utec.png?v=20261222", "Faltan las facultades de cada área", ""],
  ["38.3", "Marco jurídico", "El marco jurídico aplicable a cada organismo.", "Secretaría General", "una", "Documentos de interés", "https://utec.edu.uy/es/transparencia/documentos-de-interes/", "", ""],
  ["38.4", "Planes estratégicos y metas", "Programas operativos de largo y corto plazo y mecanismos que permitan visualizar metas y cumplimiento de éstas.", "Consejo Directivo Central", "una", "Planes estratégicos", "https://utec.edu.uy/es/transparencia/documentos-de-interes/planes-estrategicos/", "", ""],
  ["38.5", "Actas y resoluciones", "El Diario de Sesiones", "Secretaría General", "una", "Ver actas · Ver resoluciones", "https://utec.edu.uy/es/transparencia/actas/", "", ""],
  ["38.7", "Servicios, programas y trámites", "Listado con los servicios que ofrece y los programas que administra incluyendo los trámites para acceder a ellos y la población objetivo a que están dirigidos.", "Dirección de Educación", "una", "Oferta educativa", "https://utec.edu.uy/es/que-estudiar/", "", ""],
  ["38.8", "Autoridades y datos de contacto", "El listado de los funcionarios, a partir del jefe de departamento, gerente, director o equivalente hasta el jerarca máximo, incluyendo: nombre, domicilio postal, electrónico y números telefónicos oficiales.", "Consejo Directivo Central", "una", "Autoridades", "https://utec.edu.uy/es/gobernanza/autoridades/", "", ""],
  ["38.10", "Personal contratado o en comisión", "Nómina de los funcionarios que no perteneciendo al organismo cumplen funciones en el mismo, sea por ser contratados, sea por estar en comisión provenientes de otro organismo, con indicación de compensaciones recibidas con cargo a las partidas asignadas al funcionamiento de los organismos correspondientes.", "Centro de Desarrollo de Personas; Dirección de Servicios Corporativos", "una", "", "", "", "El Excel dice «CDP o DSC»: definir un único responsable."],
  ["38.11", "Perfiles de cargo y currículums", "Perfil de los diferentes puestos de trabajo y currículum actualizado de quienes ocupan aquéllos a partir del jefe de departamento, gerente, director o equivalente hasta el jerarca máximo.", "Centro de Desarrollo de Personas", "una", "Autoridades", "https://utec.edu.uy/es/gobernanza/autoridades/", "", ""],
  ["38.12", "Concursos y sus resultados", "Convocatorias a concursos de ingreso para ocupar cargos y resultados de los mismos.", "Centro de Desarrollo de Personas", "una", "Capital humano", "https://utec.edu.uy/es/trabaja-en-utec/", "", ""],
  ["38.13", "Remuneraciones", "Remuneración mensual nominal de todos los funcionarios incluyendo todas las prestaciones en razón de los diferentes sistemas de compensación que se aplicaren.", "Centro de Desarrollo de Personas; Dirección de Servicios Corporativos", "una", "Escalas salariales", "https://utec.edu.uy/es/transparencia/documentos-de-interes/escalas-salariales/", "", "El Excel dice «CDP o DSC»: definir un único responsable."],
  ["38.14", "Viáticos", "Indicación de los viáticos recibidos y la determinación de su utilización.", "Dirección de Servicios Corporativos", "una", "", "", "", ""],
  ["38.15", "Misiones al exterior", "Listado de comisiones de servicio en el exterior de los funcionarios, viáticos percibidos, razón del viaje y resultados del mismo, incluyendo a todas las personas que integren la delegación sin excepción alguna.", "Centro Global", "una", "Ver listado", "https://drive.google.com/drive/u/0/folders/1cF7LIgEuf2d5mxqTxLfs-kugVDmL1kjz", "", ""],
  ["38.16", "Presupuesto, ejecución y auditorías", "Presupuesto y ejecución del mismo: a. Ingresos recibidos por cualquier concepto, con indicación del responsable en la recepción, administración y ejecución. b. Ingresos asignados por el presupuesto nacional. c. Estados financieros y balances generales de gastos. d. Auditorías: i. Número y tipo de auditorías. ii. Número de observaciones realizadas por rubro de auditoría sujeto a revisión.", "Dirección de Servicios Corporativos", "una", "Estados contables", "https://utec.edu.uy/es/transparencia/documentos-de-interes/estados-contables/", "Faltan la auditoría de 2026, el presupuesto 2025 y el presupuesto 2026.", ""],
  ["38.16b", "Memorias anuales", "Presupuesto y ejecución: memorias anuales.", "Unidad de Comunicación y Difusión", "una", "Memorias anuales", "https://utec.edu.uy/es/transparencia/documentos-de-interes/memorias-anuales/", "", "Numeración interna: en la norma es parte del 38.16."],
  ["38.17", "Licitaciones y adjudicaciones", "En caso de los pliegos de bases y condiciones particulares de los procedimientos licitatorios que representen gastos de funcionamiento o de inversión y las resoluciones que dispongan la adjudicación en dichos procedimientos, las que declaren desiertas o dispongan el rechazo de todas las ofertas presentadas, deberá establecerse un vínculo electrónico con el sitio www.comprasestatales.gub.uy, en cumplimiento de los requerimientos establecidos por las Leyes Nos. 16.736, de 5 de enero de 1996, art. 694, 17.060, de 23 de diciembre de 1998, art. 5 y 17.556, de 18 de setiembre de 2002, art. 163 y los Decretos Nos. 66/002, de 26 de febrero de 2002, 232/003, de 9 de junio de 2003, 393/004 de 3 de noviembre de 2004 y 191/007, de 28 de mayo de 2007.", "Dirección de Servicios Corporativos", "una", "Adquisiciones", "https://utec.edu.uy/es/adquisiciones/", "", ""],
  ["38.18", "Fondos de convenios internacionales", "Las partidas presupuestales provenientes de convenios con organismos internacionales o que se gestionen a través de éstos, deberán incluirse en la web del sujeto obligado.", "Centro Global", "una", "", "", "", ""],
  ["38.20", "Calendario de reuniones, asistencias y resoluciones", "Calendario de reuniones, citaciones de comisión, de directorios, de plenarios, de asambleas, que sean convocadas, así como presencias y ausencias de los convocados, minuta de comunicación indicativa del orden del día de la convocatoria y resoluciones y resultados de las mismas.", "Secretaría General", "una", "Ver Gobernanza", "https://utec.edu.uy/es/gobernanza/", "", ""],
  ["38.22", "Programas educativos y planes de estudio", "Programas educativos que se encuentran vigentes y correlaciones de adecuación en relación con los últimos dos planes de estudios inmediatos anteriores", "", "una", "", "", "agregar en la web", "Sin responsable en el Excel. Asignar un área."],
  ["38.23", "Capacitación de funcionarios", "Listado de programas de capacitación, número de funcionarios capacitados así como sus evaluaciones.", "Centro de Desarrollo de Personas", "una", "", "", "", ""],
  ["38.24", "Indicadores de evaluación de desempeño", "Indicadores de gestión de evaluaciones al desempeño académico y/o administrativo.", "Evaluación y Monitoreo", "una", "", "", "", "En el Excel el responsable figura con signo de pregunta: confirmar."],
  ["38.27", "Fecha de última actualización", "La fecha de la última actualización.", "Unidad de Comunicación y Difusión", "una", "16/08/2026", "", "", ""],
  ["38.28", "Mapa del sitio", "Mapa del sitio", "", "una", "Ver en el pie de página.", "", "", "Sin responsable en el Excel. Asignar un área."],
  ["38.29", "Contacto oficial", "Domicilio postal y electrónico y números telefónicos oficiales del sujeto obligado.", "", "una", "(+598) 2603 88 32 · consultas@utec.edu.uy · Ver Territorio", "mailto:consultas@utec.edu.uy", "", "Sin responsable en el Excel. Asignar un área."],
  ["38.30", "Política de seguridad y protección de datos", "Información sobre la política de seguridad y protección de datos.", "Ciberseguridad", "una", "", "", "", ""],
  ["38.31", "Otra información de interés", "Cualquier otra información que pudiere ser de utilidad o relevante para el conocimiento y evaluación de las funciones y políticas públicas que son responsabilidad del sujeto obligado.", "Unidad de Comunicación y Difusión", "una", "", "", "Poner Documentos de Interés", ""]
];
