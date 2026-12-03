import React, { useState, useMemo } from 'react';
import {
  Search,
  HelpCircle,
  Sparkles,
  UserCheck,
  CreditCard,
  ShoppingCart,
  FileSpreadsheet,
  BarChart3,
  ShieldCheck,
  GraduationCap,
  Headphones,
  ChevronDown,
  X,
  MessageCircle,
  Mail,
  Clock,
  ArrowRight,
  Layers,
  Tag,
} from 'lucide-react';
import {
  FaqCategoriaId,
  FaqCategoriaDTO,
  FaqItemDTO,
  UserRole,
  obterCategoriasFaq,
  buscarFaq,
  CONFIGURACAO_SUPORTE_MVP,
} from '@althus/shared';
import { TabId } from '../../components/Navigation';

export interface CentralAjudaViewProps {
  role: UserRole;
  onNavigate?: (tab: TabId) => void;
}

const SUGESTOES_BUSCA_RAPIDA: readonly string[] = [
  'PDV',
  'Ponto de equilíbrio',
  'XML',
  'Planilha CSV',
  'Sem internet',
  'Operador',
  'LGPD',
  'Assinatura',
];

function renderizarIconeCategoria(iconeNome: FaqCategoriaDTO['iconeNome'], className: string) {
  switch (iconeNome) {
    case 'Sparkles':
      return <Sparkles className={className} strokeWidth={1.8} />;
    case 'UserCheck':
      return <UserCheck className={className} strokeWidth={1.8} />;
    case 'CreditCard':
      return <CreditCard className={className} strokeWidth={1.8} />;
    case 'ShoppingCart':
      return <ShoppingCart className={className} strokeWidth={1.8} />;
    case 'FileSpreadsheet':
      return <FileSpreadsheet className={className} strokeWidth={1.8} />;
    case 'BarChart3':
      return <BarChart3 className={className} strokeWidth={1.8} />;
    case 'ShieldCheck':
      return <ShieldCheck className={className} strokeWidth={1.8} />;
    case 'GraduationCap':
      return <GraduationCap className={className} strokeWidth={1.8} />;
    case 'Headphones':
      return <Headphones className={className} strokeWidth={1.8} />;
    default:
      return <HelpCircle className={className} strokeWidth={1.8} />;
  }
}

/**
 * Renderiza trechos em negrito delimitados por **texto** com segurança (sem dangerouslySetInnerHTML).
 */
function renderizarTextoComNegrito(texto: string): React.ReactNode[] {
  const partes = texto.split(/(\*\*[^*]+\*\*)/g);
  return partes.map((parte, idx) => {
    if (parte.startsWith('**') && parte.endsWith('**') && parte.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#1E293B]">
          {parte.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{parte}</React.Fragment>;
  });
}

/**
 * Converte a string `respostaFormatada` do catálogo desacoplado em parágrafos e listas acessíveis.
 */
function renderizarRespostaFormatada(respostaFormatada: string): React.ReactNode {
  const blocos = respostaFormatada
    .split('\n\n')
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="space-y-3 text-sm text-[#334155] leading-relaxed">
      {blocos.map((bloco, idx) => {
        const linhas = bloco
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);

        const todasSaoLista = linhas.length > 0 && linhas.every((l) => l.startsWith('- '));

        if (todasSaoLista) {
          return (
            <ul key={idx} className="space-y-2 pl-1">
              {linhas.map((linha, lIdx) => (
                <li key={lIdx} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-[#0056B3] mt-2 shrink-0"
                  />
                  <span>{renderizarTextoComNegrito(linha.slice(2))}</span>
                </li>
              ))}
            </ul>
          );
        }

        return (
          <div key={idx} className="space-y-1.5">
            {linhas.map((linha, lIdx) =>
              linha.startsWith('- ') ? (
                <div key={lIdx} className="flex items-start gap-2.5 pl-1">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-[#0056B3] mt-2 shrink-0"
                  />
                  <span>{renderizarTextoComNegrito(linha.slice(2))}</span>
                </div>
              ) : (
                <p key={lIdx}>{renderizarTextoComNegrito(linha)}</p>
              )
            )}
          </div>
        );
      })}
    </div>
  );
}

export const CentralAjudaView: React.FC<CentralAjudaViewProps> = ({ role, onNavigate }) => {
  const [termoBusca, setTermoBusca] = useState<string>('');
  const [categoriaAtiva, setCategoriaAtiva] = useState<FaqCategoriaId | 'TODAS'>('TODAS');
  const [perguntasExpandidas, setPerguntasExpandidas] = useState<Record<string, boolean>>({
    'faq-sobre-01': true,
  });

  const categorias = useMemo(() => obterCategoriasFaq(), []);

  // Total base por categoria (sem filtro de busca) para exibir quando não há busca ativa
  const resultadoBase = useMemo(() => buscarFaq('', 'TODAS'), []);

  // Resultado dinâmico filtrado por termo e categoria na camada de domínio (@althus/shared)
  const resultadoBusca = useMemo(
    () => buscarFaq(termoBusca, categoriaAtiva),
    [termoBusca, categoriaAtiva]
  );

  const temBuscaAtiva = termoBusca.trim().length > 0;

  const MapaCategorias = useMemo(() => {
    const map = new Map<FaqCategoriaId, FaqCategoriaDTO>();
    for (const cat of categorias) {
      map.set(cat.id, cat);
    }
    return map;
  }, [categorias]);

  const alternarPergunta = (id: string) => {
    setPerguntasExpandidas((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const expandirTodasVisiveis = () => {
    const todasAbertas = resultadoBusca.itens.every((item) => perguntasExpandidas[item.id]);
    if (todasAbertas) {
      setPerguntasExpandidas({});
    } else {
      const novoMapa: Record<string, boolean> = {};
      for (const item of resultadoBusca.itens) {
        novoMapa[item.id] = true;
      }
      setPerguntasExpandidas(novoMapa);
    }
  };

  const selecionarCategoria = (catId: FaqCategoriaId) => {
    setCategoriaAtiva((prev) => (prev === catId ? 'TODAS' : catId));
  };

  const limparFiltros = () => {
    setTermoBusca('');
    setCategoriaAtiva('TODAS');
  };

  const podeAcessarAcaoRelacionada = (item: FaqItemDTO): boolean => {
    if (!item.abaRelacionada || !onNavigate) return false;
    if (role === 'FOUNDER') {
      return item.abaRelacionada === 'academy' || item.abaRelacionada === 'founder';
    }
    if (role === 'OPERADOR' && item.acaoApenasGestor) {
      return false;
    }
    return true;
  };

  // Agrupamento das perguntas filtradas por categoria para exibição organizada
  const gruposExibidos = useMemo(() => {
    const categoriasAlvo =
      categoriaAtiva === 'TODAS'
        ? categorias
        : categorias.filter((c) => c.id === categoriaAtiva);

    return categoriasAlvo
      .map((cat) => ({
        categoria: cat,
        perguntas: resultadoBusca.itens.filter((item) => item.categoriaId === cat.id),
      }))
      .filter((grupo) => grupo.perguntas.length > 0);
  }, [categorias, categoriaAtiva, resultadoBusca.itens]);

  const todasVisiveisExpandidas =
    resultadoBusca.itens.length > 0 &&
    resultadoBusca.itens.every((item) => Boolean(perguntasExpandidas[item.id]));

  const mailtoHref = `mailto:${CONFIGURACAO_SUPORTE_MVP.emailSuporte}?subject=${encodeURIComponent(
    CONFIGURACAO_SUPORTE_MVP.emailAssuntoPadrao
  )}`;

  return (
    <div className="space-y-6">
      {/* 1. HERO / BUSCA PRINCIPAL ("Como podemos ajudar?") */}
      <section
        aria-label="Pesquisa na Central de Ajuda"
        className="rounded-2xl bg-gradient-to-br from-[#0A1128] via-[#0D2344] to-[#0056B3] text-white p-6 lg:p-8 shadow-sm border border-white/10"
      >
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-[#00D2FF]">
            <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>Central de Ajuda · MVP</span>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Como podemos ajudar?
            </h2>
            <p className="text-sm text-slate-200">
              Encontre respostas para suas dúvidas sobre o Althus.
            </p>
          </div>

          {/* Barra de busca por palavras-chave */}
          <div className="relative">
            <label htmlFor="central-ajuda-search" className="sr-only">
              Buscar uma dúvida por palavra-chave ou pergunta
            </label>
            <Search
              className="w-5 h-5 text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.8}
            />
            <input
              id="central-ajuda-search"
              type="search"
              value={termoBusca}
              onChange={(e) => setTermoBusca(e.target.value)}
              placeholder="Buscar uma dúvida... (ex.: PDV, planilha CSV, XML, ponto de equilíbrio, senha)"
              className="w-full pl-12 pr-28 py-3.5 min-h-[50px] rounded-xl bg-white text-sm text-[#1E293B] placeholder-[#64748B] border-2 border-transparent focus:border-[#00D2FF] focus:outline-none shadow-lg"
            />
            {termoBusca && (
              <button
                type="button"
                onClick={() => setTermoBusca('')}
                aria-label="Limpar busca"
                className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg bg-[#F4F6F9] hover:bg-[#E2E8F0] text-xs font-semibold text-[#1E293B] transition"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.8} />
                <span>Limpar</span>
              </button>
            )}
          </div>

          {/* Sugestões rápidas de palavras-chave */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-slate-300 font-medium">Buscas frequentes:</span>
            {SUGESTOES_BUSCA_RAPIDA.map((sugestao) => {
              const ativo = termoBusca.toLowerCase() === sugestao.toLowerCase();
              return (
                <button
                  key={sugestao}
                  type="button"
                  onClick={() =>
                    setTermoBusca((prev) =>
                      prev.toLowerCase() === sugestao.toLowerCase() ? '' : sugestao
                    )
                  }
                  className={`px-2.5 py-1 min-h-[32px] rounded-lg text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#00D2FF] ${
                    ativo
                      ? 'bg-[#00D2FF] text-[#0A1128]'
                      : 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
                  }`}
                >
                  {sugestao}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. GRADE DE CATEGORIAS (9 Categorias do MVP) */}
      <section aria-labelledby="heading-categorias-faq" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#0056B3]" strokeWidth={1.8} />
            <h3
              id="heading-categorias-faq"
              className="text-base font-bold text-[#1E293B] uppercase tracking-wide"
            >
              Categorias
            </h3>
            <span className="text-xs text-[#64748B]">
              ({categorias.length} temas · {resultadoBase.totalEncontrados} perguntas publicadas)
            </span>
          </div>

          {categoriaAtiva !== 'TODAS' && (
            <button
              type="button"
              onClick={() => setCategoriaAtiva('TODAS')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg bg-[#DBEAFE] text-[#0056B3] text-xs font-bold hover:bg-[#BFDBFE] transition"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.8} />
              <span>Mostrar todas as categorias</span>
            </button>
          )}
        </div>

        <div className="althus-card-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {categorias.map((cat) => {
            const isSelected = categoriaAtiva === cat.id;
            const qtdTotalCat = resultadoBase.contagemPorCategoria[cat.id] || 0;
            const qtdFiltradaCat = resultadoBusca.contagemPorCategoria[cat.id] || 0;
            const qtdExibida = temBuscaAtiva ? qtdFiltradaCat : qtdTotalCat;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => selecionarCategoria(cat.id)}
                aria-pressed={isSelected}
                className={`althus-card p-5 text-left flex flex-col justify-between transition focus:outline-none focus:ring-2 focus:ring-[#0056B3] min-h-[124px] ${
                  isSelected
                    ? 'border-2 border-[#0056B3] bg-[#EFF6FF]/60 shadow-md'
                    : 'hover:border-[#0056B3]/60 hover:shadow-md'
                } ${temBuscaAtiva && qtdFiltradaCat === 0 ? 'opacity-60' : ''}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition ${
                        isSelected
                          ? 'bg-[#0056B3] text-white'
                          : 'bg-[#DBEAFE] text-[#0056B3]'
                      }`}
                    >
                      {renderizarIconeCategoria(cat.iconeNome, 'w-5 h-5')}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-[#1E293B] text-sm leading-snug truncate">
                        {cat.titulo}
                      </h4>
                      <span
                        className={`inline-block mt-1 text-xs font-bold px-2 py-0.5 rounded-md ${
                          isSelected
                            ? 'bg-[#0056B3] text-white'
                            : 'bg-[#F4F6F9] text-[#0056B3] border border-[#E2E8F0]'
                        }`}
                      >
                        {qtdExibida} {qtdExibida === 1 ? 'pergunta' : 'perguntas'}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[#64748B] mt-3 leading-relaxed">{cat.descricao}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. BARRA DE STATUS DO FILTRO E LISTA DE PERGUNTAS E RESPOSTAS EXPANSÍVEIS */}
      <section aria-labelledby="heading-perguntas-faq" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
          <div>
            <h3 id="heading-perguntas-faq" className="text-base font-bold text-[#1E293B]">
              {categoriaAtiva === 'TODAS'
                ? 'Perguntas Frequentes (FAQ)'
                : `Perguntas em: ${MapaCategorias.get(categoriaAtiva)?.titulo || ''}`}
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              {temBuscaAtiva ? (
                <>
                  Exibindo <strong>{resultadoBusca.totalEncontrados}</strong>{' '}
                  {resultadoBusca.totalEncontrados === 1
                    ? 'resultado encontrado'
                    : 'resultados encontrados'}{' '}
                  para <strong>"{termoBusca}"</strong>
                </>
              ) : (
                <>
                  Clique em qualquer pergunta abaixo para expandir a resposta passo a passo.
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {(temBuscaAtiva || categoriaAtiva !== 'TODAS') && (
              <button
                type="button"
                onClick={limparFiltros}
                className="px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#1E293B] transition"
              >
                Limpar filtros
              </button>
            )}

            {resultadoBusca.itens.length > 0 && (
              <button
                type="button"
                onClick={expandirTodasVisiveis}
                className="px-3 py-2 min-h-[40px] rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0056B3] text-xs font-bold text-[#0056B3] transition"
              >
                {todasVisiveisExpandidas ? 'Recolher todas' : 'Expandir todas'}
              </button>
            )}
          </div>
        </div>

        {/* Estado vazio quando a busca não encontra resultados */}
        {gruposExibidos.length === 0 ? (
          <div className="althus-card p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center mx-auto">
              <HelpCircle className="w-6 h-6" strokeWidth={1.8} />
            </div>
            <h4 className="text-base font-bold text-[#1E293B]">
              Nenhuma pergunta encontrada para os filtros selecionados
            </h4>
            <p className="text-xs text-[#64748B] max-w-md mx-auto">
              Tente buscar por termos mais simples (como <strong>PDV</strong>,{' '}
              <strong>estoque</strong>, <strong>planilha</strong> ou <strong>senha</strong>) ou
              limpe o filtro de categoria para pesquisar em toda a Central de Ajuda.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={limparFiltros}
                className="althus-btn-primary px-5 py-2.5 text-xs inline-flex items-center gap-2"
              >
                <span>Ver todas as 33 perguntas do FAQ</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {gruposExibidos.map(({ categoria, perguntas }) => (
              <div key={categoria.id} className="space-y-3">
                {/* Cabeçalho do grupo de categoria */}
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#DBEAFE] text-[#0056B3] flex items-center justify-center">
                      {renderizarIconeCategoria(categoria.iconeNome, 'w-4 h-4')}
                    </span>
                    <h4 className="font-bold text-[#1E293B] text-sm">{categoria.titulo}</h4>
                  </div>
                  <span className="text-xs font-semibold text-[#64748B]">
                    {perguntas.length} {perguntas.length === 1 ? 'pergunta' : 'perguntas'}
                  </span>
                </div>

                {/* Lista de acordeões da categoria */}
                <div className="space-y-2.5">
                  {perguntas.map((item) => {
                    const aberta = Boolean(perguntasExpandidas[item.id]);
                    const painelId = `faq-painel-${item.id}`;
                    const botaoId = `faq-botao-${item.id}`;
                    const mostrarAtalho = podeAcessarAcaoRelacionada(item);

                    return (
                      <div
                        key={item.id}
                        className={`althus-card overflow-hidden transition ${
                          aberta
                            ? 'border-[#0056B3] shadow-sm'
                            : 'hover:border-[#CBD5E1]'
                        }`}
                      >
                        <button
                          id={botaoId}
                          type="button"
                          onClick={() => alternarPergunta(item.id)}
                          aria-expanded={aberta}
                          aria-controls={painelId}
                          className="w-full px-5 py-4 min-h-[54px] flex items-center justify-between gap-4 text-left focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#0056B3] hover:bg-[#F8FAFC] transition"
                        >
                          <span className="font-bold text-sm text-[#1E293B] leading-snug">
                            {item.pergunta}
                          </span>
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition ${
                              aberta
                                ? 'bg-[#0056B3] text-white rotate-180'
                                : 'bg-[#F4F6F9] text-[#64748B]'
                            }`}
                          >
                            <ChevronDown className="w-4 h-4" strokeWidth={2} />
                          </span>
                        </button>

                        {aberta && (
                          <div
                            id={painelId}
                            role="region"
                            aria-labelledby={botaoId}
                            className="px-5 pb-5 pt-2 border-t border-[#EDF2F7] bg-white space-y-4"
                          >
                            {renderizarRespostaFormatada(item.respostaFormatada)}

                            {/* Rodapé da resposta: Palavras-chave + Atalho rápido para o módulo */}
                            <div className="pt-3 border-t border-[#F4F6F9] flex flex-wrap items-center justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Tag
                                  className="w-3.5 h-3.5 text-[#64748B] mr-0.5"
                                  strokeWidth={1.8}
                                />
                                {item.palavrasChave.slice(0, 5).map((kw) => (
                                  <button
                                    key={kw}
                                    type="button"
                                    onClick={() => setTermoBusca(kw)}
                                    title={`Pesquisar por "${kw}"`}
                                    className="px-2 py-0.5 rounded-md bg-[#F4F6F9] hover:bg-[#DBEAFE] text-[11px] font-medium text-[#64748B] hover:text-[#0056B3] transition"
                                  >
                                    {kw}
                                  </button>
                                ))}
                              </div>

                              {mostrarAtalho && item.abaRelacionada && onNavigate && (
                                <button
                                  type="button"
                                  onClick={() => onNavigate(item.abaRelacionada as TabId)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0056B3] text-xs font-bold transition"
                                >
                                  <span>
                                    {item.rotuloAcaoRelacionada || 'Ir para funcionalidade'}
                                  </span>
                                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.8} />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. BLOCO DE SUPORTE ("Não encontrou o que procurava?") */}
      <section
        aria-labelledby="heading-suporte-faq"
        className="althus-card p-6 lg:p-7 bg-gradient-to-r from-white via-[#F8FAFC] to-[#EFF6FF] border border-[#BFDBFE]"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#0056B3] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Headphones className="w-6 h-6" strokeWidth={1.8} />
            </div>
            <div className="space-y-1.5">
              <h3 id="heading-suporte-faq" className="text-lg font-extrabold text-[#1E293B]">
                {CONFIGURACAO_SUPORTE_MVP.tituloBloco}
              </h3>
              <p className="text-sm text-[#334155] font-medium">
                {CONFIGURACAO_SUPORTE_MVP.subtituloBloco}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B] pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0056B3]" strokeWidth={1.8} />
                  <span>{CONFIGURACAO_SUPORTE_MVP.horarioAtendimento}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={CONFIGURACAO_SUPORTE_MVP.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-bold shadow-sm transition focus:outline-none focus:ring-2 focus:ring-[#10B981]"
            >
              <MessageCircle className="w-4 h-4" strokeWidth={1.8} />
              <span>{CONFIGURACAO_SUPORTE_MVP.whatsappRotulo}</span>
            </a>

            <a
              href={mailtoHref}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#0056B3] hover:bg-[#004494] text-white text-xs font-bold shadow-sm transition focus:outline-none focus:ring-2 focus:ring-[#0056B3]"
            >
              <Mail className="w-4 h-4" strokeWidth={1.8} />
              <span>E-mail ({CONFIGURACAO_SUPORTE_MVP.emailSuporte})</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};

