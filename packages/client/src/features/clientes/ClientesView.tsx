import React, { useState } from 'react';
import {
  Users,
  ShieldCheck,
  Phone,
  UserPlus,
  Edit3,
  Trash2,
  X,
  Check,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { ClienteDTO, UserRole, formatBRL } from '@althus/shared';

export interface ClientesViewProps {
  clientes: ClienteDTO[];
  role: UserRole;
  onSalvarCliente: (cliente: ClienteDTO) => void;
  onExcluirCliente: (clienteId: string, possuiVendas: boolean) => void;
}

export const ClientesView: React.FC<ClientesViewProps> = ({
  clientes,
  role,
  onSalvarCliente,
  onExcluirCliente,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editandoVersion, setEditandoVersion] = useState<number>(1);
  const [conflitoVersao, setConflitoVersao] = useState(false);

  // Campos do formulário
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [documento, setDocumento] = useState('');
  const [email, setEmail] = useState('');
  const [erroNome, setErroNome] = useState<string | null>(null);
  const [erroTelefone, setErroTelefone] = useState<string | null>(null);

  // Confirmação específica de exclusão (V-06: "os dados pessoais serão removidos e as vendas mantidas")
  const [clienteParaExcluir, setClienteParaExcluir] = useState<ClienteDTO | null>(null);
  const [etapaExclusao, setEtapaExclusao] = useState<1 | 2 | 3>(1);

  const clientesAtivos = clientes.filter((c) => !c.deletedAt);

  const abrirNovo = () => {
    setEditandoId(null);
    setEditandoVersion(1);
    setConflitoVersao(false);
    setNome('');
    setTelefone('');
    setDocumento('');
    setEmail('');
    setErroNome(null);
    setErroTelefone(null);
    setDrawerOpen(true);
  };

  const abrirEdicao = (c: ClienteDTO) => {
    setEditandoId(c.id);
    setEditandoVersion(c.version || 1);
    setConflitoVersao(false);
    setNome(c.nome);
    setTelefone(c.telefone || '');
    setDocumento(c.documento || c.documentoMasked || '');
    setEmail(c.email || '');
    setErroNome(null);
    setErroTelefone(null);
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErroNome(null);
    setErroTelefone(null);

    if (nome.trim().length < 2) {
      setErroNome('Informe o nome completo do cliente.');
      return;
    }
    if (telefone.replace(/\D/g, '').length < 8) {
      setErroTelefone('Informe um telefone válido com DDD.');
      return;
    }

    if (editandoId) {
      const atual = clientes.find((c) => c.id === editandoId);
      if (atual && (atual.version || 1) !== editandoVersion) {
        setConflitoVersao(true);
        return;
      }
      if (atual) {
        onSalvarCliente({
          ...atual,
          nome: nome.trim(),
          telefone: telefone.trim(),
          documento: documento.trim() || undefined,
          email: email.trim() || undefined,
          version: (atual.version || 1) + 1,
        });
      }
    } else {
      onSalvarCliente({
        id: `c-${Date.now()}`,
        empresaId: 'demo',
        nome: nome.trim(),
        telefone: telefone.trim(),
        documento: documento.trim() || undefined,
        email: email.trim() || undefined,
        totalComprado: 0,
        saldoDevedor: 0,
        consentimentoLgpd: {
          aceito: true,
          dataHora: new Date().toISOString(),
          finalidade: 'Cadastro e relacionamento comercial',
          registradoPor: 'u1',
        },
        anonimizado: false,
        version: 1,
        createdAt: new Date().toISOString(),
      });
    }

    setDrawerOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="althus-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDF2F7] pb-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" strokeWidth={1.8} />
            </div>
            <div>
              <h2 className="font-bold text-[#1E293B] text-lg">
                Relacionamento com Clientes & Privacidade (LGPD)
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Cadastre, edite ou remova clientes com proteção integral dos dados pessoais.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={abrirNovo}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <UserPlus className="w-4 h-4" strokeWidth={1.8} />
            <span>Novo</span>
          </button>
        </div>

        {/* Selo de proteção de dados sem jargão técnico */}
        <div className="p-3.5 rounded-xl bg-[#D1FAE5]/50 border border-[#10B981]/30 flex items-center gap-3 text-xs text-[#1E293B]">
          <ShieldCheck className="w-5 h-5 text-[#047857] shrink-0" strokeWidth={1.8} />
          <span>
            <strong>Dados Pessoais Protegidos:</strong> CPF, telefone e histórico de compras dos
            seus clientes ficam guardados com criptografia de segurança bancária e anonimização
            automática ao excluir.
          </span>
        </div>

        {/* Estado vazio */}
        {clientesAtivos.length === 0 ? (
          <div className="text-center py-12 px-4 bg-[#F8FAFC] rounded-xl border border-dashed border-[#CBD5E1]">
            <Users className="w-10 h-10 text-[#64748B] mx-auto mb-2" strokeWidth={1.6} />
            <h3 className="text-sm font-bold text-[#1E293B]">Nenhum cliente cadastrado ainda</h3>
            <p className="text-xs text-[#64748B] mt-1 max-w-md mx-auto">
              Cadastre seus clientes para acompanhar compras, crediário e manter o contato em dia.
            </p>
            <button
              type="button"
              onClick={abrirNovo}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#0056B3] text-white rounded-xl text-xs font-bold hover:bg-[#004494] transition"
            >
              <UserPlus className="w-4 h-4" />
              Cadastrar primeiro cliente
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] text-[#64748B] text-xs font-medium">
                <tr>
                  <th className="py-3 px-4">Nome do Cliente</th>
                  <th className="py-3 px-4">Contato</th>
                  <th className="py-3 px-4 text-right">Total Comprado</th>
                  <th className="py-3 px-4">Situação</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7] text-[13px]">
                {clientesAtivos.map((c) => {
                  const emAtraso = (c.saldoDevedor || 0) > 0;
                  return (
                    <tr key={c.id} className="hover:bg-[#F8FAFC] transition">
                      <td className="py-3.5 px-4 font-semibold text-[#1E293B]">
                        {c.nome}
                        {(c.documento || c.documentoMasked) && (
                          <span className="block text-[11px] font-normal text-[#64748B]">
                            Doc: {c.documento || c.documentoMasked}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-[#64748B]">
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-[#64748B]" strokeWidth={1.8} />
                          <span>{c.telefone || '—'}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#1E293B] tabular-nums">
                        {formatBRL(c.totalComprado || 0)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            !emAtraso
                              ? 'bg-[#D1FAE5] text-[#047857]'
                              : 'bg-[#FEF3C7] text-[#B45309]'
                          }`}
                        >
                          {emAtraso ? `Saldo aberto (${formatBRL(c.saldoDevedor || 0)})` : 'Em dia'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => abrirEdicao(c)}
                            aria-label={`Editar cliente ${c.nome}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9] transition"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#0056B3]" />
                            <span>Editar</span>
                          </button>

                          {role === 'DONO' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setClienteParaExcluir(c);
                                setEtapaExclusao(1);
                              }}
                              aria-label={`Excluir cliente ${c.nome}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#FEE2E2] text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]/60 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Excluir</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled
                              title="Apenas o gestor pode excluir cadastros de clientes"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#94A3B8] cursor-not-allowed opacity-60"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Excluir</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Painel lateral / Modal de Cadastro e Edição (V-06) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#0A1128]/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col justify-between overflow-y-auto">
            <form onSubmit={handleSubmit} className="p-6 space-y-5 flex-1">
              <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-4">
                <div>
                  <h3 className="font-bold text-[#1E293B] text-base">
                    {editandoId ? 'Editar cliente' : 'Novo cliente'}
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Pressione Enter para salvar rapidamente
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Fechar painel"
                  className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {conflitoVersao && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#FEF3C7] border border-[#F59E0B] text-xs text-[#92400E] space-y-2"
                >
                  <div className="flex items-center gap-2 font-bold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Outra pessoa alterou este registro; recarregue.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const atualizado = clientes.find((c) => c.id === editandoId);
                      if (atualizado) abrirEdicao(atualizado);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B45309] text-white font-bold text-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Recarregar dados atuais
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Nome completo *
                </label>
                <input
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Mariano Alencar"
                  autoFocus
                  className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm focus:outline-none ${
                    erroNome
                      ? 'border-[#EF4444] bg-[#FEF2F2]'
                      : 'border-[#CBD5E1] focus:border-[#0056B3]'
                  }`}
                />
                {erroNome && (
                  <p className="text-xs text-[#B91C1C] font-semibold mt-1">{erroNome}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Telefone / WhatsApp *
                </label>
                <input
                  type="text"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="(00) 00000-0000"
                  className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm focus:outline-none ${
                    erroTelefone
                      ? 'border-[#EF4444] bg-[#FEF2F2]'
                      : 'border-[#CBD5E1] focus:border-[#0056B3]'
                  }`}
                />
                {erroTelefone && (
                  <p className="text-xs text-[#B91C1C] font-semibold mt-1">{erroTelefone}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  CPF ou CNPJ (opcional)
                </label>
                <input
                  type="text"
                  value={documento}
                  onChange={(e) => setDocumento(e.target.value)}
                  placeholder="000.000.000-00"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  E-mail (opcional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="cliente@email.com"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                />
              </div>

              {editandoId && (
                <div className="pt-2 border-t border-[#EDF2F7]">
                  <button
                    type="button"
                    onClick={() => {
                      const atual = clientes.find((c) => c.id === editandoId);
                      if (atual) {
                        onSalvarCliente({ ...atual, version: (atual.version || 1) + 1 });
                      }
                    }}
                    className="text-[11px] text-[#64748B] hover:text-[#0056B3] underline"
                  >
                    Simular edição simultânea por outra pessoa (teste de conflito V-06)
                  </button>
                </div>
              )}

              <div className="pt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="flex-1 py-2.5 px-4 min-h-[44px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de confirmação de exclusão de cliente com preservação de vendas (V-06 + Regra 1) */}
      {clienteParaExcluir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1128]/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-[#E2E8F0]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-[#1E293B] text-base">
                    Remover cliente ({etapaExclusao}/3)
                  </h3>
                  <p className="text-xs text-[#64748B]">{clienteParaExcluir.nome}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setClienteParaExcluir(null)}
                className="text-[#64748B] hover:text-[#1E293B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#1E293B] leading-relaxed">
              {(clienteParaExcluir.totalComprado || 0) > 0 ? (
                <>
                  <strong>Atenção (LGPD):</strong> Este cliente possui compras registradas (
                  {formatBRL(clienteParaExcluir.totalComprado || 0)}). Ao confirmar,{' '}
                  <strong className="text-[#0056B3]">
                    os dados pessoais serão removidos e as vendas mantidas
                  </strong>{' '}
                  para não alterar o faturamento e o caixa da empresa.
                </>
              ) : (
                <>
                  Tem certeza de que deseja remover o cadastro de{' '}
                  <strong>{clienteParaExcluir.nome}</strong>? Os dados pessoais serão removidos e as
                  vendas mantidas.
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setClienteParaExcluir(null)}
                className="px-4 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#475569]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (etapaExclusao < 3) {
                    setEtapaExclusao((prev) => (prev + 1) as 1 | 2 | 3);
                  } else {
                    onExcluirCliente(
                      clienteParaExcluir.id,
                      (clienteParaExcluir.totalComprado || 0) > 0
                    );
                    setClienteParaExcluir(null);
                  }
                }}
                className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold"
              >
                {etapaExclusao < 3
                  ? `Confirmar etapa ${etapaExclusao} de 3`
                  : 'Confirmar remoção'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
