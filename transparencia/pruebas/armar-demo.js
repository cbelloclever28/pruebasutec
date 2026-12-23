// Genera demo.html: la página real con Google simulado. No guarda nada. Uso: node armar-demo.js
const fs = require('fs'), p = f => require('path').join(__dirname, f), leer = f => fs.readFileSync(p(f), 'utf8');
const aviso = '<p style="margin:0;padding:8px 20px;background:#ffe08a;color:#1c2027;text-align:center;font-family:sans-serif;font-size:14px">Demostración: lo que cargues acá no se guarda ni se envía.</p>';
fs.writeFileSync(p('../demo.html'), leer('../Index.html')
  .replace('<body>', () => '<body>' + aviso)
  .replace('<script>', () => '<script>\n' + leer('simulador.js') + '\n' + leer('../Codigo.gs') + '\ninstalar();\n</script>\n<script>'));
