const { DatabaseSync } = require("node:sqlite");
const path = require("path");
const db = new DatabaseSync(path.join(__dirname, "educamais.db"));
db.exec("PRAGMA foreign_keys = ON;");
db.exec(`
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  senha TEXT NOT NULL,
  papel TEXT NOT NULL CHECK(papel IN ('aluno','professor')),
  data_cadastro TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS cursos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  professor_id INTEGER NOT NULL,
  nome TEXT NOT NULL,
  descricao TEXT,
  carga_horaria INTEGER DEFAULT 0,
  imagem TEXT DEFAULT '',
  criado_em TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(professor_id) REFERENCES usuarios(id)
);
CREATE TABLE IF NOT EXISTS matriculas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aluno_id INTEGER NOT NULL,
  curso_id INTEGER NOT NULL,
  data_inicio TEXT DEFAULT CURRENT_TIMESTAMP,
  status TEXT DEFAULT 'ativo',
  UNIQUE(aluno_id, curso_id),
  FOREIGN KEY(aluno_id) REFERENCES usuarios(id),
  FOREIGN KEY(curso_id) REFERENCES cursos(id)
);
CREATE TABLE IF NOT EXISTS modulos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  curso_id INTEGER NOT NULL,
  nome TEXT NOT NULL,
  ordem INTEGER DEFAULT 1,
  FOREIGN KEY(curso_id) REFERENCES cursos(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS aulas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  modulo_id INTEGER NOT NULL,
  titulo TEXT NOT NULL,
  descricao TEXT,
  url_video TEXT,
  texto_aula TEXT,
  ordem INTEGER DEFAULT 1,
  FOREIGN KEY(modulo_id) REFERENCES modulos(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS atividades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aula_id INTEGER NOT NULL,
  titulo TEXT NOT NULL,
  descricao TEXT,
  FOREIGN KEY(aula_id) REFERENCES aulas(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS questoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  atividade_id INTEGER NOT NULL,
  enunciado TEXT NOT NULL,
  tipo TEXT DEFAULT 'multipla_escolha',
  valor REAL DEFAULT 1,
  FOREIGN KEY(atividade_id) REFERENCES atividades(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS alternativas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  questao_id INTEGER NOT NULL,
  texto TEXT NOT NULL,
  correta INTEGER DEFAULT 0,
  FOREIGN KEY(questao_id) REFERENCES questoes(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS progresso_aula (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  matricula_id INTEGER NOT NULL,
  aula_id INTEGER NOT NULL,
  data_conclusao TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(matricula_id, aula_id),
  FOREIGN KEY(matricula_id) REFERENCES matriculas(id) ON DELETE CASCADE,
  FOREIGN KEY(aula_id) REFERENCES aulas(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS progresso_atividade (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  matricula_id INTEGER NOT NULL,
  atividade_id INTEGER NOT NULL,
  nota_obtida REAL DEFAULT 0,
  concluida_em TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(matricula_id) REFERENCES matriculas(id) ON DELETE CASCADE,
  FOREIGN KEY(atividade_id) REFERENCES atividades(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS certificacoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  matricula_id INTEGER NOT NULL UNIQUE,
  url_pdf TEXT DEFAULT '',
  data_emissao TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(matricula_id) REFERENCES matriculas(id) ON DELETE CASCADE
);
`);

module.exports = db;
