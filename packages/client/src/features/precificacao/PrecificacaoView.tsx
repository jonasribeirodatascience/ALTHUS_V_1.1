import React from 'react';
import { NumericInput } from '../../components/NumericInput';
import { Calculator } from 'lucide-react';
import { ParametrosPrecificacao, formatBRL, formatPercent } from '@althus/shared';
import { IndicatorExplainer } from '../../components/IndicatorExplainer';

export interface PrecificacaoViewProps {
  calcParams: ParametrosPrecificacao;
  setCalcParams: React.Dispatch<React.SetStateAction<ParametrosPrecificacao>>;
  resultadoPrecificacao: { data: any; erro: string | null };
}

export const PrecificacaoView: React.FC<PrecificacaoViewProps> = ({
  calcParams,
  setCalcParams,
  resultadoPrecificacao,
}) => {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="althus-card p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-[#EDF2F7] pb-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
              <Calculator className="w-5 h-5" strokeWidth={1.8} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-lg font-bold text-[#1E293B]">
                  Simulador de Formação de Preço de Venda
                </h2>
                <IndicatorExplainer
                  titulo="Cálculo do Preço Sugerido"
                  significado="Descobre o preço ideal pelo qual você deve vender o produto para pagar o custo do fornecedor, os impostos/taxas de maquininha, a parcela dos gastos fixos da loja e ainda garantir o lucro desejado."
                  comoCalculado="Preço Sugerido = Custo de Compra ÷ [1 − ((Impostos e Taxas % + Custos Fixos % + Margem de Lucro Desejada %) ÷ 100)], ajustado para terminar em ,90."
                />
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                Simule preços com segurança para garantir que todas as despesas e sua margem de
                lucro estejam cobertas em cada venda.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-[#1E293B] block mb-1.5">
              Custo de Compra do Produto (R$)
            </label>
            <NumericInput
              min={0}
              placeholder="0,00"
              value={calcParams.custoUnitario}
              onChange={(val) =>
                setCalcParams((prev) => ({
                  ...prev,
                  custoUnitario: val,
                }))
              }
              className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm font-semibold text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1E293B] block mb-1.5">
              Impostos, Taxas de Cartão e Comissões (%)
            </label>
            <NumericInput
              min={0}
              placeholder="0"
              value={calcParams.despesasVariaveisPercentual}
              onChange={(val) =>
                setCalcParams((prev) => ({
                  ...prev,
                  despesasVariaveisPercentual: val,
                }))
              }
              className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm font-semibold text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1E293B] block mb-1.5">
              Participação nos Custos Fixos da Loja (%)
            </label>
            <NumericInput
              min={0}
              placeholder="0"
              value={calcParams.despesasFixasPercentual}
              onChange={(val) =>
                setCalcParams((prev) => ({
                  ...prev,
                  despesasFixasPercentual: val,
                }))
              }
              className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm font-semibold text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1E293B] block mb-1.5">
              Margem de Lucro Líquido Desejada (%)
            </label>
            <NumericInput
              min={0}
              placeholder="0"
              value={calcParams.margemLucroDesejadaPercentual}
              onChange={(val) =>
                setCalcParams((prev) => ({
                  ...prev,
                  margemLucroDesejadaPercentual: val,
                }))
              }
              className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg text-sm font-semibold text-[#1E293B] focus:outline-none focus:border-[#0056B3]"
            />
          </div>
        </div>

        {/* Painel de Resultado e Explicação Aberta */}
        <div className="p-5 bg-[#F4F6F9] rounded-2xl border border-[#E2E8F0] space-y-4">
          {resultadoPrecificacao.erro && (
            <div className="p-3 bg-[#FEE2E2] text-[#B91C1C] text-xs rounded-xl font-semibold">
              {resultadoPrecificacao.erro}
            </div>
          )}

          {!resultadoPrecificacao.erro && !resultadoPrecificacao.data && (
            <p className="text-xs text-[#64748B] text-center py-3">
              Informe o <strong>Custo de Compra do Produto (R$)</strong> e seus percentuais acima
              para calcular o preço de venda sugerido.
            </p>
          )}

          {resultadoPrecificacao.data && (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-[#1E293B]">
                      Preço de Venda Sugerido (Comercial ,90)
                    </span>
                    <IndicatorExplainer
                      titulo="Preço Sugerido vs Preço Mínimo de Equilíbrio"
                      significado="O Preço Sugerido entrega exatamente a margem de lucro desejada. Já o Preço Mínimo de Equilíbrio é o menor valor pelo qual o produto pode ser vendido em uma promoção sem dar prejuízo à loja."
                      comoCalculado={`Custo (${formatBRL(calcParams.custoUnitario)}) ÷ Fator Divisor (${resultadoPrecificacao.data.markupDivisor}).`}
                    />
                  </div>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Desconto máximo permitido sem prejuízo:{' '}
                    <strong className="text-[#047857]">
                      {formatPercent(resultadoPrecificacao.data.descontoMaximoSemPrejuizoPercentual)}
                    </strong>
                  </p>
                </div>
                <span className="text-3xl font-extrabold text-[#047857]">
                  {formatBRL(resultadoPrecificacao.data.precoSugeridoFinal)}
                </span>
              </div>

              {/* Composição detalhada em reais */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-white p-3 rounded-xl border border-[#E2E8F0]">
                  <span className="text-[#64748B] block">Custo da Mercadoria</span>
                  <strong className="text-sm font-bold text-[#1E293B] mt-0.5 block">
                    {formatBRL(resultadoPrecificacao.data.conferencia.custoMercadoria)}
                  </strong>
                </div>
                <div className="bg-white p-3 rounded-xl border border-[#E2E8F0]">
                  <span className="text-[#64748B] block">Impostos e Taxas</span>
                  <strong className="text-sm font-bold text-[#1E293B] mt-0.5 block">
                    {formatBRL(resultadoPrecificacao.data.conferencia.parcelaVariaveis)}
                  </strong>
                </div>
                <div className="bg-white p-3 rounded-xl border border-[#E2E8F0]">
                  <span className="text-[#64748B] block">Custos Fixos</span>
                  <strong className="text-sm font-bold text-[#1E293B] mt-0.5 block">
                    {formatBRL(resultadoPrecificacao.data.conferencia.parcelaFixas)}
                  </strong>
                </div>
                <div className="bg-[#D1FAE5]/60 p-3 rounded-xl border border-[#10B981]/30">
                  <span className="text-[#047857] font-medium block">Lucro por Unidade</span>
                  <strong className="text-sm font-extrabold text-[#047857] mt-0.5 block">
                    {formatBRL(resultadoPrecificacao.data.conferencia.parcelaLucro)}
                  </strong>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
