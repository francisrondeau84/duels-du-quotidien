// Test de la carte Story : npm run db:start && npm run build && AI_PROVIDER=mock npx next start -p 3000
// puis : node scripts/e2e-story.cjs /tmp
/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium, devices } = require('playwright');
const { releaseToday } = require('./lib/release-today.cjs');
const fs = require('fs');
const OUT = process.argv[2], BASE = 'http://localhost:3000';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const email = `dan${Date.now()}@test.local`;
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

  // Une "photo" de test : une tasse bleue sur une table
  const art = await browser.newPage({ viewport: { width: 900, height: 1200 } });
  await art.setContent(`<body style="margin:0;height:1200px;background:linear-gradient(#e9dcc9,#b08968);display:grid;place-items:center">
    <div style="position:relative"><div style="width:380px;height:440px;background:linear-gradient(90deg,#1e40af,#3b82f6,#1e3a8a);border-radius:30px 30px 90px 90px;box-shadow:0 40px 60px rgba(0,0,0,.35)"></div>
    <div style="position:absolute;right:-110px;top:110px;width:150px;height:200px;border:38px solid #1d4ed8;border-left:none;border-radius:0 100px 100px 0"></div></div></body>`);
  const photo = await art.screenshot({ type: 'jpeg', quality: 85 });
  await art.close();

  const ctx = await browser.newContext({ ...devices['iPhone 13'], permissions: ['camera'], acceptDownloads: true });
  // Espionne l'API Web Share
  await ctx.addInitScript(() => {
    window.__shared = null;
    navigator.canShare = (d) => !!(d && d.files && d.files.length);
    navigator.share = async (d) => { const f = d.files[0]; window.__shared = { name: f.name, type: f.type, size: f.size, text: d.text }; };
  });
  const p = await ctx.newPage(); const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await p.goto(BASE + '/');
  await p.getByPlaceholder('toi@exemple.com').fill(email);
  await p.getByRole('button', { name: /Recevoir mon code/ }).click();
  await p.getByLabel('Code à 6 chiffres').fill(await getCode());
  await p.getByRole('button', { name: 'Valider' }).click();
  await p.waitForURL(/bienvenue/);
  await p.getByPlaceholder('Ex : Léa').fill('Dan');
  await p.getByRole('button', { name: /parti/ }).click();
  await p.getByText('Créer mon groupe').click();
  await p.getByPlaceholder(/Nom du groupe/).fill('Les Squatteurs');
  await p.locator('label:has(input[value="🏋️"])').click();
  await p.getByRole('button', { name: /Créer et inviter/ }).click();
  await p.waitForURL(/nouveau=1/);
  const roomId = p.url().match(/groupes\/([0-9a-f-]{36})/)[1];
  await p.getByRole('button', { name: /Jouer dans ce groupe/ }).click();
  await p.waitForURL(BASE + '/');
  await releaseToday(roomId);
  await p.reload();
  await p.getByLabel('Prendre la photo').waitFor();

  await p.locator('input[type=file]').setInputFiles({ name: 'tasse.jpg', mimeType: 'image/jpeg', buffer: photo });
  await p.getByRole('button', { name: /Envoyer/ }).click();
  await p.getByRole('dialog').waitFor();
  const t0 = Date.now();
  const img = p.getByAltText('Ta carte de victoire');
  await img.waitFor({ timeout: 20000 });
  console.log(`✓ Carte générée en ${Date.now() - t0} ms`);
  const info = await img.evaluate(async (el) => {
    const blob = await fetch(el.src).then((r) => r.blob());
    const bmp = await createImageBitmap(blob);
    const buf = Array.from(new Uint8Array(await blob.arrayBuffer()));
    return { w: bmp.width, h: bmp.height, type: blob.type, size: blob.size, buf };
  });
  fs.writeFileSync(OUT + '/story.png', Buffer.from(info.buf));
  console.log(info.w === 1080 && info.h === 1920 ? '✓' : '✗', `Image ${info.w}×${info.h} ${info.type} ${Math.round(info.size / 1024)} Ko`);
  await p.screenshot({ path: OUT + '/story-modal.png' });
  // Pire cas : titre sur 2 lignes + commentaire de 200 caractères → le logo reste dans la zone sûre
  const fit = await p.evaluate(() => {
    const card = document.querySelector('[data-story-logo]').parentElement;
    card.querySelector('[data-story-comment]').textContent = '« ' + 'Validé, mais franchement ce bleu tire sur le gris et ton pouce est dans le cadre. '.repeat(3).slice(0, 200) + ' »';
    card.querySelector('div > div:nth-child(2)').textContent = 'Le truc le plus bleu de toute la maison, cave comprise';
    const c = card.getBoundingClientRect(), l = card.querySelector('[data-story-logo]').getBoundingClientRect();
    return { bottomGap: Math.round(c.bottom - l.bottom), overflow: card.scrollHeight > card.clientHeight };
  });
  console.log(fit.bottomGap >= 70 && !fit.overflow ? '✓' : '✗', 'pire cas : marge sous le logo', fit.bottomGap, 'px CSS, débordement :', fit.overflow);

  await p.getByRole('button', { name: 'Partager en Story' }).click();
  await p.waitForFunction(() => window.__shared);
  const shared = await p.evaluate(() => window.__shared);
  console.log(shared.type === 'image/png' && shared.size === info.size ? '✓' : '✗', 'navigator.share appelé avec', JSON.stringify(shared));

  // Sans Web Share (ordinateur) : repli en téléchargement
  await p.evaluate(() => { navigator.canShare = undefined; });
  await p.getByRole('button', { name: 'Fermer' }).click();
  await p.getByRole('button', { name: /Reprendre/ }).waitFor({ state: 'detached' }).catch(() => {});
  await p.locator('input[type=file]').setInputFiles({ name: 'tasse.jpg', mimeType: 'image/jpeg', buffer: photo });
  await p.getByRole('button', { name: /Envoyer/ }).click();
  const dl = p.getByRole('button', { name: 'Télécharger pour ta Story' });
  await dl.waitFor({ timeout: 20000 });
  await p.waitForFunction(() => !document.querySelector('[role=dialog] button[disabled]'));
  const [download] = await Promise.all([p.waitForEvent('download'), dl.click()]);
  console.log('✓ Sans Web Share : téléchargement de', download.suggestedFilename());
  await p.getByText('Image enregistrée').waitFor();
  console.log('Erreurs page :', errors.length ? errors : 'aucune');
  await browser.close();
})().catch((e) => { console.error('ÉCHEC', e.message); process.exit(1); });
