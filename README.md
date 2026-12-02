# Navalha de Ouro: agendamento para barbearias

Sistema de agendamento online e gestão para barbearias, em **Next.js 15 (App Router) + React 19 + TypeScript + Prisma + Tailwind CSS 4**.
Ele é multi-barbearia (SaaS) desde o início: cada barbearia tem os próprios dados, a própria página pública e o próprio painel.

## Como rodar

```powershell
npm install
npm run setup      # cria o banco e popula a barbearia de demonstração
npm run dev        # http://localhost:3000
```

| Página | Endereço |
|---|---|
| Site da plataforma | `/` |
| Agendamento do cliente | `/b/demo` |
| Painel da barbearia | `/admin` (`dono@demo.com` / `demo1234`) |
| Área da plataforma (superadmin) | `/admin/plataforma` (e-mail e senha no `.env`) |

> **Antes de publicar:** troque `SUPERADMIN_EMAIL`/`SUPERADMIN_PASSWORD` no `.env`, rode com `SEED_DEMO=0` para não criar a barbearia de demonstração e troque as senhas de demonstração.

`npm run db:reset` apaga o banco e recria tudo.

## O que tem

**Cliente (de casa, pelo celular)**
- Fluxo em 4 passos: serviço → profissional (ou "qualquer um") → data e hora → confirmação
- Mostra só os horários realmente livres (considera expediente, almoço, folgas, duração do serviço e a antecedência mínima)
- Proteção contra dois clientes reservando o mesmo horário ao mesmo tempo
- Página do agendamento com link próprio: adicionar ao Google Agenda, avisar no WhatsApp e cancelar (dentro do prazo)

**Painel da barbearia**
- **Dashboard:** agendamentos e previsão de hoje, ocupação, faturamento do mês contra o mês anterior, ticket médio, novos clientes, faturamento diário, perdas (faltas e cancelamentos), ranking de serviços e de profissionais, mapa de horários de pico e atendimentos aguardando baixa
- **Agenda:** uma coluna por profissional, clique em um espaço vazio para encaixar um cliente; ao clicar em um agendamento você pode concluir, marcar falta ou cancelar, além de chamar o cliente no WhatsApp
- **Clientes:** histórico, total gasto, faltas, clientes sumidos e anotações
- **Serviços, Profissionais, Horários e folgas, Configurações** (regras de agendamento e link público)

**Plataforma (para vender a outros barbeiros)**
- Cadastrar barbearia nova com o acesso do dono, escolher o plano, ativar ou desativar e entrar no painel de qualquer uma

## Estrutura

```
prisma/schema.prisma        modelo de dados (Shop é o "inquilino")
prisma/seed.ts              dados iniciais e de demonstração
src/lib/availability.ts     cálculo de horários livres
src/lib/session.ts          login por sessão (cookie httpOnly)
src/app/b/[slug]            página pública de agendamento
src/app/agendamento/[token] consulta e cancelamento pelo cliente
src/app/admin/(painel)      painel da barbearia
src/app/admin/plataforma    área do superadmin
src/app/admin/actions.ts    todas as ações do painel (Server Actions)
```

## Produção

O SQLite serve para desenvolvimento e para uma única barbearia. Para vender a várias barbearias, use PostgreSQL (Neon, Supabase, RDS):
1. Em `prisma/schema.prisma`, troque `provider = "sqlite"` por `provider = "postgresql"`
2. Aponte `DATABASE_URL` para o Postgres
3. Rode `npm run setup` e faça o deploy (a Vercel funciona direto)

## Próximos passos sugeridos
- Lembretes automáticos por WhatsApp (API oficial ou Z-API) e por e-mail
- Cobrança das assinaturas (Stripe ou Asaas) ligada ao campo `plan`
- Login para cada barbeiro ver só a própria agenda
- Foto do profissional e logotipo próprio de cada barbearia
- Comissões e relatório financeiro exportável
