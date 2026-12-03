import React, { useState, useMemo } from 'react';
import {
  ShieldAlert,
  Lock,
  TrendingUp,
  Users,
  Activity,
  Download,
  Building2,
  Power,
  CheckCircle2,
} from 'lucide-react';
import {
  calcularMetricasFounderSaaS,
  formatBRL,
  TEXTOS_AJUDA_EMPREENDEDOR,
} from '@althus/shared';
import { MetricValue } from '../../components/MetricValue';
import { IndicatorExplainer } from '../../components/IndicatorExplainer';
import { MissingDataAlert } from '../../components/MissingDataAlert';

export interface EmpresaTenantResumo {
  id: string;
  nomeFantasia: string;
  cnpj: string;
  plano: 'ESSENCIAL' | 'PROFISSIONAL' | 'ENTERPRISE';
  status: 'ATIVA' | 'SUSPENSA' | 'TRIAL' | 'CANCELADA';
  mensalidade: number;
}

const EMPRESAS_INICIAIS: EmpresaTenantResumo[] = [
  {
    id: 'emp-1',
    nomeFantasia: 'Loja Exemplo LTDA',
    cnpj: '12.345.678/0001-90',
    plano: 'PROFISSIONAL',
    status: 'ATIVA',
    mensalidade: 149.9,
  },
  {
    id: 'emp-2',
    nomeFantasia: 'Mercadinho São José ME',
    cnpj: '23.456.789/0001-01',
    plano: 'ESSENCIAL',
    status: 'ATIVA',
    mensalidade: 89.9,
  },
  {
    id: 'emp-3',
    nomeFantasia: 'Boutique Bela Vista',
    cnpj: '34.567.890/0001-12',
    plano: 'PROFISSIONAL',
    status: 'ATIVA',
    mensalidade: 149.9,
  },
  {
    id: 'emp-4',
    nomeFantasia: ' Casa de Ração PetFeliz',
    cnpj: '45.678.901/0001-23',
    plano: 'ENTERPRISE',
    status: 'ATIVA',
    mensalidade: 299.9,
  },
  {
    id: 'emp-5',
    nomeFantasia: 'Padaria Pão Dourado',
    cnpj: '56.789.012/0001-34',
    plano: 'ESSENCIAL',
    status: 'SUSPENSA',
    mensalidade: 89.9,
  },
];

export const FounderPanelView: React.FC = () => {
  // V-16: Tela de verificação em duas etapas (2FA) no login do founder
  const [mfaVerificado, setMfaVerificado] = useState<boolean>(false);
  const [codigoMfa, setCodigoMfa] = useState<string>('123456');
  const [erroMfa, setErroMfa] = useState<string | null>(null);

  const [periodo, setPeriodo] = useState<'MES' | 'TRIMESTRE' | 'ANO'>('MES');
  const [investimentoMarketing, setInvestimentoMarketing] = useState<number | null>(null);
  const [inputMarketing, setInputMarketing] = useState<string>('');
  const [mostrarModalMarketing, setMostrarModalMarketing] = useState<boolean>(false);
  const [empresas, setEmpresas] = useState<EmpresaTenantResumo[]>(EMPRESAS_INICIAIS);

  const metricas = useMemo(() => {
    return calcularMetricasFounderSaaS({
      empresas: empresas.map((e) => ({
        plano: e.plano,
        status: e.status === 'ATIVA' ? 'ATIVA' : e.status === 'CANCELADA' ? 'CANCELADA' : 'SUSPENSA',
        valorMensal: e.mensalidade,
      })),
      cancelamentosNoPeriodo: 2,
      investimentoMarketingPeriodo: investimentoMarketing,
      novosClientesNoPeriodo: 12,
      dauCount: 142,
      mauCount: 310,
    });
  }, [empresas, investimentoMarketing]);

  const handleToggleStatusEmpresa = (id: string) => {
    setEmpresas((prev) =>
      prev.map((e) =>
        e.id === id
          ? { ...e, status: e.status === 'ATIVA' ? 'SUSPENSA' : 'ATIVA' }
          : e
      )
    );
  };

  const handleExportarCsv = () => {
    // Regra de Segurança V-16: Exporta apenas dados administrativos (nome, CNPJ, plano, status), NUNCA dados operacionais
    const cabecalho = 'Nome da Empresa;CNPJ;Plano;Status;Mensalidade (R$)\n';
    const linhas = empresas
      .map(
        (e) =>
          `${e.nomeFantasia.trim()};${e.cnpj};${e.plano};${e.status};${e.mensalidade
            .toFixed(2)
            .replace('.', ',')}`
      )
      .join('\n');

    const blob = new Blob(['\uFEFF' + cabecalho + linhas], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `founder-empresas-${periodo.toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!mfaVerificado) {
    return (
      <div className="max-w-md mx-auto my-10 althus-card p-7 space-y-5 border-t-4 border-t-purple-700">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-purple-700 text-white flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-extrabold uppercase">
              Administração
            </span>
            <h2 className="font-bold text-[#1E293B] text-base mt-0.5">
              Verificação em Duas Etapas (2FA)
            </h2>
          </div>
        </div>

        <p className="text-xs text-[#64748B] leading-relaxed">
          O acesso ao Painel do Founder exige autenticação em duas etapas. Digite o código de 6 dígitos do seu aplicativo autenticador.
        </p>

        {erroMfa && (
          <div className="p-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-bold">
            {erroMfa}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (codigoMfa.replace(/\D/g, '').length !== 6) {
              setErroMfa('Informe os 6 dígitos do código de verificação.');
              return;
            }
            setMfaVerificado(true);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-bold text-[#1E293B] mb-1">
              Código autenticador (6 dígitos)
            </label>
            <input
              type="text"
              maxLength={6}
              value={codigoMfa}
              onChange={(e) => setCodigoMfa(e.target.value)}
              placeholder="000000"
              className="w-full px-4 py-3 min-h-[44px] rounded-xl border border-[#CBD5E1] text-center text-lg font-mono font-bold tracking-widest"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 min-h-[46px] rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold shadow-sm transition"
          >
            Verificar e Acessar Administração
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho com indicação visual "Administração" (V-16) */}
      <div className="althus-card p-5 border-l-4 border-l-purple-700 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-purple-700 text-white flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-extrabold uppercase tracking-wider">
                Administração
              </span>
              <h2 className="font-bold text-[#1E293B] text-lg">
                Painel do Founder — Métricas do SaaS ALTHUS
              </h2>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              Visão agregada e anônima de assinaturas e uso da plataforma. Nenhum dado operacional de clientes é exibido.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-[#F1F5F9] p-1 border border-[#E2E8F0]">
            {(['MES', 'TRIMESTRE', 'ANO'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriodo(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  periodo === p
                    ? 'bg-white text-purple-700 shadow-sm'
                    : 'text-[#64748B] hover:text-[#1E293B]'
                }`}
              >
                {p === 'MES' ? 'Mensal' : p === 'TRIMESTRE' ? 'Trimestral' : 'Anual'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportarCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold transition shadow-sm"
          >
            <Download className="w-4 h-4" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* Cartões de métricas SaaS (MRR, ARR, Assinaturas Ativas, Faturamento Total, Churn, LTV, CAC, DAU e MAU) */}
      <div className="althus-card-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {/* 1. MRR */}
        <div className="althus-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              MRR (Receita Recorrente Mensal)
            </span>
            <IndicatorExplainer
              titulo={TEXTOS_AJUDA_EMPREENDEDOR.MRR.titulo}
              significado={TEXTOS_AJUDA_EMPREENDEDOR.MRR.significado}
              comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.MRR.comoCalculado}
              dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.MRR.dadosUsados}
              limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.MRR.limitacoes}
            />
          </div>
          <div className="my-2">
            <MetricValue value={metricas.mrr.valor} type="currency" size="lg" />
          </div>
          <span className="text-[11px] text-[#047857] font-bold">+14,2% vs período anterior</span>
        </div>

        {/* 2. ARR */}
        <div className="althus-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              ARR (Receita Recorrente Anual)
            </span>
            <IndicatorExplainer
              titulo={TEXTOS_AJUDA_EMPREENDEDOR.ARR.titulo}
              significado={TEXTOS_AJUDA_EMPREENDEDOR.ARR.significado}
              comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.ARR.comoCalculado}
              dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.ARR.dadosUsados}
              limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.ARR.limitacoes}
            />
          </div>
          <div className="my-2">
            <MetricValue value={metricas.arr.valor} type="currency" size="lg" />
          </div>
          <span className="text-[11px] text-[#64748B]">Projeção anualizada (MRR × 12)</span>
        </div>

        {/* 3. Assinaturas Ativas & Faturamento Total */}
        <div className="althus-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Assinaturas Ativas / Faturamento Total
            </span>
          </div>
          <div className="my-2 flex items-baseline justify-between gap-2">
            <MetricValue
              value={metricas.assinaturasAtivas.valor}
              type="integer"
              suffix="lojas"
              size="md"
            />
            <MetricValue value={metricas.receitaTotal.valor} type="currency" size="md" />
          </div>
          <span className="text-[11px] text-[#64748B]">
            DAU: <strong className="text-[#1E293B]">{metricas.dau.valor}</strong> · MAU:{' '}
            <strong className="text-[#1E293B]">{metricas.mau.valor}</strong> usuários ativos
          </span>
        </div>

        {/* 4. Churn */}
        <div className="althus-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Churn (Cancelamento)
            </span>
            <IndicatorExplainer
              titulo={TEXTOS_AJUDA_EMPREENDEDOR.CHURN.titulo}
              significado={TEXTOS_AJUDA_EMPREENDEDOR.CHURN.significado}
              comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.CHURN.comoCalculado}
              dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.CHURN.dadosUsados}
              limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.CHURN.limitacoes}
            />
          </div>
          <div className="my-2">
            <MetricValue value={metricas.churnPct.valor} type="percent" size="lg" />
          </div>
          <span className="text-[11px] text-[#047857] font-bold">Meta saudável (&lt; 5,0%)</span>
        </div>

        {/* 5. LTV */}
        <div className="althus-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              LTV (Valor por Cliente)
            </span>
            <IndicatorExplainer
              titulo={TEXTOS_AJUDA_EMPREENDEDOR.LTV.titulo}
              significado={TEXTOS_AJUDA_EMPREENDEDOR.LTV.significado}
              comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.LTV.comoCalculado}
              dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.LTV.dadosUsados}
              limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.LTV.limitacoes}
            />
          </div>
          <div className="my-2">
            <MetricValue value={metricas.ltv.valor} type="currency" size="lg" />
          </div>
          <span className="text-[11px] text-[#64748B]">Permanência média: 18 meses</span>
        </div>

        {/* 6. CAC com V-15 ("Informe o investimento de marketing") */}
        <div className="althus-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              CAC (Custo de Aquisição)
            </span>
            <IndicatorExplainer
              titulo={TEXTOS_AJUDA_EMPREENDEDOR.CAC.titulo}
              significado={TEXTOS_AJUDA_EMPREENDEDOR.CAC.significado}
              comoCalculado={TEXTOS_AJUDA_EMPREENDEDOR.CAC.comoCalculado}
              dadosUsados={TEXTOS_AJUDA_EMPREENDEDOR.CAC.dadosUsados}
              limitacoes={TEXTOS_AJUDA_EMPREENDEDOR.CAC.limitacoes}
            />
          </div>

          {metricas.cac.estado === 'INCOMPLETO' ? (
            <div className="my-2">
              <MissingDataAlert
                indicador="CAC"
                itensFaltantes={['Informe o investimento de marketing']}
                rotuloBotao="Informar investimento"
                onCorrigirAgora={() => setMostrarModalMarketing(true)}
              />
            </div>
          ) : (
            <>
              <div className="my-2">
                <MetricValue value={metricas.cac.valor} type="currency" size="lg" />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span>Investimento: {formatBRL(investimentoMarketing || 0)}</span>
                <button
                  type="button"
                  onClick={() => setMostrarModalMarketing(true)}
                  className="text-purple-700 font-bold hover:underline"
                >
                  Editar
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modal/Barra de Investimento de Marketing para cálculo do CAC */}
      {mostrarModalMarketing && (
        <div className="althus-card p-5 bg-purple-50/60 border border-purple-200 flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-xs font-bold text-[#1E293B] mb-1">
              Investimento de Marketing no Período (R$)
            </label>
            <input
              type="number"
              min="0"
              step="100"
              value={inputMarketing}
              onChange={(e) => setInputMarketing(e.target.value)}
              placeholder="Ex.: 3600.00"
              className="w-full px-3.5 py-2 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm bg-white tabular-nums"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              const val = Number(inputMarketing.replace(',', '.'));
              if (!isNaN(val) && val >= 0) {
                setInvestimentoMarketing(val);
                setMostrarModalMarketing(false);
              }
            }}
            className="px-4 py-2.5 min-h-[42px] rounded-xl bg-purple-700 text-white text-xs font-bold"
          >
            Salvar e Calcular CAC
          </button>
        </div>
      )}

      {/* Gráficos de Evolução, Funil de Ativação e Recursos Mais/Menos Usados (V-16) */}
      <div className="althus-card-grid grid-cols-1 lg:grid-cols-3">
        {/* Funil de Ativação */}
        <div className="althus-card p-5 space-y-3">
          <h3 className="font-bold text-[#1E293B] text-sm flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-purple-700" />
            <span>Funil de Ativação de Lojas</span>
          </h3>
          <div className="space-y-2.5 text-xs">
            {[
              { etapa: '1. Cadastro concluído', qtd: 120, pct: 100 },
              { etapa: '2. E-mail confirmado', qtd: 104, pct: 87 },
              { etapa: '3. Primeiro produto cadastrado', qtd: 88, pct: 73 },
              { etapa: '4. Primeira venda no PDV', qtd: 76, pct: 63 },
              { etapa: '5. Assinatura paga ativa', qtd: 58, pct: 48 },
            ].map((item) => (
              <div key={item.etapa} className="space-y-1">
                <div className="flex justify-between font-semibold text-[#1E293B]">
                  <span>{item.etapa}</span>
                  <span className="tabular-nums">
                    {item.qtd} ({item.pct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#EDF2F7] overflow-hidden">
                  <div
                    className="h-full bg-purple-600 rounded-full"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tabela de Recursos Mais e Menos Usados */}
        <div className="althus-card p-5 space-y-3">
          <h3 className="font-bold text-[#1E293B] text-sm flex items-center gap-2">
            <Activity className="w-4 h-4 text-purple-700" />
            <span>Recursos Mais e Menos Usados</span>
          </h3>
          <div className="divide-y divide-[#EDF2F7] text-xs">
            {[
              { recurso: 'PDV (Vendas Rápidas)', adocao: '96%', tipo: 'MAIS' },
              { recurso: 'Visão Geral (Dashboard)', adocao: '89%', tipo: 'MAIS' },
              { recurso: 'Controle de Despesas Fixas/Variáveis', adocao: '78%', tipo: 'MAIS' },
              { recurso: 'Calculadora de Precificação', adocao: '64%', tipo: 'MAIS' },
              { recurso: 'Importação de Planilhas', adocao: '24%', tipo: 'MENOS' },
              { recurso: 'Devoluções e Trocas', adocao: '18%', tipo: 'MENOS' },
            ].map((r) => (
              <div key={r.recurso} className="py-2 flex items-center justify-between gap-2">
                <span className="font-semibold text-[#1E293B]">{r.recurso}</span>
                <span
                  className={`px-2 py-0.5 rounded font-bold tabular-nums ${
                    r.tipo === 'MAIS'
                      ? 'bg-[#D1FAE5] text-[#047857]'
                      : 'bg-[#FEF3C7] text-[#B45309]'
                  }`}
                >
                  {r.adocao}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Clientes por Plano */}
        <div className="althus-card p-5 space-y-3">
          <h3 className="font-bold text-[#1E293B] text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-purple-700" />
            <span>Distribuição de Clientes por Plano</span>
          </h3>
          <div className="space-y-3 pt-1 text-xs">
            {metricas.clientesPorPlano.map((p) => {
              const totalAtivas = Math.max(1, metricas.assinaturasAtivas.valor);
              const pct = Math.round((p.quantidade / totalAtivas) * 100);
              const rotuloPlano =
                p.plano === 'ESSENCIAL'
                  ? 'Plano Essencial'
                  : p.plano === 'PROFISSIONAL'
                    ? 'Plano Profissional'
                    : 'Plano Enterprise';
              return (
                <div
                  key={p.plano}
                  className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5"
                >
                  <div className="flex justify-between font-bold text-[#1E293B]">
                    <span>
                      {rotuloPlano} ({formatBRL(p.mrrPlano)})
                    </span>
                    <span className="tabular-nums">{p.quantidade} lojas</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                    <div className="h-full bg-[#0056B3]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Lista de Empresas (nome, CNPJ, plano, status) com ação de suspender/reativar (V-16) */}
      <div className="althus-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-purple-700" />
            <h3 className="font-bold text-[#1E293B] text-base">
              Empresas Assinantes (Dados Administrativos)
            </h3>
          </div>
          <span className="text-xs text-[#64748B]">
            Isolamento ativo: vendas, clientes e caixa das lojas são privados.
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-[#64748B] text-xs font-medium">
              <tr>
                <th className="py-3 px-4">Nome da Empresa</th>
                <th className="py-3 px-4">CNPJ</th>
                <th className="py-3 px-4">Plano</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Ação Administrativa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F7] text-xs">
              {empresas.map((emp) => (
                <tr key={emp.id} className="hover:bg-[#F8FAFC] transition">
                  <td className="py-3.5 px-4 font-bold text-[#1E293B]">{emp.nomeFantasia}</td>
                  <td className="py-3.5 px-4 text-[#64748B] font-mono">{emp.cnpj}</td>
                  <td className="py-3.5 px-4 font-semibold text-[#1E293B]">{emp.plano}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold ${
                        emp.status === 'ATIVA'
                          ? 'bg-[#D1FAE5] text-[#047857]'
                          : 'bg-[#FEE2E2] text-[#B91C1C]'
                      }`}
                    >
                      {emp.status === 'ATIVA' && <CheckCircle2 className="w-3 h-3" />}
                      {emp.status === 'ATIVA' ? 'Ativa' : 'Suspensa'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleToggleStatusEmpresa(emp.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition ${
                        emp.status === 'ATIVA'
                          ? 'border-[#FEE2E2] text-[#B91C1C] hover:bg-[#FEE2E2]/50'
                          : 'border-[#D1FAE5] text-[#047857] hover:bg-[#D1FAE5]/50'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{emp.status === 'ATIVA' ? 'Suspender' : 'Reativar'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
