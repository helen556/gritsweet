// ПОШТА: надсилання листів покупцям і менеджеру.
// Спосіб 1 (рекомендований для старту): поштова скринька компанії через SMTP — SMTP_USER + SMTP_PASS (пароль застосунку Gmail).
// Спосіб 2: сервіс Resend — RESEND_API_KEY + MAIL_FROM (адреса на підтвердженому домені).
// Якщо не налаштовано жоден — листи не надсилаються, решта сайту працює як завжди.
import tls from 'node:tls';
import crypto from 'node:crypto';

const env = process.env;
export const smtpReady = () => !!(env.SMTP_USER && env.SMTP_PASS);
export const mailReady = () => smtpReady() || !!(env.RESEND_API_KEY && env.MAIL_FROM);
const fromAddr = () => env.MAIL_FROM || `VINOR <${env.SMTP_USER}>`;
const addrOnly = (s) => (/<([^>]+)>/.exec(s)?.[1] || s).trim();
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const wrap76 = (s) => s.match(/.{1,76}/g).join('\r\n');
const encWord = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : s.match(/.{1,30}/gu).map((p) => `=?UTF-8?B?${b64(p)}?=`).join('\r\n '));
const header = (s) => String(s).replace(/[\r\n]+/g, ' ');

function buildMime({ to, subject, text, html, attachments = [], replyTo }) {
  const mixed = 'mx_' + crypto.randomBytes(12).toString('hex'), alt = 'al_' + crypto.randomBytes(12).toString('hex');
  const from = fromAddr(), name = /^(.*)<[^>]+>/.exec(from)?.[1].trim().replace(/^"|"$/g, '');
  const part = (type, body) => `Content-Type: ${type}; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap76(b64(body))}\r\n`;
  let m = `From: ${name ? `${encWord(name)} <${addrOnly(from)}>` : addrOnly(from)}\r\nTo: ${header(to)}\r\nSubject: ${encWord(header(subject))}\r\nDate: ${new Date().toUTCString()}\r\nMessage-ID: <${crypto.randomBytes(16).toString('hex')}@vinortrade.com>\r\nMIME-Version: 1.0\r\n`;
  if (replyTo) m += `Reply-To: ${header(replyTo)}\r\n`;
  m += `Content-Type: multipart/mixed; boundary="${mixed}"\r\n\r\n--${mixed}\r\nContent-Type: multipart/alternative; boundary="${alt}"\r\n\r\n--${alt}\r\n${part('text/plain', text || '')}`;
  if (html) m += `--${alt}\r\n${part('text/html', html)}`;
  m += `--${alt}--\r\n`;
  for (const a of attachments) m += `--${mixed}\r\nContent-Type: ${a.type || 'application/octet-stream'}; name="${encWord(a.filename)}"\r\nContent-Disposition: attachment; filename="${encWord(a.filename)}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap76(Buffer.from(a.content).toString('base64'))}\r\n`;
  return m + `--${mixed}--\r\n`;
}

// Мінімальний SMTP-клієнт (TLS, порт 465) без сторонніх бібліотек.
function smtpSend(msg) {
  return new Promise((resolve, reject) => {
    const host = env.SMTP_HOST || 'smtp.gmail.com', port = Number(env.SMTP_PORT || 465);
    const sock = tls.connect({ host, port, servername: host });
    // Перший елемент — очікування привітання сервера; далі команда → відповідь.
    const steps = ['EHLO vinortrade.com', 'AUTH LOGIN', b64(env.SMTP_USER), b64(env.SMTP_PASS), `MAIL FROM:<${env.SMTP_USER}>`, `RCPT TO:<${addrOnly(msg.to)}>`, 'DATA', buildMime(msg).replace(/^\./gm, '..') + '\r\n.', 'QUIT'];
    let i = -1, buf = '', done = false;
    const fail = (e) => { if (done) return; done = true; sock.destroy(); reject(e instanceof Error ? e : new Error(String(e))); };
    sock.setTimeout(9000, () => fail('smtp timeout'));
    sock.on('error', (e) => fail(`smtp connection: ${e.code || 'error'}`));
    sock.on('data', (d) => {
      buf += d.toString('utf8');
      if (!buf.endsWith('\n')) return;
      const last = buf.trimEnd().split(/\r?\n/).pop();
      if (!/^\d{3} /.test(last + ' ')) return; // багаторядкова відповідь ще триває («250-…»)
      if (/^\d{3}-/.test(last)) return;
      const code = Number(last.slice(0, 3)); buf = '';
      if (code >= 400) return fail(`smtp ${code} at step ${i + 1}`); // без тексту відповіді сервера й без даних входу
      i += 1;
      if (i >= steps.length) { done = true; sock.end(); return resolve(true); }
      sock.write(steps[i] + '\r\n');
    });
    sock.on('close', () => { if (!done) (i >= steps.length - 1 ? resolve(true) : reject(new Error(`smtp closed at step ${i + 1}`))); done = true; });
  });
}

export async function sendMail(msg) {
  if (!msg.to || !mailReady()) return false;
  try {
    if (smtpReady()) return await Promise.race([smtpSend(msg), new Promise((_, rej) => setTimeout(() => rej(new Error('mail timeout')), 9500))]);
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.RESEND_API_KEY}` },
      body: JSON.stringify({ from: env.MAIL_FROM, to: msg.to, subject: msg.subject, text: msg.text, ...(msg.html ? { html: msg.html } : {}), ...(msg.replyTo ? { reply_to: msg.replyTo } : {}), ...(msg.attachments?.length ? { attachments: msg.attachments.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString('base64') })) } : {}) }) });
    return r.ok;
  } catch (e) { console.error('mail', e.message); return false; }
}
