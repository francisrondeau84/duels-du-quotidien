// Test de bout en bout (2 utilisateurs) : npm run db:start && npm run build && npx next start -p 3000
// puis : node scripts/e2e-rooms.cjs /tmp
/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium, devices } = require('playwright');
const OUT = process.argv[2];
const BASE = 'http://localhost:3000';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getCode(email) {
  for (let i = 0; i < 30; i++) {
    const res = await fetch('http://127.0.0.1:54324/api/v1/messages').then((r) => r.json());
    const m = res.messages.find((m) => m.To.some((t) => t.Address === email));
    if (m) { const code = m.Subject.match(/\d{6}/)[0]; return code; }
    await sleep(500);
  }
  throw new Error('pas de mail pour ' + email);
}

async function login(page, email, name, avatar) {
  await page.getByPlaceholder('toi@exemple.com').fill(email);
  await page.getByRole('button', { name: /Recevoir mon code/ }).click();
  await page.getByLabel('Code à 6 chiffres').waitFor();
  await page.getByLabel('Code à 6 chiffres').fill(await getCode(email));
  await page.getByRole('button', { name: 'Valider' }).click();
  await page.waitForURL(/\/bienvenue/);
  await page.getByPlaceholder('Ex : Léa').fill(name);
  await page.locator(`label:has(input[value="${avatar}"])`).click();
  await page.getByRole('button', { name: /parti/ }).click();
}

(async () => {
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/hors-ligne'); break; } catch { await sleep(500); } }
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const mk = () => browser.newContext({ ...devices['iPhone 13'], permissions: ['camera', 'clipboard-read', 'clipboard-write'] });
  const errors = [];
  const watch = (p, who) => { p.on('pageerror', (e) => errors.push(`${who}: ${e.message}`)); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(`${who}: ${m.text()}`)); };

  // ---- Alice ----
  const alice = await (await mk()).newPage(); watch(alice, 'alice');
  await alice.goto(BASE + '/');
  await alice.waitForURL(/\/connexion/);
  await alice.screenshot({ path: OUT + '/1-connexion.png' });
  await login(alice, 'alice@test.local', 'Alice', '🦊');
  await alice.waitForURL(BASE + '/');
  await alice.getByText('Créer mon groupe').waitFor();
  console.log('✓ Alice connectée, écran "aucun groupe"');
  await alice.getByText('Créer mon groupe').click();
  await alice.getByPlaceholder(/Nom du groupe/).fill('Les Squatteurs');
  await alice.locator('label:has(input[value="🏋️"])').click();
  await alice.getByRole('button', { name: /Créer et inviter/ }).click();
  await alice.waitForURL(/\/groupes\/[0-9a-f-]{36}\?nouveau=1/);
  await alice.getByText('Groupe créé').waitFor();
  await alice.screenshot({ path: OUT + '/2-groupe-cree.png', fullPage: true });
  const inviteUrl = 'http://' + (await alice.getByTestId('invite-url').textContent());
  console.log('✓ Groupe créé, lien :', inviteUrl);

  await alice.getByRole('button', { name: 'Copier' }).click();
  const clip = await alice.evaluate(() => navigator.clipboard.readText());
  if (!clip.includes(inviteUrl) || !clip.includes('Les Squatteurs')) throw new Error('presse-papiers incorrect: ' + clip);
  console.log('✓ Bouton Copier → message dans le presse-papiers');

  await alice.evaluate(() => navigator.clipboard.writeText(''));
  await alice.context().route('https://wa.me/**', (r) => r.fulfill({ body: 'wa' }));
  const [popup] = await Promise.all([alice.waitForEvent('popup'), alice.getByRole('link', { name: /WhatsApp/ }).click()]);
  const waText = new URL(popup.url()).searchParams.get('text');
  await popup.close();
  const clip2 = await alice.evaluate(() => navigator.clipboard.readText());
  if (!waText.includes(inviteUrl) || clip2 !== waText) throw new Error('WhatsApp KO');
  console.log('✓ WhatsApp : ouvre wa.me avec le message ET le copie');
  const smsHref = await alice.getByRole('link', { name: /iMessage/ }).getAttribute('href');
  if (!smsHref.startsWith('sms:&body=') || !decodeURIComponent(smsHref).includes(inviteUrl)) throw new Error('sms KO ' + smsHref);
  console.log('✓ iMessage : lien sms:&body=… (format iOS)');

  // ---- Bob ----
  const bob = await (await mk()).newPage(); watch(bob, 'bob');
  await bob.goto(inviteUrl);
  await bob.getByText('Alice').first().waitFor();
  console.log('✓ Aperçu invitation sans compte :', await bob.title());
  await bob.screenshot({ path: OUT + '/3-invitation.png' });
  await bob.getByText('Se connecter pour rejoindre').click();
  await login(bob, 'bob@test.local', 'Bob', '🐼');
  await bob.waitForURL(/\/rejoindre\//);
  await bob.getByRole('button', { name: 'Rejoindre le groupe' }).click();
  await bob.waitForURL(/\/\?bienvenue=1/);
  await bob.getByText('Classement des amis').waitFor();
  await bob.waitForTimeout(1500);
  const board = await bob.locator('ol').innerText();
  if (!board.includes('Alice') || !board.includes('Toi')) throw new Error('classement KO: ' + board);
  await bob.screenshot({ path: OUT + '/4-accueil-bob.png' });
  console.log('✓ Bob a rejoint ; classement :', board.replace(/\s+/g, ' ').slice(0, 80));

  // ---- Alice régénère le lien ----
  await alice.reload();
  await alice.getByText('Bob').waitFor();
  console.log('✓ Alice voit Bob dans les membres');
  alice.once('dialog', (d) => d.accept());
  await alice.getByRole('button', { name: /Nouveau lien/ }).click();
  await alice.getByText('Nouveau lien créé').waitFor();
  const newUrl = 'http://' + (await alice.getByTestId('invite-url').textContent());
  if (newUrl === inviteUrl) throw new Error('lien inchangé');
  const eve = await (await mk()).newPage(); watch(eve, 'eve');
  await eve.goto(inviteUrl);
  await eve.getByText('Lien invalide').waitFor();
  console.log('✓ Nouveau lien ; l\'ancien affiche "Lien invalide"');

  // ---- Bob quitte ----
  await bob.goto(BASE + '/groupes');
  await bob.getByText('Les Squatteurs').click();
  bob.once('dialog', (d) => d.accept());
  await bob.getByRole('button', { name: 'Quitter le groupe' }).click();
  await bob.waitForURL(/\/groupes$/);
  await bob.getByText('Crée ton premier groupe').waitFor();
  console.log('✓ Bob a quitté le groupe');

  console.log('Erreurs console :', errors.length ? errors : 'aucune');
  await browser.close();
})().catch((e) => { console.error('ÉCHEC', e.message); process.exit(1); });
