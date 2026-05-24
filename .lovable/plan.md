## Plano de refatoração Bizio

### 1. Banco de dados (migração única)
- Criar tabela `products` (id, user_id, name, type ['entrada'|'saida'], price numeric, category_id uuid nullable referenciando categories, timestamps).
- RLS por `auth.uid() = user_id` (SELECT/INSERT/UPDATE/DELETE).
- Criar tabela `monthly_goals` (id, user_id, month text 'YYYY-MM', revenue_target numeric, UNIQUE(user_id, month)) com RLS por user_id.

### 2. Novas rotas
- `src/routes/_app.produtos.tsx` — CRUD de Produtos/Serviços + gestão de Categorias (move o `CategoryManager` para cá, em duas colunas: Entrada/Saída). Form de produto: nome, tipo, preço, categoria (filtrada pelo tipo). Texto explicativo para leigos.
- `src/routes/_app.metas.tsx` — definir meta de faturamento para o mês selecionado (upsert em `monthly_goals`), mostra progresso atual.
- Atualizar `routeTree.gen.ts` (gerado automaticamente, mas mantemos coerência).

### 3. Sidebar / Layout (`_app.tsx`)
- Topo: marca "Bizio" + logo, clicável → `/dashboard`.
- Itens do menu: Dashboard, Extrato, Produtos e Serviços, Metas do Mês, Ajustes.
- Mobile bottom nav: mostrar 5 itens (ou compactar — manter 4 principais + "Mais"; opta por 5 com ícones menores).
- Aplicar tracking-wider em labels CAPS e fonts bold em números (via classes utilitárias).

### 4. Ajustes (`_app.configuracoes.tsx`)
- Manter apenas: nome do negócio, logo, cor da marca, modo escuro.
- Remover `CategoryManager` daqui.

### 5. Quick Add (`quick-add-sheet.tsx`)
- Adicionar Select "Produto/Serviço" (opcional) no topo do form.
- Ao escolher um produto: auto-preenche `amount`, trava `type` e `category`.
- Botão "Lançamento livre" para limpar a seleção.

### 6. Extrato (`_app.extrato.tsx`)
- Adicionar labels visíveis "Tipo" e "Categoria" acima dos selects.
- Filtrar categorias por tipo selecionado (se "Todos", agrupar visualmente Entrada/Saída no select).

### 7. Dashboard (`_app.dashboard.tsx`)
- Mantém saudação "Seja bem-vindo ao Bizio! 👋".
- Adicionar barra de progresso da meta do mês (faturamento atual / meta) com verde gradiente, % e CTA para `/metas` se sem meta.
- Compactar layout: 3 stat cards menores + gráfico de barras menor (h-48), tipografia bold tracking-tight nos números, labels CAPS tracking-wider.

### Detalhes técnicos
- Tipos `products.type` e `transactions.type` divergem ('entrada'/'saida' vs 'income'/'expense'). Para evitar enum novo, usar `text` com check constraint em `products.type` aceitando 'income'|'expense' (mesmo valor da tabela transactions), simplificando o auto-preenchimento.
- Após migração, atualizar `src/integrations/supabase/types.ts` é automático.
- `monthly_goals.month` formato 'YYYY-MM'.
