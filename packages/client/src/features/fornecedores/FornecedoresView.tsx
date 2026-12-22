import React, { useMemo, useState } from 'react';
import {
  Truck,
  Plus,
  Search,
  Edit3,
  Trash2,
  X,
  Check,
  Phone,
  Mail,
  Clock,
  FileCode2,
  ShoppingBag,
  Building2,
} from 'lucide-react';
import {
  Decimal,
  FornecedorDTO,
  UserRole,
  cleanDocument,
  formatBRL,
  isValidDocument,
  roundCurrency,
} from '@althus/shared';
import { NumericInput } from '../../components/NumericInput';
import { TabId } from '../../components/Navigation';

export interface FornecedoresViewProps {
  fornecedores: FornecedorDTO[];
  role: UserRole;
  onSalvarFornecedor: (dados: {
    id?: string;
    nome: string;
    razaoSocial?: string;
    documento?: string;
    categoria?: string;
    contatoNome?: string;
    telefone?: string;
    email?: string;
    endereco?: string;
    prazoEntregaDias?: number;
    condicaoPagamento?: string;
    observacoes?: string;
  }) => Promise<void>;
  onExcluirFornecedor: (id: string, nome: string) => void;
  onNavigate?: (tab: TabId) => void;
}

const CATEGORIAS_FORNECEDOR = [
  'Vestuário e Confecção',
  'Distribuidora / Atacado',
  'Alimentos e Bebidas',
  'Cosméticos e Perfumaria',
  'Eletrônicos e Acessórios',
  'Embalagens e Insumos',
  'Fretes e Transportadora',
  'Serviços e Manutenção',
  'Fornecedor NF-e',
  'Geral',
];

const CONDICOES_PAGAMENTO = [
  'À vista / PIX',
  'Boleto 15 dias',
  'Boleto 30 dias',
  '30 / 60 dias',
  '30 / 60 / 90 dias',
  'Cartão de Crédito',
  'Sob consulta',
];

function formatarCpfCnpjInput(valor: string): string {
  const digits = valor.replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 11) {
    return digits
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return digits
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

export const FornecedoresView: React.FC<FornecedoresViewProps> = ({
  fornecedores,
  role,
  onSalvarFornecedor,
  onExcluirFornecedor,
  onNavigate,
}) => {
  const [busca, setBusca] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('TODAS');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);

  // Campos do formulário
  const [nome, setNome] = useState('');
  const [razaoSocial, setRazaoSocial] = useState('');
  const [documento, setDocumento] = useState('');
  const [categoria, setCategoria] = useState('Distribuidora / Atacado');
  const [contatoNome, setContatoNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [endereco, setEndereco] = useState('');
  const [prazoEntregaDias, setPrazoEntregaDias] = useState<number | undefined>(undefined);
  const [condicaoPagamento, setCondicaoPagamento] = useState('Boleto 30 dias');
  const [observacoes, setObservacoes] = useState('');
  const [erroForm, setErroForm] = useState<string | null>(null);

  const fornecedoresAtivos = useMemo(
    () => fornecedores.filter((f) => !f.deletedAt),
    [fornecedores]
  );

  const fornecedoresFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return fornecedoresAtivos.filter((f) => {
      const catOk = filtroCategoria === 'TODAS' || (f.categoria || 'Geral') === filtroCategoria;
      if (!catOk) return false;
      if (!termo) return true;
      return (
        f.nome.toLowerCase().includes(termo) ||
        (f.razaoSocial || '').toLowerCase().includes(termo) ||
        (f.contatoNome || '').toLowerCase().includes(termo) ||
        (f.categoria || '').toLowerCase().includes(termo) ||
        (f.telefone || '').toLowerCase().includes(termo)
      );
    });
  }, [fornecedoresAtivos, busca, filtroCategoria]);

  const totalCompradoGeral = useMemo(() => {
    const soma = fornecedoresAtivos.reduce(
      (acc, f) => acc.plus(f.totalComprado || 0),
      new Decimal(0)
    );
    return roundCurrency(soma);
  }, [fornecedoresAtivos]);

  const prazoMedioDias = useMemo(() => {
    const comPrazo = fornecedoresAtivos.filter(
      (f) => f.prazoEntregaDias !== undefined && f.prazoEntregaDias !== null
    );
    if (comPrazo.length === 0) return null;
    const soma = comPrazo.reduce((acc, f) => acc + (f.prazoEntregaDias || 0), 0);
    return Math.round(soma / comPrazo.length);
  }, [fornecedoresAtivos]);

  const abrirNovo = () => {
    setEditandoId(null);
    setNome('');
    setRazaoSocial('');
    setDocumento('');
    setCategoria('Distribuidora / Atacado');
    setContatoNome('');
    setTelefone('');
    setEmail('');
    setEndereco('');
    setPrazoEntregaDias(undefined);
    setCondicaoPagamento('Boleto 30 dias');
    setObservacoes('');
    setErroForm(null);
    setDrawerOpen(true);
  };

  const abrirEdicao = (f: FornecedorDTO) => {
    setEditandoId(f.id);
    setNome(f.nome);
    setRazaoSocial(f.razaoSocial || '');
    setDocumento('');
    setCategoria(f.categoria || 'Geral');
    setContatoNome(f.contatoNome || '');
    setTelefone(f.telefone || '');
    setEmail(f.email || '');
    setEndereco(f.endereco || '');
    setPrazoEntregaDias(f.prazoEntregaDias);
    setCondicaoPagamento(f.condicaoPagamento || 'Boleto 30 dias');
    setObservacoes(f.observacoes || '');
    setErroForm(null);
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroForm(null);

    if (nome.trim().length < 2) {
      setErroForm('Informe o nome fantasia ou comercial do fornecedor (mínimo 2 caracteres).');
      return;
    }

    const docLimpo = cleanDocument(documento);
    if (docLimpo.length > 0 && !isValidDocument(docLimpo)) {
      setErroForm('CPF ou CNPJ inválido. Informe os 11 dígitos do CPF ou 14 dígitos do CNPJ.');
      return;
    }

    try {
      setSalvando(true);
      await onSalvarFornecedor({
        id: editandoId || undefined,
        nome: nome.trim(),
        razaoSocial: razaoSocial.trim() || undefined,
        documento: docLimpo || undefined,
        categoria,
        contatoNome: contatoNome.trim() || undefined,
        telefone: telefone.trim() || undefined,
        email: email.trim() || undefined,
        endereco: endereco.trim() || undefined,
        prazoEntregaDias,
        condicaoPagamento,
        observacoes: observacoes.trim() || undefined,
      });
      setDrawerOpen(false);
    } catch (err: any) {
      setErroForm(err?.message || 'Não foi possível salvar o fornecedor.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPIs Compactos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="althus-card p-4 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Fornecedores Cadastrados
            </span>
            <div className="text-2xl font-extrabold text-[#1E293B] mt-0.5 tabular-nums">
              {fornecedoresAtivos.length}
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Integrados a Compras e entrada por XML NF-e
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#0056B3] flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" strokeWidth={1.8} />
          </div>
        </div>

        <div className="althus-card p-4 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Total Comprado Registrado
            </span>
            <div className="text-2xl font-extrabold text-[#1E293B] mt-0.5 tabular-nums">
              {formatBRL(totalCompradoGeral)}
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Soma de compras confirmadas por fornecedor
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" strokeWidth={1.8} />
          </div>
        </div>

        <div className="althus-card p-4 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Prazo Médio de Entrega
            </span>
            <div className="text-2xl font-extrabold text-[#1E293B] mt-0.5 tabular-nums">
              {prazoMedioDias !== null ? `${prazoMedioDias} dias` : 'Não informado'}
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Base para planejar reposição do estoque
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" strokeWidth={1.8} />
          </div>
        </div>
      </div>

      {/* Barra de Ferramentas + Lista */}
      <div className="althus-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF2F7] pb-4">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar fornecedor, contato ou telefone..."
                className="w-full pl-9 pr-3 py-2 min-h-[40px] border border-[#E2E8F0] rounded-xl text-xs text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
              />
            </div>

            <select
              value={filtroCategoria}
              onChange={(e) => setFiltroCategoria(e.target.value)}
              className="px-3 py-2 min-h-[40px] border border-[#E2E8F0] rounded-xl text-xs font-medium text-[#1E293B] bg-white focus:outline-none focus:border-[#0056B3]"
            >
              <option value="TODAS">Todas as categorias</option>
              {CATEGORIAS_FORNECEDOR.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('nfe')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#1E293B] hover:bg-[#F8FAFC] transition"
              >
                <FileCode2 className="w-4 h-4 text-[#0056B3]" />
                <span>Importar NF-e</span>
              </button>
            )}
            <button
              type="button"
              onClick={abrirNovo}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-xs font-bold transition shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Fornecedor</span>
            </button>
          </div>
        </div>

        {fornecedoresFiltrados.length === 0 ? (
          <div className="text-center py-12 px-4 bg-[#F8FAFC] rounded-xl border border-dashed border-[#CBD5E1]">
            <Building2 className="w-10 h-10 text-[#64748B] mx-auto mb-2" strokeWidth={1.6} />
            <h3 className="text-sm font-bold text-[#1E293B]">
              {fornecedoresAtivos.length === 0
                ? 'Nenhum fornecedor cadastrado ainda'
                : 'Nenhum fornecedor encontrado para este filtro'}
            </h3>
            <p className="text-xs text-[#64748B] mt-1 max-w-md mx-auto">
              Cadastre seus fornecedores com contato, prazo de entrega e condições de pagamento — ou
              importe um XML de NF-e para cadastrá-los automaticamente.
            </p>
            {fornecedoresAtivos.length === 0 && (
              <button
                type="button"
                onClick={abrirNovo}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#0056B3] text-white rounded-xl text-xs font-bold hover:bg-[#004494] transition"
              >
                <Plus className="w-4 h-4" />
                Cadastrar primeiro fornecedor
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] text-[#64748B] text-xs font-medium">
                <tr>
                  <th className="py-3 px-4">Fornecedor / Documento</th>
                  <th className="py-3 px-4">Categoria</th>
                  <th className="py-3 px-4">Contato</th>
                  <th className="py-3 px-4">Condições / Prazo</th>
                  <th className="py-3 px-4 text-right">Total Comprado</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7] text-[13px]">
                {fornecedoresFiltrados.map((f) => (
                  <tr key={f.id} className="hover:bg-[#F8FAFC] transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-[#1E293B]">{f.nome}</div>
                      {f.razaoSocial && f.razaoSocial !== f.nome && (
                        <div className="text-[11px] text-[#64748B]">{f.razaoSocial}</div>
                      )}
                      {f.documentoMasked && (
                        <div className="text-[11px] font-mono text-[#64748B] mt-0.5">
                          Doc: {f.documentoMasked}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EFF6FF] text-[#0056B3]">
                        {f.categoria || 'Geral'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#475569] space-y-0.5">
                      {f.contatoNome && <div className="font-semibold text-[#1E293B]">{f.contatoNome}</div>}
                      {f.telefone && (
                        <div className="flex items-center gap-1">
                          <Phone className="w-3 h-3 text-[#64748B]" />
                          <span>{f.telefone}</span>
                        </div>
                      )}
                      {f.email && (
                        <div className="flex items-center gap-1">
                          <Mail className="w-3 h-3 text-[#64748B]" />
                          <span>{f.email}</span>
                        </div>
                      )}
                      {!f.contatoNome && !f.telefone && !f.email && (
                        <span className="text-[#94A3B8]">Sem contato informado</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#475569]">
                      <div className="font-medium text-[#1E293B]">
                        {f.condicaoPagamento || 'A combinar'}
                      </div>
                      {f.prazoEntregaDias !== undefined && (
                        <div className="text-[11px] text-[#64748B]">
                          Entrega: {f.prazoEntregaDias} dia(s)
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="font-bold text-[#1E293B] tabular-nums">
                        {formatBRL(f.totalComprado || 0)}
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        {f.quantidadeCompras || 0} compra(s)
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => abrirEdicao(f)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9] transition"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#0056B3]" />
                          <span>Editar</span>
                        </button>
                        {role === 'DONO' && (
                          <button
                            type="button"
                            onClick={() => onExcluirFornecedor(f.id, f.nome)}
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

      {/* Gaveta Lateral de Cadastro / Edição de Fornecedor */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#0A1128]/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-lg h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col overflow-y-auto">
            <form onSubmit={handleSubmit} className="p-6 space-y-5 flex-1">
              <div className="flex items-center justify-between border-b border-[#EDF2F7] pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#0056B3] flex items-center justify-center">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#1E293B] text-base">
                      {editandoId ? 'Editar Fornecedor' : 'Cadastrar Novo Fornecedor'}
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      Dados criptografados e protegidos no banco de dados
                    </p>
                  </div>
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

              {erroForm && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-semibold">
                  {erroForm}
                </div>
              )}

              {/* Identificação */}
              <div className="space-y-3">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Identificação do Fornecedor
                </h4>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Nome Fantasia / Comercial *
                  </label>
                  <input
                    type="text"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex.: Distribuidora Alfa Têxtil"
                    autoFocus
                    className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Razão Social (opcional)
                    </label>
                    <input
                      type="text"
                      value={razaoSocial}
                      onChange={(e) => setRazaoSocial(e.target.value)}
                      placeholder="Ex.: Alfa Têxtil Ltda"
                      className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      CNPJ ou CPF {editandoId ? '(deixe vazio p/ manter)' : '(opcional)'}
                    </label>
                    <input
                      type="text"
                      value={documento}
                      onChange={(e) => setDocumento(formatarCpfCnpjInput(e.target.value))}
                      placeholder="00.000.000/0001-00"
                      className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm font-mono focus:outline-none focus:border-[#0056B3]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Categoria de Fornecimento
                  </label>
                  <select
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                    className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0056B3]"
                  >
                    {CATEGORIAS_FORNECEDOR.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Contato */}
              <div className="space-y-3 pt-2 border-t border-[#EDF2F7]">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Contato e Localização
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Vendedor / Contato
                    </label>
                    <input
                      type="text"
                      value={contatoNome}
                      onChange={(e) => setContatoNome(e.target.value)}
                      placeholder="Ex.: Carlos (Representante)"
                      className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Telefone / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={telefone}
                      onChange={(e) => setTelefone(e.target.value)}
                      placeholder="(67) 99999-9999"
                      className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">E-mail</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="pedidos@fornecedor.com.br"
                      className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Cidade / Endereço
                    </label>
                    <input
                      type="text"
                      value={endereco}
                      onChange={(e) => setEndereco(e.target.value)}
                      placeholder="Ex.: Campo Grande - MS"
                      className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                    />
                  </div>
                </div>
              </div>

              {/* Condições Comerciais */}
              <div className="space-y-3 pt-2 border-t border-[#EDF2F7]">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Condições Comerciais
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Condição de Pagamento Padrão
                    </label>
                    <select
                      value={condicaoPagamento}
                      onChange={(e) => setCondicaoPagamento(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0056B3]"
                    >
                      {CONDICOES_PAGAMENTO.map((cp) => (
                        <option key={cp} value={cp}>
                          {cp}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E293B] mb-1">
                      Prazo de Entrega (dias)
                    </label>
                    <NumericInput
                      allowEmpty
                      integer
                      min={0}
                      max={365}
                      value={prazoEntregaDias}
                      onChangeOptional={setPrazoEntregaDias}
                      placeholder="Ex.: 5"
                      className="w-full px-3.5 py-2.5 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E293B] mb-1">
                    Observações (pedido mínimo, frete, dias de entrega)
                  </label>
                  <textarea
                    rows={2}
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    placeholder="Ex.: Pedido mínimo R$ 500, frete grátis acima de R$ 1.500..."
                    className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0056B3]"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center gap-3 border-t border-[#EDF2F7]">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="flex-1 py-2.5 px-4 min-h-[44px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="flex-1 py-2.5 px-4 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>{salvando ? 'Salvando...' : 'Salvar Fornecedor'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
