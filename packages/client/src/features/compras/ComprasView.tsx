import React, { useState } from 'react';
import {
  ShoppingBag,
  Plus,
  Edit3,
  Trash2,
  X,
  Check,
  AlertTriangle,
  RefreshCw,
  FileCode2,
  Truck,
} from 'lucide-react';
import { CompraDTO, FornecedorDTO, UserRole, formatBRL } from '@althus/shared';
import { MetricValue } from '../../components/MetricValue';
import { NumericInput } from '../../components/NumericInput';
import { TabId } from '../../components/Navigation';

export interface ComprasViewProps {
  compras: CompraDTO[];
  fornecedores?: FornecedorDTO[];
  role: UserRole;
  onSalvarCompra: (compra: CompraDTO) => void;
  onExcluirCompra: (compraId: string, descricao: string, valor: number) => void;
  onNavigate?: (tab: TabId) => void;
}

export const ComprasView: React.FC<ComprasViewProps> = ({
  compras,
  fornecedores = [],
  role,
  onSalvarCompra,
  onExcluirCompra,
  onNavigate,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editandoVersion, setEditandoVersion] = useState<number>(1);
  const [conflitoVersao, setConflitoVersao] = useState(false);

  const [fornecedorNome, setFornecedorNome] = useState('');
  const [numeroNota, setNumeroNota] = useState('');
  const [valorTotal, setValorTotal] = useState<number>(0);
  const [dataCompra, setDataCompra] = useState(new Date().toISOString().substring(0, 10));
  const [status, setStatus] = useState<'CONFIRMADA' | 'CANCELADA'>('CONFIRMADA');
  const [erroFornecedor, setErroFornecedor] = useState<string | null>(null);
  const [erroValor, setErroValor] = useState<string | null>(null);

  const comprasAtivas = compras.filter((c) => !c.deletedAt && c.status !== 'CANCELADA');
  const totalCompras = comprasAtivas.reduce((acc, c) => acc + c.valorTotal, 0);

  const abrirNova = () => {
    setEditandoId(null);
    setEditandoVersion(1);
    setConflitoVersao(false);
    setFornecedorNome('');
    setNumeroNota('');
    setValorTotal(0);
    setDataCompra(new Date().toISOString().substring(0, 10));
    setStatus('CONFIRMADA');
    setErroFornecedor(null);
    setErroValor(null);
    setDrawerOpen(true);
  };

  const abrirEdicao = (c: CompraDTO) => {
    setEditandoId(c.id);
    setEditandoVersion(c.version || 1);
    setConflitoVersao(false);
    setFornecedorNome(c.fornecedorNome);
    setNumeroNota(c.numeroNota || '');
    setValorTotal(c.valorTotal);
    setDataCompra(c.dataCompra);
    setStatus(c.status);
    setErroFornecedor(null);
    setErroValor(null);
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErroFornecedor(null);
    setErroValor(null);

    if (fornecedorNome.trim().length < 2) {
      setErroFornecedor('Informe o nome do fornecedor ou distribuidora.');
      return;
    }

    const valNum = Number(valorTotal);
    if (isNaN(valNum) || valNum <= 0) {
      setErroValor('Informe um valor positivo válido para a compra.');
      return;
    }

    if (editandoId) {
      const atual = compras.find((c) => c.id === editandoId);
      if (atual && (atual.version || 1) !== editandoVersion) {
        setConflitoVersao(true);
        return;
      }
      if (atual) {
        onSalvarCompra({
          ...atual,
          fornecedorNome: fornecedorNome.trim(),
          numeroNota: numeroNota.trim() || undefined,
          valorTotal: valNum,
          dataCompra,
          status,
          version: (atual.version || 1) + 1,
        });
      }
    } else {
      onSalvarCompra({
        id: `comp-${Date.now()}`,
        empresaId: '',
        usuarioId: '',
        fornecedorNome: fornecedorNome.trim(),
        numeroNota: numeroNota.trim() || undefined,
        valorTotal: valNum,
        dataCompra,
        formaPagamento: 'BOLETO',
        status,
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    setDrawerOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="althus-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              COMPRAS DE MERCADORIA P/ REVENDA
            </span>
            <div className="mt-0.5">
              <MetricValue value={totalCompras} type="currency" size="lg" />
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              Compras de estoque entram no cálculo do CMV e ficam separadas das despesas fixas e variáveis.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onNavigate && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('fornecedores')}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#1E293B] hover:bg-[#F8FAFC] transition"
              >
                <Truck className="w-4 h-4 text-[#0056B3]" />
                <span>Fornecedores ({fornecedores.filter((f) => !f.deletedAt).length})</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('nfe')}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#1E293B] hover:bg-[#F8FAFC] transition"
              >
                <FileCode2 className="w-4 h-4 text-[#0056B3]" />
                <span>Importar XML de Nota</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={abrirNova}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Novo</span>
          </button>
        </div>
      </div>

      <div className="althus-card p-6">
        {compras.filter((c) => !c.deletedAt).length === 0 ? (
          <div className="text-center py-12 px-4 bg-[#F8FAFC] rounded-xl border border-dashed border-[#CBD5E1]">
            <ShoppingBag className="w-10 h-10 text-[#64748B] mx-auto mb-2" strokeWidth={1.6} />
            <h3 className="text-sm font-bold text-[#1E293B]">Nenhuma compra registrada</h3>
            <p className="text-xs text-[#64748B] mt-1 max-w-md mx-auto">
              Registre as notas de compra de mercadoria dos seus fornecedores para acompanhar entradas de estoque.
            </p>
            <button
              type="button"
              onClick={abrirNova}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#0056B3] text-white rounded-xl text-xs font-bold hover:bg-[#004494] transition"
            >
              <Plus className="w-4 h-4" />
              Registrar primeira compra
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] text-[#64748B] text-xs font-medium">
                <tr>
                  <th className="py-3 px-4">Fornecedor</th>
                  <th className="py-3 px-4">Nº Nota</th>
                  <th className="py-3 px-4">Data da Compra</th>
                  <th className="py-3 px-4">Situação</th>
                  <th className="py-3 px-4 text-right">Valor Total</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7] text-[13px]">
                {compras
                  .filter((c) => !c.deletedAt)
                  .map((c) => (
                    <tr key={c.id} className="hover:bg-[#F8FAFC] transition">
                      <td className="py-3.5 px-4 font-semibold text-[#1E293B]">
                        {c.fornecedorNome}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#64748B]">
                        {c.numeroNota || 'Sem nota'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#64748B]">{c.dataCompra}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            c.status === 'CONFIRMADA'
                              ? 'bg-[#D1FAE5] text-[#047857]'
                              : 'bg-[#FEE2E2] text-[#B91C1C]'
                          }`}
                        >
                          {c.status === 'CONFIRMADA' ? 'Mercadoria recebida' : 'Cancelada'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#1E293B] tabular-nums">
                        {formatBRL(c.valorTotal)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => abrirEdicao(c)}
                            aria-label={`Editar compra de ${c.fornecedorNome}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9] transition"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#0056B3]" />
                            <span>Editar</span>
                          </button>

                          {role === 'DONO' && (
                            <button
                              type="button"
                              onClick={() =>
                                onExcluirCompra(c.id, c.fornecedorNome, c.valorTotal)
                              }
                              aria-label={`Excluir compra de ${c.fornecedorNome}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#FEE2E2] text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]/60 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Excluir</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Painel lateral de Cadastro / Edição (V-06) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#0A1128]/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col justify-between overflow-y-auto">
            <form onSubmit={handleSubmit} className="p-6 space-y-5 flex-1">
              <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-4">
                <div>
                  <h3 className="font-bold text-[#1E293B] text-base">
                    {editandoId ? 'Editar compra de mercadoria' : 'Nova compra de mercadoria'}
                  </h3>
                  <p className="text-xs text-[#64748B]">Pressione Enter para salvar</p>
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
                      const atualizado = compras.find((c) => c.id === editandoId);
                      if (atualizado) abrirEdicao(atualizado);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B45309] text-white font-bold text-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Recarregar dados
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Nome do Fornecedor *
                </label>
                <input
                  type="text"
                  list="lista-fornecedores-cadastrados"
                  value={fornecedorNome}
                  onChange={(e) => setFornecedorNome(e.target.value)}
                  placeholder="Selecione ou digite o fornecedor..."
                  autoFocus
                  className={`w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm focus:outline-none ${
                    erroFornecedor
                      ? 'border-[#EF4444] bg-[#FEF2F2]'
                      : 'border-[#CBD5E1] focus:border-[#0056B3]'
                  }`}
                />
                <datalist id="lista-fornecedores-cadastrados">
                  {fornecedores
                    .filter((f) => !f.deletedAt)
                    .map((f) => (
                      <option key={f.id} value={f.nome} />
                    ))}
                </datalist>
                {erroFornecedor && (
                  <p className="text-xs text-[#B91C1C] font-semibold mt-1">{erroFornecedor}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Valor Total da Nota (R$) *
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                    R$
                  </span>
                  <NumericInput
                    min={0}
                    value={valorTotal}
                    onChange={setValorTotal}
                    placeholder="0,00"
                    className={`w-full pl-10 pr-3.5 py-2.5 min-h-[44px] rounded-xl border text-sm font-bold focus:outline-none tabular-nums ${
                      erroValor
                        ? 'border-[#EF4444] bg-[#FEF2F2]'
                        : 'border-[#CBD5E1] focus:border-[#0056B3]'
                    }`}
                  />
                </div>
                {erroValor && (
                  <p className="text-xs text-[#B91C1C] font-semibold mt-1">{erroValor}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Nº da Nota (opcional)
                  </label>
                  <input
                    type="text"
                    value={numeroNota}
                    onChange={(e) => setNumeroNota(e.target.value)}
                    placeholder="Ex.: NF 4512"
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Data da Compra
                  </label>
                  <input
                    type="date"
                    value={dataCompra}
                    onChange={(e) => setDataCompra(e.target.value)}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1">
                  Situação da Entrega
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'CONFIRMADA' | 'CANCELADA')}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0056B3]"
                >
                  <option value="CONFIRMADA">Mercadoria recebida no estoque</option>
                  <option value="CANCELADA">Nota cancelada</option>
                </select>
              </div>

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
    </div>
  );
};
