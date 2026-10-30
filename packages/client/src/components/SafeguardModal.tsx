import React, { useState } from 'react';
import { ShieldAlert, AlertTriangle, CheckCircle, X, Archive, Trash2 } from 'lucide-react';
import { formatBRL, RecursoDestrutivel } from '@althus/shared';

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

export function SafeguardModal({
  isOpen,
  onClose,
  recurso,
  recursoId,
  nomeRecurso,
  registrosVinculados = 0,
  onConfirmSoftDelete,
  onConfirmHardDelete,
}: SafeguardModalProps) {
  const [etapa, setEtapa] = useState<1 | 2 | 3>(1);
  const [modo, setModo] = useState<'SOFT_DELETE' | 'HARD_DELETE'>('SOFT_DELETE');
  const [fraseDigitada, setFraseDigitada] = useState('');
  const [justificativa, setJustificativa] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  if (!isOpen) return null;

  const fraseEsperada = `CONFIRMAR EXCLUSAO DEFINITIVA DE ${recurso} ${recursoId}`;

  const handleProcederHardDelete = () => {
    if (etapa === 1) {
      setEtapa(2);
      setErro(null);
    } else if (etapa === 2) {
      if (fraseDigitada.trim().toUpperCase() !== fraseEsperada.trim().toUpperCase()) {
        setErro(`A frase digitada não confere. Digite exatamente: ${fraseEsperada}`);
        return;
      }
      if (justificativa.trim().length < 10) {
        setErro('Por favor, informe uma justificativa válida com no mínimo 10 caracteres.');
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
    setModo('SOFT_DELETE');
    setFraseDigitada('');
    setJustificativa('');
    setErro(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in duration-200">
        {/* Cabeçalho de Alerta */}
        <div className="bg-amber-500 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 text-white" />
            <div>
              <h3 className="font-bold text-lg leading-tight">Salvaguarda Contra Exclusão (Regra 1)</h3>
              <p className="text-xs text-amber-100 font-medium">Verificação de integridade e histórico de dados</p>
            </div>
          </div>
          <button
            onClick={resetModal}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Item a ser afetado */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">{recurso}</span>
            <h4 className="text-base font-bold text-slate-900 mt-0.5">{nomeRecurso}</h4>
            <p className="text-xs text-slate-500 mt-1 font-mono">ID: {recursoId}</p>
          </div>

          {modo === 'SOFT_DELETE' ? (
            <div className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex gap-3 text-emerald-900">
                <Archive className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <strong className="block text-emerald-800 font-semibold mb-1">
                    Alternativa Não-Destrutiva Recomendada (Soft Delete)
                  </strong>
                  O item será inativado e arquivado. Suas vendas passadas, movimentações fiscais e indicadores
                  permanecerão intactos no banco de dados para conformidade com a LGPD e fiscal.
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetModal}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-100 transition text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onConfirmSoftDelete();
                    resetModal();
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 transition text-sm shadow-sm flex items-center justify-center gap-2"
                >
                  <Archive className="w-4 h-4" />
                  Inativar com Segurança
                </button>
              </div>

              <div className="text-center pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModo('HARD_DELETE')}
                  className="text-xs text-rose-600 hover:text-rose-700 underline font-medium"
                >
                  Desejo solicitar a remoção física permanente (Exige 3 confirmações)
                </button>
              </div>
            </div>
          ) : (
            /* Fluxo de 3 Etapas Consecutivas para Hard Delete */
            <div className="space-y-4">
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-rose-900">
                <div className="flex items-center gap-2 font-bold text-rose-800 text-sm mb-1">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  Operação Crítica — Etapa {etapa} de 3
                </div>
                <p className="text-xs text-rose-700 leading-relaxed">
                  A remoção física permanente destrói dados irreversivelmente. Registros vinculados: {registrosVinculados}.
                </p>
              </div>

              {etapa === 1 && (
                <div className="space-y-3">
                  <p className="text-sm text-slate-700">
                    Você confirma que compreende o impacto e assume a responsabilidade pela destruição do histórico deste registro?
                  </p>
                </div>
              )}

              {etapa === 2 && (
                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-slate-700">
                    Digite exatamente a frase de confirmação abaixo:
                  </label>
                  <div className="bg-slate-100 p-2.5 rounded-lg text-xs font-mono select-all text-slate-800 border border-slate-300 font-semibold">
                    {fraseEsperada}
                  </div>
                  <input
                    type="text"
                    value={fraseDigitada}
                    onChange={(e) => setFraseDigitada(e.target.value)}
                    placeholder="Cole ou digite a frase acima"
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500 font-mono"
                  />
                  <label className="block text-xs font-semibold text-slate-700 mt-2">
                    Justificativa técnica/operacional obrigatória:
                  </label>
                  <textarea
                    rows={2}
                    value={justificativa}
                    onChange={(e) => setJustificativa(e.target.value)}
                    placeholder="Informe o motivo da exclusão definitiva para registro em auditoria..."
                    className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              )}

              {etapa === 3 && (
                <div className="space-y-3 text-center py-2">
                  <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-2">
                    <Trash2 className="w-6 h-6" />
                  </div>
                  <h5 className="font-bold text-slate-900 text-sm">Confirmação Final (Etapa 3/3)</h5>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Esta é sua última chance de cancelar. Ao prosseguir, o registro será fisicamente apagado da persistência com log na trilha de auditoria.
                  </p>
                </div>
              )}

              {erro && <div className="text-xs text-rose-600 font-semibold">{erro}</div>}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModo('SOFT_DELETE')}
                  className="flex-1 py-2 px-3 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-100 transition text-xs"
                >
                  Voltar ao Soft Delete
                </button>
                <button
                  type="button"
                  onClick={handleProcederHardDelete}
                  className="flex-1 py-2 px-3 rounded-xl bg-rose-600 text-white font-semibold hover:bg-rose-700 transition text-xs shadow-sm flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {etapa === 3 ? 'Confirmar Destruição Final' : `Avançar para Etapa ${etapa + 1}`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
