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

## Architecture

| Élément | Où |
| --- | --- |
| Schéma, RLS, fonctions (`create_room`, `join_room`, `get_invite_preview`, `regenerate_invite_code`) | `supabase/migrations/` |
| Tests de sécurité SQL | `supabase/tests/rooms_rls.sql` |
| Clients Supabase (navigateur / serveur / proxy) | `src/lib/supabase/` |
| Rafraîchissement de session + protection des pages | `src/proxy.ts` |
| Lecture des données côté serveur | `src/lib/dal.ts` |
| Actions serveur (connexion, groupes) | `src/app/actions/` |
| Arbitre IA : `POST /api/validate-challenge` (Gemini ou OpenAI) | `src/app/api/validate-challenge/route.ts`, `src/lib/ai/referee.ts` |
| Partage d'invitation (copie + WhatsApp / iMessage) | `src/components/InviteShare.tsx`, `src/lib/invite.ts` |

Pages : `/connexion`, `/bienvenue`, `/` (jeu), `/groupes`, `/groupes/[id]`, `/rejoindre/[code]`.
