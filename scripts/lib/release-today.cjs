// Utilitaire de test : libère tout de suite le défi du jour d'un groupe (sans notification).
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');
const path = require('path');

const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, '../../.env.local'), 'utf8').split('\n').filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
);

async function releaseToday(roomId, base = 'http://localhost:3000') {
  const cron = () => fetch(`${base}/api/cron/dispatch`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } }).then((r) => r.json());
  await cron(); // planifie
  // 00:00 : l'heure locale est déjà passée, quel que soit le fuseau du joueur.
  await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/daily_challenges?room_id=eq.${roomId}`, {
    method: 'PATCH',
    headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ local_time: '00:00:00' }),
  });
  return cron(); // libère
}

module.exports = { releaseToday };
