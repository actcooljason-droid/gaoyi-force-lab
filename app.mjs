import {pointProgress} from './curriculum/point-progress.mjs';
import { assessmentTopics, assessmentTopic } from "./assessment/chapter3.mjs";
import { assessmentStatus, assessmentRound, startNextRound, submitAssessment, peekAssessment } from "./assessment/engine.mjs";
import { lessons, groups, sections } from "./course.mjs";
import { prompts, figures, tables } from "./question-text.mjs";
import { exercises } from "./exercises.mjs";
import { slideControls, drawSlide, slideState, pen } from "./lab.mjs";
import {bindSlideGestures} from "./traction.mjs";
import { catalog } from "./curriculum/catalog.mjs";
import { buildDirectory, curriculumRoute, resourcePanel } from "./workbench.mjs";
import { mountNavigation } from "./navigation.mjs";
import { createPhysicsAccount, mountAccountPanel } from "./account/index.mjs";

const directory = buildDirectory(catalog, lessons);
const firstPoint = directory.books[0].chapters[0].sections[0].points[0];
const initialLink = location.hash;
let general = null, generalView = null, lessonCleanup = null;
let activePosition = "", booted = false;
let store, records, labs;
const account = createPhysicsAccount({onHydrate: hydrateAccount});

function bindState(state) {
  store = state;
  records = store.quiz ??= {};
  labs = store.labs ??= {};
}
function save() {
  if (!account.save(store)) $("progress").title = "当前浏览器暂时无法保存进度";
}
function remember() {
  if (!activePosition) return;
  store.resume = { route:activePosition, tab:document.querySelector("main").dataset.tab || "learn" };
  save();
}
function position() {
  activePosition = location.hash.slice(1);
  remember();
}
function hydrateAccount(state, reason) {
  const oldRoute = location.hash;
  bindState(state);
  if (!booted) return;
  const restored = store.resume;
  const dest = reason === "sync" ? oldRoute : reason === "restore" && initialLink ? initialLink
    : (restored?.route ? "#" + restored.route : store.last ? "#" + store.last : "");
  // Changing the owner invalidates mounted handlers that captured the old records.
  renderedLessonId = null;
  activePosition = "";
  history.replaceState(null, "", location.pathname + location.search + dest);
  route().then(() => {
    if (restored?.route === location.hash.slice(1) && ["learn","tree","verify"].includes(restored.tab)) tab(restored.tab);
  });
}
import { mountStudio } from "./studio/lesson.mjs";
import { mountTopicStudio } from "./studio/topic-studio.mjs";
import { loadTopic } from "./studio/topics.mjs";

const $ = (id) => document.getElementById(id);
const esc = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const action = (id, label, cls = "") =>
  '<button id="' + id + '" class="' + cls + '">' + label + "</button>";
const bookButton = (label) => '<button data-open-book>' + label + "</button>";
bindState(account.initialState);
const questionGroups = [...sections.map((name, i) => "第 " + (i + 1) + " 节　" + name + " · 练习与应用"), "复习与提高 A 组", "复习与提高 B 组"];
let lesson,
  topic,
  scene,
  lab,
  studio,
  renderedLessonId,
  activeQuiz = 0,
  treeMode = store.navMode === "知识体系" ? "知识体系" : "教材目录",
  group = 0,
  exercise = null,
  frame = 0,
  running = false,
  epoch = 0;
const sceneSize = new ResizeObserver(() => {
  if ($("canvas")?.clientWidth) draw();
});
function tab(name) {
  document.querySelector("main").dataset.tab = name;
  if (matchMedia("(max-width: 890px), (max-width: 1150px) and (pointer: coarse)").matches) window.scrollTo(0, 0);
  document
    .querySelectorAll(".mobile button")
    .forEach((b) => {
      const selected = b.dataset.tab === name;
      b.classList.toggle("active", selected);
      b.setAttribute("aria-pressed", String(selected));
    });
  if (activePosition) remember();
}
document
  .querySelectorAll(".mobile button")
  .forEach((b) => (b.onclick = () => tab(b.dataset.tab)));
function progress() {
  const ok = assessmentTopics.filter(item => assessmentStatus(records, item).mastered).length;
  $("progress").style.setProperty("--completed", (100 * ok / assessmentTopics.length) + "%");
  $("progress").dataset.compact = "已验证 " + ok + "/" + assessmentTopics.length;
  $("progress").textContent = "第三章已验证 " + ok + " / " + assessmentTopics.length + " 个知识点";
  $("progress").title = "核心题或对应未见变式首次独立答对，计入该能力的验证。";
}
function canPractice(point) {
  return point.force || Boolean(point.section.capabilities?.practice);
}
function openUnit(point) {
  if (point.force) return openLesson(point.id);
  return go("unit/" + point.id);
}
function go(hash) {
  const next = "#" + hash;
  const previous = location.hash.slice(1);
  const origin = /^(practice|review)\//.test(previous) ? previous : history.state?.textOrigin;
  const state = /^(text|book)\//.test(hash) && origin ? {textOrigin:origin} : null;
  if (location.hash !== next) history.pushState(state, "", next);
  return route();
}
function navigation() {
  const current = general || directory.points.get(lesson?.id);
  if (!current) return;
  $("course-path").textContent = current.book.title + "　/　第 " + current.chapter.number + " 章 " + current.chapter.title + "　/　" + current.section.title;
  document.title = current.title + " · 物理工作台";
  const statuses=new Map();
  for(const [key,entry] of Object.entries(store.curriculum??{})) {
    const status=pointProgress(key,entry);
    if(status) statuses.set(key.slice("curriculum:".length),status);
  }
  mountNavigation($("tree"), directory, current, treeMode, {
    mode(name) { treeMode = name; store.navMode = name; save(); navigation(); },
    point: openUnit,
    mastered: point => point.force ? assessmentStatus(records, assessmentTopic(point.id)).mastered : !!statuses.get(point.id)?.mastered,
    supportsPractice: canPractice,
    practice(section) {
      if (section.chapter.id === "B1-3") return go("sync/" + section.number + "/" + (store.lastExercise?.[section.number - 1] || 1));
      return go("practice/" + section.id);
    },
    review(chapter) { return go(chapter.id === "B1-3" ? "sync/6/1" : "review/" + chapter.id); }
  });
  const review = [];
  for (const unit of assessmentTopics) {
    if (assessmentStatus(records,unit).evidence.includes("review")) review.push(directory.points.get(unit.id));
  }
  for(const [id,status] of statuses) {
    const point=directory.points.get(id);
    if(status.review && point) review.push(point);
  }
  if (review.length) {
    const box = document.createElement("details"), title = document.createElement("summary");
    title.textContent = "待巩固 · " + review.length;
    box.className = "review-queue";
    box.append(title);
    for (const p of review) {
      const button = document.createElement("button");
      button.type = "button"; button.className = "leaf"; button.textContent = p.title;
      button.onclick = async () => { await openUnit(p); tab("verify"); };
      box.append(button);
    }
    $("tree").append(box);
  }
  if (general) {
    const units = current.chapter.sections.flatMap(s => s.points);
    const verified = units.filter(unit => statuses.get(unit.id)?.mastered).length;
    $("progress").dataset.compact = "已验证 " + verified + "/" + units.length;
    $("progress").textContent = "本章已验证 " + verified + " / " + units.length + " 个知识点";
    $("progress").style.setProperty("--completed",100*verified/units.length+"%");
    $("progress").title = "正在学习 " + current.section.title;
  } else progress();
}
function clearGeneral() {
  lessonCleanup?.();
  lessonCleanup = null;
  general = null;
  generalView = null;
  $("labMode").textContent = "互动实验";
  $("syncMode").hidden = false;
}
async function openGeneral(destination) {
  const stamp = ++epoch;
  activePosition = "";
  stop();
  document.body.classList.remove("studio-focus");
  studio?.dispose();
  studio = null;
  clearGeneral();
  sceneSize.disconnect();
  lesson = null; renderedLessonId = null; scene = null; lab = null;
  general = destination.point; generalView = destination.view;
  const point = general;
  const view = generalView;
  store.last = point.id;
  const area = view === "book" ? "book" : view === "lesson" ? "lab" : "sync";
  studyMode(area);
  $("labMode").textContent = point.studio ? "互动实验" : "知识学习";
  $("syncMode").hidden = !canPractice(point);
  navigation();
  tab("learn");
  const viewId = {lab:"lessonView",book:"bookView",sync:"syncView"}[area];
  // Use private hosts for this navigation so an older async lesson cannot replace a new one.
  const host = document.createElement("section"), verify = document.createElement("div");
  $(viewId).replaceChildren(host);
  $("verify").replaceChildren(verify);
  host.textContent = "正在打开课程…";
  try {
    const { mountCurriculum } = await import("./curriculum/index.mjs");
    if (stamp !== epoch) return;
    const state = store;
    const mounted = await mountCurriculum(host,{
      sectionId:point.section.id, pointId:point.id, displayTitle:point.title, view, verifyContainer:verify,
      onReturnToExercise:view==="book" && history.state?.textOrigin ? ()=>go(history.state.textOrigin) : undefined,
      readState:key => structuredClone(state.curriculum?.[key]),
      writeState(key,value) {
        if (state !== store || stamp !== epoch) return;
        const previous = pointProgress(key,store.curriculum?.[key]);
        (store.curriculum ??= {})[key] = value;
        save();
        const current = pointProgress(key,value);
        if (current?.mastered !== previous?.mastered || current?.review !== previous?.review) navigation();
      },
      onNavigate(sectionId,targetView,targetPointId) {
        const target = directory.points.get(targetPointId) || directory.points.get(sectionId) ||
          (point.section.id === sectionId ? point : directory.sections.get(sectionId)?.points[0]);
        if (!target) return;
        if (target.force) {
          if(targetView!=="book") return go(target.id);
          const key="curriculum:reader-jump:"+sectionId, edge=store.curriculum?.[key]?.edge;
          if(edge){delete store.curriculum[key];save();}
          return go("book/" + (edge==="last" ? target.section.points.at(-1).id : target.id));
        }
        if (targetView === "review") return go("review/" + target.chapter.id);
        if (targetView === "practice") return go("practice/" + target.section.id);
        return go((targetView === "book" ? "text/" : "unit/") + target.id);
      }
    });
    const cleanup = typeof mounted === "function" ? mounted : mounted?.dispose?.bind(mounted);
    if (stamp !== epoch) { cleanup?.(); return; }
    lessonCleanup = cleanup;
    const supplements = view === "lesson" && resourcePanel(point);
    if (supplements) host.append(supplements);
    position();
  } catch (error) {
    if (stamp !== epoch) return;
    host.replaceChildren(document.createTextNode("这一课暂时未能打开。"));
    const retry = document.createElement("button");
    retry.textContent = "重新加载"; retry.onclick = () => route(); host.append(retry);
    console.error("课程加载失败", error);
  }
}
function stop() {
  running = false;
  cancelAnimationFrame(frame);
  if ($("play")) $("play").textContent = "▶ 播放";
}
async function openLesson(id, updateHash = true) {
  const stamp = ++epoch;
  activePosition = "";
  clearGeneral();
  stop();
  document.body.classList.remove("studio-focus");
  lesson =
    lessons.find((l) => l.id === id) || lessons.find((l) => l.id === "slide");
  // A different lesson must never expose the previous article while its reader loads.
  if (lesson.id !== renderedLessonId) $("bookView").replaceChildren();
  activeQuiz = 0;
  studyMode("lab");
  group = lesson.s;
  exercise = null;
  store.last = lesson.id;
  save();
  if (updateHash && location.hash !== "#" + lesson.id)
    history[location.hash ? "pushState" : "replaceState"](null, "", "#" + lesson.id);
  if (lesson.id === "equivalent") {
    topic = null;
    scene = null;
    lab = labs.equivalent ??= {};
  } else {
    const selected = lesson;
    const [nextScene, nextTopic] = await Promise.all([
      selected.id === "slide" ? { controls: slideControls, draw: drawSlide }
        : import("./scenes.mjs").then(module => module.sceneFor(selected.id)),
      loadTopic(selected),
    ]);
    if (stamp !== epoch) return;
    scene = nextScene;
    topic = nextTopic;
    lab = labs[lesson.id] ??= {
      values: Object.fromEntries(scene.controls.map((c) => [c.key, lesson.id === "slide" && c.key === "mode" ? 2 : c.value])),
      t: 0, reveal: false, points: [], prediction: "",
    };
  }
  navigation();
  learning();
  verification();
  tab("learn");
  if (updateHash) position();
}
function draw() {
  const canvas = $("canvas");
  if (!canvas) return;
  const p = pen(canvas, ["slide","static","contact","center","deform","elastic","equivalent","pair","third","balancepair","freebody","concurrent"].includes(lesson.id));
  $("readout").textContent = scene.draw(p, lab.values, lab.t, lab.reveal, lab.held) ?? "";
  canvas.setAttribute(
    "aria-label",
    lesson.title + "。" + $("readout").textContent,
  );
}
function play() {
  if (running) {
    stop();
    return;
  }
  if (lab.t >= 5) lab.t = 0;
  running = true;
  $("play").textContent = "Ⅱ 暂停";
  let prev = performance.now();
  function tick(now) {
    if (!running) return;
    lab.t = Math.min(5, lab.t + Math.min(0.1, (now - prev) / 1000));
    prev = now;
    draw();
    if (lab.t >= 5) stop();
    else frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}
function learning() {
  studio?.dispose();
  studio = null;
  renderedLessonId = lesson.id;
  sceneSize.disconnect();
  const friction = lesson.id === "slide";
  const heading =
    '<p class="kicker">' +
    groups[lesson.g] +
    "　/　第 " +
    lesson.page +
    " 页</p><h1>" +
    lesson.title + '</h1>';
  const followup = '<div class="lesson-followup"><div class="card"><h2>从现象到规律</h2><p>' +
    lesson.law + "</p>" + bookButton("查看教材正文") + "</div>" + action("goQuiz", "进入验证 →") + "</div>";
  function addResources() {
    const panel = resourcePanel(directory.points.get(lesson.id));
    if (panel) $("lessonView").querySelector(".lesson-followup .card").after(panel);
  }
  function enterQuiz() {
    tab("verify");
    $("verify").scrollIntoView({ block: "start" });
    $("verify").querySelector("input,button")?.focus({ preventScroll: true });
  }
  if (lesson.id === "equivalent") {
    $("lessonView").innerHTML = heading + '<div class="force-studio"></div>' + followup;
    studio = mountStudio($("lessonView").querySelector(".force-studio"), lab);
    studio.select(lab.selected || "bench", false);
    $("goQuiz").onclick = enterQuiz;
    addResources();
    return;
  }
  $("lessonView").innerHTML = heading + '<div class="force-studio"></div>' + followup +
    '<details class="topic-extra"' + (lab.extraOpen ? ' open' : '') + '><summary>' +
    (friction ? "拓展实验 · 匀速牵引与测量记录" : "拓展实验 · 其他条件与观察") +
    '</summary><p class="intro">' + (friction ? '把砝码从架上拖到木块上，或拖回架上。沿水平方向拖测力计，观察匀速牵引中不同位置的读数，再记录。' : lesson.task) +
    '</p><section class="lab"><div class="labhead">互动实验　·　' +
    (friction ? "木块与水平木板" : lesson.title) +
    '</div><canvas id="canvas" class="scene" role="img"></canvas><div class="panel"><div class="actions">' +
    action("play", "▶ 播放", "primary") +
    action("reset", "复位") +
    action("reveal", lab.reveal ? "隐藏受力提示" : "显示受力提示") +
    '</div><div class="controls">' +
    scene.controls
      .map(
        (c) =>
          "<label>" +
          esc(c.name) +
          " " +
          (c.options
            ? ""
            : '<output id="out-' +
              c.key +
              '">' +
              lab.values[c.key] +
              " " +
              esc(c.unit) +
              "</output>") +
          (c.options
            ? '<select data-key="' +
              c.key +
              '">' +
              c.options
                .map(
                  (v, i) =>
                    '<option value="' +
                    i +
                    '" ' +
                    (lab.values[c.key] == i ? "selected" : "") +
                    ">" +
                    esc(v) +
                    "</option>",
                )
                .join("") +
              "</select>"
            : '<input type="range" data-key="' +
              c.key +
              '" min="' +
              c.min +
              '" max="' +
              c.max +
              '" step="' +
              c.step +
              '" value="' +
              lab.values[c.key] +
              '">') +
          "</label>",
      )
      .join("") +
    '</div><div class="readout" id="readout"></div>' +
    (friction
      ? '<label>在图上左右划动或选择木块所受摩擦力 <select id="predict"><option value="">选择方向</option><option>向左</option><option>向右</option><option>零</option></select></label><span id="predResult"></span><div id="measure"></div>'
      : "") +
    '</div></section></details>';
  addResources();
  const workshop = lab.workshop ??= {};
  studio = mountTopicStudio($("lessonView").querySelector(".force-studio"), lesson, topic, workshop);
  studio.select(workshop.selected || "bench", document.body.classList.contains("studio-focus"));
  const extra = $("lessonView").querySelector(".topic-extra");
  extra.ontoggle = () => {
    if (!extra.isConnected) return;
    lab.extraOpen = extra.open;
    if (extra.open) {
      draw();
      if (friction) measure();
    } else stop();
  };
  $("learn")
    .querySelectorAll("[data-key]")
    .forEach(
      (el) =>
        (el.oninput = () => {
          stop();
          lab.t = 0;
          lab.values[el.dataset.key] = Number(el.value);
          const c = scene.controls.find((c) => c.key === el.dataset.key);
          if (!c.options)
            $("out-" + c.key).textContent = el.value + " " + (c.unit || "");
          if (friction) {
            lab.prediction = "";
            $("predict").value = "";
            $("predResult").textContent = "";
            measure();
          }
          draw();
        }),
    );
  $("play").hidden = ![
    "slide",
    "static",
    "drag",
    "third",
    "vector",
    "state",
  ].includes(lesson.id);
  $("play").onclick = play;
  $("reset").onclick = () => {
    stop();
    lab.t = 0;
    lab.reveal = false;
    lab.prediction = "";
    lab.values = Object.fromEntries(
      scene.controls.map((c) => [c.key, c.value]),
    );
    learning();
  };
  $("reveal").onclick = () => {
    lab.reveal = !lab.reveal;
    $("reveal").textContent = lab.reveal ? "隐藏受力提示" : "显示受力提示";
    draw();
  };
  $("goQuiz").onclick = enterQuiz;
  if (friction) {
    const canvas = $("canvas");
    canvas.style.touchAction = "none";
    bindSlideGestures(canvas,lab,{
      stop,render:draw,save,
      updateMass(mass) {
        const input=document.querySelector('[data-key="mass"]');
        input.value=mass; input.dispatchEvent(new Event("input",{bubbles:true}));
      },
      predict(value) { $("predict").value=value; $("predict").dispatchEvent(new Event("change")); }
    });
    $("predict").value = lab.prediction;
    $("predict").onchange = (e) => {
      stop();
      lab.prediction = e.target.value;
      const f = slideState(lab.values, lab.t).f;
      const dir = f > 0 ? "向右" : f < 0 ? "向左" : "零";
      $("predResult").textContent =
        (dir === lab.prediction ? " ✓ 判断正确。" : " 再比较两者的速度。") +
        " 此刻摩擦力" +
        (dir === "零" ? "为零。" : dir + "。");
      lab.reveal = true;
      $("reveal").textContent = "隐藏受力提示";
      draw();
    };
  }
  if (extra.open) {
    draw();
    if (friction) measure();
  }
  sceneSize.observe($("canvas"));
}
function measure() {
  const m = $("measure");
  if (lab.values.mode !== 2) {
    m.innerHTML = "";
    return;
  }
  m.innerHTML =
    "<h3>采集匀速读数</h3>" +
    action("sample", "记录本次读数") +
    action("clearData", "清空测量") +
    "<table><tr><th>μ</th><th>支持力 / N</th><th>拉力 / N</th></tr>" +
    lab.points
      .map(
        (a) => "<tr>" + a.map((x) => "<td>" + x + "</td>").join("") + "</tr>",
      )
      .join("") +
    '</table><canvas class="scene" id="plot" aria-label="支持力与摩擦力实测散点图"></canvas>';
  const p = pen($("plot"));
  p.arrow(47, 190, 415, 0, "#42685b");
  p.arrow(47, 190, 0, -155, "#42685b");
  p.label(353, 215, "支持力 / N");
  p.label(52, 31, "滑动摩擦力 / N");
  for (let n = 10; n <= 40; n += 10) {
    p.line(47 + n * 9, 190, 47 + n * 9, 186);
    p.label(38 + n * 9, 205, String(n), "#536b63", 10);
  }
  for (let f = 5; f <= 25; f += 5) {
    p.line(47, 190 - f * 6, 51, 190 - f * 6);
    p.label(24, 194 - f * 6, String(f), "#536b63", 10);
  }
  for (const [mu, n, f] of lab.points) {
    p.dot(47 + n * 9, 190 - f * 6, 4);
    p.label(52 + n * 9, 184 - f * 6, String(mu));
  }
  $("sample").onclick = () => {
    const s = slideState(lab.values, 0);
    lab.points.push([lab.values.mu, s.normal, +s.pull.toFixed(2)]);
    measure();
  };
  $("clearData").onclick = () => {
    lab.points = [];
    measure();
  };
}
function verification() {
  const unit = assessmentTopic(lesson.id);
  const round = assessmentRound(records, unit);
  const cursor = store.assessmentCursor?.[lesson.id];
  const previous = round.history.findIndex(item => item.key === cursor);
  activeQuiz = previous >= 0 ? previous : round.history.indexOf(round.entries[0]);
  $("verify").innerHTML =
    '<p class="kicker">即时验证</p><h2>' + lesson.title + '</h2><div id="work"></div>';
  quiz();
}
function quiz() {
  const unit = assessmentTopic(lesson.id);
  const round = assessmentRound(records, unit);
  // activeQuiz indexes the full history so earlier answers remain inspectable.
  const entry = round.history[activeQuiz] || round.entries[0];
  const [prompt, opts, answer, why, src] = entry.question;
  const r = records[entry.key] ??= {};
  const choices = Array.isArray(opts);
  const label = item => item.variant < 0 ? "核心题 " + (item.index + 1)
    : "核心题 " + (item.index + 1) + " 的变式 " + (item.variant + 1);
  const status = round.status;
  const score = status.mastered ? "本知识点已验证" : "已独立验证 " + status.verified + " / " + unit.items.length + " 项";
  const note = round.exhausted ? "本知识点尚有待复习的能力，已用完相应的未见变式。可回看实验和已做题目。"
    : round.nextRound ? "本轮已结束，仍有能力待复测。下一轮将使用尚未作答的新变式。"
    : round.number === 1 && round.history.length === unit.items.length && !status.mastered
      ? "先完成三道核心题。首次答错或先看解析的能力，将安排未见变式复测。" : "";
  const navButton = item => {
    const i = round.history.indexOf(item);
    return '<button data-q="' + i + '" aria-pressed="' + (entry === item) + '" class="' + (entry === item ? 'active' : '') + '">' + label(item) + '</button>';
  };
  const earlier = round.history.filter(item => item.round < round.number);
  $("work").innerHTML =
    '<p aria-live="polite">第 ' + round.number + ' 轮 · ' + score + '</p>' +
    '<div class="card"><p class="kicker">' + label(entry) + ' · ' + esc(entry.role) + '</p><h3>' + esc(prompt) + '</h3>' +
    (choices ? opts.map((o, i) => '<label class="choice"><input type="radio" name="answer" value="' +
      i + '" ' + (String(i) === String(r.draft) ? "checked" : "") + '> ' + esc(o) + '</label>').join("")
      : '<label>数值答案（' + esc(opts) + '）<input id="number" type="text" inputmode="decimal" value="' +
      esc(r.draft) + '"></label>') +
    '<div class="actions">' + action("submit", "提交答案", "primary") + action("peek", "看解析") +
    '</div><div id="feedback" aria-live="polite"></div><p class="tag">' + esc(src) + '</p></div>' +
    '<div class="actions">' + round.entries.map(navButton).join("") + '</div>' +
    (note ? '<p>' + note + '</p>' : '') +
    (round.nextRound ? action("nextAssessmentRound", "开始下一轮复测") : "") +
    (earlier.length ? '<details><summary>查看前几轮作答</summary><div class="actions">' +
      earlier.map(navButton).join("") + '</div></details>' : "");
  $("work").querySelectorAll("input").forEach(el => { el.oninput = () => {
    r.draft = el.value;
    r.visible = false;
    save();
    $("feedback").textContent = "";
  }; });
  if (r.visible) {
    const msg = r.mark === "peek" ? "已看解析" : r.correct ? "回答正确" : "需要订正";
    const independence = r.first?.correct && r.first.afterHint === false ? "首次独立答对。"
      : r.mark === "peek" ? "本题的解析已展示；独立验证需在未见题上完成。"
      : r.correct ? "本次订正正确，已保留首次作答；订正不计为独立验证。"
      : "请检查题设条件和物理模型，独立验证将使用未见变式。";
    $("feedback").innerHTML = '<div class="feedback"><strong>' + msg + '</strong><p>' + independence +
      '</p><p>答案　' + esc(choices ? opts[answer] : answer + " " + opts) + '</p><p>' + esc(why) + '</p>' +
      bookButton("回到教材") + ' ' + action("backLab", "再做实验") + '</div>';
    $("backLab").onclick = () => {
      returnToLab();
      $("canvas")?.scrollIntoView({ block: "center" });
    };
  }
  function refresh() {
    save();
    quiz();
    navigation();
  }
  $("submit").onclick = () => {
    if (r.draft == null || !String(r.draft).trim()) { $("feedback").textContent = "请先作答。"; return; }
    submitAssessment(r, entry.question, r.draft);
    refresh();
  };
  $("peek").onclick = () => { peekAssessment(r); refresh(); };
  $("work").querySelectorAll("[data-q]").forEach(b => { b.onclick = () => {
    activeQuiz = Number(b.dataset.q);
    (store.assessmentCursor ??= {})[lesson.id] = round.history[activeQuiz].key;
    save();
    quiz();
  }; });
  if (round.nextRound) $("nextAssessmentRound").onclick = () => {
    if (!startNextRound(records, unit)) return;
    activeQuiz = round.history.length;
    (store.assessmentCursor ??= {})[lesson.id] = assessmentRound(records, unit).entries[0].key;
    refresh();
  };
}
function studyMode(mode) {
  for (const [name, view] of [["lab", "lessonView"], ["book", "bookView"], ["sync", "syncView"]]) {
    const active = name === mode;
    $(view).hidden = !active;
    const button = $(name + "Mode");
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}
function navigateBook(id, practiceOrigin, labOrigin = history.state?.labOrigin) {
  const hash = "#book/" + id;
  if (location.hash !== hash) history.pushState({ practiceOrigin, labOrigin, textOrigin:history.state?.textOrigin }, "", hash);
  route();
}
function readFromPractice() {
  const topic = group >= sections.length || group === lesson.s
    ? lesson : lessons.find(item => item.s === group);
  navigateBook(topic.id, { group, num: exercise.num });
}
async function showBook() {
  stop();
  const hash = "#book/" + lesson.id;
  if (location.hash !== hash) history.pushState({labOrigin:location.hash.slice(1) || lesson.id}, "", hash);
  const origin = history.state?.practiceOrigin;
  const labOrigin = history.state?.labOrigin || lesson.id;
  const stamp = epoch;
  const {renderBook} = await import("./reader.mjs");
  if (stamp !== epoch || location.hash !== hash) return;
  const textOrigin=history.state?.textOrigin;
  const current=directory.points.get(lesson.id), chapters=current.book.chapters, index=chapters.indexOf(current.chapter);
  const edges={};
  for(const step of [-1,1]){
    const chapter=chapters[index+step];
    if(!chapter)continue;
    const section=step<0?chapter.sections.at(-1):chapter.sections[0];
    const dest=step<0?section.points.at(-1):section.points[0];
    edges[step]={title:section.title,open:()=>{
      (store.curriculum??={})['curriculum:reader-jump:'+section.id]={edge:step<0?'last':'first'};
      save();go('text/'+dest.id);
    }};
  }
  renderBook($("bookView"), lesson,
    id => navigateBook(id, origin, labOrigin),
    () => textOrigin ? go(textOrigin) : origin ? openSync(origin.group, origin.num) : openSync(lesson.s),
    textOrigin ? "返回原题" : origin ? "返回原题 · 第 " + origin.num + " 题" : "本节练习与应用 →", () => go(labOrigin),edges);
  studyMode("book");
  tab("learn");
  position();
  $("learn").scrollIntoView({ block: "start" });
}
function exerciseBody(code) {
  const table = tables[code];
  const paragraphs = prompts[code].split("\n").map((line) =>
    "<p>" + esc(line).replace(/F_(max|f|N)/g, "F<sub>$1</sub>") + "</p>"
  );
  if (table) {
    const rows = table.rows.map(([label, ...values]) =>
      '<tr><th scope="row">' + esc(label) + '</th>' +
      values.map((value) => "<td>" + esc(value) + "</td>").join("") + "</tr>"
    );
    paragraphs.splice(1, 0, '<div class="dataTable"><table><caption>' +
      esc(table.caption) + "</caption><tbody>" + rows.join("") + "</tbody></table></div>");
  }
  const figure = figures[code];
  if (figure) {
    paragraphs.push('<figure class="exerciseFigure"><img src="./figures/' +
      figure.number + '.webp" alt="' + esc(figure.alt) + '"><figcaption>图 ' +
      figure.number + "</figcaption></figure>");
  }
  return '<div class="exerciseBody">' + paragraphs.join("") + "</div>";
}
function openSync(selectedGroup, number = store.lastExercise?.[selectedGroup] ?? 1) {
  const list = exercises.filter((e) => e.group === selectedGroup);
  const e = list.find((item) => item.num === number) ?? list[0];
  if (!e) return;
  stop();
  group = e.group;
  exercise = e;
  (store.lastExercise ??= {})[group] = e.num;
  save();
  const route = "#sync/" + (group + 1) + "/" + e.num;
  if (location.hash !== route) {
    history.pushState(null, "", route);
  }
  studyMode("sync");
  tab("learn");
  const key = "book/" + group + "/" + e.num;
  const r = records[key] ??= {};
  const pages = [...new Set(e.regions.map((region) => region.page))].join("、");
  const code = (group + 1) + "-" + e.num;
  $("syncView").innerHTML =
    '<p class="kicker">第三章　/　教材同步</p><h1>' +
    (group < 5 ? sections[group] : "复习与提高") +
    '</h1><label class="sectionPicker">练习栏目<select id="exgroup">' +
    questionGroups.map((name, i) => '<option value="' + i + '"' +
      (group === i ? ' selected' : '') + '>' + esc(name) + '</option>').join("") +
    '</select></label><nav class="exlist" aria-label="选择教材题号">' +
    list.map((item) => '<button data-ex="' + item.num + '" aria-label="第 ' +
      item.num + ' 题" aria-pressed="' + (item === e) + '" class="' +
      (item === e ? 'active' : '') + '">' + item.num + '</button>').join("") +
    '</nav><section class="card sheet"><div class="sheetMeta">' +
    (group < 5 ? "练习与应用" : questionGroups[group]) + '　·　教材第 ' + pages +
    ' 页</div><h2>第 ' + e.num + ' 题　' + esc(e.title) +
    '</h2>' + exerciseBody(code) + '</section><div class="card response">' +
    '<label>我的解答<textarea id="draftEx" rows="3" placeholder="写下思路、算式或判断依据">' +
    esc(r.draft) + '</textarea></label>' + action("checkEx", "核对参考解答", "primary") +
    '<div id="solution"></div></div><nav class="exercisePager actions" aria-label="练习导航">' +
    action("prevEx", "← 上一题") + action("reviewBook", group < sections.length ? "查阅本节正文" : "查阅本章正文") +
    action("nextEx", "下一题 →") + "</nav>";
  const index = exercises.indexOf(e);
  for (const [id, offset] of [["prevEx", -1], ["nextEx", 1]]) {
    const target = exercises[index + offset];
    const button = $(id);
    button.disabled = !target;
    if (target) {
      if (target.group !== group) {
        const section = target.group < sections.length ? "第 " + (target.group + 1) + " 节" : questionGroups[target.group];
        button.textContent = (offset > 0 ? "进入" : "回到") + section + " · 第 " + target.num + " 题";
      }
      button.onclick = () => openSync(target.group, target.num);
    }
  }
  $("reviewBook").onclick = readFromPractice;
  $("learn").scrollIntoView({ block: "start" });
  $("exgroup").onchange = (evt) => openSync(Number(evt.target.value));
  $("syncView").querySelectorAll("[data-ex]").forEach((button) => {
    button.onclick = () => openSync(group, Number(button.dataset.ex));
  });
  $("draftEx").oninput = (x) => {
    r.draft = x.target.value;
    save();
  };
  async function solution() {
    $("solution").innerHTML =
      '<div class="feedback"><b>参考解答</b><p>' +
      esc(e.answer).replaceAll("\n", "<br>") +
      "</p>" +
      "<h3>对照自己的解答</h3>" +
      (e.rubric || [])
        .map(
          (s, i) =>
            '<label class="choice"><input type="checkbox" data-rubric="' +
            i +
            '" ' +
            (r.criteria?.[i] ? "checked" : "") +
            "> " +
            esc(s) +
            "</label>",
        )
        .join("") +
      "</div>";
    $("solution")
      .querySelectorAll("[data-rubric]")
      .forEach(
        (el) =>
          (el.onchange = () => {
            (r.criteria ??= {})[el.dataset.rubric] = el.checked;
            save();
          }),
      );
    const box = $("solution");
    const { drawSolution } = await import("./solutions-art.mjs");
    if (!box.isConnected || e !== exercise) return;
    const c = document.createElement("canvas");
    c.className = "solutionFigure";
    if (drawSolution(c, e.group, e.num)) box.append(c);
  }
  $("checkEx").onclick = () => {
    r.first ??= r.draft || "";
    r.seen = true;
    save();
    solution();
  };
  if (r.seen) solution();
  position();
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-open-book]");
  if (b && lesson) showBook();
});
function returnToLab() {
  if (location.hash.startsWith("#book/") && history.state?.labOrigin) return go(history.state.labOrigin);
  studyMode("lab");
  const part = lab?.workshop?.selected || lab?.selected || "bench";
  const hash = "#" + lesson.id + (part === "bench" ? "" : "/" + part);
  if (location.hash !== hash) history.pushState(null, "", hash);
  tab("learn");
  position();
}
$("labMode").onclick = () => general ? go("unit/" + general.id) : returnToLab();
$("bookMode").onclick = () => general ? go("text/" + general.id) : $("syncView").hidden ? showBook() : readFromPractice();
$("syncMode").onclick = () => {
  if (history.state?.textOrigin) return go(history.state.textOrigin);
  if (general) return go("practice/" + general.section.id);
  const origin = history.state?.practiceOrigin;
  if (origin) openSync(origin.group, origin.num);
  else openSync(exercise?.group ?? lesson.s, exercise?.num);
};

async function route() {
  let hash = location.hash.slice(1);
  if (!hash) {
    const saved = store.resume?.route;
    const last = directory.points.get(store.last);
    hash = saved || (last ? last.force ? last.id : "unit/" + last.id : "unit/" + firstPoint.id);
    history.replaceState(null, "", "#" + hash);
  }
  const regular = curriculumRoute(hash,directory);
  if (regular) return openGeneral(regular);
  const version = /^(equivalent|studio)\/(bench|plot|challenge)$/.exec(hash);
  const topicPart = /^(studio\/)?([a-z]+)\/(bench|model|challenge)$/.exec(hash);
  if (version || (topicPart && topicPart[2] !== "equivalent" && lessons.some(l => l.id === topicPart[2]))) {
    const id = version ? "equivalent" : topicPart[2];
    const part = version ? version[2] : topicPart[3];
    if (lesson?.id !== id || renderedLessonId !== id) await openLesson(id, false);
    if (location.hash.slice(1) !== hash) return;
    const focused = version ? version[1] === "studio" : Boolean(topicPart[1]);
    const wasFocused = document.body.classList.contains("studio-focus");
    document.body.classList.toggle("studio-focus", focused);
    studyMode("lab");
    if (document.querySelector("main").dataset.tab !== "learn") tab("learn");
    stop();
    studio.select(part, focused);
    position();
    if (focused !== wasFocused) window.scrollTo(0, 0);
    return;
  }
  document.body.classList.remove("studio-focus");
  const bookTopic = /^book\/([a-z]+)$/.exec(hash);
  if (bookTopic && lessons.some(item => item.id === bookTopic[1])) {
    if (lesson?.id !== bookTopic[1] || renderedLessonId !== bookTopic[1]) await openLesson(bookTopic[1], false);
    if (location.hash === "#" + hash) await showBook();
    return;
  }
  const match = /^sync\/([1-7])(?:\/([1-9]\d*))?$/.exec(hash);
  if (match) {
    const sectionIndex = Number(match[1]) - 1;
    if (!lesson || renderedLessonId !== lesson.id || (sectionIndex < 5 && sectionIndex !== lesson.s)) {
      const target = lessons.find(l => l.s === sectionIndex)?.id || "slide";
      await openLesson(target, false);
    }
    if (location.hash.slice(1) === hash) openSync(Number(match[1]) - 1, Number(match[2] || 1));
  } else {
    await openLesson(hash || store.last || "slide");
  }
}
const modulesToggle = $("modules-toggle");
modulesToggle.onclick = () => modulesToggle.setAttribute("aria-expanded", String(modulesToggle.getAttribute("aria-expanded") !== "true"));
document.querySelector("[data-module=learn]").onclick = () => {
  modulesToggle.setAttribute("aria-expanded","false"); tab("learn");
};
document.addEventListener("click", event => {
  if (!event.target.closest(".module-nav")) modulesToggle.setAttribute("aria-expanded","false");
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && modulesToggle.getAttribute("aria-expanded") === "true") {
    modulesToggle.setAttribute("aria-expanded","false"); modulesToggle.focus();
  }
});
mountAccountPanel($("account-panel"), account, id => directory.points.get(id)?.title || id);
const savedPane = !initialLink && store.resume?.tab;
booted = true;
route().then(() => { if (["learn","verify","tree"].includes(savedPane)) tab(savedPane); });
account.start();
window.addEventListener("hashchange", route);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") remember(); });
// Save settled instrument positions, including keyboard adjustments and the O marker.
for (const type of ["pointerup","input","change","keyup","click","toggle"]) {
  $("lessonView").addEventListener(type, () => { if (!general && lab) save(); }, type === "toggle");
}
window.addEventListener("pagehide", remember);
