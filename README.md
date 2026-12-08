# Duels du quotidien

Un défi surprise de 2 minutes par jour, à relever entre amis. PWA mobile-first :
Next.js 16 (App Router) · Tailwind CSS v4 · Lucide · Supabase.

## Démarrer en local

Prérequis : Node 20+, Docker.

```bash
npm install
npm run db:start          # Supabase local (Postgres, Auth, API, boîte mail de test)
cp .env.example .env.local # puis colle l'URL et la clé "publishable" affichées par db:start
npm run dev
```

- App : http://localhost:3000
- E-mails de connexion (code à 6 chiffres) : http://127.0.0.1:54324 (Mailpit)
- Tests de sécurité de la base : `npm run db:test`
- Après une modif du schéma : `npm run db:reset && npm run db:types`

## Passer sur un vrai projet Supabase

1. Crée un projet sur supabase.com, puis `npx supabase link` et `npx supabase db push`
   (applique `supabase/migrations`).
2. Dans **Authentication > Email Templates > Magic Link**, mets le contenu de
   `supabase/templates/magic_link.html` (il affiche le code `{{ .Token }}`).
3. Dans **Authentication > URL Configuration** : Site URL = ton domaine,
   et ajoute `https://ton-domaine/auth/confirm` aux Redirect URLs.
4. Sur Vercel, définis `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   et `NEXT_PUBLIC_SITE_URL` (utilisée dans les liens d'invitation).

## Arbitre IA

`POST /api/validate-challenge` (joueur connecté) reçoit `image` (JPEG/PNG/WebP, 4 Mo max)
et `challenge` en multipart, ou en JSON avec une data URL, et répond
`{ "valid": boolean, "comment": string, "score": number }` (score de 0 à 100).

Fournisseur : `GEMINI_API_KEY` ou `OPENAI_API_KEY` dans `.env.local` (voir `.env.example`).
Sans clé, `AI_PROVIDER=mock` donne un arbitre factice pour développer.

## Défis surprises et notifications push

Chaque jour, chaque groupe reçoit un défi tiré au sort et une **heure locale** aléatoire
(entre 9 h et 21 h, réglable avec `CHALLENGE_START_HOUR` / `CHALLENGE_END_HOUR`).
Chaque joueur est notifié à cette heure **dans son propre fuseau** : le fuseau est détecté par
le téléphone et mis à jour automatiquement (voyages). Le chrono de 2 min part de la notification.

`GET /api/cron/dispatch` (protégé par `CRON_SECRET`) planifie les défis puis libère et notifie
ceux dont l'heure est passée. Il doit être appelé **toutes les 5 minutes** :

- **Vercel Pro** : rien à faire, `vercel.json` déclare le cron (le plan Hobby n'autorise qu'un cron par jour).
- **Gratuit, via Supabase** : activer les extensions `pg_cron` et `pg_net`, puis dans l'éditeur SQL :

  ```sql
  select cron.schedule('duels-dispatch', '*/5 * * * *', $$
    select net.http_get(
      url := 'https://ton-domaine/api/cron/dispatch',
      headers := jsonb_build_object('Authorization', 'Bearer TON_CRON_SECRET')
    ) $$);
  ```

En local : `npm run cron` déclenche un passage à la main.

Mise en place :
1. `npm run push:keys` puis renseigner `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
   `VAPID_SUBJECT` (un `mailto:` réel), `CRON_SECRET` et `SUPABASE_SECRET_KEY`.
2. Les notifications ne marchent qu'en HTTPS et en production (`npm run build && npm start`).
3. **iPhone** : iOS 16.4 minimum, et l'app doit être ajoutée à l'écran d'accueil (l'app l'explique).

## Tests

- `npm run db:test` : sécurité et planification (SQL).
- `scripts/*.cjs|mjs` : parcours complets dans un navigateur (voir l'en-tête de chaque script).

## Architecture

| Élément | Où |
| --- | --- |
| Schéma, RLS, fonctions (`create_room`, `join_room`, `get_invite_preview`, `regenerate_invite_code`) | `supabase/migrations/` |
| Tests de sécurité SQL | `supabase/tests/rooms_rls.sql` |
| Clients Supabase (navigateur / serveur / proxy) | `src/lib/supabase/` |
| Rafraîchissement de session + protection des pages | `src/proxy.ts` |
| Lecture des données côté serveur | `src/lib/dal.ts` |
| Actions serveur (connexion, groupes) | `src/app/actions/` |
| Cron défis + notifications | `src/app/api/cron/dispatch/route.ts`, `src/lib/push/`, `public/sw.js` |
| Arbitre IA : `POST /api/validate-challenge` (Gemini ou OpenAI) | `src/app/api/validate-challenge/route.ts`, `src/lib/ai/referee.ts` |
| Partage d'invitation (copie + WhatsApp / iMessage) | `src/components/InviteShare.tsx`, `src/lib/invite.ts` |

Pages : `/connexion`, `/bienvenue`, `/` (jeu), `/groupes`, `/groupes/[id]`, `/rejoindre/[code]`.
