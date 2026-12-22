/**
 * ALTHUS — Tipos e Contratos Compartilhados (MVP v1.1 + Plano de Implementação 2)
 */

export type UserRole = 'DONO' | 'OPERADOR' | 'FOUNDER';

export interface UsuarioDTO {
  id: string;
  empresaId: string;
  nome: string;
  email: string;
  username?: string;
  role: UserRole;
  ativo: boolean;
  emailConfirmado?: boolean;
  senhaTemporaria?: boolean;
  ultimoAcesso?: string;
  preferenciasUi?: {
    sidebarCollapsed?: boolean;
  };
  mfaEnabled?: boolean;
  createdAt: string;
  deletedAt?: string;
  isDeleted?: boolean;
}

export interface AcessoOperadorDTO {
  id: string;
  empresaId: string;
  usuarioId: string;
  evento: 'LOGIN_SUCESSO' | 'LOGIN_FALHA' | 'BLOQUEIO_TEMPORARIO' | 'LOGOUT' | 'SENHA_REDEFINIDA';
  dataHora: string;
  detalhe?: string;
}

export interface EmpresaDTO {
  id: string;
  nomeFantasia: string;
  razaoSocial?: string;
  codigoAcesso?: string;
  documentoMasked: string; // Ex: ***.456.789-** ou **.***.123/0001-**
  estado: string;
  tipoNegocio: string;
  regimeTributario?: string;
  saldoInicialCaixa: number;
  diasFuncionamentoMes: number;
  limiteDescontoOperador: number; // Ex: 10% = 10
  retiradaMensalDono?: number;
  aliquotaImpostoLucro?: number;
  depreciacaoMensal?: number;
  jurosMensais?: number;
  onboardingConcluido?: boolean;
  onboardingEtapa?: number;
  featureFlags?: {
    metasPlanoAcao?: boolean;
  };
  planoAssinatura?: PlanoAssinatura;
  statusAssinatura?: StatusAssinatura;
  version?: number;
  createdAt: string;
  deletedAt?: string;
  isDeleted?: boolean;
}

export type UnidadeMedida = 'un' | 'kg';

export interface ProdutoVariacaoDTO {
  id: string;
  produtoId: string;
  empresaId: string;
  tamanho: string;
  cor: string;
  codigoBarras?: string;
  custoUnitarioProprio?: number;
  precoVendaProprio?: number;
  estoqueAtual: number;
  estoqueMinimo: number;
  ativo: boolean;
  // Valores efetivos (herdados do produto se não preenchidos)
  custoEfetivo?: number;
  precoEfetivo?: number;
  deletedAt?: string;
  isDeleted?: boolean;
}

export interface ProdutoDTO {
  id: string;
  empresaId: string;
  nome: string;
  categoria: string;
  codigoBarras?: string;
  unidade: UnidadeMedida;
  custoUnitario: number;
  precoVenda: number;
  estoqueAtual: number;
  estoqueMinimo: number;
  ativo: boolean;
  possuiVariacoes: boolean;
  variacoes?: ProdutoVariacaoDTO[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  isDeleted?: boolean;
}

export type TipoDespesa = 'FIXA' | 'VARIAVEL';
export type StatusDespesa = 'PENDENTE' | 'PAGA';

export type CategoriaDespesa =
  | 'MERCADORIA'
  | 'PESSOAL'
  | 'ALUGUEL'
  | 'ENERGIA_AGUA'
  | 'TAXAS_CARTAO'
  | 'EMBALAGEM'
  | 'FRETE'
  | 'MANUTENCAO'
  | 'IMPOSTOS_TAXAS'
  | 'RETIRADA_DONO'
  | 'OUTRAS';

export interface DespesaDTO {
  id: string;
  empresaId: string;
  descricao: string;
  tipo: TipoDespesa;
  categoria: CategoriaDespesa;
  valor: number;
  dataCompetencia: string;
  dataVencimento: string;
  status: StatusDespesa;
  dataPagamento?: string;
  formaPagamento?: string;
  recorrenteId?: string;
  version?: number;
  createdAt: string;
  updatedAt?: string;
  deletedAt?: string;
  isDeleted?: boolean;
}

export interface FornecedorDTO {
  id: string;
  empresaId: string;
  nome: string;
  razaoSocial?: string;
  documentoMasked?: string;
  categoria?: string;
  contatoNome?: string;
  telefone?: string;
  email?: string;
  endereco?: string;
  prazoEntregaDias?: number;
  condicaoPagamento?: string;
  observacoes?: string;
  ativo: boolean;
  totalComprado?: number;
  quantidadeCompras?: number;
  version: number;
  createdAt: string;
  updatedAt?: string;
  deletedAt?: string;
  isDeleted?: boolean;
}

export interface CompraDTO {
  id: string;
  empresaId: string;
  usuarioId: string;
  fornecedorNome: string;
  numeroNota?: string;
  chaveNfe?: string;
  dataCompra: string;
  valorTotal: number;
  formaPagamento: string;
  status: 'CONFIRMADA' | 'CANCELADA';
  observacoes?: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  isDeleted?: boolean;
}

export interface DespesaRecorrenteDTO {
  id: string;
  empresaId: string;
  descricao: string;
  tipo: TipoDespesa;
  categoria: CategoriaDespesa;
  valor: number;
  diaVencimento: number;
  ativo: boolean;
  deletedAt?: string;
  isDeleted?: boolean;
}

export type FormaPagamento = 'DINHEIRO' | 'PIX' | 'DEBITO' | 'CREDITO' | 'A_PRAZO';
export type OrigemVenda = 'IMPORTACAO' | 'PDV_NATIVO';
export type StatusVenda = 'CONFIRMADA' | 'CANCELADA' | 'DEVOLVIDA';

export interface ItemVendaDTO {
  id: string;
  vendaId: string;
  produtoId: string;
  variacaoId?: string;
  produtoNome: string;
  tamanho?: string;
  cor?: string;
  quantidade: number;
  precoUnitario: number;
  custoUnitarioMomento: number;
  valorDesconto: number;
  valorTotal: number;
}

export interface VendaDTO {
  id: string;
  numeroSequencial?: number;
  empresaId: string;
  usuarioId: string;
  operadorNome?: string;
  clienteId?: string;
  clienteNome?: string;
  origem: OrigemVenda;
  status: StatusVenda;
  valorBruto: number;
  valorDesconto: number;
  valorLiquido: number;
  formaPagamento: FormaPagamento;
  dataHoraVenda: string;
  motivoCancelamento?: string;
  itens?: ItemVendaDTO[];
  deletedAt?: string;
  isDeleted?: boolean;
}

export interface ClienteDTO {
  id: string;
  empresaId: string;
  nome: string;
  documento?: string;
  documentoMasked?: string;
  telefone?: string;
  email?: string;
  endereco?: string;
  observacoes?: string;
  limiteCredito?: number;
  saldoDevedor?: number;
  totalComprado?: number;
  possuiVendas?: boolean;
  possuiSaldoVencido?: boolean;
  consentimentoLgpd: {
    aceito: boolean;
    dataHora: string;
    finalidade: string;
    registradoPor: string;
  };
  anonimizado: boolean;
  version?: number;
  createdAt: string;
  updatedAt?: string;
  deletedAt?: string;
  isDeleted?: boolean;
}

// -------------------------------------------------------------
// Tipos de Salvaguarda Contra Exclusão Destrutiva (Regra 1)
// Protocolo de Verificação em 3 Etapas Consecutivas
// -------------------------------------------------------------
export type RecursoDestrutivel = 'PRODUTO' | 'DESPESA' | 'CLIENTE' | 'FORNECEDOR' | 'COMPRA' | 'OPERADOR' | 'EMPRESA';

export interface DestructiveActionImpact {
  recurso: RecursoDestrutivel;
  recursoId: string;
  descricaoRecurso: string;
  impactoDescricao: string;
  registrosVinculadosImpactados: number;
  alternativaSugerida: 'SOFT_DELETE' | 'BACKUP';
}

export interface DestructiveActionChallenge {
  challengeId: string;
  etapaAtual: 1 | 2 | 3;
  proximaEtapa: 2 | 3 | 'CONCLUIDO';
  impacto: DestructiveActionImpact;
  fraseConfirmacaoObrigatoria: string;
  expiraEm: string;
}

export interface DestructiveActionRequest {
  challengeId?: string;
  etapa: 1 | 2 | 3;
  recurso: RecursoDestrutivel;
  recursoId: string;
  fraseDigitada?: string;
  justificativa?: string;
  senhaDono?: string;
  preferirSoftDelete?: boolean;
}

export interface DestructiveActionResponse {
  sucesso: boolean;
  mensagem: string;
  desafio?: DestructiveActionChallenge;
  operacaoRealizada?: 'SOFT_DELETE' | 'HARD_DELETE';
}

// -------------------------------------------------------------
// Indicadores Financeiros (F-07 / Seção 7)
// -------------------------------------------------------------

export type EstadoIndicador = 'OK' | 'INCOMPLETO' | 'ASSUMIDO';

export interface IndicadorValor<T = number> {
  valor: T;
  disponivel: boolean;
  estado?: EstadoIndicador;
  motivoIndisponibilidade?: string;
  limiteDeclarado?: string;
  itensFaltantes?: string[];
  abaCorrecao?: string;
  valorAssumidoAviso?: string;
  variacaoPeriodoAnteriorPct?: number;
}

export interface RelatorioIndicadoresDTO {
  periodo: {
    inicio: string;
    fim: string;
  };
  // Vendas
  faturamento: IndicadorValor<number>;
  numeroVendas: IndicadorValor<number>;
  ticketMedio: IndicadorValor<number>;
  vendasPorDiaSemana: Record<string, number>;
  vendasPorHorario: Record<number, number>;
  descontosConcedidos: IndicadorValor<{ valor: number; percentual: number }>;

  // Resultado & Margens
  cmv: IndicadorValor<number>;
  lucroBruto: IndicadorValor<number>;
  margemBrutaPercentual: IndicadorValor<number>;
  despesasFixas: IndicadorValor<number>;
  despesasVariaveis: IndicadorValor<number>;
  resultadoGerencial: IndicadorValor<number>;
  resultadoAposRetirada: IndicadorValor<number>;

  // Novos Indicadores (V-14 / B-10)
  capitalDeGiro: IndicadorValor<number>;
  ebitdaGerencial: IndicadorValor<number>;
  lucroLiquidoGerencial: IndicadorValor<number>;

  // Análise Custo-Volume-Lucro
  margemContribuicaoPercentual: IndicadorValor<number>;
  pontoEquilibrioMensal: IndicadorValor<number>;
  pontoEquilibrioDiario: IndicadorValor<number>;
  percentualPontoEquilibrioAtingido: IndicadorValor<number>;

  // Fluxo de Caixa & Vencimentos
  fluxoCaixaEntradas: number;
  fluxoCaixaSaidas: number;
  saldoCaixaAtual: number;
  vencimentosProximos7Dias: IndicadorValor<number>;

  // Estoque
  valorEstoqueCusto: IndicadorValor<number>;
  giroEstoque: IndicadorValor<number>;
  coberturaEstoqueDias: IndicadorValor<number>;
  estoqueParado: IndicadorValor<{ valorTotalCusto: number; quantidadeProdutos: number }>;
}

// -------------------------------------------------------------
// DRE Gerencial (V-13 / B-11) e Evolução de Despesas (V-07 / B-09)
// -------------------------------------------------------------

export interface DreLinhaDTO {
  id: string;
  codigo: string;
  titulo: string;
  nivel: 1 | 2;
  tipoLinha: 'RECEITA' | 'DEDUCAO' | 'CUSTO' | 'SUBTOTAL' | 'DESPESA' | 'TOTAL' | 'MEMORIA';
  valorAtual: number;
  valorAnterior: number;
  variacaoPct: number;
  percentualReceitaLiquida: number;
  estado: EstadoIndicador;
  itensFaltantes?: string[];
  valorAssumidoAviso?: string;
  abaCorrecao?: string;
  ajuda: {
    significado: string;
    comoCalculado: string;
    dadosUsados: string;
    limitacoes: string;
  };
}

export interface RelatorioDreDTO {
  periodoAtual: { inicio: string; fim: string; rotulo: string };
  periodoAnterior: { inicio: string; fim: string; rotulo: string };
  avisoFixo: string;
  linhas: DreLinhaDTO[];
  possuiDadosFaltantes: boolean;
  itensFaltantesGerais: string[];
}

export interface EvolucaoMensalDespesaDTO {
  competencia: string; // YYYY-MM
  rotuloMes: string;   // Ex: 'Jan/26'
  fixas: number;
  variaveis: number;
  total: number;
  porCategoria: Record<string, number>;
}

// -------------------------------------------------------------
// Academy / Conteúdos (V-17 / B-16), Assinatura (V-18) e Founder (V-16)
// -------------------------------------------------------------

export interface AcademyTrilhaDTO {
  id: string;
  slug: string;
  titulo: string;
  descricaoCurta: string;
  ordem: number;
  publicada: boolean;
}

export interface AcademyConteudoDTO {
  id: string;
  trilhaId: string;
  slug: string;
  titulo: string;
  resumo: string;
  corpoMarkdown: string;
  videoUrl?: string;
  indicadorRelacionado?: string;
  tempoLeituraMin: number;
  publicado: boolean;
  concluido?: boolean;
}

export type PlanoAssinatura = 'ESSENCIAL' | 'PROFISSIONAL' | 'ENTERPRISE';
export type PeriodicidadePlano = 'MENSAL' | 'ANUAL';
export type StatusAssinatura =
  | 'TRIAL'
  | 'TRIAL_EXPIRADO'
  | 'ATIVA'
  | 'ATRASADA'
  | 'INADIMPLENTE'
  | 'SUSPENSA'
  | 'CANCELADA';

export type FeatureKey =
  | 'PDV'
  | 'PRODUTOS_ESTOQUE'
  | 'CLIENTES'
  | 'DADOS_EMISSAO'
  | 'CAIXA_DESPESAS'
  | 'DASHBOARD_ESSENCIAL'
  | 'CENTRAL_AJUDA'
  | 'OPERADORES'
  | 'DRE_GERENCIAL'
  | 'PRECIFICACAO'
  | 'CONTAS_RECEBER'
  | 'DEVOLUCOES'
  | 'COMPRAS'
  | 'ACADEMY'
  | 'IA_INSIGHTS'
  | 'NFE_XML'
  | 'IMPORTACAO_LOTE'
  | 'MULTI_LOJAS'
  | 'AUDITORIA_ESTENDIDA';

export interface AvaliacaoAssinaturaDTO {
  statusEfetivo: StatusAssinatura;
  acessoPermitido: boolean;
  emPeriodoTeste: boolean;
  diasRestantesTrial: number;
  trialFim?: string;
  motivoBloqueio?: 'TRIAL_EXPIRADO' | 'ASSINATURA_SUSPENSA' | 'ASSINATURA_CANCELADA';
  funcionalidadesLiberadas: FeatureKey[];
  limiteOperadores: number | null; // null = ilimitado
}

export interface AssinaturaDTO {
  id: string;
  empresaId: string;
  plano: PlanoAssinatura;
  periodicidade?: PeriodicidadePlano;
  status: StatusAssinatura;
  valorMensal: number;
  valorCobranca?: number;
  metodoPagamento: string;
  proximoVencimento: string;
  trialInicio?: string;
  trialFim?: string;
  trialUtilizado?: boolean;
  gracePeriodFim?: string;
  cancelAtPeriodEnd?: boolean;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  stripePriceId?: string;
  avaliacao?: AvaliacaoAssinaturaDTO;
  version?: number;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string;
  isDeleted?: boolean;
}

export interface FaturaAssinaturaDTO {
  id: string;
  empresaId: string;
  competencia: string;
  valor: number;
  vencimento: string;
  status: 'PAGA' | 'PENDENTE' | 'VENCIDA' | 'CANCELADA';
  dataPagamento?: string;
  metodoPagamento: string;
  stripeInvoiceId?: string;
  faturaUrl?: string;
}

export interface FounderSaaSMetricsDTO {
  mrr: IndicadorValor<number>;
  arr: IndicadorValor<number>;
  assinaturasAtivas: IndicadorValor<number>;
  receitaTotal: IndicadorValor<number>;
  churnPct: IndicadorValor<number>;
  ltv: IndicadorValor<number>;
  cac: IndicadorValor<number>;
  dau: IndicadorValor<number>;
  mau: IndicadorValor<number>;
  evolucaoMensal: Array<{
    mes: string;
    mrr: number;
    churnPct: number;
    usuariosAtivos: number;
  }>;
  funilAtivacao: Array<{
    etapa: string;
    empresas: number;
    percentual: number;
  }>;
  usoFuncionalidades: Array<{
    funcionalidade: string;
    acessosMes: number;
    empresasAtivasPct: number;
    classificacao: 'MAIS_USADA' | 'MENOS_USADA';
  }>;
  clientesPorPlano: Array<{
    plano: 'ESSENCIAL' | 'PROFISSIONAL' | 'ENTERPRISE';
    quantidade: number;
    mrrPlano: number;
  }>;
}

/**
 * Textos oficiais de ajuda da Seção 5 (para o empreendedor - linguagem simples e sem jargão).
 */
export const TEXTOS_AJUDA_EMPREENDEDOR = {
  DESPESAS_FIXAS: {
    titulo: 'Despesas fixas',
    significado:
      'São os gastos que você paga todo mês, vendendo muito ou pouco, como aluguel, salários, internet e contador.',
    comoCalculado: 'Soma das despesas classificadas como fixas no período selecionado.',
    dadosUsados: 'Lançamentos de despesas com tipo "Fixa" (exceto compra de mercadoria e retirada do dono).',
    limitacoes: 'Se houver contas fixas ainda não cadastradas no mês, o valor ficará abaixo do real.',
    indicadorSlug: 'despesas-fixas',
  },
  DESPESAS_VARIAVEIS: {
    titulo: 'Despesas variáveis',
    significado:
      'São os gastos que sobem e descem junto com as vendas, como comissão, taxa de cartão, embalagem e frete.',
    comoCalculado: 'Soma das despesas classificadas como variáveis no período selecionado.',
    dadosUsados: 'Lançamentos de despesas com tipo "Variável" no período.',
    limitacoes: 'Taxas de maquininha não lançadas em despesas reduzem a precisão deste número.',
    indicadorSlug: 'despesas-variaveis',
  },
  POR_QUE_SEPARAR_DESPESAS: {
    titulo: 'Por que separar despesas fixas e variáveis',
    significado:
      'Separar as duas ajuda a saber quanto você precisa vender para pagar as contas (ponto de equilíbrio) e onde dá para economizar.',
    comoCalculado: 'Classificação direta no cadastro de cada despesa entre Fixa e Variável.',
    dadosUsados: 'Cadastro de contas a pagar e despesas do período.',
    limitacoes: 'Se alguma despesa ficar sem tipo definido, o cálculo do ponto de equilíbrio fica bloqueado até a correção.',
  },
  TOTAL_DESPESAS: {
    titulo: 'Total de despesas',
    significado:
      'Soma de todas as despesas do período, sem contar a compra de mercadoria para revender.',
    comoCalculado: 'Despesas Fixas + Despesas Variáveis do período.',
    dadosUsados: 'Todas as despesas operacionais ativas da competência escolhida.',
    limitacoes: 'Não inclui compras de mercadoria para revenda (que entram no custo das vendas).',
  },
  EVOLUCAO_MENSAL_DESPESAS: {
    titulo: 'Evolução mensal de despesas',
    significado:
      'Mostra como seus gastos fixos e variáveis mudaram mês a mês. Compare com as vendas do mesmo período.',
    comoCalculado: 'Soma mensal das despesas fixas e variáveis ao longo dos últimos 12 meses.',
    dadosUsados: 'Histórico de despesas por mês de competência nos últimos 12 meses (incluindo meses zerados).',
    limitacoes: 'Meses anteriores sem lançamentos aparecem zerados no gráfico.',
  },
  MARGEM_CONTRIBUICAO: {
    titulo: 'Margem de contribuição',
    significado:
      'De cada R$ 100 vendidos, quanto sobra para pagar as despesas fixas e gerar lucro, depois da mercadoria e das despesas variáveis.',
    comoCalculado: '(Receita Líquida − Custo das Mercadorias Vendidas − Despesas Variáveis) ÷ Receita Líquida × 100.',
    dadosUsados: 'Vendas confirmadas, custo das mercadorias vendidas e despesas variáveis do período.',
    limitacoes: 'Exige que os produtos vendidos tenham preço de custo cadastrado.',
    indicadorSlug: 'margem-contribuicao',
  },
  CAPITAL_DE_GIRO: {
    titulo: 'Capital de giro',
    significado:
      'É o dinheiro que sua empresa tem para tocar o dia a dia: caixa, o que os clientes devem e estoque, menos o que você precisa pagar. Se estiver negativo, as contas a pagar superam o que você tem.',
    comoCalculado: '(Saldo em Caixa + Contas a Receber em Aberto + Estoque a Preço de Custo) − Contas a Pagar Pendentes.',
    dadosUsados: 'Saldo atual de caixa, crediário/títulos a receber, estoque valorizado a custo e despesas pendentes.',
    limitacoes: 'Produtos ativos sem custo informado não entram na soma do estoque até serem corrigidos.',
    indicadorSlug: 'capital-de-giro',
  },
  LUCRO_LIQUIDO_GERENCIAL: {
    titulo: 'Lucro líquido (gerencial)',
    significado:
      'É o que sobra depois de tirar da receita o custo das mercadorias, as despesas, o pró-labore, os juros e os impostos sobre o lucro. É uma conta gerencial e não substitui a contabilidade.',
    comoCalculado: 'EBITDA (gerencial) − Depreciação − Juros − Impostos sobre o Lucro − Retirada do Dono (Pró-labore).',
    dadosUsados: 'Vendas, custo de mercadorias, despesas fixas e variáveis, retirada do dono, depreciação, juros e impostos configurados.',
    limitacoes: 'Demonstração gerencial para apoio à decisão; não substitui a escrituração contábil oficial.',
    indicadorSlug: 'lucro-liquido-gerencial',
  },
  EBITDA_GERENCIAL: {
    titulo: 'EBITDA (gerencial)',
    significado:
      'Mostra o resultado da operação antes de juros, impostos sobre o lucro e depreciação. Serve para comparar a operação sem o peso de financiamentos e impostos.',
    comoCalculado: 'Receita Líquida de Vendas − Custo das Mercadorias Vendidas (CMV) − Despesas Fixas e Variáveis Operacionais.',
    dadosUsados: 'Vendas confirmadas, custo das mercadorias e despesas operacionais do período.',
    limitacoes: 'Quando a depreciação não é informada nas configurações, usamos zero como valor assumido.',
    indicadorSlug: 'ebitda-gerencial',
  },
  DRE_GERENCIAL: {
    titulo: 'DRE (Demonstração do Resultado Gerencial)',
    significado:
      'Mostra linha por linha como o dinheiro das vendas se transforma em lucro ou prejuízo após descontar mercadorias, despesas variáveis, despesas fixas e pró-labore.',
    comoCalculado: 'Receita Bruta − Deduções = Receita Líquida − CMV = Lucro Bruto − Despesas Variáveis = Margem de Contribuição − Despesas Fixas = EBITDA − Pró-labore/Depreciação/Juros/Impostos = Lucro Líquido.',
    dadosUsados: 'Vendas, custos de produtos, despesas operacionais e parâmetros da operação.',
    limitacoes: 'Demonstração gerencial, não substitui a contabilidade.',
    indicadorSlug: 'dre-gerencial',
  },
  PONTO_EQUILIBRIO: {
    titulo: 'Ponto de equilíbrio',
    significado:
      'É o faturamento mínimo que a loja precisa vender no mês para pagar todas as contas fixas e o custo das mercadorias, sem ficar no prejuízo.',
    comoCalculado: 'Despesas Fixas ÷ Margem de Contribuição (%).',
    dadosUsados: 'Despesas fixas, vendas e custos variáveis do período.',
    limitacoes: 'Exige despesas fixas e margem de contribuição positiva para ser calculado.',
    indicadorSlug: 'ponto-equilibrio',
  },
  MRR: {
    titulo: 'MRR (Receita Recorrente Mensal)',
    significado: 'Soma das mensalidades de todas as assinaturas ativas da plataforma no mês.',
    comoCalculado: 'Soma do valor mensal de cada empresa com status Ativa.',
    dadosUsados: 'Assinaturas ativas por plano.',
    limitacoes: 'Não inclui taxas avulsas ou empresas inadimplentes/suspensas.',
  },
  ARR: {
    titulo: 'ARR (Receita Recorrente Anual)',
    significado: 'Projeção anual da receita recorrente mantendo o ritmo atual de assinaturas.',
    comoCalculado: 'MRR × 12 meses.',
    dadosUsados: 'MRR atual.',
    limitacoes: 'Projeção linear baseada no MRR do mês corrente.',
  },
  CHURN: {
    titulo: 'Churn (Taxa de Cancelamento)',
    significado: 'Percentual de empresas clientes que cancelaram a assinatura no período.',
    comoCalculado: '(Cancelamentos no Período ÷ Base Inicial de Assinantes) × 100.',
    dadosUsados: 'Histórico de status das assinaturas.',
    limitacoes: 'Medido sobre o período filtrado.',
  },
  LTV: {
    titulo: 'LTV (Valor do Tempo de Vida do Cliente)',
    significado: 'Receita média total que uma empresa cliente gera durante todo o tempo em que permanece assinante.',
    comoCalculado: 'Ticket Médio Mensal por Assinante ÷ Taxa de Churn Mensal.',
    dadosUsados: 'MRR, número de assinaturas ativas e taxa de cancelamento.',
    limitacoes: 'Quando o churn do mês é zero, utiliza taxa mínima de referência de 2,5%.',
  },
  CAC: {
    titulo: 'CAC (Custo de Aquisição de Cliente)',
    significado: 'Quanto foi investido em marketing e vendas, em média, para conquistar cada nova empresa cliente.',
    comoCalculado: 'Investimento de Marketing do Período ÷ Novos Clientes Conquistados no Período.',
    dadosUsados: 'Investimento de marketing informado pelo Founder e novas assinaturas.',
    limitacoes: 'Exige que o investimento de marketing do período seja informado.',
  },
} as const;

// -------------------------------------------------------------
// Calculadora de Precificação (F-29 / Seção 5.12)
// -------------------------------------------------------------

export type TipoArredondamento = 'NENHUM' | 'PROXIMO_005' | 'TERMINADO_90';

export interface ParametrosPrecificacao {
  custoUnitario: number;
  despesasVariaveisPercentual: number; // DV%
  despesasFixasPercentual: number;    // DF%
  margemLucroDesejadaPercentual: number; // ML%
  arredondamento?: TipoArredondamento;
  precoReferenciaMercado?: number;
  precoAtualProduto?: number;
}

export interface ResultadoPrecificacaoDTO {
  somaPercentuais: number;
  markupDivisor: number;
  markupMultiplicador: number;
  precoSugeridoBruto: number;
  precoSugeridoFinal: number;
  precoEquilibrio: number;
  precoContribuicao: number;
  descontoMaximoSemPrejuizoPercentual: number;
  conferencia: {
    parcelaVariaveis: number;
    parcelaFixas: number;
    parcelaLucro: number;
    custoMercadoria: number;
    total: number;
  };
  analisePrecoAtual?: {
    margemContribuicaoPercentual: number;
    margemLucroPercentual: number;
    diferencaParaSugerido: number;
  };
  analiseConcorrencia?: {
    diferencaParaReferencia: number;
    margemNoPrecoReferencia: number;
  };
}

// -------------------------------------------------------------
// Alertas por Regras (F-08 / Seção 5.11)
// -------------------------------------------------------------

export type AlertaId =
  | 'A1' // Estoque mínimo
  | 'A2' // Estoque parado > 60 dias
  | 'A3' // Faturamento abaixo do ponto de equilíbrio proporcional
  | 'A4' // Queda de margem bruta >= 3 p.p.
  | 'A5' // Contas a vencer > saldo de caixa
  | 'A6' // Descontos acima do teto
  | 'A7' // Cobertura < 7 dias
  | 'A8' // Preço de venda abaixo do custo
  | 'A9' // Fiado vencido (Onda 3)
  | 'A10'; // Preço abaixo do equilíbrio

export type NivelAlerta = 'CRITICO' | 'ATENCAO' | 'INFORMATIVO';

export interface AlertaDTO {
  id: AlertaId;
  nivel: NivelAlerta;
  titulo: string;
  mensagem: string;
  dadosMinimosPresentes: boolean;
  indicadorOrigem?: string;
  valoresUsados: Record<string, number | string>;
  dataHoraGeracao: string;
}
