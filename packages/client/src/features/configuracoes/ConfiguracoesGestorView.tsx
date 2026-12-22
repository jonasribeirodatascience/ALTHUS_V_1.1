import React, { useEffect, useState } from 'react';
import {
  Building2,
  Sliders,
  Users,
  UserPlus,
  KeyRound,
  History,
  Trash2,
  Power,
  CheckCircle2,
  ShieldCheck,
  X,
  ArrowRight,
  Lock,
  Sparkles,
} from 'lucide-react';
import { UserRole, AcessoOperadorDTO, mensagemErroSenhaForte } from '@althus/shared';
import { NumericInput } from '../../components/NumericInput';
import { PasswordStrengthChecklist } from '../../components/PasswordStrengthChecklist';

export interface OperadorItem {
  id: string;
  nome: string;
  username: string;
  ativo: boolean;
  ultimoAcesso: string;
  senhaTemporaria?: string;
  historicoAcessos: AcessoOperadorDTO[];
}

export interface DadosEmpresaOperacao {
  nomeFantasia: string;
  razaoSocial: string;
  cnpj: string;
  codigoAcesso: string;
  estado: string;
  tipoNegocio: string;
  regimeTributario: string;
  saldoInicialCaixa: number;
  diasFuncionamentoMes: number;
  limiteDescontoOperador: number;
  retiradaMensalDono: number;
  depreciacaoMensal?: number;
  aliquotaImpostoLucro?: number;
  metasFeatureFlagAtiva?: boolean;
}

export interface ConfiguracoesGestorViewProps {
  role: UserRole;
  dadosEmpresa: DadosEmpresaOperacao;
  onSalvarDadosEmpresa: (novosDados: DadosEmpresaOperacao) => void;
  operadores: OperadorItem[];
  onChangeOperadores: React.Dispatch<React.SetStateAction<OperadorItem[]>>;
  onCriarOperadorApi?: (dados: {
    nome: string;
    username: string;
    senha: string;
  }) => Promise<OperadorItem>;
  onAtualizarOperadorApi?: (
    operadorId: string,
    dados: { ativo?: boolean; novaSenha?: string }
  ) => Promise<void>;
  onExcluirOperadorApi?: (operadorId: string) => Promise<void>;
  modoAssistentePrimeiroLogin?: boolean;
  onConcluirPrimeiroLogin?: () => void;
}

/**
 * V-03 — Configurações do gestor e gestão de operadores (P0):
 * - Primeiro login: assistente em etapas, com barra de progresso e "salvar e continuar"
 * - Configurações do gestor: seções Empresa, Operação (saldo inicial, dias de funcionamento, limite de desconto, retirada do dono) e Operadores
 * - Operadores: lista com nome, usuário, status e último acesso; botões criar, desativar, excluir, redefinir senha temporária e ver histórico de acesso
 * - Exclusão pede confirmação com texto claro: "O histórico de vendas será mantido" (Regra 1: Soft Delete)
 * - Formulário com só os campos mínimos e aviso de privacidade
 * - Operador não vê nenhuma dessas telas
 */
export const ConfiguracoesGestorView: React.FC<ConfiguracoesGestorViewProps> = ({
  role,
  dadosEmpresa,
  onSalvarDadosEmpresa,
  operadores,
  onChangeOperadores,
  onCriarOperadorApi,
  onAtualizarOperadorApi,
  onExcluirOperadorApi,
  modoAssistentePrimeiroLogin = false,
  onConcluirPrimeiroLogin,
}) => {
  const [secaoAtiva, setSecaoAtiva] = useState<'empresa' | 'operacao' | 'operadores'>('empresa');
  const [etapaWizard, setEtapaWizard] = useState<1 | 2 | 3>(1);
  const [formEmpresa, setFormEmpresa] = useState<DadosEmpresaOperacao>(dadosEmpresa);
  const [avisoConfirmacao, setAvisoConfirmacao] = useState<string | null>(null);

  useEffect(() => {
    setFormEmpresa(dadosEmpresa);
  }, [dadosEmpresa]);

  // Modal de Criar Operador
  const [modalNovoOperador, setModalNovoOperador] = useState(false);
  const [novoOpNome, setNovoOpNome] = useState('');
  const [novoOpUser, setNovoOpUser] = useState('');
  const [novoOpSenha, setNovoOpSenha] = useState('');
  const [erroOp, setErroOp] = useState<string | null>(null);
  const [salvandoOp, setSalvandoOp] = useState(false);

  // Modal de Confirmação de Exclusão de Operador ("O histórico de vendas será mantido")
  const [operadorParaExcluir, setOperadorParaExcluir] = useState<OperadorItem | null>(null);

  // Modal de Histórico de Acesso do Operador
  const [operadorHistoricoModal, setOperadorHistoricoModal] = useState<OperadorItem | null>(null);

  // Modal de Senha Temporária Gerada
  const [senhaTempInfo, setSenhaTempInfo] = useState<{ nome: string; senha: string } | null>(null);

  // Estado Sem Permissão (Seção 2 / V-03: Operador nunca vê essas telas)
  if (role !== 'DONO') {
    return (
      <div className="max-w-lg mx-auto py-12">
        <div className="althus-card p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" strokeWidth={2} />
          </div>
          <h2 className="text-base font-bold text-[#1E293B]">Acesso restrito ao Gestor</h2>
          <p className="text-xs text-[#64748B]">
            O perfil de Operador não possui permissão para visualizar ou alterar as configurações da
            empresa ou a lista de operadores.
          </p>
        </div>
      </div>
    );
  }

  const dispararSucesso = (msg: string) => {
    setAvisoConfirmacao(msg);
    setTimeout(() => setAvisoConfirmacao(null), 4000);
  };

  const handleSalvarForm = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    onSalvarDadosEmpresa(formEmpresa);
    dispararSucesso('Alterações salvas e confirmadas na tela com sucesso!');
  };

  const handleCriarOperador = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroOp(null);
    if (novoOpNome.trim().length < 2 || novoOpUser.trim().length < 3) {
      setErroOp('Informe o nome e um usuário de login (mínimo 3 letras).');
      return;
    }
    const erroSenha = mensagemErroSenhaForte(novoOpSenha);
    if (erroSenha) {
      setErroOp(erroSenha);
      return;
    }
    const jaExiste = operadores.some(
      (op) => op.username.toLowerCase() === novoOpUser.trim().toLowerCase()
    );
    if (jaExiste) {
      setErroOp('Este nome de usuário já está em uso nesta empresa.');
      return;
    }

    setSalvandoOp(true);
    try {
      if (onCriarOperadorApi) {
        const criado = await onCriarOperadorApi({
          nome: novoOpNome.trim(),
          username: novoOpUser.trim().toLowerCase(),
          senha: novoOpSenha,
        });
        onChangeOperadores((prev) => [criado, ...prev]);
        dispararSucesso(`Operador "${criado.nome}" (${criado.username}) salvo no banco com sucesso!`);
      } else {
        const novo: OperadorItem = {
          id: `op-${Date.now()}`,
          nome: novoOpNome.trim(),
          username: novoOpUser.trim().toLowerCase(),
          ativo: true,
          ultimoAcesso: 'Nunca acessou',
          historicoAcessos: [],
        };
        onChangeOperadores((prev) => [novo, ...prev]);
        dispararSucesso(`Operador "${novo.nome}" (${novo.username}) criado com sucesso!`);
      }

      setNovoOpNome('');
      setNovoOpUser('');
      setNovoOpSenha('');
      setModalNovoOperador(false);
    } catch (err: any) {
      setErroOp(err?.message || 'Não foi possível criar o operador.');
    } finally {
      setSalvandoOp(false);
    }
  };

  const handleAlternarStatusOperador = async (opId: string) => {
    const alvo = operadores.find((o) => o.id === opId);
    if (!alvo) return;
    const novoAtivo = !alvo.ativo;
    try {
      if (onAtualizarOperadorApi) {
        await onAtualizarOperadorApi(opId, { ativo: novoAtivo });
      }
      onChangeOperadores((prev) =>
        prev.map((op) => (op.id === opId ? { ...op, ativo: novoAtivo } : op))
      );
      dispararSucesso(
        `Operador "${alvo.nome}" ${novoAtivo ? 'reativado' : 'desativado'} com sucesso.`
      );
    } catch (err: any) {
      setErroOp(err?.message || 'Não foi possível alterar o status do operador.');
    }
  };

  const handleRedefinirSenhaTemporaria = async (op: OperadorItem) => {
    const num = Math.floor(1000 + Math.random() * 9000);
    const tempCode = `Alt@${num}a!`;
    try {
      if (onAtualizarOperadorApi) {
        await onAtualizarOperadorApi(op.id, { novaSenha: tempCode });
      }
      onChangeOperadores((prev) =>
        prev.map((item) =>
          item.id === op.id ? { ...item, senhaTemporaria: tempCode } : item
        )
      );
      setSenhaTempInfo({ nome: op.nome, senha: tempCode });
      dispararSucesso(`Nova senha temporária salva para "${op.nome}".`);
    } catch (err: any) {
      setErroOp(err?.message || 'Não foi possível redefinir a senha temporária.');
    }
  };

  const handleConfirmarExclusaoOperador = async () => {
    if (!operadorParaExcluir) return;
    const alvo = operadorParaExcluir;
    try {
      if (onExcluirOperadorApi) {
        await onExcluirOperadorApi(alvo.id);
      }
      onChangeOperadores((prev) => prev.filter((op) => op.id !== alvo.id));
      setOperadorParaExcluir(null);
      dispararSucesso(
        `Operador "${alvo.nome}" removido da lista ativa. O histórico de vendas foi mantido.`
      );
    } catch (err: any) {
      setErroOp(err?.message || 'Não foi possível remover o operador.');
      setOperadorParaExcluir(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* ASSISTENTE DE PRIMEIRO LOGIN EM ETAPAS COM BARRA DE PROGRESSO (V-03) */}
      {modoAssistentePrimeiroLogin && (
        <div className="althus-card p-5 border-2 border-[#0056B3] bg-[#EFF6FF]/40 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#0056B3]" strokeWidth={2} />
              <div>
                <h2 className="text-base font-bold text-[#1E293B]">
                  Assistente de Configuração Inicial — Etapa {etapaWizard} de 3
                </h2>
                <p className="text-xs text-[#64748B]">
                  Complete as 3 etapas rápidas para calibrar seu caixa, indicadores e operadores.
                </p>
              </div>
            </div>
            <span className="text-xs font-extrabold text-[#0056B3] tabular-nums">
              {Math.round((etapaWizard / 3) * 100)}% concluído
            </span>
          </div>

          {/* Barra de Progresso */}
          <div
            role="progressbar"
            aria-valuenow={etapaWizard}
            aria-valuemin={1}
            aria-valuemax={3}
            className="w-full h-2.5 bg-[#DBEAFE] rounded-full overflow-hidden"
          >
            <div
              className="h-full bg-[#0056B3] transition-all duration-300"
              style={{ width: `${(etapaWizard / 3) * 100}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex gap-2 text-xs">
              <span
                className={`px-2.5 py-1 rounded-md font-bold ${
                  etapaWizard === 1 ? 'bg-[#0056B3] text-white' : 'bg-white text-[#64748B]'
                }`}
              >
                1. Empresa
              </span>
              <span
                className={`px-2.5 py-1 rounded-md font-bold ${
                  etapaWizard === 2 ? 'bg-[#0056B3] text-white' : 'bg-white text-[#64748B]'
                }`}
              >
                2. Operação e Caixa
              </span>
              <span
                className={`px-2.5 py-1 rounded-md font-bold ${
                  etapaWizard === 3 ? 'bg-[#0056B3] text-white' : 'bg-white text-[#64748B]'
                }`}
              >
                3. Operadores de Caixa
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                handleSalvarForm();
                if (etapaWizard === 1) {
                  setEtapaWizard(2);
                  setSecaoAtiva('operacao');
                } else if (etapaWizard === 2) {
                  setEtapaWizard(3);
                  setSecaoAtiva('operadores');
                } else if (onConcluirPrimeiroLogin) {
                  onConcluirPrimeiroLogin();
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold transition shadow-sm"
            >
              <span>
                {etapaWizard < 3 ? 'Salvar e continuar' : 'Salvar e ir para o Painel Principal'}
              </span>
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>
      )}

      {/* Aviso de confirmação de alterações na tela (V-03) */}
      {avisoConfirmacao && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-[#D1FAE5] border border-[#10B981] text-xs font-bold text-[#047857] flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>{avisoConfirmacao}</span>
          </div>
          <button
            type="button"
            onClick={() => setAvisoConfirmacao(null)}
            className="text-[#047857] hover:underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* NAVEGAÇÃO ENTRE AS 3 SEÇÕES: EMPRESA, OPERAÇÃO E OPERADORES (V-03) */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-xl border border-[#E2E8F0] shadow-card w-fit">
        <button
          type="button"
          onClick={() => setSecaoAtiva('empresa')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold min-h-[40px] transition ${
            secaoAtiva === 'empresa'
              ? 'bg-[#0056B3] text-white shadow-sm'
              : 'text-[#64748B] hover:text-[#1E293B]'
          }`}
        >
          <Building2 className="w-4 h-4" strokeWidth={1.8} />
          <span>1. Empresa</span>
        </button>

        <button
          type="button"
          onClick={() => setSecaoAtiva('operacao')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold min-h-[40px] transition ${
            secaoAtiva === 'operacao'
              ? 'bg-[#0056B3] text-white shadow-sm'
              : 'text-[#64748B] hover:text-[#1E293B]'
          }`}
        >
          <Sliders className="w-4 h-4" strokeWidth={1.8} />
          <span>2. Operação</span>
        </button>

        <button
          type="button"
          onClick={() => setSecaoAtiva('operadores')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold min-h-[40px] transition ${
            secaoAtiva === 'operadores'
              ? 'bg-[#0056B3] text-white shadow-sm'
              : 'text-[#64748B] hover:text-[#1E293B]'
          }`}
        >
          <Users className="w-4 h-4" strokeWidth={1.8} />
          <span>3. Operadores ({operadores.length})</span>
        </button>
      </div>

      {/* SEÇÃO 1: EMPRESA */}
      {secaoAtiva === 'empresa' && (
        <form onSubmit={handleSalvarForm} className="althus-card p-5 sm:p-6 space-y-5">
          <div className="border-b border-[#EDF2F7] pb-3">
            <h3 className="text-base font-bold text-[#1E293B]">Dados da Empresa</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Informações exibidas no cabeçalho dos comprovantes não fiscais e relatórios.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                Nome Fantasia *
              </label>
              <input
                type="text"
                required
                value={formEmpresa.nomeFantasia}
                onChange={(e) =>
                  setFormEmpresa((p) => ({ ...p, nomeFantasia: e.target.value }))
                }
                className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                Razão Social
              </label>
              <input
                type="text"
                value={formEmpresa.razaoSocial}
                onChange={(e) =>
                  setFormEmpresa((p) => ({ ...p, razaoSocial: e.target.value }))
                }
                className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                CPF ou CNPJ da Empresa
              </label>
              <input
                type="text"
                value={formEmpresa.cnpj}
                onChange={(e) => setFormEmpresa((p) => ({ ...p, cnpj: e.target.value }))}
                className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                Código de Acesso Rápido (Login de Operadores)
              </label>
              <input
                type="text"
                value={formEmpresa.codigoAcesso}
                onChange={(e) =>
                  setFormEmpresa((p) => ({ ...p, codigoAcesso: e.target.value.toUpperCase() }))
                }
                className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm font-bold text-[#0056B3] tabular-nums"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#D1FAE5]/40 border border-[#10B981]/30 flex items-center gap-2.5 text-xs text-[#1E293B]">
            <ShieldCheck className="w-4 h-4 text-[#047857] shrink-0" strokeWidth={2} />
            <span>
              <strong>Aviso de Privacidade (LGPD):</strong> Os documentos da empresa e de clientes
              são criptografados na fonte e utilizados exclusivamente para operação e relatórios da
              própria loja.
            </span>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold transition shadow-sm"
            >
              Salvar Dados da Empresa
            </button>
          </div>
        </form>
      )}

      {/* SEÇÃO 2: OPERAÇÃO (SALDO INICIAL, DIAS, LIMITE DESCONTO, RETIRADA DO DONO) */}
      {secaoAtiva === 'operacao' && (
        <form onSubmit={handleSalvarForm} className="althus-card p-5 sm:p-6 space-y-5">
          <div className="border-b border-[#EDF2F7] pb-3">
            <h3 className="text-base font-bold text-[#1E293B]">Parâmetros da Operação</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Estes números alimentam o Ponto de Equilíbrio, o Fluxo de Caixa, a DRE e o teto de
              desconto no PDV.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                Saldo inicial em caixa (R$)
              </label>
              <NumericInput
                min={0}
                placeholder="0,00"
                value={formEmpresa.saldoInicialCaixa}
                onChange={(val) =>
                  setFormEmpresa((p) => ({
                    ...p,
                    saldoInicialCaixa: val,
                  }))
                }
                className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm font-bold tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                Dias de funcionamento no mês (1 a 31)
              </label>
              <NumericInput
                integer
                min={1}
                max={31}
                fallbackOnBlur={26}
                placeholder="26"
                value={formEmpresa.diasFuncionamentoMes}
                onChange={(val) =>
                  setFormEmpresa((p) => ({
                    ...p,
                    diasFuncionamentoMes: val,
                  }))
                }
                className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm font-bold tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                Limite de desconto do operador (%)
              </label>
              <NumericInput
                min={0}
                max={100}
                placeholder="0"
                value={formEmpresa.limiteDescontoOperador}
                onChange={(val) =>
                  setFormEmpresa((p) => ({
                    ...p,
                    limiteDescontoOperador: val,
                  }))
                }
                className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm font-bold tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                Retirada mensal do dono / Pró-labore (R$)
              </label>
              <NumericInput
                min={0}
                placeholder="0,00"
                value={formEmpresa.retiradaMensalDono}
                onChange={(val) =>
                  setFormEmpresa((p) => ({
                    ...p,
                    retiradaMensalDono: val,
                  }))
                }
                className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm font-bold tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                Depreciação mensal estimada (R$ · opcional)
              </label>
              <NumericInput
                allowEmpty
                min={0}
                placeholder="Se vazio, assume R$ 0,00"
                value={formEmpresa.depreciacaoMensal}
                onChangeOptional={(val) =>
                  setFormEmpresa((p) => ({
                    ...p,
                    depreciacaoMensal: val,
                  }))
                }
                className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                Chave de funcionalidade: Metas (V-10 / B-12)
              </label>
              <label className="flex items-center gap-2.5 px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg bg-[#F8FAFC] cursor-pointer text-xs font-semibold text-[#1E293B]">
                <input
                  type="checkbox"
                  checked={Boolean(formEmpresa.metasFeatureFlagAtiva)}
                  onChange={(e) =>
                    setFormEmpresa((p) => ({
                      ...p,
                      metasFeatureFlagAtiva: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-[#0056B3] rounded"
                />
                <span>Liberar tela real de Metas e Plano de Ação</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold transition shadow-sm"
            >
              Salvar Parâmetros da Operação
            </button>
          </div>
        </form>
      )}

      {/* SEÇÃO 3: GESTÃO DE OPERADORES (V-03) */}
      {secaoAtiva === 'operadores' && (
        <div className="althus-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF2F7] pb-3.5">
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">Operadores de Caixa</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Operadores acessam apenas o PDV, clientes e fechamento de caixa permitido.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setErroOp(null);
                setModalNovoOperador(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold transition shadow-sm"
            >
              <UserPlus className="w-4 h-4" strokeWidth={1.8} />
              <span>Criar operador</span>
            </button>
          </div>

          {senhaTempInfo && (
            <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#0056B3]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <strong className="text-[#0056B3]">
                  Senha temporária gerada para {senhaTempInfo.nome}:
                </strong>{' '}
                <code className="px-2 py-0.5 rounded bg-white border border-[#DBEAFE] font-extrabold text-[#1E293B] tabular-nums">
                  {senhaTempInfo.senha}
                </code>
                <span className="text-[#64748B] ml-2">
                  (O operador deverá trocá-la no próximo acesso)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSenhaTempInfo(null)}
                className="text-xs font-bold text-[#0056B3] hover:underline"
              >
                Ocultar
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] text-[#64748B] text-xs font-semibold">
                <tr>
                  <th className="py-3 px-3">Nome</th>
                  <th className="py-3 px-3">Usuário de Login</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Último Acesso</th>
                  <th className="py-3 px-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7] text-xs">
                {operadores.map((op) => (
                  <tr key={op.id} className="hover:bg-[#F8FAFC] transition">
                    <td className="py-3 px-3 font-bold text-[#1E293B]">{op.nome}</td>
                    <td className="py-3 px-3 font-mono text-[#0056B3]">{op.username}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          op.ativo
                            ? 'bg-[#D1FAE5] text-[#047857]'
                            : 'bg-[#FEE2E2] text-[#B91C1C]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            op.ativo ? 'bg-[#047857]' : 'bg-[#B91C1C]'
                          }`}
                        />
                        <span>{op.ativo ? 'Ativo' : 'Desativado'}</span>
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[#64748B] tabular-nums">{op.ultimoAcesso}</td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setOperadorHistoricoModal(op)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F4F6F9] text-[#1E293B] font-semibold transition"
                        >
                          <History className="w-3.5 h-3.5 text-[#0056B3]" strokeWidth={1.8} />
                          <span>Histórico</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRedefinirSenhaTemporaria(op)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F4F6F9] text-[#1E293B] font-semibold transition"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-[#B45309]" strokeWidth={1.8} />
                          <span>Senha temporária</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAlternarStatusOperador(op.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F4F6F9] text-[#1E293B] font-semibold transition"
                        >
                          <Power className="w-3.5 h-3.5 text-[#64748B]" strokeWidth={1.8} />
                          <span>{op.ativo ? 'Desativar' : 'Ativar'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setOperadorParaExcluir(op)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#FEE2E2] bg-[#FEE2E2]/40 hover:bg-[#FEE2E2] text-[#B91C1C] font-semibold transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.8} />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: CRIAR OPERADOR (CAMPOS MÍNIMOS + AVISO DE PRIVACIDADE - V-03) */}
      {modalNovoOperador && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0A1128]/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleCriarOperador}
            className="bg-white rounded-2xl border border-[#E2E8F0] max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-3">
              <h4 className="text-base font-bold text-[#1E293B]">Novo Operador de Caixa</h4>
              <button
                type="button"
                onClick={() => setModalNovoOperador(false)}
                aria-label="Fechar janela"
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F6F9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {erroOp && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold">
                {erroOp}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  Nome do operador *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex.: Lucas Ferreira"
                  value={novoOpNome}
                  onChange={(e) => setNovoOpNome(e.target.value)}
                  className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  Usuário para login *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex.: lucas.caixa"
                  value={novoOpUser}
                  onChange={(e) => setNovoOpUser(e.target.value)}
                  className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  Senha inicial forte *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Ex.: Caixa@2026"
                  value={novoOpSenha}
                  onChange={(e) => setNovoOpSenha(e.target.value)}
                  className="w-full px-3.5 py-2 min-h-[42px] border border-[#E2E8F0] rounded-lg text-sm"
                />
                <PasswordStrengthChecklist senha={novoOpSenha} />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F4F6F9] text-[11px] text-[#64748B]">
              <strong>Aviso de privacidade:</strong> Coletamos apenas nome e usuário de acesso para
              identificar o responsável pelos lançamentos de caixa e vendas.
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalNovoOperador(false)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#64748B]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvandoOp}
                className="px-4 py-2 rounded-lg bg-[#0056B3] hover:bg-[#004494] disabled:bg-slate-300 text-white text-xs font-bold"
              >
                {salvandoOp ? 'Salvando...' : 'Salvar Operador'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CONFIRMAÇÃO DE EXCLUSÃO DE OPERADOR ("O histórico de vendas será mantido" - V-03) */}
      {operadorParaExcluir && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0A1128]/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-[#E2E8F0] max-w-md w-full p-6 space-y-4 shadow-xl">
            <h4 className="text-base font-bold text-[#1E293B]">
              Confirmar exclusão do operador &ldquo;{operadorParaExcluir.nome}&rdquo;?
            </h4>
            <p className="text-xs text-[#64748B] leading-relaxed">
              O acesso do usuário <strong>{operadorParaExcluir.username}</strong> será encerrado
              imediatamente.
            </p>
            <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#0056B3]/30 text-xs font-bold text-[#0056B3]">
              O histórico de vendas será mantido.
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOperadorParaExcluir(null)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#64748B]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarExclusaoOperador}
                className="px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold"
              >
                Confirmar exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: HISTÓRICO DE ACESSO DO OPERADOR (V-03) */}
      {operadorHistoricoModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0A1128]/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-[#E2E8F0] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-3">
              <div>
                <h4 className="text-base font-bold text-[#1E293B]">
                  Histórico de Acesso · {operadorHistoricoModal.nome}
                </h4>
                <p className="text-xs text-[#64748B]">Usuário: {operadorHistoricoModal.username}</p>
              </div>
              <button
                type="button"
                onClick={() => setOperadorHistoricoModal(null)}
                aria-label="Fechar histórico"
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F6F9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {operadorHistoricoModal.historicoAcessos.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-xl bg-[#F4F6F9] border border-[#E2E8F0] text-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <strong className="font-bold text-[#1E293B] block">{ev.evento}</strong>
                    {ev.detalhe && <span className="text-[11px] text-[#64748B]">{ev.detalhe}</span>}
                  </div>
                  <span className="text-[11px] text-[#64748B] tabular-nums">{ev.dataHora}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setOperadorHistoricoModal(null)}
                className="px-4 py-2 rounded-lg bg-[#0056B3] text-white text-xs font-bold"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

