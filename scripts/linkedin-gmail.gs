/**
 * Pinas: avisos de comentário do LinkedIn -> painel (aba LinkedIn)
 *
 * Roda no Google Apps Script da SUA conta Google (script.google.com), só com permissão
 * de LEITURA do Gmail. Não toca no LinkedIn: só lê o e-mail de notificação que o
 * LinkedIn já manda e envia nome, comentário e links pro painel.
 *
 * Instalar (uma vez):
 * 1. script.google.com > Novo projeto > cole este arquivo no Code.gs.
 * 2. Serviços (+) > Gmail API > Adicionar.
 * 3. Configurações do projeto > marcar "Mostrar appsscript.json" e colar em appsscript.json:
 *    {
 *      "timeZone": "America/Sao_Paulo",
 *      "dependencies": { "enabledAdvancedServices": [{ "userSymbol": "Gmail", "serviceId": "gmail", "version": "v1" }] },
 *      "oauthScopes": [
 *        "https://www.googleapis.com/auth/gmail.readonly",
 *        "https://www.googleapis.com/auth/script.external_request",
 *        "https://www.googleapis.com/auth/script.scriptapp"
 *      ],
 *      "exceptionLogging": "STACKDRIVER",
 *      "runtimeVersion": "V8"
 *    }
 * 4. Configurações do projeto > Propriedades do script:
 *      PINAS_URL    = https://SEU-APP.vercel.app/api/linkedin/inbound
 *      PINAS_SECRET = (o mesmo LINKEDIN_INBOUND_SECRET da Vercel)
 * 5. Rode "instalar" uma vez e autorize (é a sua conta, só leitura do Gmail).
 *    Ele cria o gatilho de 1 em 1 minuto e já processa os e-mails dos últimos 2 dias.
 */

// Preencha aqui OU nas propriedades do script (PINAS_URL / PINAS_SECRET)
var PINAS_URL = '';
var PINAS_SECRET = '';

// Assuntos pt/en: "comentou", "comentaram", "mencionou você", "respondeu ao seu comentário"
var QUERY = 'from:linkedin.com newer_than:2d {subject:comentou subject:comentaram subject:mencionou subject:respondeu subject:commented subject:mentioned subject:replied}';

function instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('verificar').timeBased().everyMinutes(1).create();
  verificar();
}

function verificar() {
  var props = PropertiesService.getScriptProperties();
  var url = PINAS_URL || props.getProperty('PINAS_URL'), secret = PINAS_SECRET || props.getProperty('PINAS_SECRET');
  if (!url || !secret) throw new Error('Defina PINAS_URL e PINAS_SECRET nas propriedades do script');
  var done = JSON.parse(props.getProperty('enviados') || '[]');

  var res = Gmail.Users.Messages.list('me', { q: QUERY, maxResults: 50 });
  (res.messages || []).reverse().forEach(function (m) {
    if (done.indexOf(m.id) >= 0) return;
    var msg = Gmail.Users.Messages.get('me', m.id, { format: 'full' });
    var h = {};
    (msg.payload.headers || []).forEach(function (x) { h[x.name.toLowerCase()] = x.value; });
    var body = { plain: '', html: '' };
    walk(msg.payload, body);
    var r = UrlFetchApp.fetch(url, {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-pinas-secret': secret },
      payload: JSON.stringify({ id: m.id, subject: h.subject || '', from: h.from || '', date: h.date || '', plain: body.plain, html: body.html })
    });
    var code = r.getResponseCode();
    if (code >= 200 && code < 300) done.push(m.id);
    else console.log('Falhou ' + m.id + ': ' + code + ' ' + r.getContentText().slice(0, 200));
  });
  props.setProperty('enviados', JSON.stringify(done.slice(-300)));
}

function walk(part, out) {
  if (part.parts) return part.parts.forEach(function (p) { walk(p, out); });
  if (!part.body || !part.body.data) return;
  var txt = Utilities.newBlob(Utilities.base64DecodeWebSafe(part.body.data)).getDataAsString('UTF-8');
  if (part.mimeType === 'text/plain' && !out.plain) out.plain = txt;
  if (part.mimeType === 'text/html' && !out.html) out.html = txt;
}
