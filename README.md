# Sistema de Horas Complementares

Sistema web para controle de horas complementares de estudantes da Universidade de Vassouras. O aluno registra e acompanha seus certificados, e o coordenador (supervisor) avalia cada um em um só lugar.

Projeto de TCC do curso de Engenharia de Software, **em desenvolvimento**. Atualmente voltado ao curso de Engenharia de Software da Universidade de Vassouras, com o objetivo de expandir para outros cursos.

## O problema

As horas complementares exigidas na grade curricular costumam ser controladas em planilhas e pastas de PDFs. A conferência é manual, o aluno não sabe quanto já cumpriu por categoria e o coordenador precisa abrir certificado por certificado. O sistema centraliza esse fluxo e reduz o tempo de envio, conferência e aprovação.

## Funcionalidades

### Aluno
- Cadastro de um ou mais perfis de matrícula por conta (nome, curso e carga horária exigida).
- Registro de certificados com descrição, horas, data, local e anexo em PDF ou imagem.
- Sugestão automática de categoria: o texto do PDF é lido no navegador (PDF.js) e comparado com regras por palavra-chave.
- Compressão de imagens antes do envio e limite de 5 MB por anexo.
- Painel com progresso total e por categoria, mostrando horas efetivas e excedentes.
- Acompanhamento do status de cada certificado: rascunho, em avaliação, aprovado ou reprovado, com o comentário do supervisor.
- Exportação para Excel e backup e restauração em JSON.

### Supervisor
- Área própria para avaliar os certificados dos alunos, aprovando ou reprovando com comentário.
- Alerta quando o mesmo arquivo foi enviado por mais de um aluno.

### Categorias de atividades
As horas seguem as regras da Univassouras, em 4 grupos:
- Cidadania
- Científico-Acadêmico
- Capacitação, Empreendedorismo e Inovação
- Atividades Complementares Externas

## Arquitetura

```
Navegador (Next.js 14, export estático)
   |
   |  Supabase Auth (JWT)  |  PostgREST  |  Storage
   v
Supabase
   |-- PostgreSQL com RLS e triggers
   |-- Storage (bucket "certificates", pasta por usuário)
   |-- Edge Function hash-attachment (SHA-256 no servidor)
   '-- Edge Function purge-user-files (limpeza ao excluir conta)

Hospedagem: Vercel (homologação e produção)
Alternativa: contêiner Docker com Nginx
```

O frontend é gerado como site estático (`output: 'export'`) e conversa direto com o Supabase. Toda regra de acesso fica no banco, e não no frontend.

## Segurança

O sistema guarda dados pessoais dos alunos, como nome, matrícula e CPF, então o controle de acesso é feito no próprio banco:

- **RLS (Row Level Security)** em todas as tabelas: cada aluno só lê e altera os próprios perfis e certificados.
- **Perfis de acesso:** a tabela `user_roles` define aluno e supervisor, e a função `is_supervisor()` é usada nas policies.
- **Triggers de regra de negócio** no PostgreSQL:
  - o aluno não consegue aprovar ou reprovar o próprio certificado nem editar o comentário do supervisor;
  - certificado aprovado ou em avaliação fica bloqueado para edição pelo aluno;
  - o aluno não consegue alterar a carga horária exigida (`total_required`).
- **Storage com isolamento:** cada usuário só acessa arquivos dentro da pasta com o próprio id.
- **Exclusão de conta:** ao apagar um usuário, os arquivos dele no Storage também são removidos por uma Edge Function acionada por trigger.
- **Cabeçalhos HTTP de segurança** (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` e CSP `frame-ancestors`) configurados em `vercel.json`.
- **Senha forte:** mínimo de 10 caracteres, com maiúscula, minúscula, número e caractere especial.

## Detecção de certificados duplicados

1. O navegador calcula o SHA-256 do arquivo para avisar o aluno na hora.
2. A Edge Function `hash-attachment` recalcula o hash no servidor, sem confiar no valor enviado pelo cliente.
3. Um índice único em `(profile_id, file_hash)` impede o mesmo arquivo duas vezes no mesmo perfil.
4. Se o mesmo arquivo aparece em perfis de alunos diferentes, o supervisor recebe um aviso.

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Frontend | Next.js 14 (App Router, export estático), React 18, TypeScript, Tailwind CSS |
| Backend e dados | Supabase: PostgreSQL, Auth, Storage, Edge Functions (Deno) |
| Leitura de PDF | PDF.js |
| Relatórios | xlsx (SheetJS) |
| Contêineres | Docker (build em múltiplos estágios) e Nginx |
| CI/CD | GitHub Actions e Vercel CLI |

## Ambientes, versionamento e CI/CD

O fluxo usa duas branches e dois ambientes:

| Branch | Ambiente | Como o deploy acontece |
|---|---|---|
| `developer` | Homologação (HML) | Automático a cada push, depois que lint, testes e build passam |
| `main` | Produção (PROD) | Manual, pelo botão "Run workflow" do GitHub Actions, para controlar o que vai ao ar |

- Todo push e pull request nas branches `developer` e `main` roda o pipeline de **CI**: instalação, lint, testes e build.
- O deploy de HML publica a versão em um domínio próprio de homologação.
- O deploy de PROD só roda a partir da `main` e por acionamento manual.
- Um workflow agendado (`supabase-keepalive`) e uma rotina cron na Vercel mantêm o projeto Supabase ativo, para ele não ser pausado por inatividade.
- Mudanças entram por pull request da branch de trabalho para `developer`, e de `developer` para `main`.

Os segredos (`VERCEL_TOKEN` e demais) ficam nos Secrets e Variables do GitHub, nunca no repositório.

## Como rodar localmente

Pré-requisitos: Node.js 20 ou superior e um projeto no Supabase.

```bash
git clone https://github.com/ArthurMonsores001/Sistema-de-Horas-complementares.git
cd Sistema-de-Horas-complementares/horas-complementares
cp .env.example .env.local
npm install
npm run dev
```

Preencha o `.env.local` com a URL e a chave pública (anon) do seu projeto Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon
```

O sistema abre em `http://localhost:3000`.

### Banco de dados

Os scripts de `horas-complementares/supabase/` contêm as policies de RLS, a migração de supervisor, os triggers e a estrutura anti-duplicidade. Rode-os no SQL Editor do Supabase. O cabeçalho de cada arquivo explica o que ele faz e, quando importa, a ordem de aplicação (por exemplo, publicar a Edge Function `hash-attachment` antes de rodar `server-file-hash.sql`).

Para publicar as Edge Functions:

```bash
supabase functions deploy hash-attachment
supabase functions deploy purge-user-files
```

### Com Docker

```bash
cd horas-complementares
docker compose up --build
```

O site é servido pelo Nginx em `http://localhost:3000`. As variáveis `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` precisam estar definidas no ambiente antes do build.

### Testes

```bash
npm test
```

## Estrutura do repositório

```
.
|-- .github/
|   '-- workflows/
|       |-- ci-cd.yml                # CI, deploy de HML e deploy de PROD
|       '-- supabase-keepalive.yml   # mantém o Supabase ativo
'-- horas-complementares/
    |-- src/
    |   |-- app/                     # páginas (App Router)
    |   |-- components/              # Dashboard, Certificates, SupervisorArea e outros
    |   |-- hooks/                   # estado e sincronização
    |   '-- lib/                     # análise de certificados, duplicidade, Excel, regras
    |-- supabase/
    |   |-- *.sql                    # RLS, triggers e migrações
    |   '-- functions/               # Edge Functions (hash-attachment, purge-user-files)
    |-- api/keepalive.mjs            # rotina de keepalive na Vercel
    |-- tests/
    |-- Dockerfile
    |-- docker-compose.yml
    '-- nginx.conf
```

## Roadmap

- Expansão para outros cursos da universidade (hoje apenas Engenharia está disponível).
- Ampliar a cobertura de testes automatizados.

## Autor

**Arthur da Silva Monsores**, estudante de Engenharia de Software na Universidade de Vassouras.

[LinkedIn](https://linkedin.com/in/arthur-monsores-5883061a1) | [GitHub](https://github.com/ArthurMonsores001)
