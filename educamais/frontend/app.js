const API = "/api";
let token = localStorage.getItem("educamais_token");
let user = null;
let currentPage = "dashboard";
const $ = id => document.getElementById(id);
const request = async (url, options = {}) => {
  const response = await fetch(API + url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.erro || "Não foi possível concluir a solicitação.");
  return data;
};
function showLogin() { $("loginView").classList.remove("hidden"); $("appView").classList.add("hidden"); }
function showApp() {
  $("loginView").classList.add("hidden"); $("appView").classList.remove("hidden");
  $("userName").textContent = user.nome; $("avatar").textContent = user.nome.charAt(0).toUpperCase();
  $("userRole").textContent = user.papel === "aluno" ? "Aluno" : "Professor";
  document.querySelectorAll(".student-only").forEach(e => e.classList.toggle("hidden", user.papel !== "aluno"));
  document.querySelectorAll(".teacher-only").forEach(e => e.classList.toggle("hidden", user.papel !== "professor"));
  navigate("dashboard");
}
async function login(email, senha) {
  const data = await request("/auth/login", { method: "POST", body: JSON.stringify({ email, senha }) });
  token = data.token; user = data.usuario; localStorage.setItem("educamais_token", token); showApp();
}
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault(); $("loginError").textContent = "";
  try { await login($("email").value, $("senha").value); } catch (err) { $("loginError").textContent = err.message; }
});
$("showRegister").addEventListener("click", () => openRegister());
$("logout").addEventListener("click", () => { token = null; user = null; localStorage.removeItem("educamais_token"); showLogin(); });
document.querySelectorAll(".nav-item").forEach(btn => btn.addEventListener("click", () => navigate(btn.dataset.page)));
$("closeModal").addEventListener("click", closeModal);
$("modal").addEventListener("click", e => { if (e.target === $("modal")) closeModal(); });
function openModal(html) { $("modalContent").innerHTML = html; $("modal").classList.remove("hidden"); }
function closeModal() { $("modal").classList.add("hidden"); }
function navigate(page) {
  currentPage = page;
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.page === page));
  const titles = { dashboard: "Visão geral", courses: "Explorar cursos", mycourses: "Minhas aulas", manage: "Gerenciar cursos" };
  $("pageTitle").textContent = titles[page] || "Educa+";
  ({ dashboard: dashboard, courses: coursesPage, mycourses: myCourses, manage: manageCourses })[page]();
}
async function dashboard() {
  const d = await request("/dashboard");
  const isTeacher = user.papel === "professor";
  const cards = isTeacher
    ? [["Cursos criados", d.cursos, "Cursos sob sua responsabilidade", "▤"], ["Alunos matriculados", d.alunos, "Pessoas aprendendo com você", "♙"], ["Seu espaço", "Ativo", "Continue compartilhando conhecimento", "✦"]]
    : [["Minhas matrículas", d.matriculas, "Cursos que você está estudando", "▤"], ["Aulas concluídas", d.aulas, "Seu progresso de aprendizagem", "✓"], ["Certificados", d.certificados, "Conquistas alcançadas", "♧"]];
  const all = await request("/cursos");
  $("content").innerHTML = `
    <div class="welcome"><div><span class="eyebrow">OLÁ, ${user.nome.split(" ")[0].toUpperCase()}!</span><h1>${isTeacher ? "Compartilhe conhecimento." : "Que bom ter você por aqui!"}</h1><p>${isTeacher ? "Organize seus conteúdos e acompanhe seus alunos." : "Continue de onde parou e conquiste novos conhecimentos."}</p></div><div class="welcome-emoji">${isTeacher ? "✦" : "📚"}</div></div>
    <div class="stats">${cards.map(c=>`<div class="stat-card"><div class="stat-top"><span>${c[0]}</span><span class="stat-icon">${c[3]}</span></div><strong>${c[1]}</strong><small>${c[2]}</small></div>`).join("")}</div>
    <div class="section-head"><div><h3>${isTeacher ? "Seus cursos" : "Cursos em destaque"}</h3><p>Explore conteúdos preparados para você.</p></div><button class="text-button" onclick="navigate('courses')">Ver todos →</button></div>
    <div class="course-grid">${all.slice(0,3).map(courseCard).join("") || '<div class="empty">Nenhum curso disponível ainda.</div>'}</div>`;
}
function courseCard(c) {
  const colors = ["", "green", "orange"];
  return `<article class="course-card"><div class="course-cover ${colors[c.id%3]}"><small>EDUCA+ • CURSO</small><span>${c.id%3===0?"✧":c.id%3===1?"⌘":"▱"}</span></div><div class="course-info"><h4>${escapeHtml(c.nome)}</h4><p>${escapeHtml(c.descricao || "Conteúdo preparado para ampliar seus conhecimentos.")}</p><div class="course-meta"><span>◷ ${c.carga_horaria || 0} horas</span><span>♙ ${c.alunos || 0} alunos</span></div><button class="btn-primary" onclick="openCourse(${c.id})">Ver curso <span>→</span></button></div></article>`;
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
async function coursesPage() {
  const list = await request("/cursos");
  $("content").innerHTML = `<div class="toolbar"><div><h3>Encontre seu próximo aprendizado</h3><p style="color:var(--muted);font-size:12px">Conhecimento para desenvolver novas habilidades.</p></div><input id="courseSearch" class="search" placeholder="⌕  Buscar curso..."></div><div id="courseList" class="course-grid">${list.map(courseCard).join("") || '<div class="empty">Nenhum curso cadastrado.</div>'}</div>`;
  $("courseSearch").addEventListener("input", e => $("courseList").innerHTML = list.filter(c => c.nome.toLowerCase().includes(e.target.value.toLowerCase())).map(courseCard).join("") || '<div class="empty">Nenhum resultado encontrado.</div>');
}
async function openCourse(id) {
  const c = await request("/cursos/" + id);
  const enrolled = user.papel === "aluno" ? (await request("/minhas-matriculas")).some(m => m.curso_id === id) : false;
  let modules = c.modulos.map(m => `<div class="module"><div class="module-title">${escapeHtml(m.nome)}</div>${m.aulas.map(a=>`<div class="lesson"><span>▷ &nbsp;${escapeHtml(a.titulo)}</span><button class="btn-outline" onclick="openLesson(${a.id})">Acessar aula</button></div>`).join("") || '<div class="lesson">Nenhuma aula cadastrada.</div>'}</div>`).join("");
  openModal(`<span class="eyebrow">DETALHES DO CURSO</span><h3>${escapeHtml(c.nome)}</h3><p>${escapeHtml(c.descricao || "")}</p><p>◷ ${c.carga_horaria} horas &nbsp; • &nbsp; Professor: ${escapeHtml(c.professor)}</p>${user.papel==="aluno" && !enrolled ? `<button class="btn-primary full" onclick="enroll(${id})">Matricular-se no curso →</button>` : ""}<div class="section-head"><h3>Conteúdo do curso</h3></div>${modules || '<div class="empty">O professor ainda não adicionou aulas.</div>'}`);
}
async function enroll(id) {
  try { await request(`/cursos/${id}/matricular`, {method:"POST"}); closeModal(); alert("Matrícula realizada com sucesso!"); navigate("mycourses"); }
  catch(e) { alert(e.message); }
}
async function myCourses() {
  const list = await request("/minhas-matriculas");
  $("content").innerHTML = `<div class="section-head"><div><h3>Continue de onde parou</h3><p>Acompanhe seu desenvolvimento em cada curso.</p></div></div><div class="course-grid">${list.map(c=>`<article class="course-card"><div class="course-cover green"><small>MINHA APRENDIZAGEM</small><span>◷</span></div><div class="course-info"><h4>${escapeHtml(c.nome)}</h4><p>${escapeHtml(c.descricao||"")}</p><div class="progress"><span style="width:${c.total_aulas?Math.min(100,c.concluidas/c.total_aulas*100):0}%"></span></div><div class="course-meta"><span>${c.concluidas}/${c.total_aulas} aulas concluídas</span><span>${c.total_aulas?Math.round(c.concluidas/c.total_aulas*100):0}%</span></div><button class="btn-primary" onclick="openCourse(${c.curso_id})">Continuar aprendendo →</button></div></article>`).join("") || '<div class="empty">Você ainda não possui matrículas. Explore os cursos disponíveis!</div>'}</div>`;
}
async function openLesson(id) {
  const courseList = await request("/cursos");
  const activity = await request(`/aulas/${id}/atividade`);
  openModal(`<span class="eyebrow">SALA DE AULA</span><h3>Aula selecionada</h3><p>Confira o conteúdo e marque a aula como concluída quando terminar.</p>${activity ? `<div class="notice">Esta aula possui uma atividade: ${escapeHtml(activity.titulo)}</div><button class="btn-outline full" onclick="openQuiz(${activity.id},${id})">Responder atividade</button>` : ""}<button class="btn-primary full" onclick="completeLesson(${id})">Marcar aula como concluída ✓</button>`);
}
async function completeLesson(id) {
  try { const r = await request(`/aulas/${id}/concluir`, {method:"POST"}); openModal(`<h3>Aula concluída!</h3><div class="notice">Seu progresso foi atualizado. ${r.concluidas} de ${r.total} aulas concluídas.</div><button class="btn-primary full" onclick="closeModal();navigate('mycourses')">Voltar para minhas aulas</button>`); }
  catch(e) { alert(e.message); }
}
async function openQuiz(activityId, aulaId) {
  const a = await request(`/aulas/${aulaId}/atividade`);
  if (!a) return;
  openModal(`<span class="eyebrow">ATIVIDADE</span><h3>${escapeHtml(a.titulo)}</h3><p>${escapeHtml(a.descricao||"Responda às questões abaixo.")}</p><form id="quizForm">${a.questoes.map((q,i)=>`<div class="question"><b>${i+1}. ${escapeHtml(q.enunciado)}</b>${q.alternativas.map(x=>`<label><input type="radio" name="q${q.id}" value="${x.id}" required> ${escapeHtml(x.texto)}</label>`).join("")}</div>`).join("")}<button class="btn-primary full">Enviar respostas</button></form>`);
  $("quizForm").addEventListener("submit", async e => {
    e.preventDefault(); const respostas={}; a.questoes.forEach(q=>{const v=new FormData(e.target).get("q"+q.id);respostas[q.id]=v;});
    try { const result=await request(`/atividades/${activityId}/responder`,{method:"POST",body:JSON.stringify({respostas,aula_id:aulaId})}); openModal(`<h3>Atividade finalizada!</h3><div class="notice">Sua nota foi ${result.nota}% (${result.acertos} de ${result.total} pontos).</div><button class="btn-primary full" onclick="closeModal()">Concluir</button>`); }
    catch(err){alert(err.message);}
  });
}
async function manageCourses() {
  const list = await request("/cursos");
  $("content").innerHTML = `<div class="toolbar"><div><h3>Organize seus conteúdos</h3><p style="font-size:12px;color:var(--muted)">Crie cursos, módulos e aulas para seus alunos.</p></div><button class="btn-primary" onclick="newCourse()">＋ Novo curso</button></div><div class="course-grid">${list.filter(c=>true).map(c=>`<article class="course-card"><div class="course-cover"><small>ÁREA DO PROFESSOR</small><span>✧</span></div><div class="course-info"><h4>${escapeHtml(c.nome)}</h4><p>${escapeHtml(c.descricao||"")}</p><div class="course-meta"><span>◷ ${c.carga_horaria} horas</span><span>♙ ${c.alunos} alunos</span></div><button class="btn-primary" onclick="manageCourse(${c.id})">Adicionar conteúdo →</button></div></article>`).join("")}</div>`;
}
function newCourse() {
  openModal(`<h3>Criar novo curso</h3><form id="courseForm"><label class="field">Nome do curso<input name="nome" required placeholder="Ex.: Introdução à programação"></label><label class="field">Descrição<textarea name="descricao" rows="3" placeholder="Sobre o que é este curso?"></textarea></label><label class="field">Carga horária (horas)<input name="carga_horaria" type="number" min="0" value="10"></label><button class="btn-primary full">Salvar curso</button></form>`);
  $("courseForm").addEventListener("submit", async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));try{await request("/cursos",{method:"POST",body:JSON.stringify(data)});closeModal();manageCourses();}catch(err){alert(err.message);}});
}
async function manageCourse(id) {
  const c=await request("/cursos/"+id);
  openModal(`<span class="eyebrow">GERENCIAR CONTEÚDO</span><h3>${escapeHtml(c.nome)}</h3><div class="section-head"><h3>Módulos</h3></div>${c.modulos.map(m=>`<div class="module"><div class="module-title">${escapeHtml(m.nome)}</div>${m.aulas.map(a=>`<div class="lesson">${escapeHtml(a.titulo)}</div>`).join("")}</div>`).join("")}<button class="btn-outline full" onclick="newModule(${id})">＋ Adicionar módulo</button>`);
}
function newModule(id) {
  openModal(`<h3>Adicionar módulo</h3><form id="moduleForm"><label class="field">Nome do módulo<input name="nome" required placeholder="Ex.: Fundamentos"></label><button class="btn-primary full">Criar módulo</button></form>`);
  $("moduleForm").addEventListener("submit",async e=>{e.preventDefault();try{await request(`/cursos/${id}/modulos`,{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});manageCourse(id);}catch(err){alert(err.message);}});
}
function openRegister() {
  openModal(`<span class="eyebrow">FAÇA PARTE</span><h3>Crie sua conta</h3><form id="registerForm"><label class="field">Nome completo<input name="nome" required></label><label class="field">E-mail<input name="email" type="email" required></label><label class="field">Senha<input name="senha" type="password" minlength="6" required></label><label class="field">Quero me cadastrar como<select name="papel"><option value="aluno">Aluno</option><option value="professor">Professor</option></select></label><button class="btn-primary full">Criar conta</button></form>`);
  $("registerForm").addEventListener("submit",async e=>{e.preventDefault();try{const d=await request("/auth/register",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});token=d.token;user=d.usuario;localStorage.setItem("educamais_token",token);closeModal();showApp();}catch(err){alert(err.message);}});
}
(async function init(){
  if(token){try{user=await request("/auth/me");showApp();}catch{localStorage.removeItem("educamais_token");token=null;showLogin();}}
  else showLogin();
})();
