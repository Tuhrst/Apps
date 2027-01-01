# Caderno Diário — Planejador de Estudos

Aplicativo web de organização de estudos diários com checklist por matéria, cronômetro integrado, anotações em Markdown, anexos, relatórios gráficos, **tela de login** e **sincronização gratuita na nuvem com Supabase + GitHub Pages**.

## Recursos

- **Autenticação completa** (`src/components/AuthScreen.tsx`): login, criação de conta, recuperação de senha e fallback opcional para modo local (offline).
- **Banco de dados PostgreSQL gratuito** (`supabase/schema.sql`): tabelas `profiles`, `subjects`, `tasks` e `task_attachments`, protegidas com Row Level Security (RLS), mais bucket privado `attachments` no Supabase Storage.
- **Deploy automático e gratuito** (`.github/workflows/deploy.yml`): pronto para publicação no GitHub Pages via GitHub Actions.

## Como publicar gratuitamente

Siga o passo a passo completo em [DEPLOY_GRATUITO.md](./DEPLOY_GRATUITO.md).

## Rodar localmente

1. Instale o [Node.js](https://nodejs.org/).
2. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Execute:
   ```bash
   npm install
   npm run dev
   ```
