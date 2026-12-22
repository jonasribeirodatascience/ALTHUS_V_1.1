import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Package,
  ShoppingCart,
  Receipt,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { formatBRL } from '@althus/shared';
import { apiRequest, ApiError } from '../../lib/apiClient';
import { TabId } from '../../components/Navigation';

export interface ImportacaoViewProps {
  onImportacaoConcluida?: () => Promise<void> | void;
  onNavigate?: (tab: TabId) => void;
}

type TipoImportacao = 'PRODUTOS' | 'VENDAS' | 'DESPESAS';

interface ColunaDetectada {
  indice: number;
  nome: string;
  exemploValor: string;
}

interface PreviaArquivoResp {
  nomeArquivo: string;
  totalLinhas: number;
  colunas: ColunaDetectada[];
  linhasExemplo: Record<string, string>[];
  sugestaoMapeamento?: Record<string, string>;
}

interface LinhaRejeitadaResp {
  linhaOriginal: number;
  conteudoLinha: Record<string, string>;
  motivo: string;
}

interface ResultadoImportacaoResp {
  sucesso: boolean;
  importadas: number;
  cadastrados?: number;
  atualizados?: number;
  vinculadasCatalogo?: number;
  rejeitadas: number;
  valorTotal?: number;
  linhasRejeitadas: LinhaRejeitadaResp[];
}

interface CampoMapeamentoDef {
  chave: string;
  rotulo: string;
  obrigatorio: boolean;
  exemplo: string;
  dica: string;
}

const DEFINICOES_TIPO: Record<
  TipoImportacao,
  {
    titulo: string;
    subtitulo: string;
    endpoint: string;
    arquivoModelo: string;
    cabecalhosModelo: string[];
    linhasExemploModelo: string[][];
    alimentaModulos: string;
    destinoTab: TabId;
    destinoLabel: string;
    campos: CampoMapeamentoDef[];
  }
> = {
  PRODUTOS: {
    titulo: 'Produtos e Estoque',
    subtitulo:
      'Importe seu catálogo completo com custos, preços de venda, códigos de barras e quantidades em estoque.',
    endpoint: '/api/importacao/produtos',
    arquivoModelo: 'modelo_althus_produtos.csv',
    cabecalhosModelo: [
      'nome',
      'categoria',
      'codigo_barras',
      'unidade',
      'custo_unitario',
      'preco_venda',
      'estoque_atual',
      'estoque_minimo',
    ],
    linhasExemploModelo: [
      ['Camiseta Algodão Básica M', 'Vestuário', '7891000000012', 'un', '28,50', '69,90', '40', '8'],
      ['Calça Jeans Tradicional 40', 'Vestuário', '7891000000029', 'un', '65,00', '149,90', '18', '5'],
    ],
    alimentaModulos: 'Alimenta Estoque, Margem de Contribuição por Produto, PDV e Valor do Inventário.',
    destinoTab: 'produtos',
    destinoLabel: 'Ver Produtos e Estoque',
    campos: [
      {
        chave: 'colunaNome',
        rotulo: 'Nome do Produto',
        obrigatorio: true,
        exemplo: 'Camiseta Algodão Básica M',
        dica: 'Nome identificador do item na loja e no PDV.',
      },
      {
        chave: 'colunaPrecoVenda',
        rotulo: 'Preço de Venda (R$)',
        obrigatorio: true,
        exemplo: '69,90',
        dica: 'Aceita R$ 69,90 ou 69.90 (deve ser maior que zero).',
      },
      {
        chave: 'colunaCustoUnitario',
        rotulo: 'Custo Unitário (R$)',
        obrigatorio: false,
        exemplo: '28,50',
        dica: 'Usado para calcular Margem de Contribuição e Lucro Real.',
      },
      {
        chave: 'colunaCategoria',
        rotulo: 'Categoria',
        obrigatorio: false,
        exemplo: 'Vestuário',
        dica: 'Se vazio, será classificado como "Geral".',
      },
      {
        chave: 'colunaEstoqueAtual',
        rotulo: 'Estoque Atual',
        obrigatorio: false,
        exemplo: '40',
        dica: 'Quantidade disponível no momento.',
      },
      {
        chave: 'colunaEstoqueMinimo',
        rotulo: 'Estoque Mínimo',
        obrigatorio: false,
        exemplo: '8',
        dica: 'Alerta de reposição (padrão: 5).',
      },
      {
        chave: 'colunaUnidade',
        rotulo: 'Unidade (un / kg)',
        obrigatorio: false,
        exemplo: 'un',
        dica: 'Use "un" para unidade ou "kg" para venda por peso.',
      },
      {
        chave: 'colunaCodigoBarras',
        rotulo: 'Código de Barras / SKU',
        obrigatorio: false,
        exemplo: '7891000000012',
        dica: 'Ajuda a reconhecer e atualizar o mesmo produto em importações futuras.',
      },
    ],
  },
  VENDAS: {
    titulo: 'Histórico de Vendas',
    subtitulo:
      'Traga vendas de planilhas ou de outro PDV. Se o produto existir no catálogo, o ALTHUS calcula o CMV e dá baixa no estoque automaticamente.',
    endpoint: '/api/importacao/vendas',
    arquivoModelo: 'modelo_althus_vendas.csv',
    cabecalhosModelo: [
      'data_venda',
      'produto',
      'codigo_barras',
      'quantidade',
      'valor_unitario',
      'valor_total',
      'desconto',
      'forma_pagamento',
      'situacao',
    ],
    linhasExemploModelo: [
      ['15/12/2026', 'Camiseta Algodão Básica M', '7891000000012', '2', '69,90', '139,80', '0,00', 'PIX', 'CONFIRMADA'],
      ['16/12/2026', 'Calça Jeans Tradicional 40', '7891000000029', '1', '149,90', '139,90', '10,00', 'CREDITO', 'CONFIRMADA'],
    ],
    alimentaModulos: 'Alimenta Painel Geral, Faturamento, Lucro, Ponto de Equilíbrio, DRE e Estoque.',
    destinoTab: 'dashboard',
    destinoLabel: 'Ver Painel Geral',
    campos: [
      {
        chave: 'colunaDataHora',
        rotulo: 'Data da Venda',
        obrigatorio: true,
        exemplo: '15/12/2026',
        dica: 'Aceita DD/MM/AAAA, AAAA-MM-DD ou data do Excel.',
      },
      {
        chave: 'colunaValorTotal',
        rotulo: 'Valor Total Líquido (R$)',
        obrigatorio: true,
        exemplo: '139,80',
        dica: 'Valor final recebido na venda (se vazio e houver unitário × qtd, calcula automático).',
      },
      {
        chave: 'colunaItem',
        rotulo: 'Nome do Produto',
        obrigatorio: false,
        exemplo: 'Camiseta Algodão Básica M',
        dica: 'Vincula com o catálogo para calcular custo (CMV) e baixar estoque.',
      },
      {
        chave: 'colunaQuantidade',
        rotulo: 'Quantidade',
        obrigatorio: false,
        exemplo: '2',
        dica: 'Padrão 1 se não informado.',
      },
      {
        chave: 'colunaValorUnitario',
        rotulo: 'Valor Unitário (R$)',
        obrigatorio: false,
        exemplo: '69,90',
        dica: 'Calculado automaticamente se ausente.',
      },
      {
        chave: 'colunaDesconto',
        rotulo: 'Desconto (R$)',
        obrigatorio: false,
        exemplo: '10,00',
        dica: 'Opcional (padrão 0,00).',
      },
      {
        chave: 'colunaFormaPagamento',
        rotulo: 'Forma de Pagamento',
        obrigatorio: false,
        exemplo: 'PIX / DINHEIRO / DEBITO / CREDITO / A_PRAZO',
        dica: 'Reconhece automaticamente variações como "Cartão Crédito", "Espécie", "Fiado".',
      },
      {
        chave: 'colunaCodigoBarras',
        rotulo: 'Código de Barras / SKU',
        obrigatorio: false,
        exemplo: '7891000000012',
        dica: 'Melhora a vinculação automática ao catálogo.',
      },
      {
        chave: 'colunaSituacao',
        rotulo: 'Situação (Confirmada / Cancelada)',
        obrigatorio: false,
        exemplo: 'CONFIRMADA',
        dica: 'Linhas marcadas como "Cancelada" ou "Estornada" são ignoradas automaticamente.',
      },
    ],
  },
  DESPESAS: {
    titulo: 'Despesas e Contas a Pagar',
    subtitulo:
      'Importe despesas fixas (aluguel, folha, luz) e variáveis (fornecedores, taxas, fretes) para atualizar Ponto de Equilíbrio e DRE.',
    endpoint: '/api/importacao/despesas',
    arquivoModelo: 'modelo_althus_despesas.csv',
    cabecalhosModelo: [
      'descricao',
      'tipo',
      'categoria',
      'valor',
      'data_competencia',
      'data_vencimento',
      'status',
      'data_pagamento',
    ],
    linhasExemploModelo: [
      ['Aluguel da Loja', 'FIXA', 'ALUGUEL', '2.200,00', '01/12/2026', '10/12/2026', 'PAGA', '09/12/2026'],
      ['Conta de Energia Elétrica', 'FIXA', 'ENERGIA_AGUA', '430,50', '01/12/2026', '20/12/2026', 'PENDENTE', ''],
    ],
    alimentaModulos: 'Alimenta Contas a Pagar, Gráfico de Evolução 12 Meses, DRE e Ponto de Equilíbrio.',
    destinoTab: 'despesas',
    destinoLabel: 'Ver Contas a Pagar',
    campos: [
      {
        chave: 'colunaDescricao',
        rotulo: 'Descrição da Despesa',
        obrigatorio: true,
        exemplo: 'Aluguel da Loja',
        dica: 'Nome da conta ou fornecedor.',
      },
      {
        chave: 'colunaValor',
        rotulo: 'Valor (R$)',
        obrigatorio: true,
        exemplo: '2.200,00',
        dica: 'Aceita R$ 2.200,00 ou -2.200,00 (normalizado automaticamente).',
      },
      {
        chave: 'colunaDataVencimento',
        rotulo: 'Data de Vencimento',
        obrigatorio: true,
        exemplo: '10/12/2026',
        dica: 'Aceita DD/MM/AAAA, AAAA-MM-DD ou data do Excel.',
      },
      {
        chave: 'colunaDataCompetencia',
        rotulo: 'Mês / Data de Competência',
        obrigatorio: false,
        exemplo: '01/12/2026 ou 12/2026',
        dica: 'Se ausente, usa a mesma data do vencimento.',
      },
      {
        chave: 'colunaTipo',
        rotulo: 'Tipo (FIXA ou VARIAVEL)',
        obrigatorio: false,
        exemplo: 'FIXA',
        dica: 'Se ausente, é deduzido automaticamente pela categoria.',
      },
      {
        chave: 'colunaCategoria',
        rotulo: 'Categoria',
        obrigatorio: false,
        exemplo: 'ALUGUEL / PESSOAL / ENERGIA_AGUA / MERCADORIA / FRETE',
        dica: 'Reconhece nomes comuns em português ("Luz", "Salário", "Fornecedor", "DAS").',
      },
      {
        chave: 'colunaStatus',
        rotulo: 'Status (PENDENTE ou PAGA)',
        obrigatorio: false,
        exemplo: 'PAGA',
        dica: 'Aceita "Pago", "Quitado", "Sim" ou "Em aberto".',
      },
      {
        chave: 'colunaDataPagamento',
        rotulo: 'Data de Pagamento',
        obrigatorio: false,
        exemplo: '09/12/2026',
        dica: 'Opcional; se preenchida, marca a conta como PAGA.',
      },
    ],
  },
};

export const ImportacaoView: React.FC<ImportacaoViewProps> = ({
  onImportacaoConcluida,
  onNavigate,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [tipoAtivo, setTipoAtivo] = useState<TipoImportacao>('PRODUTOS');
  const [mostrarGuia, setMostrarGuia] = useState(false);

  const [arquivoSelecionado, setArquivoSelecionado] = useState<File | null>(null);
  const [previa, setPrevia] = useState<PreviaArquivoResp | null>(null);
  const [mapeamento, setMapeamento] = useState<Record<string, string>>({});
  const [arrastando, setArrastando] = useState(false);

  // Opções adicionais por domínio
  const [atualizarExistentes, setAtualizarExistentes] = useState(true);
  const [baixarEstoque, setBaixarEstoque] = useState(true);

  const [inspecionando, setInspecionando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacaoResp | null>(null);

  const defAtual = DEFINICOES_TIPO[tipoAtivo];

  const resetarFluxo = () => {
    setArquivoSelecionado(null);
    setPrevia(null);
    setMapeamento({});
    setErro(null);
    setResultado(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const trocarTipo = (novoTipo: TipoImportacao) => {
    setTipoAtivo(novoTipo);
    resetarFluxo();
  };

  const baixarModeloCsv = (tipo: TipoImportacao) => {
    const def = DEFINICOES_TIPO[tipo];
    const linhas = [
      def.cabecalhosModelo.join(';'),
      ...def.linhasExemploModelo.map((row) => row.join(';')),
    ];
    // BOM UTF-8 (\uFEFF) garante acentuação perfeita e separação automática de colunas no Excel pt-BR
    const blob = new Blob(['\uFEFF' + linhas.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', def.arquivoModelo);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const inspecionarArquivoSelecionado = async (file: File) => {
    setErro(null);
    setResultado(null);

    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
      setErro('Formato não suportado. Envie uma planilha .csv, .xlsx ou .xls.');
      return;
    }

    try {
      setInspecionando(true);
      setArquivoSelecionado(file);
      const formData = new FormData();
      formData.append('tipo', tipoAtivo);
      formData.append('file', file);

      const resp = await apiRequest<PreviaArquivoResp>('/api/importacao/inspecionar', {
        method: 'POST',
        formData,
      });

      setPrevia(resp);
      setMapeamento(resp.sugestaoMapeamento || {});
    } catch (err: any) {
      setArquivoSelecionado(null);
      setPrevia(null);
      setErro(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível ler as colunas da planilha enviada.'
      );
    } finally {
      setInspecionando(false);
    }
  };

  const camposObrigatoriosPendentes = defAtual.campos
    .filter((c) => c.obrigatorio && !mapeamento[c.chave])
    .map((c) => c.rotulo);

  const confirmarImportacao = async () => {
    if (!arquivoSelecionado) return;
    if (camposObrigatoriosPendentes.length > 0) {
      setErro(
        `Selecione a coluna correspondente para os campos obrigatórios: ${camposObrigatoriosPendentes.join(', ')}.`
      );
      return;
    }

    setErro(null);
    try {
      setImportando(true);
      const formData = new FormData();
      formData.append('mapeamento', JSON.stringify(mapeamento));
      if (tipoAtivo === 'PRODUTOS') {
        formData.append('atualizarExistentes', String(atualizarExistentes));
      } else if (tipoAtivo === 'VENDAS') {
        formData.append('baixarEstoque', String(baixarEstoque));
      }
      formData.append('file', arquivoSelecionado);

      const resp = await apiRequest<ResultadoImportacaoResp>(defAtual.endpoint, {
        method: 'POST',
        formData,
      });

      setResultado(resp);
      if (onImportacaoConcluida) {
        await onImportacaoConcluida();
      }
    } catch (err: any) {
      setErro(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível concluir a importação da planilha.'
      );
    } finally {
      setImportando(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Cabeçalho e Seletor de Domínio */}
      <div className="althus-card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDF2F7] pb-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" strokeWidth={1.8} />
            </div>
            <div>
              <h2 className="font-bold text-[#1E293B] text-lg">
                Central de Importação Inteligente de Planilhas
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Baixe os modelos padronizados do ALTHUS para preencher seus dados ou envie
                planilhas exportadas de outros sistemas (.csv, .xlsx, .xls) — o sistema reconhece as
                colunas automaticamente e alimenta todos os indicadores.
              </p>
            </div>
          </div>
        </div>

        {/* Abas dos 3 tipos de planilha */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              { id: 'PRODUTOS', label: '1. Produtos e Estoque', icon: Package },
              { id: 'VENDAS', label: '2. Histórico de Vendas', icon: ShoppingCart },
              { id: 'DESPESAS', label: '3. Despesas / Contas', icon: Receipt },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const ativo = tipoAtivo === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => trocarTipo(id)}
                className={`p-3.5 rounded-xl border text-left transition flex items-center gap-3 ${
                  ativo
                    ? 'border-[#0056B3] bg-[#EFF6FF] text-[#0056B3] shadow-sm'
                    : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#475569]'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    ativo ? 'bg-[#0056B3] text-white' : 'bg-[#F1F5F9] text-[#64748B]'
                  }`}
                >
                  <Icon className="w-4 h-4" strokeWidth={1.9} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold leading-snug">{label}</div>
                  <div className="text-[11px] text-[#64748B] truncate">
                    {id === 'PRODUTOS'
                      ? 'Catálogo, custos e saldos'
                      : id === 'VENDAS'
                        ? 'Faturamento, CMV e baixa'
                        : 'Fixas, variáveis e DRE'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Banner do Modelo Padronizado ALTHUS */}
        <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1E293B]">
                <Sparkles className="w-4 h-4 text-[#0056B3]" />
                <span>Modelo Padronizado ALTHUS — {defAtual.titulo}</span>
              </div>
              <p className="text-xs text-[#64748B]">{defAtual.subtitulo}</p>
              <p className="text-[11px] font-semibold text-[#0056B3]">{defAtual.alimentaModulos}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => baixarModeloCsv(tipoAtivo)}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] bg-[#0056B3] hover:bg-[#004494] text-white rounded-xl text-xs font-bold transition shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Baixar Modelo (.csv para Excel)</span>
              </button>
              <button
                type="button"
                onClick={() => setMostrarGuia((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[42px] bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] rounded-xl text-xs font-semibold transition"
              >
                <span>Guia de Colunas</span>
                {mostrarGuia ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {mostrarGuia && (
            <div className="pt-3 border-t border-[#E2E8F0] overflow-x-auto">
              <p className="text-[11px] text-[#64748B] mb-2">
                Dica: o arquivo <strong>{defAtual.arquivoModelo}</strong> já vem com 2 linhas de
                exemplo. Apague as linhas de exemplo, cole seus registros e salve em{' '}
                <strong>.csv</strong> ou <strong>.xlsx</strong>. Se preferir, envie diretamente sua
                planilha atual sem renomear as colunas — na etapa abaixo você faz o vínculo em
                segundos.
              </p>
              <table className="w-full text-left text-xs bg-white rounded-lg border border-[#E2E8F0]">
                <thead className="border-b border-[#E2E8F0] text-[#64748B] bg-[#F8FAFC]">
                  <tr>
                    <th className="py-2 px-3">Coluna no Modelo</th>
                    <th className="py-2 px-3">Obrigatória?</th>
                    <th className="py-2 px-3">Exemplo</th>
                    <th className="py-2 px-3">Como preencher</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F7]">
                  {defAtual.campos.map((c) => (
                    <tr key={c.chave}>
                      <td className="py-2 px-3 font-bold text-[#1E293B]">{c.rotulo}</td>
                      <td className="py-2 px-3">
                        {c.obrigatorio ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DBEAFE] text-[#1D4ED8]">
                            Obrigatória
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F1F5F9] text-[#64748B]">
                            Opcional
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-[#475569]">{c.exemplo}</td>
                      <td className="py-2 px-3 text-[#64748B]">{c.dica}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ETAPA 1: Upload / Dropzone */}
        {!previa && !resultado && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setArrastando(true);
            }}
            onDragLeave={() => setArrastando(false)}
            onDrop={(e) => {
              e.preventDefault();
              setArrastando(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void inspecionarArquivoSelecionado(file);
            }}
            className={`border-2 border-dashed rounded-2xl p-8 text-center transition ${
              arrastando
                ? 'border-[#0056B3] bg-[#EFF6FF]'
                : 'border-[#0056B3]/30 bg-[#F4F6F9] hover:bg-[#EFF6FF]/50'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void inspecionarArquivoSelecionado(f);
              }}
              className="hidden"
            />

            {inspecionando ? (
              <div className="py-4 space-y-2">
                <Loader2 className="w-9 h-9 text-[#0056B3] mx-auto animate-spin" />
                <p className="text-sm font-bold text-[#1E293B]">
                  Analisando colunas e detectando formato da planilha...
                </p>
              </div>
            ) : (
              <>
                <Upload className="w-10 h-10 text-[#0056B3] mx-auto mb-2.5" strokeWidth={1.8} />
                <p className="text-sm font-bold text-[#1E293B]">
                  Arraste sua planilha de {defAtual.titulo} aqui ou clique para selecionar
                </p>
                <p className="text-xs text-[#64748B] mt-1">
                  Aceita <strong>.csv</strong> (padrão Excel Brasil), <strong>.xlsx</strong> e{' '}
                  <strong>.xls</strong> — tanto no modelo ALTHUS quanto de outros sistemas
                </p>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="mt-5 px-5 py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold rounded-xl shadow-sm transition"
                >
                  Selecionar Planilha (.csv / .xlsx)
                </button>
              </>
            )}
          </div>
        )}

        {erro && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{erro}</span>
          </div>
        )}

        {/* ETAPA 2: Conferência de Mapeamento de Colunas + Prévia */}
        {previa && !resultado && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#EFF6FF] border border-[#0056B3]/20">
              <div className="text-xs text-[#1E293B]">
                Arquivo carregado: <strong>{previa.nomeArquivo}</strong> ·{' '}
                <strong>{previa.totalLinhas}</strong> registro(s) encontrado(s) ·{' '}
                <strong>{previa.colunas.length}</strong> coluna(s) detectada(s).
              </div>
              <button
                type="button"
                onClick={resetarFluxo}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0056B3] hover:underline"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Trocar arquivo
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#1E293B]">
                  Etapa 2 — Confira o mapeamento das colunas
                </h3>
                <p className="text-xs text-[#64748B]">
                  O ALTHUS identificou automaticamente as colunas compatíveis. Se a sua planilha veio
                  de outro sistema, basta ajustar nos seletores abaixo.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {defAtual.campos.map((campo) => {
                  const selecionado = mapeamento[campo.chave] || '';
                  const faltando = campo.obrigatorio && !selecionado;
                  return (
                    <div
                      key={campo.chave}
                      className={`p-3 rounded-xl border ${
                        faltando
                          ? 'border-[#FCA5A5] bg-[#FEF2F2]/60'
                          : selecionado
                            ? 'border-[#A7F3D0] bg-[#ECFDF5]/40'
                            : 'border-[#E2E8F0] bg-white'
                      }`}
                    >
                      <label className="text-xs font-bold text-[#1E293B] flex items-center justify-between gap-1 mb-1.5">
                        <span>{campo.rotulo}</span>
                        {campo.obrigatorio ? (
                          <span className="text-[10px] font-bold text-[#DC2626]">*Obrigatório</span>
                        ) : (
                          <span className="text-[10px] font-medium text-[#64748B]">Opcional</span>
                        )}
                      </label>
                      <select
                        value={selecionado}
                        onChange={(e) =>
                          setMapeamento((prev) => ({
                            ...prev,
                            [campo.chave]: e.target.value,
                          }))
                        }
                        className="w-full px-2.5 py-2 border border-[#CBD5E1] bg-white rounded-lg text-xs text-[#1E293B] font-medium focus:outline-none focus:border-[#0056B3]"
                      >
                        <option value="">— Não importar / ignorar —</option>
                        {previa.colunas.map((col) => (
                          <option key={col.nome} value={col.nome}>
                            {col.nome} {col.exemploValor ? `(ex: ${col.exemploValor.slice(0, 24)})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Opção contextual por tipo */}
            {tipoAtivo === 'PRODUTOS' && (
              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer text-xs text-[#1E293B]">
                <input
                  type="checkbox"
                  checked={atualizarExistentes}
                  onChange={(e) => setAtualizarExistentes(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#0056B3]"
                />
                <span>
                  <strong className="block">
                    Atualizar produtos já cadastrados (mesmo código de barras ou nome)
                  </strong>
                  <span className="text-[#64748B]">
                    Mantém o cadastro sem duplicar e atualiza custo, preço de venda e saldo em estoque.
                  </span>
                </span>
              </label>
            )}

            {tipoAtivo === 'VENDAS' && (
              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer text-xs text-[#1E293B]">
                <input
                  type="checkbox"
                  checked={baixarEstoque}
                  onChange={(e) => setBaixarEstoque(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#0056B3]"
                />
                <span>
                  <strong className="block">
                    Dar baixa no estoque para produtos encontrados no catálogo
                  </strong>
                  <span className="text-[#64748B]">
                    Desmarque esta opção se estiver importando histórico antigo cujo estoque atual já
                    foi contado fisicamente.
                  </span>
                </span>
              </label>
            )}

            {/* Prévia das 5 primeiras linhas */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#475569] uppercase tracking-wide">
                Prévia das primeiras {previa.linhasExemplo.length} linhas do arquivo
              </h4>
              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                    <tr>
                      {previa.colunas.map((col) => (
                        <th key={col.nome} className="py-2 px-3 whitespace-nowrap font-semibold">
                          {col.nome}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2F7] bg-white">
                    {previa.linhasExemplo.map((linha, idx) => (
                      <tr key={idx}>
                        {previa.colunas.map((col) => (
                          <td
                            key={col.nome}
                            className="py-2 px-3 text-[#334155] whitespace-nowrap max-w-[200px] truncate"
                          >
                            {linha[col.nome] || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={resetarFluxo}
                className="px-4 py-2.5 min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-semibold text-[#475569] transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={importando}
                onClick={confirmarImportacao}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] disabled:opacity-60 text-white text-xs font-bold transition shadow-sm"
              >
                {importando ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Importando {previa.totalLinhas} registro(s)...</span>
                  </>
                ) : (
                  <>
                    <span>Importar e Alimentar Sistema</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* ETAPA 3: Resultado Consolidado */}
        {resultado && (
          <div className="p-5 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#065F46]">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <div>
                  <h3 className="font-bold text-sm">
                    Importação de {defAtual.titulo} concluída com sucesso!
                  </h3>
                  <p className="text-xs text-[#047857]">
                    Os dados foram gravados no banco de dados e todos os indicadores do sistema
                    foram atualizados automaticamente.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate(defAtual.destinoTab)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold transition"
                  >
                    <span>{defAtual.destinoLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetarFluxo}
                  className="px-3.5 py-2 rounded-xl bg-white border border-[#A7F3D0] text-[#065F46] text-xs font-bold hover:bg-[#D1FAE5] transition"
                >
                  Importar outra planilha
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="bg-white/90 rounded-xl p-3 border border-[#A7F3D0]/70">
                <span className="text-[#64748B] block">Registros importados</span>
                <strong className="text-base font-extrabold text-[#059669]">
                  {resultado.importadas}
                </strong>
              </div>
              {resultado.cadastrados !== undefined && (
                <div className="bg-white/90 rounded-xl p-3 border border-[#A7F3D0]/70">
                  <span className="text-[#64748B] block">Novos / Atualizados</span>
                  <strong className="text-base font-extrabold text-[#0056B3]">
                    {resultado.cadastrados} / {resultado.atualizados ?? 0}
                  </strong>
                </div>
              )}
              {resultado.vinculadasCatalogo !== undefined && (
                <div className="bg-white/90 rounded-xl p-3 border border-[#A7F3D0]/70">
                  <span className="text-[#64748B] block">Vinculadas ao catálogo</span>
                  <strong className="text-base font-extrabold text-[#0056B3]">
                    {resultado.vinculadasCatalogo}
                  </strong>
                </div>
              )}
              {resultado.valorTotal !== undefined && (
                <div className="bg-white/90 rounded-xl p-3 border border-[#A7F3D0]/70">
                  <span className="text-[#64748B] block">
                    {tipoAtivo === 'PRODUTOS'
                      ? 'Valor em estoque (custo)'
                      : tipoAtivo === 'VENDAS'
                        ? 'Faturamento importado'
                        : 'Total em despesas'}
                  </span>
                  <strong className="text-base font-extrabold text-[#1E293B] tabular-nums">
                    {formatBRL(resultado.valorTotal)}
                  </strong>
                </div>
              )}
              <div className="bg-white/90 rounded-xl p-3 border border-[#A7F3D0]/70">
                <span className="text-[#64748B] block">Linhas rejeitadas</span>
                <strong
                  className={`text-base font-extrabold ${
                    resultado.rejeitadas > 0 ? 'text-[#D97706]' : 'text-[#64748B]'
                  }`}
                >
                  {resultado.rejeitadas}
                </strong>
              </div>
            </div>

            {resultado.linhasRejeitadas.length > 0 && (
              <div className="bg-white rounded-xl border border-[#FDE68A] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#92400E]">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Atenção: {resultado.linhasRejeitadas.length} linha(s) não foram importadas por
                    inconsistência de dados
                  </span>
                </div>
                <div className="max-h-48 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                      <tr>
                        <th className="py-1.5 pr-3">Linha</th>
                        <th className="py-1.5 px-3">Motivo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF2F7]">
                      {resultado.linhasRejeitadas.map((rej, idx) => (
                        <tr key={idx}>
                          <td className="py-1.5 pr-3 font-bold text-[#1E293B]">
                            #{rej.linhaOriginal}
                          </td>
                          <td className="py-1.5 px-3 text-[#B45309]">{rej.motivo}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
