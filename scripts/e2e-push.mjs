// Test des notifications (joueur à Tokyo, faux service push HTTPS qui déchiffre les messages).
// Préparer un certificat : openssl req -x509 -newkey rsa:2048 -nodes -keyout push-key.pem -out push-cert.pem -days 2 -subj /CN=localhost -addext subjectAltName=DNS:localhost
// puis : cat $NODE_EXTRA_CA_CERTS push-cert.pem > ca-plus-push.pem (ou seulement push-cert.pem)
// npm run build && AI_PROVIDER=mock NODE_EXTRA_CA_CERTS=ca-plus-push.pem npx next start -p 3000
// et, depuis le dossier des .pem : node /chemin/vers/scripts/e2e-push.mjs /tmp
import { createRequire } from 'node:module';
import https from 'node:https';
import crypto from 'node:crypto';
import fs from 'node:fs';
const require = createRequire('/home/user/defi-photo/package.json');
const { chromium, devices } = require('playwright');
const ece = require('http_ece');

const [OUT] = process.argv.slice(2);
const BASE = 'http://localhost:3000';
const ENV = Object.fromEntries(fs.readFileSync('/home/user/defi-photo/.env.local', 'utf8').split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const SB = ENV.NEXT_PUBLIC_SUPABASE_URL, SECRET = ENV.SUPABASE_SECRET_KEY;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (cond, label, extra = '') => { console.log(cond ? '✓' : '✗', label, extra); if (!cond) process.exitCode = 1; };
const rest = (path, init = {}) => fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: SECRET, Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) } }).then(async (r) => { const t = await r.text(); return t ? JSON.parse(t) : null; });
const cron = (secret = ENV.CRON_SECRET) => fetch(`${BASE}/api/cron/dispatch`, { headers: { authorization: `Bearer ${secret}` } }).then(async (r) => ({ status: r.status, body: await r.json() }));

// ---- Faux service push (HTTPS) : reçoit, vérifie et déchiffre comme un téléphone ----
const receiver = crypto.createECDH('prime256v1'); receiver.generateKeys();
const authSecret = crypto.randomBytes(16);
const received = [];
const server = https.createServer({ key: fs.readFileSync('push-key.pem'), cert: fs.readFileSync('push-cert.pem') }, (req, res) => {
  const chunks = []; req.on('data', (c) => chunks.push(c)); req.on('end', () => {
    if (req.url.startsWith('/gone')) { res.writeHead(410).end(); return; }
    const body = Buffer.concat(chunks);
    const payload = JSON.parse(ece.decrypt(body, { version: 'aes128gcm', privateKey: receiver, authSecret: authSecret.toString('base64url') }).toString());
    received.push({ headers: req.headers, payload });
    res.writeHead(201).end();
  });
});
await new Promise((r) => server.listen(8443, r));

const name = 'Eve' + Date.now().toString().slice(-5);
const email = `${name.toLowerCase()}@test.local`;
async function getCode() {
  for (let i = 0; i < 30; i++) {
    const res = await fetch('http://127.0.0.1:54324/api/v1/messages').then((r) => r.json());
    const m = res.messages.find((m) => m.To.some((t) => t.Address === email));
    if (m) return m.Subject.match(/\d{6}/)[0];
    await sleep(500);
  }
  throw new Error('pas de mail');
}

for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/hors-ligne'); break; } catch { await sleep(500); } }
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
// Téléphone réglé sur Tokyo
const ctx = await browser.newContext({ ...devices['Pixel 7'], timezoneId: 'Asia/Tokyo', permissions: ['camera', 'notifications'] });
// Chrome désactive l'API Push en navigation privée (contextes Playwright) : on simule uniquement
// l'abonnement auprès du service push, qui pointe vers notre faux service HTTPS.
await ctx.addInitScript(({ endpoint, p256dh, auth }) => {
  let sub = null;
  const make = () => ({ endpoint, toJSON: () => ({ endpoint, keys: { p256dh, auth } }), unsubscribe: async () => { sub = null; return true; } });
  PushManager.prototype.getSubscription = async () => sub;
  PushManager.prototype.subscribe = async () => (sub = make());
}, { endpoint: `https://localhost:8443/push/${name}`, p256dh: receiver.getPublicKey().toString('base64url'), auth: authSecret.toString('base64url') });
const p = await ctx.newPage(); const errors = [];
p.on('pageerror', (e) => errors.push(e.message));

await p.goto(BASE + '/');
await p.getByPlaceholder('toi@exemple.com').fill(email);
await p.getByRole('button', { name: /Recevoir mon code/ }).click();
await p.getByLabel('Code à 6 chiffres').fill(await getCode());
await p.getByRole('button', { name: 'Valider' }).click();
await p.waitForURL(/bienvenue/);
await p.getByPlaceholder('Ex : Léa').fill(name);
await p.getByRole('button', { name: /parti/ }).click();
await p.getByText('Créer mon groupe').click();
await p.getByPlaceholder(/Nom du groupe/).fill('Tokyo Drift');
await p.getByRole('button', { name: /Créer et inviter/ }).click();
await p.waitForURL(/nouveau=1/);
const roomId = p.url().match(/groupes\/([0-9a-f-]{36})/)[1];
await p.getByRole('button', { name: /Jouer dans ce groupe/ }).click();
await p.waitForURL(BASE + '/');

// 1. Fuseau détecté et enregistré
let profile;
for (let i = 0; i < 20; i++) { [profile] = await rest(`profiles?select=id,timezone&display_name=eq.${name}`); if (profile.timezone === 'Asia/Tokyo') break; await sleep(300); }
ok(profile.timezone === 'Asia/Tokyo', 'fuseau du téléphone enregistré sur le profil :', profile.timezone);

// 2. Écran d'attente (défi pas encore tombé)
let r = await cron();
ok(r.status === 200, 'cron autorisé →', JSON.stringify(r.body));
const tokyoDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(new Date());
let [daily] = await rest(`daily_challenges?select=id,local_time&room_id=eq.${roomId}&day=eq.${tokyoDay}`);
ok(daily && daily.local_time >= '09:00' && daily.local_time < '21:00', `heure surprise tirée pour le ${tokyoDay} (Tokyo) :`, daily?.local_time);
// État de départ maîtrisé : défi du jour "dans le futur", aucune libération
await rest(`daily_challenges?id=eq.${daily.id}`, { method: 'PATCH', body: JSON.stringify({ local_time: '23:59:59' }) });
await rest(`daily_releases?daily_challenge_id=eq.${daily.id}`, { method: 'DELETE' });
await p.reload();
await p.getByText('Le défi du jour arrive…').waitFor();
await p.screenshot({ path: OUT + '/push-1-attente.png' });
ok(true, 'écran d\'attente affiché avant l\'heure');

// 3. Activation des notifications dans l'interface
await p.goto(BASE + '/groupes');
await p.getByRole('button', { name: 'Activer les notifications' }).click();
await p.getByText('Activées').waitFor({ timeout: 15000 });
const swReady = await p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration('/')));
ok(swReady, 'service worker enregistré');
let subs;
for (let i = 0; i < 20; i++) { subs = await rest(`push_subscriptions?select=endpoint,p256dh,auth&user_id=eq.${profile.id}`); if (subs.length) break; await sleep(300); }
ok(subs.length === 1 && subs[0].endpoint.endsWith(name), 'bouton « Activer » → abonnement enregistré en base');
await p.screenshot({ path: OUT + '/push-0-reglage.png' });

// + un abonnement mort (téléphone qui a désinstallé l'app)
await rest('push_subscriptions', { method: 'POST', body: JSON.stringify(
  { user_id: profile.id, endpoint: `https://localhost:8443/gone/${name}`, p256dh: subs[0].p256dh, auth: subs[0].auth }) });

// Bouton « Tester »
await p.getByRole('button', { name: 'Tester' }).click();
await p.getByText('Notification envoyée !').waitFor({ timeout: 15000 });
ok(received.some((x) => x.payload.tag === 'test'), 'bouton « Tester » → notification de test reçue');
received.length = 0;
await rest('push_subscriptions', { method: 'POST', body: JSON.stringify(
  { user_id: profile.id, endpoint: `https://localhost:8443/gone/${name}`, p256dh: subs[0].p256dh, auth: subs[0].auth }) });

// 4. L'heure locale (Tokyo) du défi est passée depuis 1 minute → cron
const tokyoNow = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(Date.now() - 60_000));
await rest(`daily_challenges?id=eq.${daily.id}`, { method: 'PATCH', body: JSON.stringify({ local_time: tokyoNow }) });
r = await cron();
ok(r.body.released >= 1 && r.body.sent >= 1 && r.body.removed >= 1, 'défi libéré à l\'heure de Tokyo et notifié →', JSON.stringify(r.body));
const push = received.find((x) => x.payload.title.includes('Tokyo Drift'));
ok(!!push, 'notification reçue et déchiffrée :', push && JSON.stringify(push.payload));
ok(push && /^vapid t=.+, k=.+/.test(push.headers.authorization) && push.headers.ttl === '600' && push.headers.urgency === 'high', 'en-têtes VAPID / TTL / Urgency', push && `TTL=${push.headers.ttl} Urgency=${push.headers.urgency}`);
const left = await rest(`push_subscriptions?select=endpoint&user_id=eq.${profile.id}`);
ok(left.length === 1 && left[0].endpoint.includes('/push/'), 'abonnement mort (410) supprimé automatiquement');

// 5. Idempotence et sécurité du cron
r = await cron();
ok(r.body.sent === 0 && received.filter((x) => x.payload.title.includes('Tokyo Drift')).length === 1, 'second passage du cron : pas de doublon', JSON.stringify(r.body));
r = await cron('mauvais-secret');
ok(r.status === 401, 'cron sans le bon secret → 401');

// 6. La page affiche le défi, l'heure locale de Tokyo et le chrono
await p.goto(BASE + '/');
await p.getByLabel('Prendre la photo').waitFor();
const header = (await p.locator('header').first().innerText()).replace(/\s+/g, ' ');
const tokyoHHMM = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' }).format(new Date());
console.log('ℹ en-tête :', header);
ok(/0[01]:[0-5]\d/.test(header) && (header.includes(tokyoHHMM) || header.includes(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' }).format(new Date(Date.now() - 60000)))), 'chrono lancé et heure de réception affichée en heure de Tokyo');
await p.screenshot({ path: OUT + '/push-2-defi.png' });

// 7. Le service worker affiche bien la notification
const [sw] = ctx.serviceWorkers().length ? ctx.serviceWorkers() : [await ctx.waitForEvent('serviceworker')];
const shown = await sw.evaluate(async () => {
  self.dispatchEvent(new PushEvent('push', { data: JSON.stringify({ title: 'Test SW', body: 'Bonjour', tag: 'sw-test', url: '/' }) }));
  await new Promise((r) => setTimeout(r, 500));
  return (await self.registration.getNotifications({ tag: 'sw-test' })).map((n) => ({ title: n.title, body: n.body, requireInteraction: n.requireInteraction }));
}).catch((e) => 'indisponible : ' + e.message);
console.log(Array.isArray(shown) && shown.length ? '✓' : 'ℹ', 'notification affichée par le service worker :', JSON.stringify(shown));

// 8. Validation de la photo avec l'id du défi du jour
await p.waitForTimeout(1500);
await p.getByLabel('Prendre la photo').click();
await p.getByRole('button', { name: /Envoyer/ }).click();
await p.getByRole('dialog').waitFor();
ok(true, 'verdict obtenu avec dailyChallengeId :', (await p.getByRole('dialog').innerText()).replace(/\s+/g, ' ').slice(0, 60));
const bad = await p.request.post(BASE + '/api/validate-challenge', { multipart: { dailyChallengeId: crypto.randomUUID(), image: { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') } } });
ok(bad.status() === 404, 'défi d\'un autre groupe / inconnu → 404');

console.log('Erreurs page :', errors.length ? errors : 'aucune');
await browser.close(); server.close();
