---
name: althus-design-system
description: Guia e padrão de design system para ecrãs, dashboards, componentes e interfaces SaaS da plataforma Althus by Datalis. Use sempre que o utilizador pedir criação, desenho, especificação, prototipagem ou código frontend de ecrãs, módulos e layouts do Althus.
---

# Althus Design System

Diretrizes oficiais de UI/UX da plataforma SaaS **Althus by Datalis**. Garantem consistência visual e usabilidade em todos os ecrãs e dashboards.

## Quando usar

- Ao conceber, desenhar ou codificar novos ecrãs e módulos do Althus.
- Ao estruturar dashboards comerciais, financeiros, de estoque, métricas ou relatórios.
- Ao implementar componentes como sidebar, topbar, cartões de KPI, gráficos, tabelas e abas.
- Ao validar o alinhamento visual com a identidade da marca.

## Imagens de inspiração (pasta `assets/`)

Antes de desenhar, abra e observe estas duas referências. São a fonte visual de verdade; este documento descreve-as em texto.

| Ficheiro | O que mostra | Use para |
|---|---|---|
| `assets/inspiracao-logo.jpg` | Logótipo Althus by Datalis: versão sobre fundo claro, sobre navy, versão 3D metálica e ícones de app (claro e escuro) | Aplicação da marca, escolha da versão do logo conforme o fundo |
| `assets/inspiracao-dashboard.jpg` | Painel Principal completo: sidebar navy, topbar, 5 KPIs, saúde da empresa, alertas, evolução da receita, estoque, metas, produtos e atividades | Anatomia de layout, densidade, hierarquia e estilo dos componentes |

Regras de uso das referências:

- Reproduza a estrutura, o ritmo de espaçamento e o estilo dos componentes. Não copie os dados como se fossem reais; o conteúdo de exemplo (Loja Exemplo LTDA) deve ser substituído pelos dados do pedido.
- Se o pedido não tiver dados, use valores de exemplo claramente plausíveis e coerentes entre si (ex.: a receita, a meta e a percentagem atingida devem bater certo).

## 1. Marca

- O logótipo combina um anel dinâmico com seta em gradiente azul, ciano e verde, e partículas à esquerda. Wordmark **ALTHUS** com **by DATALIS** e o lema "Inteligência que orienta. Resultados que transformam."
- Sobre fundo escuro (sidebar), use a versão para fundo navy: wordmark branco. Sobre fundo claro, wordmark navy.
- Para espaços pequenos (sidebar, favicon, app), use apenas o ícone (tile arredondado claro ou navy).
- Nunca deformar, recolorir, rodar ou alterar o logo. Respeite a área de respiro.

## 2. Fundamentos visuais

### Paleta

| Papel | Valor |
|---|---|
| Navy principal (sidebar, estrutura escura) | `#0A1128` / `#0D2344` |
| Azul primário (ações, destaques) | `#0056B3` / `#0066FF` |
| Ciano elétrico (gradientes, indicadores de IA) | `#00A2E8` / `#00D2FF` |
| Verde vibrante (sucesso, metas positivas) | `#10B981` / `#39B54A` |
| Laranja/âmbar (atenção, avisos) | `#F59E0B` |
| Vermelho (crítico, falhas) | `#EF4444` |
| Fundo da aplicação (canvas) | `#F4F6F9` |
| Superfície de cartões e modais | `#FFFFFF` |
| Bordas e divisores | `#E2E8F0` / `#EDF2F7` |
| Texto principal | `#1E293B` |
| Texto secundário / labels | `#64748B` |

### Variantes de texto para contraste (WCAG AA, 4,5:1)

As cores vivas da paleta servem para fundos, barras, ícones e indicadores. Para **texto pequeno sobre branco**, use as variantes escuras:

| Uso | Variante |
|---|---|
| Texto positivo / sucesso | `#047857` |
| Texto crítico / negativo | `#B91C1C` |
| Texto de atenção | `#B45309` |
| Link e ação em texto | `#0056B3` |

Fundos suaves de badge: verde `#D1FAE5`, vermelho `#FEE2E2`, âmbar `#FEF3C7`, azul `#DBEAFE`, roxo `#EDE9FE`. O texto do badge usa a variante escura correspondente.

Ícones de KPI sobre círculo cheio com ícone branco: use tons escuros o bastante para o branco passar no contraste (ex.: `#047857`, `#6D28D9`, `#0056B3`, `#B45309`, `#0E7490`).

### Tipografia

- Família: **Inter** (alternativas: Roboto ou system sans-serif moderna).
- H1 (título de ecrã): 24 a 28 px, Semibold/Bold.
- H2 (títulos de secção e cartões): 15 a 18 px, Bold, em maiúsculas nos cartões do dashboard.
- Valores de KPI: 24 a 32 px, Extrabold.
- Corpo: 13 a 14 px, Regular, line-height 20 px.
- Legendas e badges: 11 a 12 px, Medium.

### Ícones

Um único estilo de ícones vetoriais de traço (stroke ~1,8 px, extremidades arredondadas). Não misture estilos nem use emoji como ícone.

## 3. Estrutura de layout

Todos os ecrãs seguem o mesmo esqueleto: **sidebar fixa (240 px) + coluna principal** com topbar e área de conteúdo, sobre fundo `#F4F6F9`.

### A. Sidebar

- Fundo `#0A1128`.
- Topo: logotipo Althus by Datalis (ícone + wordmark).
- Seletor de unidade ativa (dropdown da loja/empresa) em cartão translúcido.
- Menu, nesta ordem, com ícone + texto: Painel Principal, PDV (Vendas), Produtos & Estoque, Compras & Fornecedores, Clientes, Financeiro, Funcionários, Indicadores & Relatórios, IA & Insights, Configurações.
- Item ativo: fundo `#0056B3`, texto branco, semibold.
- Bloco de destaque de IA: cartão com gradiente suave azul-verde, texto "IA & Insights ALTHUS" e botão "Ver insights".
- Rodapé: avatar, nome e perfil (ex.: Administrador); plano e link "Ver meu plano".

### B. Topbar

- Esquerda: título da página e subtítulo descritivo.
- Centro: pesquisa global com atalho `Ctrl + K`.
- Direita: seletor de período (ex.: "Este mês"), notificações com badge numérica vermelha, ajuda, alternância claro/escuro, avatar.

### C. Área de conteúdo (Painel Principal)

1. **Fila de KPIs** (5 cartões): ícone em círculo colorido, rótulo em maiúsculas, valor grande, variação vs período anterior (verde positivo, vermelho negativo).
2. **Linha de análise**: Saúde da Empresa (gauge 0 a 100 com faixas Crítico 0-39, Atenção 40-69, Saudável 70-100), Alertas Importantes (com severidade e link de resolução), Evolução da Receita (linha suave Realizado vs Previsto) e Desempenho do Estoque (giro, estoque total, produtos sem giro, cobertura em dias).
3. **Linha inferior**: Metas do Mês (barras de progresso, atingido vs meta), Produtos em Destaque (abas Mais Vendidos, Mais Lucrativos, Estoque Baixo) e Atividades Recentes (ícone de evento + timestamp).
4. Rodapé com "Última atualização" e indicador de dados em tempo real.

Cada cartão termina com um link "Ver todos…" para o detalhe, em vez de empilhar mais conteúdo.

### D. Outros módulos (mesmo esqueleto)

- **PDV (Vendas)**: grelha de produtos com chips de categoria à esquerda; painel de venda à direita com itens, subtotal, desconto, total grande, formas de pagamento (Pix, Cartão, Dinheiro) e botão primário "Finalizar venda".
- **Produtos & Estoque**: faixa de KPIs de resumo, filtros por status, botão "Novo produto" e tabela com badges de status (ex.: "Estoque baixo") e ação "Repor". Tabelas largas ficam num contentor com scroll horizontal.
- **IA & Insights**: banner com gradiente azul-verde e campo "Pergunte à IA"; abaixo, cartões de recomendação com nível (Crítico, Atenção, Meta), explicação curta baseada em dados do negócio e link de ação.

## 4. Regras de componentes

- **Border radius**: 8 px em botões e badges; 12 a 16 px em cartões e modais.
- **Elevação**: sombra muito suave `0 1px 3px rgba(0,0,0,0.06)` com borda `1px solid #E2E8F0`.
- **Botão primário**: fundo `#0056B3`, texto branco, hover 10% mais escuro.
- **Tags de status**: arredondadas, fundo claro e texto na cor correspondente.
- **Alvos de toque**: mínimo 44 px (botões, chips, linhas clicáveis).
- **Barras de progresso**: trilho `#EDF2F7`, preenchimento verde para meta atingida ou superada, âmbar para atenção, vermelho para crítico.
- **Gráficos**: linha azul `#0066FF` para realizado, tracejada para previsto, área com gradiente suave, eixos em `#64748B`. Inclua sempre texto alternativo que resuma o gráfico.

## 5. Responsividade

- Ecrãs de aplicação são **páginas fluidas**: largura de referência 1280 a 1440 px, grelhas com `auto-fit`/`minmax`, sem larguras fixas em px no contentor principal.
- Em telemóvel, a sidebar passa para o topo (ou menu), os KPIs em coluna única ou carrossel horizontal, tabelas largas com scroll horizontal.

## 6. Acessibilidade

- Contraste mínimo 4,5:1 para texto (3:1 a partir de 24 px), inclusive nas legendas cinzas.
- Use elementos reais: `<button>`, `<a href>`, `<input>` com `<label>`. Botões só com ícone levam `aria-label`.
- Estado não pode depender só da cor: acompanhe com texto (ex.: "Abaixo da meta") ou ícone.
- Ícones decorativos com `aria-hidden="true"`; gráficos e gauge com `role="img"` e `aria-label`.

## 7. Cuidados e erros comuns

- Nunca deformar nem alterar a paleta e os elementos da marca.
- Não misturar estilos de iconografia nem introduzir cores fora da paleta sem função semântica clara.
- Não sobrecarregar dashboards: agrupe informação correlata e ofereça links "Ver todos".
- Não usar o verde ou o vermelho vivos como cor de texto pequeno em fundo branco.
- Não inventar métricas decorativas; cada número deve ter função e fonte plausível.

## 8. Checklist antes de entregar

1. A sidebar tem o logo, a unidade ativa, o menu completo na ordem certa e o item ativo destacado?
2. Os KPIs mostram valor + variação vs período anterior?
3. Só há cores da paleta, com variantes escuras para texto pequeno?
4. Raios, sombras e bordas seguem a seção 4?
5. Todos os controles têm 44 px ou mais e rótulo acessível?
6. O ecrã funciona em largura de telemóvel?
7. Comparou o resultado com `assets/inspiracao-dashboard.jpg`?
