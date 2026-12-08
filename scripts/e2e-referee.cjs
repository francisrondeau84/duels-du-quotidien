// Test de bout en bout de l'arbitre : npm run db:start && npm run build && AI_PROVIDER=mock npx next start -p 3000
// puis : node scripts/e2e-referee.cjs /tmp
/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium, devices } = require('playwright');
const { releaseToday } = require('./lib/release-today.cjs');
const OUT = process.argv[2], BASE = 'http://localhost:3000';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const email = `carol${Date.now()}@test.local`;
async function getCode() {
  for (let i = 0; i < 30; i++) {
    const res = await fetch('http://127.0.0.1:54324/api/v1/messages').then((r) => r.json());
    const m = res.messages.find((m) => m.To.some((t) => t.Address === email));
    if (m) return m.Subject.match(/\d{6}/)[0];
    await sleep(500);
  }
  throw new Error('pas de mail');
}
(async () => {
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/hors-ligne'); break; } catch { await sleep(500); } }
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const ctx = await browser.newContext({ ...devices['iPhone 13'], permissions: ['camera'] });
  const p = await ctx.newPage(); const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));

  // Route sans session → 401
  const anon = await fetch(BASE + '/api/validate-challenge', { method: 'POST', body: new FormData() });
  console.log(anon.status === 401 ? '✓' : '✗', 'sans session →', anon.status, (await anon.json()).error);

  await p.goto(BASE + '/');
  await p.getByPlaceholder('toi@exemple.com').fill(email);
  await p.getByRole('button', { name: /Recevoir mon code/ }).click();
  await p.getByLabel('Code à 6 chiffres').fill(await getCode());
  await p.getByRole('button', { name: 'Valider' }).click();
  await p.waitForURL(/bienvenue/);
  await p.getByPlaceholder('Ex : Léa').fill('Carol');
  await p.getByRole('button', { name: /parti/ }).click();
  await p.getByText('Créer mon groupe').click();
  await p.getByPlaceholder(/Nom du groupe/).fill('Test IA');
  await p.getByRole('button', { name: /Créer et inviter/ }).click();
  await p.waitForURL(/nouveau=1/);
  const roomId = p.url().match(/groupes\/([0-9a-f-]{36})/)[1];
  await p.getByRole('button', { name: /Jouer dans ce groupe/ }).click();
  await p.waitForURL(BASE + '/');
  await releaseToday(roomId);
  await p.reload();
  await p.getByLabel('Prendre la photo').waitFor();

  // Cas d'erreur de la route, avec session
  const api = (body) => p.request.post(BASE + '/api/validate-challenge', body);
  const png1x1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  let r = await api({ multipart: { challenge: 'Un truc bleu', image: { name: 'x.txt', mimeType: 'image/jpeg', buffer: Buffer.from('pas une image') } } });
  console.log(r.status() === 415 ? '✓' : '✗', 'faux JPEG →', r.status(), (await r.json()).error);
  r = await api({ multipart: { image: { name: 'x.png', mimeType: 'image/png', buffer: png1x1 } } });
  console.log(r.status() === 400 ? '✓' : '✗', 'sans défi →', r.status(), (await r.json()).error);
  r = await api({ multipart: { challenge: 'x'.repeat(301), image: { name: 'x.png', mimeType: 'image/png', buffer: png1x1 } } });
  console.log(r.status() === 400 ? '✓' : '✗', 'défi trop long →', r.status());
  r = await api({ data: { challenge: 'Un truc bleu', image: 'data:image/png;base64,' + png1x1.toString('base64') } });
  const j = await r.json();
  console.log(r.status() === 200 && typeof j.valid === 'boolean' && typeof j.comment === 'string' && typeof j.score === 'number' ? '✓' : '✗', 'JSON data URL →', r.status(), JSON.stringify(j));

  // Parcours dans l'interface
  await p.waitForTimeout(2000);
  await p.getByLabel('Prendre la photo').click();
  const reqP = p.waitForRequest((q) => q.url().endsWith('/api/validate-challenge'));
  await p.getByRole('button', { name: /Envoyer/ }).click();
  await p.getByText("L'arbitre examine ta photo…").waitFor();
  await p.screenshot({ path: OUT + '/ai-1-analyse.png' });
  const req = await reqP;
  const size = (await (await req.response()) && await req.sizes()).requestBodySize;
  await p.getByRole('dialog').waitFor();
  await p.screenshot({ path: OUT + '/ai-2-verdict.png' });
  const dialog = await p.getByRole('dialog').innerText();
  console.log('✓ Verdict affiché :', dialog.replace(/\s+/g, ' '), `(envoi : ${Math.round(size / 1024)} Ko)`);
  await p.getByRole('button', { name: 'Fermer' }).click();
  const board = await p.locator('ol').innerText();
  console.log('✓ Classement :', board.replace(/\s+/g, ' '));
  await p.screenshot({ path: OUT + '/ai-3-apres.png' });

  // Limite de débit : 8/min (déjà 2 appels réussis + 3 rejetés = 5 comptés)
  let last;
  for (let i = 0; i < 6; i++) last = await api({ data: { challenge: 'x', image: 'data:image/png;base64,' + png1x1.toString('base64') } });
  console.log(last.status() === 429 ? '✓' : '✗', 'limite de débit →', last.status(), (await last.json()).error);
  console.log('Erreurs page :', errors.length ? errors : 'aucune');
  await browser.close();
})().catch((e) => { console.error('ÉCHEC', e.message); process.exit(1); });
