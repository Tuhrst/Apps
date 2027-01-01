# Guia de Hospedagem Gratuita (GitHub Pages + Supabase)

Este guia mostra passo a passo como colocar o **Caderno Diário** no ar **100% grátis**, com tela de login real e banco de dados PostgreSQL na nuvem.

## Arquitetura gratuita utilizada

| Camada | Serviço | Plano gratuito |
| --- | --- | --- |
| Hospedagem do site (Frontend) | **GitHub Pages** | Gratuito para repositórios públicos |
| Banco de dados SQL | **Supabase (PostgreSQL)** | 500 MB de banco + 2 projetos gratuitos |
| Login / Autenticação | **Supabase Auth** | Até 50.000 usuários ativos/mês |
| Anexos (PDFs, imagens) | **Supabase Storage** | 1 GB de arquivos privados por usuário |

---

## Parte 1 — Criar o banco de dados gratuito no Supabase

1. Acesse [supabase.com](https://supabase.com), crie uma conta gratuita (pode entrar com sua conta do GitHub) e clique em **New project**.
2. Escolha um nome (ex: `caderno-diario`), defina uma senha forte para o banco, selecione a região **South America (São Paulo)** e clique em **Create new project**.
3. Aguarde ~1 minuto até o projeto ficar pronto.
4. No menu lateral esquerdo do Supabase, clique em **SQL Editor** → **New query**.
5. Abra o arquivo `supabase/schema.sql` deste projeto, copie **todo** o conteúdo, cole no editor do Supabase e clique em **Run**.
   - Isso cria automaticamente as tabelas `profiles`, `subjects`, `tasks`, `task_attachments`, as regras de segurança **Row Level Security (RLS)** (cada usuário vê apenas os próprios dados), o trigger que cria matérias iniciais para novos usuários e o bucket privado `attachments`.
6. Agora pegue suas chaves públicas do projeto:
   - Vá em **Project Settings** (ícone de engrenagem) → **API**.
   - Copie:
     - **Project URL** (ex: `https://xyz123.supabase.co`)
     - **anon / public key** (chave longa que começa com `eyJ...`)
   - > **Atenção:** Nunca use a chave `service_role` no frontend! Use **apenas** a chave `anon public`, que é segura graças às políticas de RLS criadas pelo `schema.sql`.

---

## Parte 2 — Hospedar gratuitamente no GitHub Pages

1. Crie um repositório **público** no GitHub (ex: `caderno-diario`) em [github.com/new](https://github.com/new).
2. Envie todos os arquivos da pasta `studyflow-daily-planner` para a branch `main` desse repositório.
   - Se preferir sem instalar nada no computador, você pode fazer upload dos arquivos pelo próprio site do GitHub (ou instalar o Git e rodar `git init`, `git add .`, `git commit -m "Inicial"`, `git push`).
3. No repositório do GitHub, configure as variáveis do Supabase:
   - Vá em **Settings** → **Secrets and variables** → **Actions**.
   - Clique em **New repository secret** e adicione estes 2 segredos:
     1. Name: `VITE_SUPABASE_URL` → Value: *(cole a Project URL do Supabase)*
     2. Name: `VITE_SUPABASE_ANON_KEY` → Value: *(cole a anon public key do Supabase)*
4. Ative o GitHub Pages via GitHub Actions:
   - Vá em **Settings** → **Pages**.
   - Em **Build and deployment → Source**, selecione **GitHub Actions**.
5. Dispare a publicação:
   - Vá na aba **Actions** do repositório → clique em **Deploy no GitHub Pages** → **Run workflow** (ou faça um novo commit na branch `main`).
   - Em ~1 minuto seu site estará no ar em:
     `https://<seu-usuario>.github.io/<nome-do-repositorio>/`

---

## Parte 3 — Liberar a URL do GitHub Pages no Supabase Auth

Para que os links de confirmação de e-mail e recuperação de senha redirecionem corretamente para o seu site:

1. Volte ao painel do **Supabase** → **Authentication** → **URL Configuration**.
2. Em **Site URL**, coloque:
   `https://<seu-usuario>.github.io/<nome-do-repositorio>/`
3. Em **Redirect URLs**, clique em **Add URL** e adicione:
   - `https://<seu-usuario>.github.io/<nome-do-repositorio>/**`
   - `http://localhost:3000/**` (se for testar localmente)
4. Clique em **Save**.

> **Dica para testes rápidos:** Se quiser permitir que novos usuários entrem imediatamente após o cadastro sem precisar clicar no link de confirmação por e-mail, vá em **Authentication → Providers → Email** e desative temporariamente **Confirm email**.

---

## Parte 4 — Rodar localmente (opcional)

1. Instale o [Node.js LTS](https://nodejs.org/).
2. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Execute no terminal dentro da pasta `studyflow-daily-planner`:
   ```bash
   npm install
   npm run dev
   ```
4. Acesse `http://localhost:3000`.
