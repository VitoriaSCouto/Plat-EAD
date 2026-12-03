# Educa+ — Plataforma EAD

Projeto simples de plataforma de ensino a distância baseado no DER enviado.

## Tecnologias
- Front-end: HTML, CSS e JavaScript puro
- Back-end: Node.js + Express
- Banco de dados: SQLite nativo do Node.js 24 (sem pacote que precise compilar)

## Como executar
1. Use Node.js 24 (você já tem o Node.js 24 instalado).
2. Extraia o projeto e abra a pasta `educamais` no terminal.
3. Instale as dependências:
   ```bash
   npm install
   ```
4. Inicie:
   ```bash
   npm start
   ```
5. Acesse http://localhost:3000

O banco `backend/educamais.db` é criado automaticamente na primeira execução, junto com dados de demonstração. O SQLite é acessado pelo módulo nativo `node:sqlite`, então não é necessário instalar Python ou compiladores.

## Contas para teste
- Aluno: `aluno@educamais.com` / `123456`
- Professor: `professor@educamais.com` / `123456`

## Estrutura
```
educamais/
├── backend/
│   ├── database.js
│   └── server.js
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── package.json
└── README.md
```

## Relação com o DER
- Aluno e Professor: tabela `usuarios`, diferenciados pelo campo `papel`.
- Curso, Módulo e Aula: estrutura de conteúdo.
- Matrícula: associação entre aluno e curso.
- Atividade, Questão e Alternativa: avaliação.
- Progresso Aula e Progresso Atividade: registro de aprendizagem e notas.
- Certificação: registro gerado quando todas as aulas do curso forem concluídas.

## Observações
Este é um MVP acadêmico, com arquitetura monolítica simples: o Express disponibiliza a API e também serve o front-end. Para produção, configure um segredo JWT seguro, HTTPS, validações adicionais, política de backup e armazenamento de vídeos/PDFs.
