import React from 'react';
import { UserCheck, Settings, Sparkles, CheckCircle2, Clock, ArrowLeft } from 'lucide-react';
import { TabId } from '../../components/Navigation';

export interface EmDesenvolvimentoViewProps {
  modulo: 'funcionarios' | 'configuracoes';
  onNavigate?: (tab: TabId) => void;
}

/**
 * Vitrine de curiosidade para módulos previstos na evolução do produto
 * que ainda estão em desenvolvimento e não estão disponíveis no MVP.
 */
export const EmDesenvolvimentoView: React.FC<EmDesenvolvimentoViewProps> = ({
  modulo,
  onNavigate,
}) => {
  const isFuncionarios = modulo === 'funcionarios';

  const dados = isFuncionarios
    ? {
        icone: UserCheck,
        titulo: 'Gestão de Funcionários, Comissões e Metas por Vendedor',
        subtitulo:
          'Acompanhe o desempenho individual da sua equipe de vendas e automatize o cálculo de comissões.',
        recursosFuturos: [
          'Cadastro de vendedores e operadores de caixa com horários e permissões personalizadas.',
          'Cálculo automático de comissão por venda realizada ou por categoria de produto.',
          'Ranking de vendas e metas individuais para motivar a equipe comercial.',
          'Histórico de fechamentos de caixa e descontos concedidos por operador.',
        ],
      }
    : {
        icone: Settings,
        titulo: 'Configurações Avançadas da Empresa e Multi-Lojas',
        subtitulo:
          'Personalize metas mensais, alertas automáticos, integrações e dados de múltiplas filiais em um só lugar.',
        recursosFuturos: [
          'Definição personalizada de metas mensais de Receita, Lucro Líquido e Margem.',
          'Gestão de múltiplas unidades/filiais com visão consolidada ou separada por loja.',
          'Configuração de limites de desconto no caixa e parâmetros de alerta de estoque.',
          'Gerenciamento do seu plano de assinatura ALTHUS e exportação completa de dados.',
        ],
      };

  const Icon = dados.icone;

  return (
    <div className="max-w-3xl mx-auto space-y-6 py-4">
      <div className="althus-card p-6 lg:p-8 space-y-6">
        {/* Badge de Status Claro */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#B45309]">
            <Clock className="w-3.5 h-3.5" strokeWidth={2} />
            Em Desenvolvimento · Ainda Não Disponível nesta Versão (MVP)
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0056B3]">
            <Sparkles className="w-4 h-4" strokeWidth={1.8} />
            Evolução Planejada ALTHUS
          </span>
        </div>

        {/* Cabeçalho do Módulo */}
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center shrink-0">
            <Icon className="w-6 h-6" strokeWidth={1.8} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#1E293B]">{dados.titulo}</h2>
            <p className="text-sm text-[#64748B] mt-1 leading-relaxed">{dados.subtitulo}</p>
          </div>
        </div>

        {/* O que vem por aí */}
        <div className="bg-[#F4F6F9] rounded-xl p-5 border border-[#E2E8F0] space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
            O que você poderá fazer quando este módulo for lançado:
          </h3>
          <ul className="space-y-2.5">
            {dados.recursosFuturos.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-[13px] text-[#1E293B]">
                <CheckCircle2
                  className="w-4 h-4 text-[#047857] shrink-0 mt-0.5"
                  strokeWidth={2}
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Nota de transparência */}
        <p className="text-xs text-[#64748B] leading-relaxed">
          Nota: Esta tela é uma prévia informativa das próximas etapas do <strong>ALTHUS</strong>.
          No momento, você já pode alternar entre a visão de <strong>Gestor</strong> e{' '}
          <strong>Caixa</strong> no topo da tela para testar as permissões de operação atuais.
        </p>

        {/* Botão de retorno */}
        {onNavigate && (
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-semibold transition"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.8} />
              <span>Voltar ao Painel Principal</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

