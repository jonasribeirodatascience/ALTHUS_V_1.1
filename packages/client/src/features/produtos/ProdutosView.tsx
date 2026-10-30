import React from 'react';
import { Archive } from 'lucide-react';
import { ProdutoDTO, UserRole, formatBRL } from '@althus/shared';

export interface ProdutosViewProps {
  produtos: ProdutoDTO[];
  role: UserRole;
  onRequestSafeguard: (produtoId: string, produtoNome: string) => void;
}

export const ProdutosView: React.FC<ProdutosViewProps> = ({
  produtos,
  role,
  onRequestSafeguard,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 text-xs font-semibold uppercase">
          <tr>
            <th className="py-3 px-4">Produto</th>
            <th className="py-3 px-4">Categoria</th>
            <th className="py-3 px-4">Estoque Atual</th>
            {role === 'DONO' && <th className="py-3 px-4 text-right">Custo Reposição</th>}
            <th className="py-3 px-4 text-right">Preço de Venda</th>
            {role === 'DONO' && <th className="py-3 px-4 text-center">Salvaguarda</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {produtos
            .filter((p) => !p.deletedAt && p.ativo)
            .map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="py-3 px-4 font-semibold text-slate-900">{p.nome}</td>
                <td className="py-3 px-4 text-xs text-slate-600">{p.categoria}</td>
                <td className="py-3 px-4 font-bold text-slate-800">
                  {p.estoqueAtual} {p.unidade}
                </td>
                {role === 'DONO' && (
                  <td className="py-3 px-4 text-right font-mono text-slate-700">
                    {formatBRL(p.custoUnitario)}
                  </td>
                )}
                <td className="py-3 px-4 text-right font-bold text-slate-900 font-mono">
                  {formatBRL(p.precoVenda)}
                </td>
                {role === 'DONO' && (
                  <td className="py-3 px-4 text-center">
                    <button
                      onClick={() => onRequestSafeguard(p.id, p.nome)}
                      className="text-slate-400 hover:text-amber-600 p-1.5 rounded-lg hover:bg-amber-50 transition"
                      title="Inativar com salvaguarda (Regra 1)"
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
};
