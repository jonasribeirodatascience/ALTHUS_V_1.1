import React from 'react';
import { X, ShieldCheck, FileText } from 'lucide-react';

interface LegalModalProps {
  tipo: 'termos' | 'privacidade' | null;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ tipo, onClose }) => {
  if (!tipo) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl border border-[#E2E8F0]">
        <div className="p-5 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {tipo === 'privacidade' ? (
              <ShieldCheck className="w-5 h-5 text-[#10B981]" />
            ) : (
              <FileText className="w-5 h-5 text-[#0056B3]" />
            )}
            <h2 className="text-base font-bold text-[#1E293B]">
              {tipo === 'privacidade'
                ? 'Política de Privacidade e Proteção de Dados (LGPD)'
                : 'Termos de Uso e Condições de Assinatura — ALTHUS'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto text-xs text-[#475569] leading-relaxed space-y-4">
          {tipo === 'termos' ? (
            <>
              <p>
                <strong>1. Teste Grátis de 30 Dias:</strong> Toda nova empresa (identificada por CPF
                ou CNPJ único) recebe 30 dias corridos de acesso gratuito com 100% das
                funcionalidades liberadas, sem necessidade de cartão de crédito no cadastro.
              </p>
              <p>
                <strong>2. Planos e Cobrança Após o Teste:</strong> Ao final dos 30 dias, para
                continuar operando, o Gestor poderá escolher entre os planos Essencial (R$ 97,00/mês
                ou R$ 970,00/ano), Profissional (R$ 197,00/mês ou R$ 1.970,00/ano) ou Enterprise
                (R$ 397,00/mês ou R$ 3.970,00/ano). Os planos anuais oferecem desconto equivalente a
                2 meses grátis (~16,67% OFF).
              </p>
              <p>
                <strong>3. Preservação de Dados e Cancelamento:</strong> Caso o teste expire sem
                contratação ou a assinatura seja cancelada, nenhum dado financeiro ou cadastro é
                apagado automaticamente; o acesso operacional fica suspenso até regularização e o
                titular mantém seus direitos de acesso e portabilidade conforme a LGPD. Cancelamentos
                dentro de 7 dias da primeira cobrança seguem o Código de Defesa do Consumidor.
              </p>
              <p>
                <strong>4. Natureza Gerencial:</strong> Os relatórios, DRE e comprovantes emitidos
                pelo ALTHUS são ferramentas gerenciais e não substituem documentos fiscais oficiais
                (NFC-e/NF-e) nem a escrituração contábil legal.
              </p>
            </>
          ) : (
            <>
              <p>
                <strong>1. Controlador e Finalidade (LGPD — Lei nº 13.709/2018):</strong> O ALTHUS,
                desenvolvido pela DATALIS Soluções, trata dados cadastrais e operacionais
                estritamente para execução do serviço de gestão varejista contratado.
              </p>
              <p>
                <strong>2. Segurança e Isolamento Multi-Tenant:</strong> Cada empresa opera em
                isolamento lógico estrito na camada de banco de dados (Row-Level Security). CPF/CNPJ
                são armazenados criptografados (AES-256-GCM) e trafegados exclusivamente via HTTPS.
                Dados de pagamento são processados diretamente pelo gateway certificado (Stripe),
                sem armazenamento de número de cartão nos servidores do ALTHUS.
              </p>
              <p>
                <strong>3. Direitos do Titular e Anonimização:</strong> O Gestor pode anonimizar
                dados pessoais de clientes preservando o histórico fiscal/contábil e solicitar
                esclarecimentos pelo canal de suporte na Central de Ajuda.
              </p>
            </>
          )}
        </div>

        <div className="p-4 border-t border-[#E2E8F0] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
};

