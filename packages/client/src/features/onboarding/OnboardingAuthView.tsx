import React, { useState, useEffect } from 'react';
import {
  User,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  LogIn,
  Building2,
  Eye,
  EyeOff,
  MailCheck,
  RefreshCw,
  Clock,
  KeyRound,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import {
  AssinaturaDTO,
  EmpresaDTO,
  UsuarioDTO,
  cleanDocument,
  isValidDocument,
  avaliarSenhaForte,
  mensagemErroSenhaForte,
} from '@althus/shared';
import { AlthusLogo } from '../../components/AlthusLogo';
import { LegalModal } from '../../components/LegalModal';
import { PasswordStrengthChecklist } from '../../components/PasswordStrengthChecklist';
import { apiRequest, ApiError } from '../../lib/apiClient';

export interface SessaoAutenticadaPayload {
  user: UsuarioDTO;
  empresa: EmpresaDTO;
  assinatura: AssinaturaDTO | null;
  billingLiveEnabled: boolean;
  primeiroAcesso?: boolean;
}

export interface OnboardingAuthViewProps {
  onAutenticado: (sessao: SessaoAutenticadaPayload) => void;
}

const ESTADOS_BR = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

const RAMOS_VAREJO = [
  'Comércio / Produtos em Geral',
  'Vestuário, Moda e Calçados',
  'Mercearia, Minimercado e Hortifruti',
  'Eletrônicos, Áudio e Acessórios',
  'Cosméticos, Perfumaria e Farmácia',
  'Materiais de Construção e Ferragens',
  'Papelaria, Presentes e Utilidades',
];

function formatCpfCnpj(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 11) {
    // Máscara de CPF: 000.000.000-00
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
  }
  // Máscara de CNPJ: 00.000.000/0000-00
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

function formatEmpresaIdentificador(raw: string): string {
  const trimmed = raw.trim();
  if (/^[A-Za-z]/.test(trimmed)) {
    return trimmed.toUpperCase().slice(0, 14);
  }
  return formatCpfCnpj(trimmed);
}

export const OnboardingAuthView: React.FC<OnboardingAuthViewProps> = ({ onAutenticado }) => {
  const [modoTela, setModoTela] = useState<
    'login' | 'criar' | 'confirmar_email' | 'esqueci_senha' | 'redefinir_senha'
  >('login');
  const [perfilLogin, setPerfilLogin] = useState<'DONO' | 'OPERADOR'>('DONO');

  // Campos de Login (limpos para produção — sem credenciais demo)
  const [empresaIdInput, setEmpresaIdInput] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginUsuario, setLoginUsuario] = useState('');
  const [loginSenha, setLoginSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);

  const [carregando, setCarregando] = useState(false);
  const [erroLogin, setErroLogin] = useState<string | null>(null);
  const [sucessoGlobal, setSucessoGlobal] = useState<string | null>(null);
  const [tempoBloqueioSegundos, setTempoBloqueioSegundos] = useState(0);

  // Recuperação / Redefinição de senha
  const [emailRecuperacao, setEmailRecuperacao] = useState('');
  const [avisoRecuperacaoEnviada, setAvisoRecuperacaoEnviada] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [novaSenhaReset, setNovaSenhaReset] = useState('');
  const [reenvioConfirmado, setReenvioConfirmado] = useState(false);

  // Cadastro de Nova Empresa (Trial de 30 dias sem cartão)
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [documento, setDocumento] = useState('');
  const [estado, setEstado] = useState('MS');
  const [tipoNegocio, setTipoNegocio] = useState(RAMOS_VAREJO[0]);
  const [regimeTributario, setRegimeTributario] = useState('Simples Nacional');
  const [nomeGestor, setNomeGestor] = useState('');
  const [emailGestor, setEmailGestor] = useState('');
  const [senhaCadastro, setSenhaCadastro] = useState('');
  const [mostrarSenhaCadastro, setMostrarSenhaCadastro] = useState(false);
  const [aceiteTermos, setAceiteTermos] = useState(false);
  const [erroCadastro, setErroCadastro] = useState<string | null>(null);
  const [sessaoRecemCriada, setSessaoRecemCriada] = useState<SessaoAutenticadaPayload | null>(null);
  const [legalModal, setLegalModal] = useState<'termos' | 'privacidade' | null>(null);

  // Trata links de verificação de e-mail (?verify_token=...) e redefinição de senha (?reset_token=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const vToken = params.get('verify_token');
    const rToken = params.get('reset_token');

    if (vToken) {
      apiRequest('/api/auth/verify-email', { method: 'POST', body: { token: vToken } })
        .then(() => {
          setSucessoGlobal('E-mail confirmado com sucesso! Faça login para acessar sua conta.');
        })
        .catch(() => {
          setErroLogin('Link de confirmação inválido ou expirado.');
        });
    } else if (rToken) {
      setResetToken(rToken);
      setModoTela('redefinir_senha');
    }
  }, []);

  useEffect(() => {
    if (tempoBloqueioSegundos <= 0) return;
    const timer = setInterval(() => {
      setTempoBloqueioSegundos((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [tempoBloqueioSegundos]);

  const handleSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tempoBloqueioSegundos > 0 || carregando) return;
    setErroLogin(null);
    setSucessoGlobal(null);
    setCarregando(true);

    try {
      const data = await apiRequest<SessaoAutenticadaPayload>('/api/auth/login', {
        method: 'POST',
        body: {
          empresaIdentificador: empresaIdInput.trim() || undefined,
          email: perfilLogin === 'DONO' ? loginEmail.trim() : undefined,
          username: perfilLogin === 'OPERADOR' ? loginUsuario.trim() : undefined,
          perfil: perfilLogin,
          senha: loginSenha,
        },
      });
      onAutenticado({ ...data, primeiroAcesso: false });
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 429 && err.details?.tempoRestanteSegundos) {
        setTempoBloqueioSegundos(Number(err.details.tempoRestanteSegundos));
      }
      setErroLogin('Dados inválidos');
    } finally {
      setCarregando(false);
    }
  };

  const handleSubmitCriacao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (carregando) return;
    setErroCadastro(null);

    if (nomeFantasia.trim().length < 2 || nomeGestor.trim().length < 2) {
      setErroCadastro('Preencha o nome da loja e o seu nome completo.');
      return;
    }

    const docLimpo = cleanDocument(documento);
    if (!isValidDocument(docLimpo)) {
      setErroCadastro('Informe um CPF ou CNPJ válido (11 ou 14 dígitos).');
      return;
    }

    if (!emailGestor.includes('@')) {
      setErroCadastro('Informe um e-mail válido.');
      return;
    }

    const erroSenhaForte = mensagemErroSenhaForte(senhaCadastro);
    if (erroSenhaForte) {
      setErroCadastro(erroSenhaForte);
      return;
    }

    if (!aceiteTermos) {
      setErroCadastro('É necessário concordar com os Termos de Uso e Política de Privacidade (LGPD).');
      return;
    }

    setCarregando(true);
    try {
      const data = await apiRequest<SessaoAutenticadaPayload>('/api/auth/register', {
        method: 'POST',
        body: {
          nome: nomeGestor.trim(),
          email: emailGestor.trim(),
          senha: senhaCadastro,
          nomeFantasia: nomeFantasia.trim(),
          documento: docLimpo,
          estado,
          tipoNegocio,
          regimeTributario,
          aceiteTermos: true,
        },
      });

      setSessaoRecemCriada({ ...data, primeiroAcesso: true });
      setModoTela('confirmar_email');
    } catch (err: any) {
      setErroCadastro(
        err instanceof ApiError ? err.message : 'Não foi possível concluir o cadastro.'
      );
    } finally {
      setCarregando(false);
    }
  };

  const handleEnviarRecuperacao = async () => {
    if (!emailRecuperacao.includes('@') || carregando) return;
    setCarregando(true);
    try {
      await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: { email: emailRecuperacao.trim() },
      });
      setAvisoRecuperacaoEnviada(true);
    } finally {
      setCarregando(false);
    }
  };

  const handleConfirmarResetSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    if (carregando) return;
    const erroSenha = mensagemErroSenhaForte(novaSenhaReset);
    if (erroSenha) {
      setErroLogin(erroSenha);
      return;
    }
    setCarregando(true);
    setErroLogin(null);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: { token: resetToken, novaSenha: novaSenhaReset },
      });
      setSucessoGlobal('Senha redefinida com sucesso! Entre com sua nova senha.');
      setModoTela('login');
    } catch (err: any) {
      setErroLogin(err instanceof ApiError ? err.message : 'Não foi possível redefinir a senha.');
    } finally {
      setCarregando(false);
    }
  };

  const handleReenviarConfirmacao = async () => {
    const emailAlvo = sessaoRecemCriada?.user.email || emailGestor;
    if (!emailAlvo || carregando) return;
    setCarregando(true);
    try {
      await apiRequest('/api/auth/resend-verification', {
        method: 'POST',
        body: { email: emailAlvo },
      });
      setReenvioConfirmado(true);
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col lg:flex-row overflow-x-hidden">
      <aside className="lg:w-[440px] xl:w-[500px] bg-[#0A1128] text-white p-6 sm:p-8 lg:p-12 flex flex-col justify-between shrink-0">
        <div className="space-y-6">
          <div>
            <AlthusLogo variant="full-dark" showTagline />
          </div>

          <div className="space-y-3 pt-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#0056B3]/40 text-[#00D2FF] border border-[#00A2E8]/30">
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.8} />
              30 Dias Grátis · Todas as Funcionalidades · Sem Cartão
            </span>

            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold leading-tight text-white">
              Controle suas vendas, seu estoque e o resultado da sua loja sem complicação.
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Comece hoje com acesso completo por 30 dias gratuitos. Após o período de teste,
              escolha o plano ideal (Mensal a partir de R$ 97,00/mês ou Anual com 2 meses grátis).
            </p>
          </div>

          <ul className="space-y-3 text-xs sm:text-[13px] text-slate-200 pt-1">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" strokeWidth={2} />
              <span>
                <strong>PDV e Comprovante Não Fiscal:</strong> Venda rápida no balcão, controle de
                clientes e comprovante em A4 ou bobina 80 mm.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" strokeWidth={2} />
              <span>
                <strong>DRE, Capital de Giro e Precificação:</strong> Saiba quanto sobra de verdade
                e qual o preço certo de cada mercadoria.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" strokeWidth={2} />
              <span>
                <strong>Segurança na Fonte (LGPD):</strong> Dados isolados por empresa em nuvem com
                criptografia AES-256 e perfis separados para Gestor e Operador.
              </span>
            </li>
          </ul>
        </div>

        <div className="pt-6 mt-6 border-t border-white/10 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#10B981]" strokeWidth={1.8} />
            <span>Dados protegidos conforme a LGPD</span>
          </div>
          <span>Produto desenvolvido pela DATALIS</span>
        </div>
      </aside>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8 lg:p-12">
        <div className="max-w-lg w-full space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex bg-white p-1 rounded-xl border border-[#E2E8F0] shadow-card">
              <button
                type="button"
                onClick={() => {
                  setModoTela('login');
                  setErroLogin(null);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold min-h-[38px] transition ${
                  modoTela === 'login' || modoTela === 'esqueci_senha' || modoTela === 'redefinir_senha'
                    ? 'bg-[#0056B3] text-white shadow-sm'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" strokeWidth={1.8} />
                <span>Entrar na Conta</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setModoTela('criar');
                  setErroCadastro(null);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold min-h-[38px] transition ${
                  modoTela === 'criar' || modoTela === 'confirmar_email'
                    ? 'bg-[#0056B3] text-white shadow-sm'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" strokeWidth={1.8} />
                <span>Testar 30 Dias Grátis</span>
              </button>
            </div>
          </div>

          {sucessoGlobal && (
            <div className="p-3.5 rounded-xl bg-[#D1FAE5]/80 border border-[#10B981]/40 text-xs font-bold text-[#047857]">
              {sucessoGlobal}
            </div>
          )}

          {modoTela === 'login' && (
            <form onSubmit={handleSubmitLogin} className="althus-card p-5 sm:p-7 space-y-5" noValidate>
              <div className="border-b border-[#EDF2F7] pb-3.5">
                <h2 className="text-lg sm:text-xl font-bold text-[#1E293B]">Acesso ao Sistema</h2>
                <p className="text-xs text-[#64748B] mt-1">
                  Escolha seu perfil e informe o CNPJ ou código da empresa para entrar.
                </p>
              </div>

              <div
                role="radiogroup"
                aria-label="Escolha seu perfil de acesso"
                className="grid grid-cols-2 gap-2.5 bg-[#F4F6F9] p-1.5 rounded-xl border border-[#E2E8F0]"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={perfilLogin === 'DONO'}
                  onClick={() => {
                    setPerfilLogin('DONO');
                    setErroLogin(null);
                  }}
                  className={`py-2.5 px-3 rounded-lg text-xs font-bold min-h-[42px] flex items-center justify-center gap-2 transition ${
                    perfilLogin === 'DONO'
                      ? 'bg-white text-[#0056B3] shadow-sm border border-[#0056B3]/30'
                      : 'text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  <Building2 className="w-4 h-4" strokeWidth={1.8} />
                  <span>Sou gestor</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={perfilLogin === 'OPERADOR'}
                  onClick={() => {
                    setPerfilLogin('OPERADOR');
                    setErroLogin(null);
                  }}
                  className={`py-2.5 px-3 rounded-lg text-xs font-bold min-h-[42px] flex items-center justify-center gap-2 transition ${
                    perfilLogin === 'OPERADOR'
                      ? 'bg-white text-[#0056B3] shadow-sm border border-[#0056B3]/30'
                      : 'text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  <User className="w-4 h-4" strokeWidth={1.8} />
                  <span>Sou operador</span>
                </button>
              </div>

              {tempoBloqueioSegundos > 0 && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#FEF3C7] border border-[#F59E0B] text-xs text-[#92400E] flex items-start gap-2.5"
                >
                  <Clock className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" strokeWidth={2} />
                  <div>
                    <strong className="block font-bold">Acesso temporariamente bloqueado</strong>
                    <span>
                      Aguarde <strong className="tabular-nums">{tempoBloqueioSegundos}s</strong> para
                      tentar novamente.
                    </span>
                  </div>
                </div>
              )}

              {erroLogin && tempoBloqueioSegundos === 0 && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FEE2E2] border border-[#EF4444]/40 text-xs font-bold text-[#B91C1C] flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={2} />
                  <span>{erroLogin}</span>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="login-empresa-id"
                    className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                  >
                    CNPJ, CPF ou código da empresa {perfilLogin === 'OPERADOR' ? '*' : '(opcional para gestor)'}
                  </label>
                  <input
                    id="login-empresa-id"
                    type="text"
                    required={perfilLogin === 'OPERADOR'}
                    autoComplete="organization"
                    placeholder="00.000.000/0000-00 ou código (ex: ALT-1020)"
                    value={empresaIdInput}
                    onChange={(e) => setEmpresaIdInput(formatEmpresaIdentificador(e.target.value))}
                    className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm text-[#1E293B] placeholder-[#64748B] tabular-nums focus:outline-none focus:border-[#0056B3]"
                  />
                </div>

                {perfilLogin === 'DONO' ? (
                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                    >
                      E-mail do gestor *
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="voce@sualoja.com.br"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
                    />
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="login-usuario"
                      className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                    >
                      Usuário do operador *
                    </label>
                    <input
                      id="login-usuario"
                      type="text"
                      required
                      autoComplete="username"
                      placeholder="Ex.: caixa01"
                      value={loginUsuario}
                      onChange={(e) => setLoginUsuario(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
                    />
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="login-senha" className="block text-xs font-semibold text-[#1E293B]">
                      Senha *
                    </label>
                    {perfilLogin === 'DONO' && (
                      <button
                        type="button"
                        onClick={() => {
                          setEmailRecuperacao(loginEmail);
                          setAvisoRecuperacaoEnviada(false);
                          setModoTela('esqueci_senha');
                        }}
                        className="text-xs font-semibold text-[#0056B3] hover:underline"
                      >
                        Esqueci a senha
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      id="login-senha"
                      type={mostrarSenha ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginSenha}
                      onChange={(e) => setLoginSenha(e.target.value)}
                      className="w-full pl-3.5 pr-11 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenha((prev) => !prev)}
                      aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-md text-[#64748B] hover:text-[#1E293B]"
                    >
                      {mostrarSenha ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={tempoBloqueioSegundos > 0 || carregando}
                className="w-full py-3 min-h-[46px] bg-[#0056B3] hover:bg-[#004494] disabled:bg-slate-300 text-white rounded-xl text-sm font-bold shadow-sm transition flex items-center justify-center gap-2"
              >
                {carregando && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{perfilLogin === 'DONO' ? 'Entrar como Gestor' : 'Entrar como Operador'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2} />
              </button>
            </form>
          )}

          {modoTela === 'esqueci_senha' && (
            <div className="althus-card p-6 sm:p-7 space-y-5">
              <div className="flex items-start gap-3 border-b border-[#EDF2F7] pb-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" strokeWidth={1.8} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#1E293B]">Recuperar senha do gestor</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Informe seu e-mail cadastrado. Enviaremos as instruções de redefinição.
                  </p>
                </div>
              </div>

              {avisoRecuperacaoEnviada ? (
                <div className="p-4 rounded-xl bg-[#D1FAE5]/70 border border-[#10B981]/40 text-xs text-[#047857] space-y-2">
                  <strong className="block font-bold">Solicitação recebida!</strong>
                  <p>
                    Se o endereço informado estiver vinculado a uma conta ativa, você receberá um
                    link para criar uma nova senha em instantes.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <label htmlFor="rec-email" className="block text-xs font-semibold text-[#1E293B]">
                    E-mail do gestor
                  </label>
                  <input
                    id="rec-email"
                    type="email"
                    value={emailRecuperacao}
                    onChange={(e) => setEmailRecuperacao(e.target.value)}
                    placeholder="voce@sualoja.com.br"
                    className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm"
                  />
                  <button
                    type="button"
                    disabled={carregando}
                    onClick={handleEnviarRecuperacao}
                    className="w-full py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-xs font-bold transition"
                  >
                    {carregando ? 'Enviando...' : 'Enviar link de recuperação'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setModoTela('login')}
                className="w-full py-2 text-xs font-bold text-[#0056B3] hover:underline"
              >
                ← Voltar para o login
              </button>
            </div>
          )}

          {modoTela === 'redefinir_senha' && (
            <form onSubmit={handleConfirmarResetSenha} className="althus-card p-6 sm:p-7 space-y-5">
              <h2 className="text-lg font-bold text-[#1E293B]">Criar Nova Senha</h2>
              {erroLogin && (
                <div className="p-3 rounded-xl bg-[#FEE2E2] text-xs font-bold text-[#B91C1C]">
                  {erroLogin}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  Nova senha forte *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Mínimo 8 caracteres com maiúscula, número e símbolo"
                  value={novaSenhaReset}
                  onChange={(e) => setNovaSenhaReset(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm"
                />
                <PasswordStrengthChecklist senha={novaSenhaReset} />
              </div>
              <button
                type="submit"
                disabled={carregando || !avaliarSenhaForte(novaSenhaReset).valida}
                className="w-full py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] disabled:bg-slate-300 text-white rounded-xl text-xs font-bold transition"
              >
                Salvar Nova Senha
              </button>
            </form>
          )}

          {modoTela === 'confirmar_email' && (
            <div className="althus-card p-6 sm:p-8 space-y-5 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center mx-auto">
                <MailCheck className="w-7 h-7" strokeWidth={1.8} />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-xl font-bold text-[#1E293B]">
                  Teste grátis de 30 dias ativado!
                </h2>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Enviamos uma confirmação para{' '}
                  <strong className="text-[#1E293B]">
                    {sessaoRecemCriada?.user.email || emailGestor}
                  </strong>
                  . Guarde o código da sua empresa:{' '}
                  <strong className="text-[#0056B3]">
                    {sessaoRecemCriada?.empresa.codigoAcesso}
                  </strong>
                  .
                </p>
              </div>

              {reenvioConfirmado && (
                <div className="p-3 rounded-xl bg-[#D1FAE5]/70 border border-[#10B981]/40 text-xs font-semibold text-[#047857]">
                  Novo e-mail de confirmação solicitado! Verifique também a caixa de spam.
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={carregando}
                  onClick={handleReenviarConfirmacao}
                  className="flex-1 py-2.5 px-4 min-h-[44px] rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#1E293B] inline-flex items-center justify-center gap-2 transition"
                >
                  <RefreshCw className="w-4 h-4 text-[#0056B3]" strokeWidth={1.8} />
                  <span>Reenviar e-mail</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (sessaoRecemCriada) {
                      onAutenticado(sessaoRecemCriada);
                    }
                  }}
                  className="flex-1 py-2.5 px-4 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition"
                >
                  <span>Entrar no ALTHUS agora</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
            </div>
          )}

          {modoTela === 'criar' && (
            <form onSubmit={handleSubmitCriacao} className="althus-card p-5 sm:p-7 space-y-4">
              <div className="border-b border-[#EDF2F7] pb-3">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#047857] text-[11px] font-bold mb-1.5">
                  <Sparkles className="w-3 h-3" />
                  30 dias grátis · Sem cartão de crédito
                </span>
                <h2 className="text-lg sm:text-xl font-bold text-[#1E293B]">
                  Criar Conta da Empresa
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Teste todas as funcionalidades por 30 dias. Após o período, escolha seu plano a
                  partir de R$ 97,00/mês (ou Anual com 2 meses grátis).
                </p>
              </div>

              {erroCadastro && (
                <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#EF4444]/30 text-xs font-semibold text-[#B91C1C]">
                  {erroCadastro}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label htmlFor="cad-nome-loja" className="block text-xs font-semibold text-[#1E293B] mb-1">
                    Nome da Loja (Nome Fantasia) *
                  </label>
                  <input
                    id="cad-nome-loja"
                    type="text"
                    required
                    placeholder="Ex.: Mercado & Moda Alvorada"
                    value={nomeFantasia}
                    onChange={(e) => setNomeFantasia(e.target.value)}
                    className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="cad-cnpj" className="block text-xs font-semibold text-[#1E293B] mb-1">
                    CPF ou CNPJ *
                  </label>
                  <input
                    id="cad-cnpj"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={18}
                    placeholder="CPF (000.000.000-00) ou CNPJ"
                    value={documento}
                    onChange={(e) => setDocumento(formatCpfCnpj(e.target.value))}
                    className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm tabular-nums"
                  />
                  <span className="text-[11px] text-[#64748B] mt-1 block">
                    {cleanDocument(documento).length > 11
                      ? `CNPJ (${cleanDocument(documento).length}/14 dígitos)`
                      : `CPF (${cleanDocument(documento).length}/11) ou CNPJ (14 dígitos)`}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label htmlFor="cad-uf" className="block text-xs font-semibold text-[#1E293B] mb-1">
                      UF
                    </label>
                    <select
                      id="cad-uf"
                      value={estado}
                      onChange={(e) => setEstado(e.target.value)}
                      className="w-full px-2 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm bg-white"
                    >
                      {ESTADOS_BR.map((uf) => (
                        <option key={uf} value={uf}>
                          {uf}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label htmlFor="cad-regime" className="block text-xs font-semibold text-[#1E293B] mb-1">
                      Regime
                    </label>
                    <select
                      id="cad-regime"
                      value={regimeTributario}
                      onChange={(e) => setRegimeTributario(e.target.value)}
                      className="w-full px-2.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm bg-white"
                    >
                      <option value="MEI">MEI</option>
                      <option value="Simples Nacional">Simples Nacional</option>
                      <option value="Lucro Presumido">Lucro Presumido</option>
                    </select>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="cad-ramo" className="block text-xs font-semibold text-[#1E293B] mb-1">
                    Ramo de Atividade
                  </label>
                  <select
                    id="cad-ramo"
                    value={tipoNegocio}
                    onChange={(e) => setTipoNegocio(e.target.value)}
                    className="w-full px-3 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm bg-white"
                  >
                    {RAMOS_VAREJO.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cad-gestor" className="block text-xs font-semibold text-[#1E293B] mb-1">
                    Nome do Gestor *
                  </label>
                  <input
                    id="cad-gestor"
                    type="text"
                    required
                    placeholder="Seu nome completo"
                    value={nomeGestor}
                    onChange={(e) => setNomeGestor(e.target.value)}
                    className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="cad-email" className="block text-xs font-semibold text-[#1E293B] mb-1">
                    E-mail do Gestor *
                  </label>
                  <input
                    id="cad-email"
                    type="email"
                    required
                    placeholder="voce@sualoja.com.br"
                    value={emailGestor}
                    onChange={(e) => setEmailGestor(e.target.value)}
                    className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="cad-senha" className="block text-xs font-semibold text-[#1E293B] mb-1">
                    Crie uma Senha Forte *
                  </label>
                  <div className="relative">
                    <input
                      id="cad-senha"
                      type={mostrarSenhaCadastro ? 'text' : 'password'}
                      required
                      minLength={8}
                      placeholder="Ex.: MinhaLoja@2026"
                      value={senhaCadastro}
                      onChange={(e) => setSenhaCadastro(e.target.value)}
                      className="w-full pl-3.5 pr-11 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenhaCadastro((prev) => !prev)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#64748B]"
                    >
                      {mostrarSenhaCadastro ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <PasswordStrengthChecklist senha={senhaCadastro} />
                </div>
              </div>

              <label className="flex items-start gap-2 text-xs text-[#475569] cursor-pointer">
                <input
                  type="checkbox"
                  checked={aceiteTermos}
                  onChange={(e) => setAceiteTermos(e.target.checked)}
                  className="mt-0.5 rounded border-[#CBD5E1] text-[#0056B3]"
                />
                <span>
                  Concordo com os{' '}
                  <button
                    type="button"
                    onClick={() => setLegalModal('termos')}
                    className="font-bold text-[#0056B3] hover:underline"
                  >
                    Termos de Uso
                  </button>{' '}
                  e a{' '}
                  <button
                    type="button"
                    onClick={() => setLegalModal('privacidade')}
                    className="font-bold text-[#0056B3] hover:underline"
                  >
                    Política de Privacidade (LGPD)
                  </button>
                  .
                </span>
              </label>

              <button
                type="submit"
                disabled={carregando || !avaliarSenhaForte(senhaCadastro).valida}
                className="w-full py-3 min-h-[46px] bg-[#0056B3] hover:bg-[#004494] disabled:bg-slate-300 text-white rounded-xl text-sm font-bold shadow-sm transition flex items-center justify-center gap-2"
              >
                {carregando && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Começar Teste Grátis de 30 Dias</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2} />
              </button>
            </form>
          )}
        </div>
      </main>

      <LegalModal tipo={legalModal} onClose={() => setLegalModal(null)} />
    </div>
  );
};
