import React, { useState, useMemo } from 'react';
import {
  GraduationCap,
  Search,
  CheckCircle2,
  BookOpen,
  Clock,
  ArrowLeft,
  Plus,
  Edit3,
  Sparkles,
} from 'lucide-react';
import { AcademyConteudoDTO, UserRole } from '@althus/shared';

export interface AcademyViewProps {
  role: UserRole;
}

const CONTEUDOS_INICIAIS: AcademyConteudoDTO[] = [
  {
    id: 'cont-mvp-1',
    trilhaId: 'trilha-1',
    slug: 'guia-rapido-mvp',
    titulo: '1. Como usar o ALTHUS no dia a dia: Guia rápido do MVP',
    resumo:
      'Aprenda em 3 minutos a registrar vendas no PDV, controlar seu estoque e acompanhar suas despesas sem complicação.',
    tempoLeituraMin: 3,
    publicado: true,
    concluido: false,
    corpoMarkdown: `### Bem-vindo ao ALTHUS!
Este guia rápido foi feito para você, pequeno empreendedor, dominar o sistema desde o primeiro dia sem precisar de conhecimentos contábeis.

#### Passo 1: Cadastre seus principais produtos
No menu **Estoque (Produtos)**, clique em **Novo** e informe o nome do produto, quanto ele custa para você comprar (custo) e por quanto você vende.
- **Exemplo prático:** Se você tem uma loja de roupas e compra uma Camiseta Básica por **R$ 35,00** para vender por **R$ 79,90**, basta preencher esses dois valores e a quantidade atual na prateleira.

#### Passo 2: Registre suas vendas no PDV
No menu **PDV (Vendas)**, clique nos produtos que o cliente escolheu, selecione a forma de pagamento (**Pix, Cartão, Dinheiro ou A Prazo**) e clique em **Finalizar venda**.
- O estoque é baixado automaticamente na mesma hora.
- Você pode imprimir ou baixar o comprovante em **80 mm (bobina)** ou **A4**.

#### Passo 3: Anote suas contas na aba Despesas
Em **Financeiro > Despesas**, separe o que é **Despesa Fixa** (aluguel, luz, contador) do que é **Despesa Variável** (embalagens, comissões). Compras de mercadoria para revender ficam separadas na aba **Compras**.`,
  },
  {
    id: 'cont-gestao-2',
    trilhaId: 'trilha-2',
    slug: 'organizacao-financeira-indicadores',
    titulo: '2. Organização financeira e leitura de indicadores na prática',
    resumo:
      'Entenda Margem de Contribuição, Ponto de Equilíbrio, Capital de Giro e DRE com exemplos reais de pequenas lojas.',
    tempoLeituraMin: 4,
    publicado: true,
    concluido: false,
    corpoMarkdown: `### Como organizar sua loja e ler os indicadores sem erro
Muitos negócios vendem bem todos os dias, mas chegam ao fim do mês sem dinheiro no caixa. Veja como usar os 4 principais indicadores do ALTHUS para evitar essa armadilha:

#### 1. Separe o dinheiro da loja do dinheiro da família
Defina um valor fixo de retirada mensal (pró-labore) nas **Configurações do Gestor**. Nunca pague contas pessoais direto com o dinheiro da gaveta do caixa.

#### 2. Margem de Contribuição e Ponto de Equilíbrio
- **Exemplo real (Padaria ou Mercearia):** Imagine que você vendeu **R$ 20.000,00** no mês. As mercadorias vendidas custaram **R$ 10.000,00** e as taxas de cartão/embalagens somaram **R$ 2.000,00**.
- Sobraram **R$ 8.000,00** (**40% de Margem de Contribuição**) para pagar o aluguel, a energia e os funcionários.
- Se as suas despesas fixas somam **R$ 6.000,00**, o seu **Ponto de Equilíbrio** é **R$ 15.000,00** de vendas. Acima disso, a loja começa a dar lucro de verdade!

#### 3. Capital de Giro: o fôlego do seu negócio
Se você compra do fornecedor para pagar em 15 dias, mas vende no crediário para receber em 30 dias, sua loja precisa de **Capital de Giro** no caixa para cobrir esses 15 dias de diferença. Acompanhe o cartão **Capital de Giro** na Visão Geral toda semana.`,
  },
];

export const AcademyView: React.FC<AcademyViewProps> = ({ role }) => {
  const [conteudos, setConteudos] = useState<AcademyConteudoDTO[]>(CONTEUDOS_INICIAIS);
  const [busca, setBusca] = useState('');
  const [conteudoAbertoId, setConteudoAbertoId] = useState<string | null>(null);

  // Editor do Founder (V-17)
  const [editorAberto, setEditorAberto] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editTitulo, setEditTitulo] = useState('');
  const [editResumo, setEditResumo] = useState('');
  const [editCorpo, setEditCorpo] = useState('');

  const conteudosFiltrados = useMemo(() => {
    if (!busca.trim()) return conteudos;
    const t = busca.toLowerCase();
    return conteudos.filter(
      (c) =>
        c.titulo.toLowerCase().includes(t) ||
        c.resumo.toLowerCase().includes(t)
    );
  }, [conteudos, busca]);

  const conteudoAtivo = conteudos.find((c) => c.id === conteudoAbertoId) || null;
  const totalConcluidos = conteudos.filter((c) => c.concluido).length;
  const progressoGeral =
    conteudos.length > 0 ? Math.round((totalConcluidos / conteudos.length) * 100) : 0;

  const toggleConcluido = (id: string) => {
    setConteudos((prev) =>
      prev.map((c) => (c.id === id ? { ...c, concluido: !c.concluido } : c))
    );
  };

  const abrirEditor = (c?: AcademyConteudoDTO) => {
    if (c) {
      setEditId(c.id);
      setEditTitulo(c.titulo);
      setEditResumo(c.resumo);
      setEditCorpo(c.corpoMarkdown);
    } else {
      setEditId(null);
      setEditTitulo('');
      setEditResumo('');
      setEditCorpo('');
    }
    setEditorAberto(true);
  };

  const salvarConteudoFounder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitulo.trim() || !editCorpo.trim()) return;

    if (editId) {
      setConteudos((prev) =>
        prev.map((c) =>
          c.id === editId
            ? {
                ...c,
                titulo: editTitulo.trim(),
                resumo: editResumo.trim(),
                corpoMarkdown: editCorpo,
              }
            : c
        )
      );
    } else {
      setConteudos((prev) => [
        ...prev,
        {
          id: `cont-${Date.now()}`,
          trilhaId: 'trilha-1',
          slug: `conteudo-${Date.now()}`,
          titulo: editTitulo.trim(),
          resumo: editResumo.trim(),
          tempoLeituraMin: 3,
          publicado: true,
          concluido: false,
          corpoMarkdown: editCorpo,
        },
      ]);
    }
    setEditorAberto(false);
  };

  return (
    <div className="space-y-6">
      {/* Aviso fixo "Conteúdo educativo" (V-17) */}
      <div className="p-3.5 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-[#0056B3] shrink-0" />
          <span className="text-xs font-extrabold text-[#1E3A8A] uppercase tracking-wide">
            Conteúdo educativo — Aprenda no seu ritmo com exemplos reais do comércio
          </span>
        </div>
        <span className="text-xs font-bold text-[#0056B3] tabular-nums">
          Progresso das trilhas: {totalConcluidos}/{conteudos.length} ({progressoGeral}%)
        </span>
      </div>

      {/* Cabeçalho + Busca por título + Botão de Edição para o Founder */}
      <div className="althus-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-[#0056B3] text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-[#1E293B] text-lg">
              Academy ALTHUS — Trilhas do Empreendedor
            </h2>
            <p className="text-xs text-[#64748B]">
              Guias curtos, diretos e sem jargão técnico para organizar sua empresa.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="relative flex items-center min-w-[240px]">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar conteúdo por título..."
              className="w-full pl-9 pr-3 py-2 min-h-[42px] rounded-xl border border-[#CBD5E1] text-xs bg-white focus:outline-none focus:border-[#0056B3]"
            />
          </label>

          {role === 'FOUNDER' && (
            <button
              type="button"
              onClick={() => abrirEditor()}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold transition"
            >
              <Plus className="w-4 h-4" />
              <span>Publicar Conteúdo (Founder)</span>
            </button>
          )}
        </div>
      </div>

      {/* Leitura de um artigo selecionado */}
      {conteudoAtivo ? (
        <div className="althus-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF2F7] pb-4">
            <button
              type="button"
              onClick={() => setConteudoAbertoId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0056B3] hover:underline"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar para as trilhas</span>
            </button>

            <div className="flex items-center gap-2">
              {role === 'FOUNDER' && (
                <button
                  type="button"
                  onClick={() => abrirEditor(conteudoAtivo)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-purple-200 text-purple-700 text-xs font-bold"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar (Founder)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => toggleConcluido(conteudoAtivo.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold transition ${
                  conteudoAtivo.concluido
                    ? 'bg-[#D1FAE5] text-[#047857]'
                    : 'bg-[#0056B3] hover:bg-[#004494] text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {conteudoAtivo.concluido ? 'Concluído!' : 'Marcar como concluído'}
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-3 max-w-3xl">
            <h3 className="text-xl font-extrabold text-[#1E293B]">{conteudoAtivo.titulo}</h3>
            <p className="text-xs text-[#64748B] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Leitura rápida: {conteudoAtivo.tempoLeituraMin} min</span>
            </p>

            <div className="pt-2 space-y-3 text-sm text-[#334155] leading-relaxed whitespace-pre-line">
              {conteudoAtivo.corpoMarkdown}
            </div>
          </div>
        </div>
      ) : (
        /* Grade de Trilhas e Conteúdos em Cartões (V-17) */
        <div className="althus-card-grid grid-cols-1 md:grid-cols-2">
          {conteudosFiltrados.map((c) => (
            <div
              key={c.id}
              className="althus-card p-6 flex flex-col justify-between hover:border-[#0056B3] transition"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EFF6FF] text-[#0056B3] text-xs font-bold">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Trilha Prática · {c.tempoLeituraMin} min</span>
                  </span>

                  {c.concluido && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#047857] text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Concluído
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-[#1E293B] text-base leading-snug">{c.titulo}</h3>
                <p className="text-xs text-[#64748B] leading-relaxed">{c.resumo}</p>
              </div>

              <div className="pt-4 mt-4 border-t border-[#EDF2F7] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setConteudoAbertoId(c.id)}
                  className="px-4 py-2 min-h-[40px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold transition"
                >
                  Ler guia completo
                </button>

                <button
                  type="button"
                  onClick={() => toggleConcluido(c.id)}
                  className="text-xs font-semibold text-[#64748B] hover:text-[#1E293B]"
                >
                  {c.concluido ? 'Desmarcar' : 'Marcar como concluído'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Edição / Publicação de Conteúdo para o Founder (V-17) */}
      {editorAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1128]/60 backdrop-blur-sm p-4">
          <form
            onSubmit={salvarConteudoFounder}
            className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-6 space-y-4 border border-[#E2E8F0]"
          >
            <h3 className="font-bold text-[#1E293B] text-base">
              {editId ? 'Editar Conteúdo Educativo' : 'Novo Conteúdo Educativo (Founder)'}
            </h3>

            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1">Título *</label>
              <input
                type="text"
                value={editTitulo}
                onChange={(e) => setEditTitulo(e.target.value)}
                className="w-full px-3.5 py-2 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1">
                Descrição curta *
              </label>
              <input
                type="text"
                value={editResumo}
                onChange={(e) => setEditResumo(e.target.value)}
                className="w-full px-3.5 py-2 min-h-[42px] rounded-xl border border-[#CBD5E1] text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E293B] mb-1">
                Conteúdo do guia (com exemplos práticos) *
              </label>
              <textarea
                rows={6}
                value={editCorpo}
                onChange={(e) => setEditCorpo(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#CBD5E1] text-sm"
                required
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditorAberto(false)}
                className="px-4 py-2 min-h-[40px] rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#475569]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] rounded-xl bg-purple-700 text-white text-xs font-bold"
              >
                Salvar e Publicar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
