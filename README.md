# FitCounter

Contador de calorias: fotografe a refeição, a IA (Claude) identifica os alimentos, estima porções e macros, você ajusta e salva no diário.

**Stack:** Next.js 16 (App Router, Cache Components) · Tailwind v4 · Supabase (Auth, Postgres + RLS, Storage) · Anthropic SDK (`claude-opus-5-5`, saída estruturada com Zod) · Recharts

## Funcionalidades

- **Login / cadastro** com e-mail e senha (Supabase Auth)
- **Onboarding**: idade, sexo, altura, peso, atividade e objetivo → meta diária calculada (Mifflin-St Jeor + fator de atividade), com opção de definir manualmente
- **Foto → alimentos**: a imagem é reduzida no navegador (máx. 1280px, JPEG), enviada para o Storage e analisada pelo Claude. Cada item vem com porção, kcal e macros; ao mudar a porção, os macros acompanham proporcionalmente. Dá para colocar uma dica em texto ("arroz integral, sem óleo") ou adicionar itens sem foto
- **Diário**: refeições do dia por tipo, anel de calorias restantes, barras de macros, navegação entre dias
- **Histórico**: 7/30/90 dias com calorias vs. meta, macros empilhados, evolução do peso e tabela de dados
- **Perfil**: editar dados/metas e registrar peso

## Como rodar

1. **Supabase**: no SQL Editor do projeto, rode `supabase/migrations/0001_init.sql`. Ele cria as tabelas, as políticas de RLS e o bucket privado `meal-photos`.
2. **Auth**: em *Authentication → URL Configuration*, coloque `http://localhost:3000` em *Site URL* e `http://localhost:3000/auth/callback` em *Redirect URLs*. Para testar sem precisar confirmar e-mail, desative *Confirm email* em *Authentication → Providers → Email*.
3. **Variáveis**: `cp .env.example .env.local` e preencha com a URL e a publishable key (ou a anon key) do Supabase e com a `ANTHROPIC_API_KEY`.
4. `npm install && npm run dev` e abra http://localhost:3000

Para testar no celular pela rede local, rode `npx next dev --experimental-https` e acesse `https://<ip-da-máquina>:3000`. O app usa `crypto.randomUUID`, que só existe em contexto seguro (HTTPS ou localhost). Adicione essa URL também nas *Redirect URLs* do Supabase.

## Estrutura

```
src/
  proxy.ts                    # renova a sessão e protege as rotas (antigo middleware)
  app/
    (app)/                    # rotas autenticadas: diário, add, history, profile
    api/analyze/route.ts      # baixa a foto do Storage e chama o Claude
    actions/                  # server actions: auth, perfil, refeições
    login/  onboarding/  auth/callback/
  components/                 # formulários, gráficos, navegação
  lib/
    food-analysis.ts          # prompt + schema Zod da análise
    nutrition.ts              # TMB/TDEE, metas, somatórios
    supabase/                 # clientes browser/server/proxy
supabase/migrations/          # schema SQL
```

## Notas

- Cada análise custa uma chamada ao Claude Opus 5.5 com imagem. Para baratear, troque `MODEL` em `src/lib/food-analysis.ts` (por exemplo, `claude-sonnet-5-5`) ou reduza o esforço (`effort: "low"`).
- A requisição usa `fallbacks: "default"`: se o classificador de segurança recusar por engano, a API refaz a chamada em outro modelo automaticamente.
- Fotos de análises descartadas (quando você não salva a refeição) ficam no Storage. Uma limpeza periódica pode ser adicionada depois.
