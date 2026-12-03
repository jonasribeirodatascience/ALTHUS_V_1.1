/**
 * ALTHUS by DATALIS — Estrutura Desacoplada de Conteúdo da Central de Ajuda (FAQ - MVP v1.1)
 *
 * Diretrizes arquiteturais:
 * - Conteúdo 100% separado da camada de componentes React (permite atualização sem alterar a UI).
 * - Regra 1 (Salvaguarda Contra Exclusão Destrutiva): Ciclo de vida controlado via `statusPublicacao`
 *   ('PUBLICADO' | 'RASCUNHO' | 'ARQUIVADO'), sem exclusão física de registros.
 * - Regra 3 (Segurança e Restrição no Nível da Fonte): As funções de leitura e busca filtram na origem
 *   exclusivamente os itens com `statusPublicacao === 'PUBLICADO'`.
 * - Valores monetários nos exemplos formatados em pt-BR (R$ 1.250,00) e baseados em dados fictícios.
 */

export type FaqCategoriaId =
  | 'sobre-althus'
  | 'cadastro-acesso'
  | 'planos-pagamentos'
  | 'pdv-vendas'
  | 'importacao-planilhas'
  | 'indicadores-metas'
  | 'seguranca-privacidade'
  | 'educacao-empresarial'
  | 'suporte-atendimento';

export type FaqStatusPublicacao = 'PUBLICADO' | 'RASCUNHO' | 'ARQUIVADO';

export interface FaqCategoriaDTO {
  id: FaqCategoriaId;
  titulo: string;
  descricao: string;
  iconeNome:
    | 'Sparkles'
    | 'UserCheck'
    | 'CreditCard'
    | 'ShoppingCart'
    | 'FileSpreadsheet'
    | 'BarChart3'
    | 'ShieldCheck'
    | 'GraduationCap'
    | 'Headphones';
  ordem: number;
}

export interface FaqItemDTO {
  /** Identificador único e imutável da pergunta */
  id: string;
  /** Identificador da categoria à qual pertence */
  categoriaId: FaqCategoriaId;
  /** Pergunta clara em linguagem do empreendedor */
  pergunta: string;
  /** Resposta em texto formatado (suporta parágrafos, listas com "- " e destaques "**texto**") */
  respostaFormatada: string;
  /** Palavras-chave para indexação e busca rápida */
  palavrasChave: string[];
  /** Status de publicação (Regra 1 e Regra 3: apenas 'PUBLICADO' é exposto ao usuário final) */
  statusPublicacao: FaqStatusPublicacao;
  /** Ordem de exibição dentro da categoria */
  ordem: number;
  /** Aba opcional do sistema para atalho de ação direta */
  abaRelacionada?: string;
  /** Rótulo do botão de atalho para a aba relacionada */
  rotuloAcaoRelacionada?: string;
  /** Indica se a aba relacionada é exclusiva do perfil Gestor (DONO) */
  acaoApenasGestor?: boolean;
}

export interface ConfiguracaoSuporteDTO {
  tituloBloco: string;
  subtituloBloco: string;
  whatsappUrl: string;
  whatsappRotulo: string;
  emailSuporte: string;
  emailAssuntoPadrao: string;
  horarioAtendimento: string;
  tempoMedioResposta: string;
}

export interface ResultadoBuscaFaqDTO {
  itens: FaqItemDTO[];
  totalEncontrados: number;
  contagemPorCategoria: Record<FaqCategoriaId, number>;
}

export const CONFIGURACAO_SUPORTE_MVP: ConfiguracaoSuporteDTO = {
  tituloBloco: 'Não encontrou o que procurava?',
  subtituloBloco: 'Entre em contato com nossa equipe de suporte.',
  whatsappUrl:
    'https://wa.me/5567999990000?text=Ol%C3%A1%21%20Preciso%20de%20ajuda%20com%20o%20sistema%20Althus.',
  whatsappRotulo: 'Falar via WhatsApp',
  emailSuporte: 'suporte@datalis.com.br',
  emailAssuntoPadrao: 'Suporte Althus — Dúvida na Central de Ajuda',
  horarioAtendimento: 'Segunda a Sexta, das 08h às 18h · Sábado, das 08h às 12h (horário de MS)',
  tempoMedioResposta: 'Tempo médio de resposta em horário comercial: até 15 minutos',
};

/**
 * Catálogo oficial das 9 categorias do MVP da Central de Ajuda
 */
export const CATEGORIAS_FAQ_MVP: readonly FaqCategoriaDTO[] = [
  {
    id: 'sobre-althus',
    titulo: 'Sobre o Althus',
    descricao: 'Visão geral da plataforma, tipos de comércio atendidos e diferenciais.',
    iconeNome: 'Sparkles',
    ordem: 1,
  },
  {
    id: 'cadastro-acesso',
    titulo: 'Cadastro e acesso',
    descricao: 'Primeiro acesso, perfis de Gestor e Operador, login e recuperação de senha.',
    iconeNome: 'UserCheck',
    ordem: 2,
  },
  {
    id: 'planos-pagamentos',
    titulo: 'Planos e pagamentos',
    descricao: 'Planos disponíveis, cobrança, histórico de faturas e atualização cadastral.',
    iconeNome: 'CreditCard',
    ordem: 3,
  },
  {
    id: 'pdv-vendas',
    titulo: 'PDV e vendas',
    descricao: 'Registro de vendas, operação offline, comprovantes em 80 mm/A4 e devoluções.',
    iconeNome: 'ShoppingCart',
    ordem: 4,
  },
  {
    id: 'importacao-planilhas',
    titulo: 'Importação de planilhas',
    descricao: 'Como importar vendas por planilha CSV e notas de compra por arquivo XML.',
    iconeNome: 'FileSpreadsheet',
    ordem: 5,
  },
  {
    id: 'indicadores-metas',
    titulo: 'Indicadores e metas',
    descricao: 'Como interpretar lucro, ponto de equilíbrio, capital de giro, DRE e alertas.',
    iconeNome: 'BarChart3',
    ordem: 6,
  },
  {
    id: 'seguranca-privacidade',
    titulo: 'Segurança e privacidade',
    descricao: 'Proteção de dados, adequação à LGPD e salvaguarda contra exclusão acidental.',
    iconeNome: 'ShieldCheck',
    ordem: 7,
  },
  {
    id: 'educacao-empresarial',
    titulo: 'Educação Empresarial',
    descricao: 'Trilhas práticas do Academy, guias de gestão e aplicação no dia a dia.',
    iconeNome: 'GraduationCap',
    ordem: 8,
  },
  {
    id: 'suporte-atendimento',
    titulo: 'Suporte e atendimento',
    descricao: 'Canais de contato da equipe Datalis, horários e envio de sugestões.',
    iconeNome: 'Headphones',
    ordem: 9,
  },
] as const;

/**
 * Catálogo desacoplado de perguntas e respostas do FAQ (33 perguntas publicadas no MVP:
 * 6 categorias com 4 perguntas + 3 categorias com 3 perguntas).
 */
export const ITENS_FAQ_MVP: readonly FaqItemDTO[] = [
  // =========================================================================
  // 1. SOBRE O ALTHUS (4 perguntas)
  // =========================================================================
  {
    id: 'faq-sobre-01',
    categoriaId: 'sobre-althus',
    ordem: 1,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'O que é o Althus e como ele ajuda o meu comércio?',
    respostaFormatada: `O **Althus by Datalis** é um sistema de gestão e inteligência financeira criado especialmente para o comércio varejista. Ele une a operação diária da loja (PDV, estoque, compras e contas) com indicadores claros para tomada de decisão.

- **Operação simples:** Registre vendas em segundos, controle o estoque e acompanhe o caixa do dia sem burocracia.
- **Inteligência sem jargão contábil:** O sistema traduz números complexos em respostas práticas, mostrando quanto sua loja precisa vender para pagar as contas e qual é a margem real de cada produto.
- **Tudo em um só lugar:** Evite controles espalhados em cadernos e várias planilhas desconectadas.`,
    palavrasChave: ['o que é', 'althus', 'datalis', 'sistema', 'gestão', 'varejo', 'comércio', 'benefícios'],
    abaRelacionada: 'dashboard',
    rotuloAcaoRelacionada: 'Ver Painel Principal',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-sobre-02',
    categoriaId: 'sobre-althus',
    ordem: 2,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Para quais tipos de lojas e negócios o Althus é indicado?',
    respostaFormatada: `O Althus foi desenhado para micro e pequenas empresas do **comércio varejista** que vendem produtos por unidade ou por peso (granel).

- **Vestuário, calçados e acessórios:** Conta com controle nativo de grade de variações por **tamanho e cor** (ex.: Camiseta P, M, G).
- **Mercearias, mercados, empórios e hortifrúti:** Permite vendas fracionadas por peso em quilogramas (**kg**) diretamente no PDV.
- **Papelarias, cosméticos, utilidades, pet shops e materiais de construção:** Oferece busca por código de barras (EAN), controle de estoque mínimo e calculadora de precificação.`,
    palavrasChave: ['ramo', 'segmento', 'loja de roupas', 'mercearia', 'mercado', 'varejista', 'tipos de negócio'],
  },
  {
    id: 'faq-sobre-03',
    categoriaId: 'sobre-althus',
    ordem: 3,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'O Althus substitui o meu contador ou emissor fiscal?',
    respostaFormatada: `O Althus é uma plataforma de **gestão gerencial e operacional** e trabalha como parceiro do seu contador, mas não substitui a escrituração contábil oficial.

- **Relatório pronto para contabilidade:** Na aba **Financeiro > Dados para emissão**, você exporta em um clique o resumo das vendas confirmadas e formas de pagamento para enviar ao contador ou preencher seu emissor fiscal.
- **Entrada de notas de compra:** Você pode importar o arquivo **XML da NF-e** enviada pelo seu fornecedor para alimentar o estoque e atualizar preços de custo automaticamente.
- **Comprovante de venda:** O PDV gera comprovantes não fiscais prontos para impressão térmica em **bobina de 80 mm** ou folha **A4**.`,
    palavrasChave: ['contador', 'contabilidade', 'nota fiscal', 'cupom', 'emissão', 'imposto', 'gerencial'],
    abaRelacionada: 'dadosEmissao',
    rotuloAcaoRelacionada: 'Abrir Dados para Emissão',
    acaoApenasGestor: false,
  },
  {
    id: 'faq-sobre-04',
    categoriaId: 'sobre-althus',
    ordem: 4,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Preciso instalar algum programa no computador para usar o Althus?',
    respostaFormatada: `Não é necessário instalar nenhum programa pesado. O Althus funciona diretamente no navegador de internet (como Google Chrome ou Microsoft Edge) em computadores, notebooks, tablets e celulares.

- **Acesso de qualquer lugar:** Basta acessar com seu login para acompanhar sua loja de onde estiver.
- **Layout adaptável:** No computador do caixa a barra lateral pode ser recolhida para ampliar a tela; no celular o menu vira uma gaveta rápida no topo.
- **Proteção contra quedas de internet:** Mesmo funcionando no navegador, o **PDV (Vendas)** possui fila local para continuar registrando vendas caso o Wi-Fi da loja oscile.`,
    palavrasChave: ['instalar', 'download', 'navegador', 'celular', 'computador', 'tablet', 'acesso remoto'],
  },

  // =========================================================================
  // 2. CADASTRO E ACESSO (4 perguntas)
  // =========================================================================
  {
    id: 'faq-acesso-01',
    categoriaId: 'cadastro-acesso',
    ordem: 1,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como configuro os dados iniciais da minha empresa no primeiro acesso?',
    respostaFormatada: `Ao criar sua conta ou entrar pela primeira vez como Gestor, o Althus apresenta um passo a passo guiado para deixar sua loja pronta para operar:

- **Dados básicos:** Informe o nome fantasia, CNPJ ou CPF, estado (UF), ramo de atuação e regime tributário (ex.: Simples Nacional).
- **Parâmetros financeiros:** Defina o **saldo inicial de caixa** (ex.: **R$ 1.500,00**), quantos dias por mês a loja abre (ex.: 26 dias) e o valor da **retirada mensal do dono (pró-labore)** (ex.: **R$ 3.500,00**).
- **Alteração a qualquer momento:** Todos esses dados podem ser ajustados depois em **Configurações do gestor**.`,
    palavrasChave: ['primeiro acesso', 'cadastro', 'configurar empresa', 'cnpj', 'pró-labore', 'saldo inicial', 'onboarding'],
    abaRelacionada: 'configuracoes',
    rotuloAcaoRelacionada: 'Ir para Configurações do Gestor',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-acesso-02',
    categoriaId: 'cadastro-acesso',
    ordem: 2,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Qual é a diferença entre o perfil Gestor e o perfil Operador de Caixa?',
    respostaFormatada: `O Althus separa as permissões para proteger as informações estratégicas da sua empresa:

- **Gestor (Dono/Administrador):** Tem visão completa do negócio, incluindo Painel Principal, DRE, Calculadora de Precificação, Contas a Pagar/Receber, Importações, Assinatura e gestão de operadores.
- **Operador de Caixa:** Enxerga apenas os módulos necessários para o atendimento diário (**PDV, Fluxo de Caixa, Produtos & Estoque, Clientes e Dados para Emissão**), além da **Central de Ajuda**.
- **Privacidade financeira:** O operador não visualiza o lucro líquido da loja, despesas fixas, retirada do dono nem o custo de compra das mercadorias.`,
    palavrasChave: ['perfil', 'permissão', 'gestor', 'dono', 'operador', 'caixa', 'funcionário', 'acesso restrito'],
  },
  {
    id: 'faq-acesso-03',
    categoriaId: 'cadastro-acesso',
    ordem: 3,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como cadastro ou bloqueio um Operador de Caixa para a minha equipe?',
    respostaFormatada: `O gerenciamento da equipe é feito exclusivamente pelo Gestor na aba **Configurações do gestor**:

- **Criar novo operador:** Informe o nome do colaborador, defina um nome de usuário simples (ex.: **caixa01**) e uma senha inicial.
- **Acesso no terminal de vendas:** Para entrar no PDV, o operador utiliza o **Código da Loja** (ex.: **ALTHUS01**), seu usuário e sua senha.
- **Bloqueio e histórico:** Se um funcionário sair da empresa ou entrar de férias, você pode **desativar o acesso** imediatamente com um clique e consultar o histórico de logins realizados.`,
    palavrasChave: ['cadastrar operador', 'novo usuário', 'bloquear funcionário', 'código da loja', 'equipe', 'login operador'],
    abaRelacionada: 'configuracoes',
    rotuloAcaoRelacionada: 'Gerenciar Operadores',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-acesso-04',
    categoriaId: 'cadastro-acesso',
    ordem: 4,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'O que fazer se eu ou um operador esquecermos a senha de acesso?',
    respostaFormatada: `O procedimento depende do perfil da conta que precisa recuperar o acesso:

- **Senha de Operador de Caixa:** O próprio **Gestor da loja** pode redefinir a senha do operador imediatamente dentro de **Configurações do gestor > Gestão de Operadores**, gerando uma nova senha temporária.
- **Senha do Gestor (Dono):** Na tela inicial de login, utilize a opção de recuperação por e-mail cadastrado ou acione a equipe de suporte da Datalis pelos canais no final desta página para validação de titularidade.`,
    palavrasChave: ['esqueci a senha', 'recuperar senha', 'redefinir senha', 'bloqueio', 'login', 'acesso'],
  },

  // =========================================================================
  // 3. PLANOS E PAGAMENTOS (4 perguntas)
  // =========================================================================
  {
    id: 'faq-planos-01',
    categoriaId: 'planos-pagamentos',
    ordem: 1,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Quais são os planos de assinatura disponíveis no Althus?',
    respostaFormatada: `O Althus oferece planos dimensionados conforme o estágio da sua loja:

- **Plano Essencial (R$ 89,90/mês):** Ideal para quem está começando a organizar o caixa, estoque e PDV com 1 operador incluso.
- **Plano Profissional (R$ 149,90/mês):** Inclui todos os módulos gerenciais (DRE comparativa, Calculadora de Precificação, Entrada por XML de NF-e, Contas a Receber/Crediário e múltiplos operadores).
- **Plano Enterprise (R$ 299,90/mês):** Voltado para operações com alto volume de vendas, atendimento prioritário e acompanhamento dedicado de implantação.`,
    palavrasChave: ['planos', 'preço', 'mensalidade', 'essencial', 'profissional', 'enterprise', 'valor assinatura'],
    abaRelacionada: 'assinatura',
    rotuloAcaoRelacionada: 'Ver Minha Assinatura',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-planos-02',
    categoriaId: 'planos-pagamentos',
    ordem: 2,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Quais formas de pagamento são aceitas na mensalidade do sistema?',
    respostaFormatada: `Você pode escolher a forma de pagamento mais prática para o fluxo financeiro da sua empresa:

- **Pix com baixa imediata:** Liberação e confirmação instantânea da fatura mensal.
- **Boleto bancário registrado:** Disponibilizado com antecedência na aba de assinatura para pagamento em qualquer banco.
- **Cartão de crédito recorrente:** Cobrança automática mensal sem comprometer o limite total anual do cartão.`,
    palavrasChave: ['pagamento', 'pix', 'boleto', 'cartão de crédito', 'pagar mensalidade', 'cobrança'],
    abaRelacionada: 'assinatura',
    rotuloAcaoRelacionada: 'Acessar Cobrança',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-planos-03',
    categoriaId: 'planos-pagamentos',
    ordem: 3,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Onde consulto minhas faturas pagas e a data do próximo vencimento?',
    respostaFormatada: `Todo o histórico financeiro da sua assinatura fica transparente dentro do próprio sistema:

- Acesse o menu lateral **Minha assinatura e cobrança** (ou clique no atalho **Minha assinatura** no rodapé da barra lateral).
- Nessa tela você visualiza o **status atual da conta** (Ativa), o valor da mensalidade (ex.: **R$ 149,90**), a data do próximo vencimento e a tabela com todas as faturas anteriores.`,
    palavrasChave: ['fatura', 'segunda via', 'recibo', 'vencimento', 'histórico de faturas', 'cobrança'],
    abaRelacionada: 'assinatura',
    rotuloAcaoRelacionada: 'Consultar Faturas',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-planos-04',
    categoriaId: 'planos-pagamentos',
    ordem: 4,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Posso mudar de plano ou cancelar minha assinatura quando quiser?',
    respostaFormatada: `Sim! Não há multa de fidelidade no MVP do Althus:

- **Mudança de plano (Upgrade ou Downgrade):** Pode ser solicitada a qualquer momento na aba **Minha assinatura e cobrança**, com ajuste proporcional na fatura seguinte.
- **Cancelamento sem perda imediata dos dados:** Ao solicitar o cancelamento, seu acesso permanece liberado até o fim do ciclo mensal já pago e você pode exportar seus relatórios de vendas e clientes antes do encerramento.`,
    palavrasChave: ['cancelar', 'mudar de plano', 'upgrade', 'fidelidade', 'multa', 'assinatura'],
    abaRelacionada: 'assinatura',
    rotuloAcaoRelacionada: 'Gerenciar Plano',
    acaoApenasGestor: true,
  },

  // =========================================================================
  // 4. PDV E VENDAS (4 perguntas)
  // =========================================================================
  {
    id: 'faq-pdv-01',
    categoriaId: 'pdv-vendas',
    ordem: 1,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como registrar uma venda rápida no PDV e aplicar desconto?',
    respostaFormatada: `O **PDV (Vendas)** foi desenhado para fechar vendas em poucos cliques ou com leitor de código de barras:

- **1. Adicione os itens:** Busque pelo nome ou código de barras e clique no produto para enviá-lo ao carrinho à direita.
- **2. Desconto controlado:** Se necessário, informe o valor de desconto em reais (ex.: **R$ 5,00**). O sistema respeita o limite máximo de desconto configurado pelo gestor para operadores (ex.: 10%).
- **3. Escolha o pagamento e finalize:** Selecione **Pix, Cartão de Débito, Cartão de Crédito, Dinheiro ou A Prazo (Crediário)** e clique em **Finalizar venda**. O estoque é baixado na mesma hora!`,
    palavrasChave: ['pdv', 'vender', 'registrar venda', 'desconto', 'carrinho', 'código de barras', 'frente de caixa'],
    abaRelacionada: 'pdv',
    rotuloAcaoRelacionada: 'Abrir PDV (Vendas)',
    acaoApenasGestor: false,
  },
  {
    id: 'faq-pdv-02',
    categoriaId: 'pdv-vendas',
    ordem: 2,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como vender produtos por peso (kg/granel) ou com variações de tamanho e cor?',
    respostaFormatada: `O PDV identifica automaticamente o tipo de produto cadastrado no estoque:

- **Produtos por peso (kg / granel):** Ao clicar em um item configurado em **kg** (como queijos, frios ou grãos), o PDV solicita o peso medido na balança (ex.: **0,350 kg** a **R$ 48,00/kg** = **R$ 16,80**) e calcula o valor exato.
- **Produtos com variações (tamanho e cor):** Produtos de vestuário ou calçados exibem os botões de cada variação disponível (ex.: **M · Azul** ou **G · Preto**), baixando o estoque exatamente da grade escolhida.`,
    palavrasChave: ['peso', 'quilo', 'kg', 'granel', 'balança', 'variação', 'tamanho', 'cor', 'grade'],
    abaRelacionada: 'pdv',
    rotuloAcaoRelacionada: 'Ir para o PDV',
    acaoApenasGestor: false,
  },
  {
    id: 'faq-pdv-03',
    categoriaId: 'pdv-vendas',
    ordem: 3,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'O que acontece no PDV se a internet da loja cair no meio do expediente?',
    respostaFormatada: `Você não perde nenhuma venda. O Althus conta com **operação offline resiliente** no PDV:

- **Salvamento local imediato:** Quando o indicador no topo da tela fica em modo **Offline**, as vendas finalizadas são guardadas com segurança na fila do aparelho com um identificador único.
- **Sincronização automática:** Assim que a conexão retorna para **Online**, o sistema envia as vendas pendentes para a nuvem e atualiza o estoque e o fluxo de caixa sem duplicar lançamentos.`,
    palavrasChave: ['sem internet', 'offline', 'queda de internet', 'sincronizar', 'fila', 'conexão'],
  },
  {
    id: 'faq-pdv-04',
    categoriaId: 'pdv-vendas',
    ordem: 4,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como imprimir o comprovante da venda ou registrar uma troca e devolução?',
    respostaFormatada: `Logo após confirmar a venda no PDV, a janela do **Comprovante Não Fiscal** é exibida automaticamente:

- **Impressão em 80 mm ou A4:** Escolha entre o formato de **Bobina Térmica (80 mm)** ou **Folha A4** e clique em imprimir, ou copie o resumo textual para enviar ao cliente.
- **Trocas e devoluções:** Se o cliente devolver uma mercadoria depois, acesse a aba **Trocas & Devoluções**, selecione a venda original, marque os itens devolvidos e informe a forma de estorno (Dinheiro, Pix ou Cartão). O produto retorna automaticamente ao estoque.`,
    palavrasChave: ['comprovante', 'recibo', 'imprimir', 'bobina', '80mm', 'a4', 'troca', 'devolução', 'estorno'],
    abaRelacionada: 'devolucoes',
    rotuloAcaoRelacionada: 'Abrir Trocas & Devoluções',
    acaoApenasGestor: true,
  },

  // =========================================================================
  // 5. IMPORTAÇÃO DE PLANILHAS (4 perguntas)
  // =========================================================================
  {
    id: 'faq-importacao-01',
    categoriaId: 'importacao-planilhas',
    ordem: 1,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Quais tipos de arquivos posso importar para dentro do Althus?',
    respostaFormatada: `O Althus oferece duas ferramentas de importação no menu **Compras & Fornecedores** para poupar digitação manual:

- **1. Planilhas CSV de histórico de vendas (Importar Histórico CSV):** Ideal para trazer vendas de outro sistema ou planilha do Excel (aceita separadores por vírgula ou ponto e vírgula, até 20 MB).
- **2. Arquivos XML de Nota Fiscal Eletrônica (Entrada por Nota Fiscal XML):** Lê diretamente o arquivo XML oficial (modelo 55) enviado pelo seu fornecedor nas compras de mercadoria.`,
    palavrasChave: ['importar', 'planilha', 'csv', 'excel', 'xml', 'nota fiscal', 'nfe', 'formatos'],
    abaRelacionada: 'importacao',
    rotuloAcaoRelacionada: 'Abrir Importação CSV',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-importacao-02',
    categoriaId: 'importacao-planilhas',
    ordem: 2,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como funciona o mapeamento de colunas na importação de planilha CSV?',
    respostaFormatada: `Você não precisa alterar o nome das colunas da sua planilha antes de enviar:

- **Passo 1 (Inspeção):** Envie o arquivo **.csv**. O Althus lê as primeiras linhas e mostra uma prévia na tela.
- **Passo 2 (Relacionar colunas):** Indique qual coluna da sua planilha corresponde à **Data da Venda**, **Nome do Produto**, **Quantidade**, **Valor Unitário** e **Forma de Pagamento**.
- **Passo 3 (Validação):** O sistema destaca linhas com valores inválidos antes de confirmar, garantindo que apenas dados íntegros entrem nos seus relatórios.`,
    palavrasChave: ['mapeamento', 'colunas', 'csv', 'importar vendas', 'histórico', 'passo a passo'],
    abaRelacionada: 'importacao',
    rotuloAcaoRelacionada: 'Importar Histórico CSV',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-importacao-03',
    categoriaId: 'importacao-planilhas',
    ordem: 3,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como importar o XML de uma Nota Fiscal de compra de fornecedor?',
    respostaFormatada: `Na aba **Compras > Entrada por Nota Fiscal (XML)**, basta selecionar o arquivo **.xml** recebido do fornecedor:

- **Leitura automática:** O Althus extrai a chave de acesso de 44 dígitos, razão social do fornecedor, número da nota, lista de itens com código EAN/NCM, quantidades, custos unitários e duplicatas (boletos).
- **Conferência antes de gravar:** Você revisa os itens na tela e confirma a entrada com um clique.`,
    palavrasChave: ['xml', 'nfe', 'nota de compra', 'fornecedor', 'chave de acesso', 'duplicatas', 'entrada de mercadoria'],
    abaRelacionada: 'nfe',
    rotuloAcaoRelacionada: 'Importar XML de NF-e',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-importacao-04',
    categoriaId: 'importacao-planilhas',
    ordem: 4,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'O sistema evita que uma mesma Nota Fiscal ou planilha seja importada duas vezes?',
    respostaFormatada: `Sim! O Althus possui travas de integridade para evitar duplicidade no estoque e no financeiro:

- **Bloqueio por Chave da NF-e:** Cada nota fiscal possui uma chave única de 44 números. Se você tentar importar o mesmo XML novamente, o sistema avisa que a nota já foi registrada e bloqueia a duplicação.
- **Atualização de custo e estoque:** Ao confirmar uma nota nova, o saldo dos produtos vinculados é somado ao estoque e o custo unitário é atualizado para manter o cálculo de margem sempre preciso.`,
    palavrasChave: ['duplicada', 'nota repetida', 'erro importação', 'atualizar estoque', 'custo unitário', 'chave nfe'],
    abaRelacionada: 'nfe',
    rotuloAcaoRelacionada: 'Ir para Entrada por XML',
    acaoApenasGestor: true,
  },

  // =========================================================================
  // 6. INDICADORES E METAS (4 perguntas)
  // =========================================================================
  {
    id: 'faq-indicadores-01',
    categoriaId: 'indicadores-metas',
    ordem: 1,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como entender a Margem de Contribuição e o Ponto de Equilíbrio da minha loja?',
    respostaFormatada: `Esses dois números respondem à pergunta mais importante do varejista: *"Quanto preciso vender para começar a ter lucro?"*

- **Margem de Contribuição:** Mostra quanto sobra das vendas após pagar o custo da mercadoria vendida (CMV) e as despesas variáveis (como taxas de cartão e embalagens). Exemplo: se você vendeu **R$ 10.000,00** e sobraram **R$ 4.000,00**, sua margem de contribuição é de **40%**.
- **Ponto de Equilíbrio:** É a meta mínima de vendas para pagar todas as despesas fixas (aluguel, energia, salários). Com **R$ 6.000,00** de despesas fixas e **40%** de margem, seu ponto de equilíbrio é **R$ 15.000,00** no mês.
- **Explicação em cada cartão:** Clique no ícone **"?"** ao lado de qualquer indicador para ver a fórmula e os dados usados.`,
    palavrasChave: ['margem de contribuição', 'ponto de equilíbrio', 'lucro', 'cmv', 'fórmula', 'indicadores'],
    abaRelacionada: 'dashboard',
    rotuloAcaoRelacionada: 'Ver Indicadores no Painel',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-indicadores-02',
    categoriaId: 'indicadores-metas',
    ordem: 2,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'O que mostram o Capital de Giro e a DRE (Demonstração Gerencial)?',
    respostaFormatada: `Eles ajudam a separar o fôlego de caixa no curto prazo do resultado econômico do mês:

- **Capital de Giro:** Soma o dinheiro disponível em **Caixa + Contas a Receber (Crediário) + Estoque a preço de custo**, descontando as **Contas a Pagar pendentes**. Se estiver positivo (ex.: **R$ 8.450,00**), sua operação tem fôlego para honrar os compromissos.
- **DRE Gerencial:** Apresenta linha por linha como a Receita Bruta se transforma em **EBITDA (gerencial)** e **Lucro Líquido após a retirada do dono**, comparando o mês atual com o mês anterior.`,
    palavrasChave: ['capital de giro', 'dre', 'ebitda', 'lucro líquido', 'pró-labore', 'resultado mensal'],
    abaRelacionada: 'dre',
    rotuloAcaoRelacionada: 'Abrir DRE (Gerencial)',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-indicadores-03',
    categoriaId: 'indicadores-metas',
    ordem: 3,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como funcionam os alertas automáticos de estoque, caixa e margem?',
    respostaFormatada: `O motor de regras do Althus monitora sua loja continuamente e exibe avisos no **Painel Principal** e no sino de notificações do topo:

- **Alertas de Estoque:** Avisa quando um produto atinge o estoque mínimo, quando a cobertura é menor que 7 dias ou quando há mercadoria parada há mais de 60 dias.
- **Alertas Financeiros e de Preço:** Sinaliza se as contas a vencer nos próximos 7 dias superam o saldo de caixa, se algum produto está com preço abaixo do custo ou se os descontos concedidos no PDV ultrapassaram o limite definido.`,
    palavrasChave: ['alertas', 'notificações', 'avisos', 'estoque baixo', 'estoque parado', 'contas a vencer', 'prejuízo'],
    abaRelacionada: 'dashboard',
    rotuloAcaoRelacionada: 'Ver Alertas Ativos',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-indicadores-04',
    categoriaId: 'indicadores-metas',
    ordem: 4,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como funciona o módulo de Metas e Plano de Ação?',
    respostaFormatada: `O módulo **Metas e plano de ação** permite transformar os indicadores da loja em objetivos práticos para o mês:

- **Acompanhamento visual:** Compare o faturamento realizado, ticket médio e controle de despesas contra a meta estipulada para o período.
- **Ativação da prévia no MVP:** Você pode experimentar a visualização do módulo diretamente no menu lateral **Metas e plano de ação**, ativando o modo de demonstração interativo.`,
    palavrasChave: ['metas', 'plano de ação', 'objetivos', 'faturamento', 'ticket médio', 'crescimento'],
    abaRelacionada: 'metasPlanoAcao',
    rotuloAcaoRelacionada: 'Abrir Metas e Plano de Ação',
    acaoApenasGestor: true,
  },

  // =========================================================================
  // 7. SEGURANÇA E PRIVACIDADE (3 perguntas)
  // =========================================================================
  {
    id: 'faq-seguranca-01',
    categoriaId: 'seguranca-privacidade',
    ordem: 1,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como o Althus protege os dados dos meus clientes e cumpre a LGPD?',
    respostaFormatada: `A privacidade dos dados da sua loja e dos seus clientes é tratada na camada mais profunda do sistema:

- **Registro de Consentimento LGPD:** Ao cadastrar um cliente na aba **Clientes**, o sistema registra a data, hora e finalidade do consentimento comercial.
- **Criptografia e Mascaramento:** Documentos sensíveis (CPF/CNPJ) recebem proteção criptográfica e exibição mascarada.
- **Direito à Anonimização:** Caso um cliente solicite a remoção de seus dados pessoais e possua histórico financeiro, o Althus anonimiza a identificação pessoal preservando apenas a integridade matemática do histórico de vendas da loja.`,
    palavrasChave: ['lgpd', 'privacidade', 'clientes', 'cpf', 'anonimização', 'consentimento', 'criptografia'],
    abaRelacionada: 'clientes',
    rotuloAcaoRelacionada: 'Abrir Cadastro de Clientes',
    acaoApenasGestor: false,
  },
  {
    id: 'faq-seguranca-02',
    categoriaId: 'seguranca-privacidade',
    ordem: 2,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Por que o sistema pede confirmação em etapas antes de remover um produto ou lançamento?',
    respostaFormatada: `Para evitar que um clique acidental apague informações que estragariam seu estoque ou sua DRE, o Althus conta com a **Salvaguarda Contra Exclusão Destrutiva**:

- **Explicação clara do impacto:** Antes de qualquer remoção, o sistema informa quantos registros vinculados seriam afetados.
- **Alternativa segura (Arquivamento / Soft Delete):** Recomendamos sempre o **Arquivamento**, que oculta o item das listagens ativas sem quebrar relatórios de meses anteriores.
- **Verificação em 3 etapas:** Mesmo para remoções críticas, o protocolo exige 3 confirmações consecutivas com registro do motivo na auditoria.`,
    palavrasChave: ['excluir', 'apagar', 'deletar', 'arquivar', 'salvaguarda', 'confirmação', 'segurança', 'auditoria'],
  },
  {
    id: 'faq-seguranca-03',
    categoriaId: 'seguranca-privacidade',
    ordem: 3,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Outras empresas ou a administração da plataforma conseguem ver as vendas da minha loja?',
    respostaFormatada: `Não. O Althus aplica isolamento multi-empresa (**Row-Level Security**) diretamente no banco de dados:

- **Isolamento por empresa:** Cada loja acessa estritamente seus próprios produtos, clientes, vendas e despesas.
- **Privacidade inclusive no Painel Administrativo:** Mesmo o ambiente de administração da plataforma (Founder) visualiza apenas métricas agregadas de assinaturas SaaS, com bloqueio técnico de acesso aos dados operacionais das lojas clientes.`,
    palavrasChave: ['isolamento', 'sigilo', 'segurança de dados', 'banco de dados', 'outras lojas', 'privacidade financeira'],
  },

  // =========================================================================
  // 8. EDUCAÇÃO EMPRESARIAL (3 perguntas)
  // =========================================================================
  {
    id: 'faq-educacao-01',
    categoriaId: 'educacao-empresarial',
    ordem: 1,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'O que é a área de Conteúdos (Academy) do Althus?',
    respostaFormatada: `A aba **Conteúdos** (Academy ALTHUS) é a nossa biblioteca de educação empresarial integrada ao sistema, criada para ajudar você a dominar a gestão financeira do varejo sem complicação.

- **Guias rápidos de 3 a 5 minutos:** Textos objetivos sobre precificação, separação entre contas da loja e da família, ponto de equilíbrio e organização de estoque.
- **Exemplos reais de comércio:** Todos os materiais usam situações práticas de lojas de roupas, mercearias e pequenos varejos (ex.: como calcular a margem sobre uma venda de **R$ 79,90**).`,
    palavrasChave: ['academy', 'conteúdos', 'educação empresarial', 'cursos', 'trilhas', 'aprender', 'guias'],
    abaRelacionada: 'academy',
    rotuloAcaoRelacionada: 'Acessar Conteúdos (Academy)',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-educacao-02',
    categoriaId: 'educacao-empresarial',
    ordem: 2,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como acompanho meu progresso de leitura nas trilhas educativas?',
    respostaFormatada: `Dentro do módulo **Conteúdos**, você estuda no seu próprio ritmo e controla o que já aplicou na loja:

- **Marcar como concluído:** Ao finalizar a leitura de um guia prático, clique no botão **Marcar como concluído**.
- **Barra de progresso:** No topo da tela você acompanha o percentual de trilhas concluídas (ex.: **2/2 · 100%**) e pode revisitar qualquer artigo sempre que tiver dúvida.`,
    palavrasChave: ['progresso', 'concluído', 'trilhas', 'leitura', 'estudo', 'academy'],
    abaRelacionada: 'academy',
    rotuloAcaoRelacionada: 'Ver Minhas Trilhas',
    acaoApenasGestor: true,
  },
  {
    id: 'faq-educacao-03',
    categoriaId: 'educacao-empresarial',
    ordem: 3,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Onde encontro explicações rápidas sobre uma fórmula enquanto estou olhando meus relatórios?',
    respostaFormatada: `Você não precisa sair da tela de trabalho para lembrar o que significa um indicador:

- **Botão de ajuda contextual ("?"):** Em todas as telas financeiras (**Painel Principal, Contas a Pagar, DRE e Calculadora de Precificação**), há um ícone **"?"** ao lado do nome de cada indicador.
- **4 respostas imediatas:** Ao clicar nele, abre-se um quadro explicando **O que significa**, **Como é calculado**, **De onde vêm os dados** e **Cuidados/Limitações**, além de um atalho direto para as trilhas de Educação Empresarial.`,
    palavrasChave: ['dúvida rápida', 'interrogação', 'explicação', 'fórmula', 'relatórios', 'ajuda contextual'],
  },

  // =========================================================================
  // 9. SUPORTE E ATENDIMENTO (3 perguntas)
  // =========================================================================
  {
    id: 'faq-suporte-01',
    categoriaId: 'suporte-atendimento',
    ordem: 1,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Quais são os canais oficiais e o horário de atendimento do suporte do Althus?',
    respostaFormatada: `Nossa equipe de suporte atende diretamente pelos canais oficiais disponíveis no rodapé desta **Central de Ajuda**:

- **WhatsApp de Suporte:** Atendimento humano e ágil para dúvidas operacionais do dia a dia.
- **E-mail de Atendimento (suporte@datalis.com.br):** Ideal para solicitações administrativas, envio de arquivos XML/CSV para análise ou dúvidas cadastrais.
- **Horário comercial:** Segunda a Sexta, das **08h às 18h**, e aos Sábados, das **08h às 12h** (horário de Mato Grosso do Sul).`,
    palavrasChave: ['suporte', 'atendimento', 'whatsapp', 'email', 'telefone', 'horário', 'contato', 'datalis'],
  },
  {
    id: 'faq-suporte-02',
    categoriaId: 'suporte-atendimento',
    ordem: 2,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Quais informações devo informar ao acionar o suporte para agilizar meu atendimento?',
    respostaFormatada: `Para que nossa equipe resolva sua solicitação no menor tempo possível, recomendamos informar na mensagem inicial:

- **1. Nome fantasia ou Código da Loja** (ex.: **ALTHUS01**).
- **2. Módulo ou aba em que a dúvida ocorreu** (ex.: PDV, Importação CSV ou Entrada de XML).
- **3. Breve descrição do que aconteceu:** Se for uma dúvida sobre importação de arquivo ou mensagem na tela, informe a mensagem exibida (nunca é necessário enviar sua senha de acesso).`,
    palavrasChave: ['chamado', 'agilizar', 'informações', 'código da loja', 'ajuda', 'atendimento rápido'],
  },
  {
    id: 'faq-suporte-03',
    categoriaId: 'suporte-atendimento',
    ordem: 3,
    statusPublicacao: 'PUBLICADO',
    pergunta: 'Como posso sugerir uma nova funcionalidade ou melhoria para as próximas versões do Althus?',
    respostaFormatada: `O Althus evolui continuamente com base na rotina real dos lojistas!

- **Envie sua sugestão pelo WhatsApp ou E-mail de suporte:** Conte qual processo da sua loja você gostaria de automatizar ou melhorar.
- **Roteiro de evolução:** Recursos como **Tutoriais com imagens e vídeos** e o **Assistente de IA na Central de Ajuda** já fazem parte do nosso mapa de evolução e priorizamos novas entregas conforme o retorno dos clientes.`,
    palavrasChave: ['sugestão', 'melhoria', 'ideia', 'nova funcionalidade', 'evolução', 'feedback', 'futuro'],
  },

  // =========================================================================
  // ITEM DE RASCUNHO (NÃO PUBLICADO) — Garante validação da Regra 3 na fonte
  // =========================================================================
  {
    id: 'faq-futuro-ia-rascunho',
    categoriaId: 'suporte-atendimento',
    ordem: 99,
    statusPublicacao: 'RASCUNHO',
    pergunta: '[Rascunho Interno] Como conversar com o Assistente de IA da Central de Ajuda?',
    respostaFormatada:
      'Este conteúdo está em elaboração para a versão futura com Assistente de IA e não deve aparecer para usuários.',
    palavrasChave: ['assistente ia', 'chatbot', 'rascunho'],
  },
] as const;

/**
 * Normaliza uma string removendo acentos (diacríticos), espaços extras e convertendo para minúsculas.
 */
export function normalizarTextoBuscaFaq(texto: string): string {
  if (!texto) return '';
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Retorna a lista ordenada das categorias oficiais do FAQ.
 */
export function obterCategoriasFaq(): FaqCategoriaDTO[] {
  return [...CATEGORIAS_FAQ_MVP].sort((a, b) => a.ordem - b.ordem);
}

/**
 * Regra 3 (Segurança e Restrição no Nível da Fonte):
 * Retorna estritamente as perguntas cujo `statusPublicacao === 'PUBLICADO'`,
 * ordenadas por categoria e ordem interna. Itens em 'RASCUNHO' ou 'ARQUIVADO'
 * jamais vazam para a camada de interface.
 */
export function obterFaqPublicado(
  catalogo: readonly FaqItemDTO[] = ITENS_FAQ_MVP
): FaqItemDTO[] {
  const ordemCategoriaMap = new Map<FaqCategoriaId, number>(
    CATEGORIAS_FAQ_MVP.map((cat) => [cat.id, cat.ordem])
  );

  return catalogo
    .filter((item) => item.statusPublicacao === 'PUBLICADO')
    .sort((a, b) => {
      const catA = ordemCategoriaMap.get(a.categoriaId) ?? 99;
      const catB = ordemCategoriaMap.get(b.categoriaId) ?? 99;
      if (catA !== catB) return catA - catB;
      return a.ordem - b.ordem;
    });
}

/**
 * Motor de busca e filtragem da Central de Ajuda.
 * - Pesquisa por palavras-chave, título da pergunta e corpo da resposta (ignorando acentos e maiúsculas).
 * - Calcula a contagem de perguntas correspondentes em cada uma das 9 categorias.
 */
export function buscarFaq(
  termoBusca: string = '',
  categoriaSelecionada: FaqCategoriaId | 'TODAS' = 'TODAS',
  catalogo: readonly FaqItemDTO[] = ITENS_FAQ_MVP
): ResultadoBuscaFaqDTO {
  const publicados = obterFaqPublicado(catalogo);
  const termoNormalizado = normalizarTextoBuscaFaq(termoBusca);
  const tokensBusca = termoNormalizado.split(/\s+/).filter(Boolean);

  // 1. Filtra pelo termo de busca em todas as categorias para atualizar os contadores por categoria
  const correspondentesPorTermo = publicados.filter((item) => {
    if (tokensBusca.length === 0) return true;

    const baseIndexada = normalizarTextoBuscaFaq(
      `${item.pergunta} ${item.palavrasChave.join(' ')} ${item.respostaFormatada}`
    );

    return tokensBusca.every((token) => baseIndexada.includes(token));
  });

  // 2. Contabiliza perguntas por categoria
  const contagemPorCategoria: Record<FaqCategoriaId, number> = {
    'sobre-althus': 0,
    'cadastro-acesso': 0,
    'planos-pagamentos': 0,
    'pdv-vendas': 0,
    'importacao-planilhas': 0,
    'indicadores-metas': 0,
    'seguranca-privacidade': 0,
    'educacao-empresarial': 0,
    'suporte-atendimento': 0,
  };

  for (const item of correspondentesPorTermo) {
    contagemPorCategoria[item.categoriaId] =
      (contagemPorCategoria[item.categoriaId] || 0) + 1;
  }

  // 3. Aplica filtro de categoria selecionada
  const itensFinais =
    categoriaSelecionada === 'TODAS'
      ? correspondentesPorTermo
      : correspondentesPorTermo.filter((item) => item.categoriaId === categoriaSelecionada);

  return {
    itens: itensFinais,
    totalEncontrados: itensFinais.length,
    contagemPorCategoria,
  };
}
