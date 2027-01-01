import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cloud,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type AuthMode = 'login' | 'signup' | 'forgot' | 'reset_password';

interface AuthScreenProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  initialMode?: AuthMode;
  onContinueLocal: () => void;
  onPasswordUpdated?: () => void;
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos. Verifique seus dados e tente novamente.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada (e spam).';
  }
  if (lower.includes('user already registered')) {
    return 'Já existe uma conta cadastrada com este e-mail. Tente fazer login.';
  }
  if (lower.includes('password should be at least')) {
    return 'A senha precisa ter pelo menos 6 caracteres.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }
  if (lower.includes('invalid email')) {
    return 'Informe um endereço de e-mail válido.';
  }
  return message;
}

export function AuthScreen({
  theme,
  onToggleTheme,
  initialMode = 'login',
  onContinueLocal,
  onPasswordUpdated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setNotice(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!supabase || !isSupabaseConfigured) {
      setError(
        'O banco Supabase ainda não foi configurado. Preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY ou use o modo local.'
      );
      return;
    }

    const trimmedEmail = email.trim();

    if (mode === 'login') {
      if (!trimmedEmail || !password) {
        setError('Preencha seu e-mail e sua senha.');
        return;
      }
      setSubmitting(true);
      try {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInErr) {
          setError(translateAuthError(signInErr.message));
        }
      } catch {
        setError('Erro de conexão ao autenticar. Verifique sua internet.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setError('Informe seu nome para criar a conta.');
        return;
      }
      if (!trimmedEmail) {
        setError('Informe um e-mail válido.');
        return;
      }
      if (password.length < 6) {
        setError('A senha deve ter no mínimo 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setError('As senhas digitadas não coincidem.');
        return;
      }

      setSubmitting(true);
      try {
        const redirectTo = `${window.location.origin}${window.location.pathname}`;
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: redirectTo,
            data: {
              full_name: fullName.trim(),
            },
          },
        });
        if (signUpErr) {
          setError(translateAuthError(signUpErr.message));
        } else if (!data.session) {
          setNotice(
            'Conta criada com sucesso! Verifique seu e-mail para confirmar o cadastro e depois faça login.'
          );
          setMode('login');
          setPassword('');
          setConfirmPassword('');
        }
      } catch {
        setError('Erro de conexão ao criar conta. Tente novamente.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'forgot') {
      if (!trimmedEmail) {
        setError('Informe o e-mail da sua conta.');
        return;
      }
      setSubmitting(true);
      try {
        const redirectTo = `${window.location.origin}${window.location.pathname}`;
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          trimmedEmail,
          { redirectTo }
        );
        if (resetErr) {
          setError(translateAuthError(resetErr.message));
        } else {
          setNotice(
            'Enviamos um link de recuperação para o seu e-mail. Verifique sua caixa de entrada.'
          );
        }
      } catch {
        setError('Não foi possível enviar o e-mail de recuperação.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'reset_password') {
      if (password.length < 6) {
        setError('A nova senha deve ter no mínimo 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setError('As senhas digitadas não coincidem.');
        return;
      }
      setSubmitting(true);
      try {
        const { error: updateErr } = await supabase.auth.updateUser({
          password,
        });
        if (updateErr) {
          setError(translateAuthError(updateErr.message));
        } else {
          setNotice('Senha atualizada com sucesso!');
          onPasswordUpdated?.();
        }
      } catch {
        setError('Não foi possível atualizar a senha.');
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="min-h-dvh w-full flex flex-col lg:flex-row bg-[#F8FAFC] dark:bg-[#0B0F17] text-[#0F172A] dark:text-[#F1F5F9]">
      {/* Theme Toggle */}
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
        title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
        className="fixed top-4 right-4 z-20 p-2 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white/90 dark:bg-[#0F1522]/90 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        {theme === 'dark' ? (
          <Sun className="w-4 h-4" />
        ) : (
          <Moon className="w-4 h-4" />
        )}
      </button>

      {/* Left Brand / Value Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[48%] flex-col justify-between p-12 bg-white dark:bg-[#0F1522] border-r border-slate-200 dark:border-slate-800/80 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#3B5BDB]/8 dark:bg-[#6382FF]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-emerald-500/8 dark:bg-emerald-500/10 blur-3xl"
        />

        <div className="relative z-10 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#3B5BDB] dark:bg-[#6382FF] text-white flex items-center justify-center shadow-sm">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Caderno Diário
            </span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Planejador de Estudos
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-8 my-auto">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#EEF2FF] dark:bg-[#6382FF]/15 text-[#3B5BDB] dark:text-[#A5B8FF]">
              <Cloud className="w-3.5 h-3.5" />
              Sincronizado em nuvem gratuita
            </span>
            <h1 className="font-display text-3xl xl:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
              Sua rotina de estudos, acessível em qualquer dispositivo.
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Organize tarefas por matéria, acompanhe o tempo real de foco com o
              cronômetro integrado, escreva resumos em Markdown e mantenha tudo
              salvo no banco PostgreSQL.
            </p>
          </div>

          <div className="space-y-3.5">
            <div className="flex items-start gap-3">
              <div className="p-1.5 rounded-md bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mt-0.5">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Checklist diário, cronômetro e relatórios
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Visualize horas estudadas, metas cumpridas e progresso semanal.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-1.5 rounded-md bg-[#EEF2FF] dark:bg-[#6382FF]/15 text-[#3B5BDB] dark:text-[#7B96FF] mt-0.5">
                <Database className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Banco PostgreSQL + Storage no Supabase
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Matérias, tarefas, anotações e anexos salvos automaticamente.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-1.5 rounded-md bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 mt-0.5">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Privacidade garantida com Row Level Security
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cada conta enxerga e edita exclusivamente os próprios registros.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-6 border-t border-slate-200/80 dark:border-slate-800/80">
          <span>GitHub Pages + Supabase Free Tier</span>
          <span className="font-mono text-[11px]">PostgreSQL + RLS</span>
        </div>
      </div>

      {/* Right Auth Form Column */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px] space-y-6 animate-panel-in">
          {/* Mobile brand header */}
          <div className="lg:hidden flex items-center justify-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#3B5BDB] dark:bg-[#6382FF] text-white flex items-center justify-center shadow-sm">
              <BookOpen className="w-5 h-5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Caderno Diário
            </span>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-6">
            {/* Heading + Mode Switcher */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {mode === 'login'
                    ? 'Entrar na sua conta'
                    : mode === 'signup'
                      ? 'Criar conta gratuita'
                      : mode === 'forgot'
                        ? 'Recuperar senha'
                        : 'Definir nova senha'}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                    isSupabaseConfigured
                      ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSupabaseConfigured ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  {isSupabaseConfigured ? 'Nuvem pronta' : 'Configuração pendente'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {mode === 'login'
                  ? 'Acesse seu caderno de estudos sincronizado em qualquer navegador.'
                  : mode === 'signup'
                    ? 'Comece gratuitamente com matérias prontas e backup automático.'
                    : mode === 'forgot'
                      ? 'Informe seu e-mail para receber o link de redefinição de senha.'
                      : 'Escolha uma nova senha segura para acessar sua conta.'}
              </p>
            </div>

            {/* Tabs for Login / Signup */}
            {(mode === 'login' || mode === 'signup') && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/70">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2 text-xs font-medium rounded-md transition-colors ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`py-2 text-xs font-medium rounded-md transition-colors ${
                    mode === 'signup'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Criar conta
                </button>
              </div>
            )}

            {/* Warning if Supabase env vars are missing */}
            {!isSupabaseConfigured && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-500/10 p-3.5 space-y-2 text-xs text-amber-900 dark:text-amber-200">
                <div className="flex items-start gap-2">
                  <Database className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div className="space-y-1">
                    <p className="font-semibold">Conecte seu banco Supabase gratuito</p>
                    <p className="leading-relaxed opacity-90">
                      Configure <code className="font-mono">VITE_SUPABASE_URL</code> e{' '}
                      <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> no arquivo{' '}
                      <code className="font-mono">.env.local</code> (ou nos Secrets do GitHub)
                      e execute <code className="font-mono">supabase/schema.sql</code>.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Error Banner */}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-3 text-xs text-red-700 dark:text-red-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {/* Success Banner */}
            {notice && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-700 dark:text-emerald-300"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{notice}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {mode === 'signup' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Nome completo
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ex: Maria Oliveira"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/30 focus:border-[#3B5BDB] dark:focus:border-[#6382FF] transition-colors"
                    />
                  </div>
                </div>
              )}

              {mode !== 'reset_password' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@exemplo.com"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/30 focus:border-[#3B5BDB] dark:focus:border-[#6382FF] transition-colors"
                    />
                  </div>
                </div>
              )}

              {mode !== 'forgot' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      {mode === 'reset_password' ? 'Nova senha' : 'Senha'}
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-[11px] font-medium text-[#3B5BDB] dark:text-[#7B96FF] hover:underline"
                      >
                        Esqueci minha senha
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={
                        mode === 'login' ? 'current-password' : 'new-password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/30 focus:border-[#3B5BDB] dark:focus:border-[#6382FF] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {(mode === 'signup' || mode === 'reset_password') && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Confirmar senha
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repita sua senha"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/30 focus:border-[#3B5BDB] dark:focus:border-[#6382FF] transition-colors"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isSupabaseConfigured}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#3B5BDB] hover:bg-[#2F4BC4] dark:bg-[#6382FF] dark:hover:bg-[#7B96FF] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processando...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {mode === 'login'
                        ? 'Entrar'
                        : mode === 'signup'
                          ? 'Criar conta'
                          : mode === 'forgot'
                            ? 'Enviar link de recuperação'
                            : 'Salvar nova senha'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full text-center text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
              >
                Voltar para o login
              </button>
            )}

            {/* Divider & Local fallback */}
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 space-y-2.5">
              <button
                type="button"
                onClick={onContinueLocal}
                className={`w-full py-2.5 px-4 rounded-lg text-xs font-medium transition-colors ${
                  isSupabaseConfigured
                    ? 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white'
                }`}
              >
                Continuar em modo local (salvar apenas neste navegador)
              </button>
              <p className="text-[11px] text-center text-slate-400 dark:text-slate-500">
                No modo local, seus dados ficam no armazenamento do navegador e podem ser
                exportados em JSON a qualquer momento.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
