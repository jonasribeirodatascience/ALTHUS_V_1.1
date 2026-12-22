import { useState } from 'react';
import { ShieldAlert, AlertTriangle, X, Archive, Trash2 } from 'lucide-react';
import { RecursoDestrutivel } from '@althus/shared';

interface SafeguardModalProps {
  isOpen: boolean;
  onClose: () => void;
  recurso: RecursoDestrutivel;
  recursoId: string;
  nomeRecurso: string;
  registrosVinculados?: number;
  onConfirmSoftDelete: () => void;
  onConfirmHardDelete?: (justificativa: string) => void;
}

const RECURSO_LABEL: Record<RecursoDestrutivel, string> = {
  PRODUTO: 'Produto do Catálogo',
  DESPESA: 'Lançamento de Despesa',
  CLIENTE: 'Cadastro de Cliente',
  FORNECEDOR: 'Cadastro de Fornecedor',
  COMPRA: 'Compra de Mercadoria',
  OPERADOR: 'Operador de Caixa',
  EMPRESA: 'Unidade Comercial',
};

/**
 * Modal de Proteção Contra Exclusão (cumpre integralmente a Regra 1 com 3 confirmações consecutivas
 * e recomendação de arquivamento, porém com linguagem 100% voltada a negócios).
 */
export function SafeguardModal({
  isOpen,
  onClose,
  recurso,
  recursoId: _recursoId,
  nomeRecurso,
  registrosVinculados = 0,
  onConfirmSoftDelete,
  onConfirmHardDelete,
}: SafeguardModalProps) {
  const [etapa, setEtapa] = useState<1 | 2 | 3>(1);
  const [modo, setModo] = useState<'ARQUIVAR' | 'EXCLUIR_DEFINITIVO'>('ARQUIVAR');
  const [fraseDigitada, setFraseDigitada] = useState('');
  const [justificativa, setJustificativa] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  if (!isOpen) return null;

  const fraseEsperada = `CONFIRMAR EXCLUSAO DE ${nomeRecurso.toUpperCase()}`;

  const handleProcederExclusaoDefinitiva = () => {
    if (etapa === 1) {
      setEtapa(2);
      setErro(null);
    } else if (etapa === 2) {
      if (fraseDigitada.trim().toUpperCase() !== fraseEsperada.trim().toUpperCase()) {
        setErro(`A frase digitada não confere. Digite exatamente: ${fraseEsperada}`);
        return;
      }
      if (justificativa.trim().length < 10) {
        setErro('Por favor, informe o motivo da exclusão com pelo menos 10 caracteres.');
        return;
      }
      setEtapa(3);
      setErro(null);
    } else if (etapa === 3) {
      if (onConfirmHardDelete) {
        onConfirmHardDelete(justificativa);
      }
      onClose();
    }
  };

  const resetModal = () => {
    setEtapa(1);
    setModo('ARQUIVAR');
    setFraseDigitada('');
    setJustificativa('');
    setErro(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1128]/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-[#E2E8F0]">
        {/* Cabeçalho */}
        <div className="bg-[#0A1128] px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#F59E0B]/20 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5 text-[#F59E0B]" strokeWidth={1.8} />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">
                Proteção de Histórico e Dados da Loja
              </h3>
              <p className="text-xs text-slate-300">
                Escolha como deseja remover este item com segurança
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetModal}
            aria-label="Fechar janela"
            className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" strokeWidth={1.8} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Item selecionado */}
          <div className="bg-[#F4F6F9] border border-[#E2E8F0] rounded-xl p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              {RECURSO_LABEL[recurso] || recurso}
            </span>
            <h4 className="text-base font-bold text-[#1E293B] mt-0.5">{nomeRecurso}</h4>
          </div>

          {modo === 'ARQUIVAR' ? (
            <div className="space-y-4">
              <div className="bg-[#D1FAE5]/60 border border-[#10B981]/40 rounded-xl p-4 flex gap-3 text-[#1E293B]">
                <Archive className="w-5 h-5 text-[#047857] shrink-0 mt-0.5" strokeWidth={1.8} />
                <div className="text-[13px] leading-5">
                  <strong className="block text-[#047857] font-bold mb-1">
                    Opção Recomendada: Arquivar Item
                  </strong>
                  O item deixará de aparecer nas telas de venda e cadastros ativos, mas o histórico de
                  vendas passadas e relatórios financeiros da loja serão preservados sem alterações.
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetModal}
                  className="flex-1 py-2.5 px-4 min-h-[44px] rounded-lg border border-[#E2E8F0] text-[#1E293B] font-semibold hover:bg-[#F4F6F9] transition text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onConfirmSoftDelete();
                    resetModal();
                  }}
                  className="flex-1 py-2.5 px-4 min-h-[44px] rounded-lg bg-[#0056B3] text-white font-semibold hover:bg-[#004494] transition text-xs shadow-sm flex items-center justify-center gap-2"
                >
                  <Archive className="w-4 h-4" strokeWidth={1.8} />
                  Arquivar Mantendo Histórico
                </button>
              </div>

              <div className="text-center pt-3 border-t border-[#EDF2F7]">
                <button
                  type="button"
                  onClick={() => setModo('EXCLUIR_DEFINITIVO')}
                  className="text-xs text-[#B91C1C] hover:underline font-medium"
                >
                  Preciso excluir permanentemente do sistema (requer 3 confirmações)
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-[#FEE2E2] border border-[#EF4444]/40 rounded-xl p-4 text-[#B91C1C]">
                <div className="flex items-center gap-2 font-bold text-sm mb-1">
                  <AlertTriangle className="w-4 h-4 text-[#B91C1C]" strokeWidth={1.8} />
                  Atenção: Exclusão Permanente — Confirmação {etapa} de 3
                </div>
                <p className="text-xs leading-relaxed">
                  Esta ação apaga o registro definitivamente e não poderá ser desfeita.
                  {registrosVinculados > 0 &&
                    ` Existem ${registrosVinculados} movimentação(ões) vinculada(s) a este item.`}
                </p>
              </div>

              {etapa === 1 && (
                <p className="text-[13px] text-[#1E293B] leading-5">
                  Tem certeza de que não prefere apenas <strong>arquivar</strong>? Ao excluir
                  permanentemente, os dados deixam de existir para futuras conferências.
                </p>
              )}

              {etapa === 2 && (
                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-[#1E293B]">
                    Para sua segurança, digite a frase abaixo:
                  </label>
                  <div className="bg-[#F4F6F9] p-2.5 rounded-lg text-xs font-mono select-all text-[#1E293B] border border-[#E2E8F0] font-bold">
                    {fraseEsperada}
                  </div>
                  <input
                    type="text"
                    value={fraseDigitada}
                    onChange={(e) => setFraseDigitada(e.target.value)}
                    placeholder="Digite a frase de confirmação acima"
                    className="w-full text-xs p-2.5 min-h-[44px] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#B91C1C]"
                  />
                  <label className="block text-xs font-semibold text-[#1E293B] mt-2">
                    Motivo da exclusão permanente:
                  </label>
                  <textarea
                    rows={2}
                    value={justificativa}
                    onChange={(e) => setJustificativa(e.target.value)}
                    placeholder="Ex.: Cadastro feito em duplicidade por engano..."
                    className="w-full text-xs p-2.5 border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#B91C1C]"
                  />
                </div>
              )}

              {etapa === 3 && (
                <div className="space-y-2 text-center py-2">
                  <div className="w-12 h-12 rounded-full bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center mx-auto mb-2">
                    <Trash2 className="w-6 h-6" strokeWidth={1.8} />
                  </div>
                  <h5 className="font-bold text-[#1E293B] text-sm">
                    Última Confirmação (Etapa 3 de 3)
                  </h5>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    Ao confirmar agora, <strong>{nomeRecurso}</strong> será removido definitivamente.
                  </p>
                </div>
              )}

              {erro && <div className="text-xs text-[#B91C1C] font-semibold">{erro}</div>}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModo('ARQUIVAR')}
                  className="flex-1 py-2.5 px-3 min-h-[44px] rounded-lg border border-[#E2E8F0] text-[#1E293B] font-semibold hover:bg-[#F4F6F9] transition text-xs"
                >
                  Voltar para Arquivar
                </button>
                <button
                  type="button"
                  onClick={handleProcederExclusaoDefinitiva}
                  className="flex-1 py-2.5 px-3 min-h-[44px] rounded-lg bg-[#EF4444] text-white font-semibold hover:bg-[#B91C1C] transition text-xs shadow-sm flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.8} />
                  {etapa === 3 ? 'Excluir Definitivamente' : `Avançar (${etapa}/3)`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
