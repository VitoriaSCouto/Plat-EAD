const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const path = require("path");
const db = require("./database");

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || "educamais_chave_local_2026";

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "../frontend")));

function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ erro: "Faça login para continuar." });
  }
}
function only(role) {
  return (req, res, next) => req.user.papel === role
    ? next()
    : res.status(403).json({ erro: "Você não tem permissão para esta ação." });
}
function tokenFor(user) {
  return jwt.sign({ id: user.id, nome: user.nome, email: user.email, papel: user.papel }, SECRET, { expiresIn: "7d" });
}

// Dados iniciais para testar a plataforma
const professor = db.prepare("SELECT id FROM usuarios WHERE email = ?").get("professor@educamais.com");
if (!professor) {
  const prof = db.prepare("INSERT INTO usuarios (nome,email,senha,papel) VALUES (?,?,?,?)")
    .run("Ana Professora", "professor@educamais.com", bcrypt.hashSync("123456", 10), "professor");
  const curso = db.prepare("INSERT INTO cursos (professor_id,nome,descricao,carga_horaria,imagem) VALUES (?,?,?,?,?)")
    .run(prof.lastInsertRowid, "Desenvolvimento Web", "Aprenda os fundamentos para criar páginas e aplicações web.", 20, "code");
  const mod = db.prepare("INSERT INTO modulos (curso_id,nome,ordem) VALUES (?,?,?)").run(curso.lastInsertRowid, "Primeiros passos", 1);
  const aula = db.prepare("INSERT INTO aulas (modulo_id,titulo,descricao,texto_aula,ordem) VALUES (?,?,?,?,?)")
    .run(mod.lastInsertRowid, "Introdução ao desenvolvimento web", "Conheça HTML, CSS e JavaScript.", "Nesta aula você vai conhecer as principais tecnologias da web e como elas trabalham juntas.", 1);
  const atividade = db.prepare("INSERT INTO atividades (aula_id,titulo,descricao) VALUES (?,?,?)")
    .run(aula.lastInsertRowid, "Conhecimentos básicos", "Teste o que você aprendeu nesta aula.");
  const q = db.prepare("INSERT INTO questoes (atividade_id,enunciado,valor) VALUES (?,?,?)")
    .run(atividade.lastInsertRowid, "Qual tecnologia define a estrutura de uma página web?", 1);
  const alt = db.prepare("INSERT INTO alternativas (questao_id,texto,correta) VALUES (?,?,?)");
  alt.run(q.lastInsertRowid, "HTML", 1);
  alt.run(q.lastInsertRowid, "CSS", 0);
  alt.run(q.lastInsertRowid, "JavaScript", 0);
}
if (!db.prepare("SELECT id FROM usuarios WHERE email = ?").get("aluno@educamais.com")) {
  db.prepare("INSERT INTO usuarios (nome,email,senha,papel) VALUES (?,?,?,?)")
    .run("Aluno Demonstração", "aluno@educamais.com", bcrypt.hashSync("123456", 10), "aluno");
}

app.post("/api/auth/register", (req, res) => {
  const { nome, email, senha, papel } = req.body;
  if (!nome || !email || !senha || !["aluno", "professor"].includes(papel))
    return res.status(400).json({ erro: "Preencha todos os campos." });
  if (senha.length < 6) return res.status(400).json({ erro: "A senha deve ter pelo menos 6 caracteres." });
  try {
    const result = db.prepare("INSERT INTO usuarios (nome,email,senha,papel) VALUES (?,?,?,?)")
      .run(nome, email.toLowerCase(), bcrypt.hashSync(senha, 10), papel);
    const user = db.prepare("SELECT id,nome,email,papel FROM usuarios WHERE id = ?").get(result.lastInsertRowid);
    res.status(201).json({ token: tokenFor(user), usuario: user });
  } catch {
    res.status(409).json({ erro: "Este e-mail já está cadastrado." });
  }
});
app.post("/api/auth/login", (req, res) => {
  const user = db.prepare("SELECT * FROM usuarios WHERE email = ?").get((req.body.email || "").toLowerCase());
  if (!user || !bcrypt.compareSync(req.body.senha || "", user.senha))
    return res.status(401).json({ erro: "E-mail ou senha incorretos." });
  const safe = { id: user.id, nome: user.nome, email: user.email, papel: user.papel };
  res.json({ token: tokenFor(safe), usuario: safe });
});
app.get("/api/auth/me", auth, (req, res) => res.json(req.user));

app.get("/api/cursos", auth, (req, res) => {
  const cursos = db.prepare(`
    SELECT c.*, u.nome professor,
    (SELECT COUNT(*) FROM matriculas m WHERE m.curso_id=c.id) alunos
    FROM cursos c JOIN usuarios u ON u.id=c.professor_id ORDER BY c.id DESC
  `).all();
  res.json(cursos);
});
app.post("/api/cursos", auth, only("professor"), (req, res) => {
  const { nome, descricao, carga_horaria } = req.body;
  if (!nome) return res.status(400).json({ erro: "Informe o nome do curso." });
  const r = db.prepare("INSERT INTO cursos (professor_id,nome,descricao,carga_horaria) VALUES (?,?,?,?)")
    .run(req.user.id, nome, descricao || "", Number(carga_horaria) || 0);
  res.status(201).json({ id: r.lastInsertRowid });
});
app.get("/api/cursos/:id", auth, (req, res) => {
  const curso = db.prepare("SELECT c.*,u.nome professor FROM cursos c JOIN usuarios u ON u.id=c.professor_id WHERE c.id=?").get(req.params.id);
  if (!curso) return res.status(404).json({ erro: "Curso não encontrado." });
  curso.modulos = db.prepare("SELECT * FROM modulos WHERE curso_id=? ORDER BY ordem,id").all(curso.id);
  curso.modulos.forEach(m => {
    m.aulas = db.prepare("SELECT * FROM aulas WHERE modulo_id=? ORDER BY ordem,id").all(m.id);
    m.aulas.forEach(a => a.atividades = db.prepare("SELECT * FROM atividades WHERE aula_id=?").all(a.id));
  });
  res.json(curso);
});
app.post("/api/cursos/:id/modulos", auth, only("professor"), (req, res) => {
  const c = db.prepare("SELECT * FROM cursos WHERE id=? AND professor_id=?").get(req.params.id, req.user.id);
  if (!c) return res.status(404).json({ erro: "Curso não encontrado." });
  const r = db.prepare("INSERT INTO modulos (curso_id,nome,ordem) VALUES (?,?,?)").run(c.id, req.body.nome, req.body.ordem || 1);
  res.status(201).json({ id: r.lastInsertRowid });
});
app.post("/api/modulos/:id/aulas", auth, only("professor"), (req, res) => {
  const r = db.prepare("INSERT INTO aulas (modulo_id,titulo,descricao,url_video,texto_aula,ordem) VALUES (?,?,?,?,?,?)")
    .run(req.params.id, req.body.titulo, req.body.descricao || "", req.body.url_video || "", req.body.texto_aula || "", req.body.ordem || 1);
  res.status(201).json({ id: r.lastInsertRowid });
});
app.post("/api/aulas/:id/atividades", auth, only("professor"), (req, res) => {
  const r = db.prepare("INSERT INTO atividades (aula_id,titulo,descricao) VALUES (?,?,?)")
    .run(req.params.id, req.body.titulo, req.body.descricao || "");
  res.status(201).json({ id: r.lastInsertRowid });
});
app.post("/api/atividades/:id/questoes", auth, only("professor"), (req, res) => {
  const r = db.prepare("INSERT INTO questoes (atividade_id,enunciado,valor) VALUES (?,?,?)")
    .run(req.params.id, req.body.enunciado, req.body.valor || 1);
  const insert = db.prepare("INSERT INTO alternativas (questao_id,texto,correta) VALUES (?,?,?)");
  (req.body.alternativas || []).forEach(a => insert.run(r.lastInsertRowid, a.texto, a.correta ? 1 : 0));
  res.status(201).json({ id: r.lastInsertRowid });
});
app.post("/api/cursos/:id/matricular", auth, only("aluno"), (req, res) => {
  try {
    const r = db.prepare("INSERT INTO matriculas (aluno_id,curso_id) VALUES (?,?)").run(req.user.id, req.params.id);
    res.status(201).json({ id: r.lastInsertRowid });
  } catch { res.status(409).json({ erro: "Você já está matriculado neste curso." }); }
});
app.get("/api/minhas-matriculas", auth, only("aluno"), (req, res) => {
  res.json(db.prepare(`
    SELECT m.id matricula_id,m.status,c.id curso_id,c.nome,c.descricao,c.carga_horaria,
    (SELECT COUNT(*) FROM aulas a JOIN modulos mo ON mo.id=a.modulo_id WHERE mo.curso_id=c.id) total_aulas,
    (SELECT COUNT(*) FROM progresso_aula p WHERE p.matricula_id=m.id) concluidas
    FROM matriculas m JOIN cursos c ON c.id=m.curso_id WHERE m.aluno_id=? ORDER BY m.id DESC
  `).all(req.user.id));
});
app.post("/api/aulas/:id/concluir", auth, only("aluno"), (req, res) => {
  const matricula = db.prepare("SELECT m.id FROM matriculas m JOIN aulas a JOIN modulos mo ON mo.id=a.modulo_id AND mo.curso_id=m.curso_id WHERE m.aluno_id=? AND a.id=?")
    .get(req.user.id, req.params.id);
  if (!matricula) return res.status(403).json({ erro: "Você não está matriculado neste curso." });
  db.prepare("INSERT OR IGNORE INTO progresso_aula (matricula_id,aula_id) VALUES (?,?)").run(matricula.id, req.params.id);
  const total = db.prepare("SELECT COUNT(*) n FROM aulas a JOIN modulos mo ON mo.id=a.modulo_id JOIN matriculas m ON m.curso_id=mo.curso_id WHERE m.id=?").get(matricula.id).n;
  const done = db.prepare("SELECT COUNT(*) n FROM progresso_aula WHERE matricula_id=?").get(matricula.id).n;
  if (total > 0 && total === done) db.prepare("INSERT OR IGNORE INTO certificacoes (matricula_id) VALUES (?)").run(matricula.id);
  res.json({ mensagem: "Aula concluída!", total, concluidas: done });
});
app.get("/api/aulas/:id/atividade", auth, (req, res) => {
  const atividade = db.prepare("SELECT * FROM atividades WHERE aula_id=?").get(req.params.id);
  if (!atividade) return res.json(null);
  atividade.questoes = db.prepare("SELECT id,enunciado,valor FROM questoes WHERE atividade_id=?").all(atividade.id);
  atividade.questoes.forEach(q => q.alternativas = db.prepare("SELECT id,texto FROM alternativas WHERE questao_id=?").all(q.id));
  res.json(atividade);
});
app.post("/api/atividades/:id/responder", auth, only("aluno"), (req, res) => {
  const atividade = db.prepare("SELECT * FROM atividades WHERE id=?").get(req.params.id);
  if (!atividade) return res.status(404).json({ erro: "Atividade não encontrada." });
  const questions = db.prepare("SELECT * FROM questoes WHERE atividade_id=?").all(atividade.id);
  let score = 0, max = 0;
  questions.forEach(q => {
    max += q.valor;
    const chosen = (req.body.respostas || {})[q.id];
    const right = db.prepare("SELECT id FROM alternativas WHERE questao_id=? AND correta=1").get(q.id);
    if (right && Number(chosen) === right.id) score += q.valor;
  });
  const enrollment = db.prepare("SELECT m.id FROM matriculas m JOIN aulas a ON a.id=? JOIN modulos mo ON mo.id=a.modulo_id AND mo.curso_id=m.curso_id WHERE m.aluno_id=?").get(req.body.aula_id, req.user.id);
  if (!enrollment) return res.status(403).json({ erro: "Matrícula não encontrada." });
  db.prepare("INSERT INTO progresso_atividade (matricula_id,atividade_id,nota_obtida) VALUES (?,?,?)")
    .run(enrollment.id, atividade.id, max ? Math.round(score / max * 100) : 0);
  res.json({ nota: max ? Math.round(score / max * 100) : 0, acertos: score, total: max });
});
app.get("/api/dashboard", auth, (req, res) => {
  if (req.user.papel === "professor") {
    const cursos = db.prepare("SELECT COUNT(*) n FROM cursos WHERE professor_id=?").get(req.user.id).n;
    const alunos = db.prepare("SELECT COUNT(DISTINCT m.aluno_id) n FROM matriculas m JOIN cursos c ON c.id=m.curso_id WHERE c.professor_id=?").get(req.user.id).n;
    return res.json({ cursos, alunos });
  }
  const matriculas = db.prepare("SELECT COUNT(*) n FROM matriculas WHERE aluno_id=?").get(req.user.id).n;
  const aulas = db.prepare("SELECT COUNT(*) n FROM progresso_aula p JOIN matriculas m ON m.id=p.matricula_id WHERE m.aluno_id=?").get(req.user.id).n;
  const certificados = db.prepare("SELECT COUNT(*) n FROM certificacoes ce JOIN matriculas m ON m.id=ce.matricula_id WHERE m.aluno_id=?").get(req.user.id).n;
  res.json({ matriculas, aulas, certificados });
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "../frontend/index.html")));
app.listen(PORT, () => console.log(`Educa+ rodando em http://localhost:${PORT}`));
