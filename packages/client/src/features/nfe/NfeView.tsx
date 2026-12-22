import React, { useEffect, useRef, useState } from 'react';
import {
  FileCode,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Package,
  ShoppingBag,
  Receipt,
  Clock,
} from 'lucide-react';
import { formatBRL } from '@althus/shared';
import { apiRequest, ApiError } from '../../lib/apiClient';
import { NumericInput } from '../../components/NumericInput';
import { TabId } from '../../components/Navigation';

export interface NfeViewProps {
  onImportacaoConcluida?: () => Promise<void> | void;
  onNavigate?: (tab: TabId) => void;
}

interface ResultadoNfeApi {
  sucesso: boolean;
  nfe: {
    chaveAcesso: string;
    numeroNfe: string;
    dataEmissao: string;
    razaoSocialEmitente: string;
    valorTotalNfe: number;
    itens: Array<{ descricao: string; quantidade: number; valorUnitarioCusto: number }>;
  };
  itensAtualizadosNoCatalogo: number;
  itensCadastradosNoCatalogo: number;
  itensIgnorados: number;
  contasAPagarGeradas: number;
  compraRegistrada: boolean;
  itensProcessados: Array<{
    descricao: string;
    quantidade: number;
    unidade: string;
    custoUnitario: number;
    precoVendaSugerido?: number;
    acao: 'ATUALIZADO' | 'CADASTRADO' | 'IGNORADO';
  }>;
}

interface NfeHistoricoItem {
  id: string;
  chaveAcesso: string;
  numeroNfe: string;
  razaoSocialEmitente: string;
  valorTotalNota: number;
  createdAt: string;
}

export const NfeView: React.FC<NfeViewProps> = ({ onImportacaoConcluida, onNavigate }) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoNfeApi | null>(null);
  const [historico, setHistorico] = useState<NfeHistoricoItem[]>([]);

  // Opções configuráveis pelo gestor antes do upload
  const [cadastrarNovos, setCadastrarNovos] = useState(true);
  const [margemSugerida, setMargemSugerida] = useState<number>(50);
  const [lancarContas, setLancarContas] = useState(true);

  const carregarHistorico = async () => {
    try {
      const lista = await apiRequest<NfeHistoricoItem[]>('/api/nfe/historico');
      setHistorico(Array.isArray(lista) ? lista : []);
    } catch {
      // Silencioso caso não haja notas ainda
    }
  };

  useEffect(() => {
    carregarHistorico();
  }, []);

  const enviarArquivoXml = async (arquivo: File) => {
    setErro(null);
    setResultado(null);

    if (!arquivo.name.toLowerCase().endsWith('.xml')) {
      setErro('Envie um arquivo de Nota Fiscal Eletrônica válido com extensão .xml.');
      return;
    }

    try {
      setEnviando(true);
      const formData = new FormData();
      formData.append('cadastrarNovosProdutos', String(cadastrarNovos));
      formData.append('margemLucroPadrao', String(margemSugerida));
      formData.append('lancarContasAPagar', String(lancarContas));
      formData.append('file', arquivo);

      const resp = await apiRequest<ResultadoNfeApi>('/api/nfe/importar', {
        method: 'POST',
        formData,
      });

      setResultado(resp);
      await carregarHistorico();
      if (onImportacaoConcluida) {
        await onImportacaoConcluida();
      }
    } catch (err: any) {
      setErro(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível processar o XML da NF-e. Verifique se o arquivo é uma nota fiscal válida.'
      );
    } finally {
      setEnviando(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void enviarArquivoXml(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setArrastando(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void enviarArquivoXml(file);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="althus-card p-6 space-y-5">
        <div className="flex items-start gap-3.5 border-b border-[#EDF2F7] pb-4">
          <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
            <FileCode className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <div>
            <h2 className="font-bold text-[#1E293B] text-lg">
              Entrada de Mercadorias por Nota Fiscal de Compra (XML NF-e)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Envie o arquivo <code className="font-mono">.xml</code> da nota fiscal do seu
              fornecedor. O ALTHUS dá entrada no estoque, atualiza o custo de compra, cadastra
              produtos novos (opcional), registra em Compras e agenda as parcelas nas Contas a Pagar.
            </p>
          </div>
        </div>

        {/* Opções de importação */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <div className="space-y-2.5">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#1E293B]">
              <input
                type="checkbox"
                checked={cadastrarNovos}
                onChange={(e) => setCadastrarNovos(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0056B3] rounded"
              />
              <span>
                <strong className="block">Cadastrar produtos novos automaticamente</strong>
                <span className="text-[#64748B]">
                  Itens da nota ainda não cadastrados entram automaticamente no catálogo e no PDV.
                </span>
              </span>
            </label>

            {cadastrarNovos && (
              <div className="pl-6 flex items-center gap-2.5">
                <label className="text-[11px] font-semibold text-[#475569]">
                  Acréscimo inicial sobre o custo (%):
                </label>
                <NumericInput
                  min={0}
                  max={1000}
                  value={margemSugerida}
                  onChange={setMargemSugerida}
                  className="w-24 px-2.5 py-1.5 border border-[#CBD5E1] bg-white rounded-lg text-xs font-bold text-[#1E293B] text-right focus:outline-none focus:border-[#0056B3]"
                />
                <span className="text-[11px] text-[#64748B]">(editável depois no Estoque)</span>
              </div>
            )}
          </div>

          <div>
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#1E293B]">
              <input
                type="checkbox"
                checked={lancarContas}
                onChange={(e) => setLancarContas(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0056B3] rounded"
              />
              <span>
                <strong className="block">Lançar duplicatas nas Contas a Pagar</strong>
                <span className="text-[#64748B]">
                  Cria automaticamente os lançamentos de mercadoria com os vencimentos da nota para
                  atualizar Fluxo de Caixa e DRE.
                </span>
              </span>
            </label>
          </div>
        </div>

        {/* Zona de Drag & Drop */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-2xl p-8 text-center transition ${
            arrastando
              ? 'border-[#0056B3] bg-[#EFF6FF]'
              : 'border-[#0056B3]/30 bg-[#F4F6F9] hover:bg-[#EFF6FF]/50'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xml,text/xml,application/xml"
            onChange={handleFileChange}
            className="hidden"
          />

          {enviando ? (
            <div className="py-4 space-y-2">
              <Loader2 className="w-9 h-9 text-[#0056B3] mx-auto animate-spin" />
              <p className="text-sm font-bold text-[#1E293B]">
                Lendo XML da NF-e e atualizando banco de dados...
              </p>
              <p className="text-xs text-[#64748B]">
                Verificando chave de acesso, produtos, custos e parcelas.
              </p>
            </div>
          ) : (
            <>
              <Upload className="w-10 h-10 text-[#0056B3] mx-auto mb-2.5" strokeWidth={1.8} />
              <p className="text-sm font-bold text-[#1E293B]">
                Arraste o arquivo XML da Nota Fiscal aqui ou clique abaixo
              </p>
              <p className="text-xs text-[#64748B] mt-1">
                Aceita arquivos de NF-e modelo 55 (.xml) — proteção automática contra notas duplicadas
              </p>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="mt-5 px-5 py-2.5 min-h-[44px] bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold rounded-xl shadow-sm transition"
              >
                Selecionar Arquivo XML da NF-e
              </button>
            </>
          )}
        </div>

        {erro && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{erro}</span>
          </div>
        )}

        {resultado && (
          <div className="p-5 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#065F46]">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <div>
                  <h3 className="font-bold text-sm">
                    NF-e nº {resultado.nfe.numeroNfe} importada com sucesso!
                  </h3>
                  <p className="text-xs text-[#047857]">
                    Fornecedor: <strong>{resultado.nfe.razaoSocialEmitente}</strong> · Total:{' '}
                    <strong>{formatBRL(resultado.nfe.valorTotalNfe)}</strong>
                  </p>
                </div>
              </div>

              {onNavigate && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('produtos')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#A7F3D0] text-[#065F46] text-xs font-semibold hover:bg-[#D1FAE5] transition"
                  >
                    <Package className="w-3.5 h-3.5" />
                    Ver Estoque
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('compras')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#A7F3D0] text-[#065F46] text-xs font-semibold hover:bg-[#D1FAE5] transition"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Ver Compras
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('despesas')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#A7F3D0] text-[#065F46] text-xs font-semibold hover:bg-[#D1FAE5] transition"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    Contas a Pagar
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="bg-white/90 rounded-xl p-3 border border-[#A7F3D0]/70">
                <span className="text-[#64748B] block">Atualizados no estoque</span>
                <strong className="text-base font-extrabold text-[#1E293B]">
                  {resultado.itensAtualizadosNoCatalogo}
                </strong>
              </div>
              <div className="bg-white/90 rounded-xl p-3 border border-[#A7F3D0]/70">
                <span className="text-[#64748B] block">Novos cadastrados</span>
                <strong className="text-base font-extrabold text-[#0056B3]">
                  {resultado.itensCadastradosNoCatalogo}
                </strong>
              </div>
              <div className="bg-white/90 rounded-xl p-3 border border-[#A7F3D0]/70">
                <span className="text-[#64748B] block">Contas a pagar geradas</span>
                <strong className="text-base font-extrabold text-[#1E293B]">
                  {resultado.contasAPagarGeradas}
                </strong>
              </div>
              <div className="bg-white/90 rounded-xl p-3 border border-[#A7F3D0]/70">
                <span className="text-[#64748B] block">Itens ignorados</span>
                <strong className="text-base font-extrabold text-[#64748B]">
                  {resultado.itensIgnorados}
                </strong>
              </div>
            </div>

            {resultado.itensProcessados.length > 0 && (
              <div className="bg-white rounded-xl border border-[#A7F3D0]/70 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                    <tr>
                      <th className="py-2.5 px-3">Produto na Nota</th>
                      <th className="py-2.5 px-3 text-right">Qtd</th>
                      <th className="py-2.5 px-3 text-right">Custo Unit.</th>
                      <th className="py-2.5 px-3 text-right">Preço Venda</th>
                      <th className="py-2.5 px-3 text-right">Situação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2F7]">
                    {resultado.itensProcessados.map((it, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-semibold text-[#1E293B]">{it.descricao}</td>
                        <td className="py-2 px-3 text-right tabular-nums text-[#475569]">
                          {it.quantidade} {it.unidade}
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums text-[#475569]">
                          {formatBRL(it.custoUnitario)}
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums font-semibold text-[#1E293B]">
                          {it.precoVendaSugerido !== undefined
                            ? formatBRL(it.precoVendaSugerido)
                            : '—'}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              it.acao === 'CADASTRADO'
                                ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                                : it.acao === 'ATUALIZADO'
                                  ? 'bg-[#D1FAE5] text-[#047857]'
                                  : 'bg-[#F1F5F9] text-[#64748B]'
                            }`}
                          >
                            {it.acao === 'CADASTRADO'
                              ? 'Novo no Estoque'
                              : it.acao === 'ATUALIZADO'
                                ? 'Estoque Somado'
                                : 'Ignorado'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Histórico de NF-e importadas */}
      {historico.length > 0 && (
        <div className="althus-card p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
            <Clock className="w-4 h-4 text-[#0056B3]" />
            <span>Notas Fiscais Importadas ({historico.length})</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                <tr>
                  <th className="py-2 pr-3">NF-e</th>
                  <th className="py-2 px-3">Fornecedor</th>
                  <th className="py-2 px-3 text-right">Valor Total</th>
                  <th className="py-2 pl-3 text-right">Importada em</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7]">
                {historico.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 pr-3 font-bold text-[#1E293B]">Nº {h.numeroNfe}</td>
                    <td className="py-2.5 px-3 text-[#475569]">{h.razaoSocialEmitente}</td>
                    <td className="py-2.5 px-3 text-right font-bold tabular-nums text-[#1E293B]">
                      {formatBRL(h.valorTotalNota)}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-[#64748B]">
                      {new Date(h.createdAt).toLocaleString('pt-BR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
