const byId = (id) => document.getElementById(id);
const [group, chapter, role, product] = ["group", "chapter", "role", "product"].map(byId);
const storageKey = "food-safety-quiz-mistakes-v1";
const mistakes = new Set();
let canSave = true;
try {
  for (const id of JSON.parse(localStorage.getItem(storageKey) || "[]")) mistakes.add(id);
} catch {
  canSave = false;
}

let questions;
let session;

function setOptions(select, first, items) {
  select.replaceChildren(new Option(first, ""));
  for (const item of items) select.add(new Option(item, item));
}

function show(screen) {
  for (const id of ["home", "quiz", "result"]) byId(id).hidden = id !== screen;
  window.scrollTo(0, 0);
}

function filteredQuestions() {
  return questions.filter((q) =>
    (!group.value || q.group === group.value) &&
    (!chapter.value || q.chapter === chapter.value) &&
    (!role.value || !q.role || q.role.includes(role.value)) &&
    (!product.value || !q.product || q.product === product.value)
  );
}

function updateCount() {
  const available = filteredQuestions();
  const wrong = available.filter((q) => mistakes.has(q.id)).length;
  byId("count").textContent = `当前范围 ${available.length} 题 · 错题 ${wrong} 题`;
  byId("practice").disabled = byId("exam").disabled = available.length === 0;
  byId("review").disabled = wrong === 0;
}

function updateChapters() {
  const available = questions.filter((q) => !group.value || q.group === group.value);
  setOptions(chapter, "全部章节", new Set(available.map((q) => q.chapter)));
  const products = [...new Set(available.map((q) => q.product).filter(Boolean))].sort();
  setOptions(product, "不限品种", products);
  product.disabled = products.length === 0;
  updateCount();
}

function openHome() {
  updateCount();
  show("home");
}

function begin(mode) {
  let queue = filteredQuestions();
  if (mode === "review") queue = queue.filter((q) => mistakes.has(q.id));
  if (mode === "exam") {
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    queue = queue.slice(0, 20);
  }
  session = { mode, queue, index: 0, answers: [] };
  show("quiz");
  renderQuestion();
}

function renderQuestion() {
  const q = session.queue[session.index];
  const multiple = q.type === "多选题";
  const type = multiple ? "checkbox" : "radio";
  byId("progress").textContent = `${session.index + 1} / ${session.queue.length} · ${q.group} · ${q.chapter} · ${q.type}`;
  byId("question").textContent = q.text;
  const options = byId("options");
  options.querySelectorAll("label").forEach((label) => label.remove());
  options.querySelector("legend").textContent = multiple ? "可选择多项" : "请选择一项";
  for (const [letter, text] of Object.entries(q.options)) {
    const label = document.createElement("label");
    label.className = "option";
    const input = document.createElement("input");
    input.type = type;
    input.name = "answer";
    input.value = letter;
    label.append(input, q.type === "判断题" ? text : `${letter}. ${text}`);
    options.append(label);
  }
  byId("feedback").hidden = byId("next").hidden = true;
  byId("submit").hidden = false;
  byId("submit").disabled = true;
  window.scrollTo(0, 0);
  byId("question").focus({ preventScroll: true });
}

function renderExplanation(target, q, answer) {
  const describe = (letters) => [...letters].map((letter) =>
    q.type === "判断题" ? q.options[letter] : `${letter}. ${q.options[letter]}`
  ).join("；");
  const lines = [`你的答案：${describe(answer)}`, `标准答案：${describe(q.answer)}`];
  if (q.explanation) lines.push(`解析：${q.explanation}`);
  if (q.source) lines.push(`来源：${q.source}`);
  for (const line of lines) {
    const paragraph = document.createElement("p");
    paragraph.textContent = line;
    target.append(paragraph);
  }
}

function recordAnswers(answers) {
  for (const { q, correct } of answers) {
    if (correct) mistakes.delete(q.id);
    else mistakes.add(q.id);
  }
  if (!canSave) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify([...mistakes]));
  } catch {
    canSave = false;
    byId("status").textContent = `${questions.length} 道题 · 错题仅保留到关闭页面`;
  }
}

function advance() {
  session.index += 1;
  if (session.index < session.queue.length) {
    renderQuestion();
    return;
  }
  if (session.mode === "exam") recordAnswers(session.answers);
  const wrong = session.answers.filter(({ correct }) => !correct);
  const target = byId("mistakes");
  target.replaceChildren();
  for (const { q, answer } of wrong) {
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = q.text;
    details.append(summary);
    renderExplanation(details, q, answer);
    target.append(details);
  }
  byId("score").textContent = `答对 ${session.answers.length - wrong.length} / ${session.answers.length} 题`;
  show("result");
  byId("score").focus();
}

byId("options").addEventListener("change", () => {
  byId("submit").disabled = !byId("options").querySelector("input:checked");
});
byId("answer-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const answer = [...new FormData(event.currentTarget).getAll("answer")].sort().join("");
  if (!answer || session.answers.length > session.index) return;
  const q = session.queue[session.index];
  const correct = answer === q.answer;
  const result = { q, answer, correct };
  session.answers.push(result);
  if (session.mode === "exam") {
    advance();
    return;
  }
  recordAnswers([result]);
  byId("submit").hidden = true;
  for (const input of byId("options").querySelectorAll("input")) input.disabled = true;
  const feedback = byId("feedback");
  const verdict = document.createElement("strong");
  verdict.textContent = correct ? "答对了" : "答错了";
  feedback.replaceChildren(verdict);
  renderExplanation(feedback, q, answer);
  feedback.hidden = false;
  byId("next").textContent = session.index + 1 === session.queue.length ? "查看结果" : "下一题";
  byId("next").hidden = false;
  feedback.focus();
});

group.addEventListener("change", updateChapters);
for (const field of [chapter, role, product]) field.addEventListener("change", updateCount);
for (const mode of ["practice", "exam", "review"]) byId(mode).addEventListener("click", () => begin(mode));
byId("back").addEventListener("click", () => {
  if (session.mode !== "exam" || confirm("退出本次模拟？未交卷的答案不会保存。")) openHome();
});
byId("again").addEventListener("click", openHome);
byId("next").addEventListener("click", advance);

async function load() {
  try {
    const response = await fetch("./questions.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    questions = await response.json();
    setOptions(group, "全部题库", new Set(questions.map((q) => q.group)));
    updateChapters();
    show("home");
  } catch {
    byId("status").textContent = "题库加载失败。请通过网站链接打开，或联网后刷新。";
    return;
  }
  const status = byId("status");
  const base = `${questions.length} 道题 · 单选、多选、判断`;
  status.textContent = canSave ? base : `${base} · 错题仅保留到关闭页面`;
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then(() => { status.textContent += " · 可离线使用"; })
      .catch(() => {});
  }
}

load();
