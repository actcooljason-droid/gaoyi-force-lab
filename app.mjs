import { lessons, groups, sections } from "./course.mjs";
import { prompts, figures, tables } from "./question-text.mjs";
import { exercises } from "./exercises.mjs";
import { slideControls, drawSlide, slideState, pen } from "./lab.mjs";
import { renderBook } from "./reader.mjs";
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
let store = {};
try {
  const data = JSON.parse(localStorage.getItem("force-course-v1"));
  if (data && typeof data === "object" && !Array.isArray(data)) store = data;
} catch {}
function save() {
  try {
    localStorage.setItem("force-course-v1", JSON.stringify(store));
  } catch {
    $("progress").title = "浏览器暂时无法保存记录";
  }
}
const records = (store.quiz ??= {}),
  labs = {},
  questionGroups = [...sections.map((name, i) => "第 " + (i + 1) + " 节　" + name + " · 练习与应用"), "复习与提高 A 组", "复习与提高 B 组"];
let lesson,
  topic,
  scene,
  lab,
  studio,
  renderedLessonId,
  activeQuiz = 0,
  treeMode = "知识树",
  group = 0,
  exercise = null,
  frame = 0,
  running = false,
  epoch = 0;
// Keep previous attempts for the five prompts replaced when textbook practice moved.
const replacedPrompts = new Set(["gravity/0", "contact/0", "static/1", "split/0", "zero/1"]);
const sceneSize = new ResizeObserver(() => {
  if ($("canvas")?.clientWidth) draw();
});
function recordKey(id, index) {
  const key = id + "/" + index;
  return replacedPrompts.has(key) ? key + "/v2" : key;
}
function quizKey(i) {
  return recordKey(lesson.id, i);
}
function rec(i) {
  return (records[quizKey(i)] ??= {});
}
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
}
document
  .querySelectorAll(".mobile button")
  .forEach((b) => (b.onclick = () => tab(b.dataset.tab)));
function progress() {
  const ok = lessons.filter((l) =>
    l.questions.every((_, i) => records[recordKey(l.id, i)]?.correct),
  ).length;
  $("progress").style.setProperty("--completed", (100 * ok / lessons.length) + "%");
  $("progress").textContent =
    "已验证 " + ok + " / " + lessons.length + " 个知识点";
}
function needsReview(id, i) {
  const a = records[recordKey(id, i)];
  return !!a && !a.correct && (a.first !== undefined || a.seen);
}
function navigation() {
  const sectionMode = treeMode === "教材目录",
    names = sectionMode ? sections : groups;
  $("tree").innerHTML =
    '<p class="kicker">必修第一册 · 第三章</p><h2>相互作用——力</h2><div class="tabs">' +
    ["知识树", "教材目录"]
      .map(
        (n) =>
          '<button data-nav="' +
          n +
          '" class="' +
          (n === treeMode ? "active" : "") +
          '">' +
          n +
          "</button>",
      )
      .join("") +
    "</div>" +
    names
      .map((name, i) => {
        const items = lessons.filter((l) => (sectionMode ? l.s : l.g) === i);
        return (
          "<details " +
          (items.includes(lesson) ? "open" : "") +
          "><summary>" +
          name +
          "</summary>" +
          items
            .map(
              (l) =>
                '<button data-leaf="' +
                l.id +
                '" class="leaf ' +
                (l === lesson ? "active" : "") +
                '">' +
                l.title +
                (l.questions.every((_, j) => records[recordKey(l.id, j)]?.correct)
                  ? " ✓"
                  : "") +
                "</button>",
            )
            .join("") +
          (sectionMode ? '<button class="sectionExercise" data-section="' + i + '">练习与应用 →</button>' : "") +
          "</details>"
        );
      })
      .join("") +
    "<hr>" +
    action("allEx", "教材同步练习") + action("chapterReview", "章末 · 复习与提高");
  const review = lessons.flatMap((l) =>
    l.questions
      .map((q, i) => ({ l, i }))
      .filter(({ i }) => needsReview(l.id, i)),
  );
  if (review.length) {
    const box = document.createElement("details");
    box.innerHTML =
      "<summary>待复习（" +
      review.length +
      "）</summary>" +
      review
        .map(
          ({ l, i }) =>
            '<button class="leaf" data-review="' +
            l.id +
            "/" +
            i +
            '">' +
            l.title +
            " · 第 " +
            (i + 1) +
            " 题</button>",
        )
        .join("");
    $("tree").append(box);
    box.querySelectorAll("[data-review]").forEach(
      (b) =>
        (b.onclick = async () => {
          const [id, idx] = b.dataset.review.split("/");
          await openLesson(id);
          activeQuiz = +idx;
          verification();
          tab("verify");
        }),
    );
  }
  $("tree")
    .querySelectorAll("[data-leaf]")
    .forEach((b) => (b.onclick = () => openLesson(b.dataset.leaf)));
  $("tree")
    .querySelectorAll("[data-nav]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          treeMode = b.dataset.nav;
          navigation();
        }),
    );
  $("allEx").onclick = () => openSync(lesson.s);
  $("chapterReview").onclick = () => openSync(5);
  $("tree").querySelectorAll("[data-section]").forEach((b) => {
    b.onclick = () => openSync(Number(b.dataset.section));
  });
  progress();
}
function stop() {
  running = false;
  cancelAnimationFrame(frame);
  if ($("play")) $("play").textContent = "▶ 播放";
}
async function openLesson(id, updateHash = true) {
  const stamp = ++epoch;
  stop();
  document.body.classList.remove("studio-focus");
  lesson =
    lessons.find((l) => l.id === id) || lessons.find((l) => l.id === "slide");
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
      values: Object.fromEntries(scene.controls.map((c) => [c.key, c.value])),
      t: 0, reveal: false, points: [], prediction: "",
    };
  }
  navigation();
  learning();
  verification();
  tab("learn");
}
function draw() {
  const canvas = $("canvas");
  if (!canvas) return;
  const p = pen(canvas);
  $("readout").textContent = scene.draw(p, lab.values, lab.t, lab.reveal) ?? "";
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
    return;
  }
  $("lessonView").innerHTML = heading + '<div class="force-studio"></div>' + followup +
    '<details class="topic-extra"' + (lab.extraOpen ? ' open' : '') + '><summary>' +
    (friction ? "拓展实验 · 匀速牵引与测量记录" : "拓展实验 · 其他条件与观察") +
    '</summary><p class="intro">' + lesson.task +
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
    canvas.style.touchAction = "pan-y";
    let start;
    canvas.onpointerdown = (e) => {
      start = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointerup = (e) => {
      if (start == null) return;
      const delta = e.clientX - start;
      start = null;
      if (Math.abs(delta) > 14) {
        $("predict").value = delta > 0 ? "向右" : "向左";
        $("predict").dispatchEvent(new Event("change"));
      }
    };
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
  $("verify").innerHTML =
    '<p class="kicker">即时验证</p><h2>' + lesson.title + '</h2><div id="work"></div>';
  quiz();
}
function quiz() {
  const [prompt, opts, answer, why, src] = lesson.questions[activeQuiz],
    r = rec(activeQuiz),
    choices = Array.isArray(opts);
  $("work").innerHTML =
    '<div class="card"><p class="kicker">第 ' +
    (activeQuiz + 1) +
    " / " +
    lesson.questions.length +
    " 题</p><h3>" +
    esc(prompt) +
    "</h3>" +
    (choices
      ? opts
          .map(
            (o, i) =>
              '<label class="choice"><input type="radio" name="answer" value="' +
              i +
              '" ' +
              (String(i) === String(r.draft) ? "checked" : "") +
              "> " +
              esc(o) +
              "</label>",
          )
          .join("")
      : "<label>数值答案（" +
        esc(opts) +
        '）<input id="number" type="text" inputmode="decimal" value="' +
        esc(r.draft) +
        '"></label>') +
    '<div class="actions">' +
    action("submit", "提交答案", "primary") +
    action("peek", "看解析") +
    '</div><div id="feedback" aria-live="polite"></div><p class="tag">' +
    esc(src || "原创迁移题") +
    '</p></div><div class="actions">' +
    lesson.questions
      .map(
        (_, i) =>
          '<button data-q="' +
          i +
          '" class="' +
          (activeQuiz === i ? "active" : "") +
          '">第 ' +
          (i + 1) +
          " 题</button>",
      )
      .join("") +
    "</div>";
  function change(value) {
    r.draft = value;
    r.visible = false;
    save();
    $("feedback").textContent = "";
  }
  $("work")
    .querySelectorAll("input")
    .forEach((el) => (el.oninput = () => change(el.value)));
  function feedback() {
    if (!r.visible) return;
    const msg =
      r.mark === "peek" ? "已看解析" : r.correct ? "回答正确" : "需要订正";
    $("feedback").innerHTML =
      '<div class="feedback"><strong>' +
      msg +
      "</strong><p>答案　" +
      esc(choices ? opts[answer] : answer + " " + opts) +
      "</p><p>" +
      esc(why) +
      "</p>" +
      bookButton("回到教材") +
      " " +
      action("backLab", "再做实验") +
      "</div>";
    $("backLab").onclick = () => {
      returnToLab();
      $("canvas").scrollIntoView({ block: "center" });
    };
  }
  $("submit").onclick = () => {
    if (r.draft === undefined || String(r.draft).trim() === "") {
      $("feedback").textContent = "请先作答。";
      return;
    }
    let ok;
    if (choices) ok = Number(r.draft) === answer;
    else {
      let raw = String(r.draft).trim();
      if (opts && raw.endsWith(opts)) raw = raw.slice(0, -opts.length).trim();
      ok =
        raw !== "" &&
        Number.isFinite(Number(raw)) &&
        Math.abs(Number(raw) - answer) <=
          Math.max(1e-6, Math.abs(answer) * 0.005);
    }
    r.first ??= { value: r.draft, correct: ok, afterHint: !!r.seen };
    r.correct = ok;
    r.mark = "submit";
    r.visible = true;
    save();
    feedback();
    navigation();
  };
  $("peek").onclick = () => {
    r.seen = true;
    r.mark = "peek";
    r.visible = true;
    save();
    feedback();
    navigation();
  };
  $("work")
    .querySelectorAll("[data-q]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          activeQuiz = +b.dataset.q;
          quiz();
        }),
    );
  feedback();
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
function navigateBook(id, practiceOrigin) {
  const hash = "#book/" + id;
  if (location.hash !== hash) history.pushState({ practiceOrigin }, "", hash);
  route();
}
function readFromPractice() {
  const topic = group >= sections.length || group === lesson.s
    ? lesson : lessons.find(item => item.s === group);
  navigateBook(topic.id, { group, num: exercise.num });
}
function showBook() {
  stop();
  const hash = "#book/" + lesson.id;
  if (location.hash !== hash) history.pushState(null, "", hash);
  const origin = history.state?.practiceOrigin;
  renderBook($("bookView"), lesson,
    id => navigateBook(id, origin),
    () => origin ? openSync(origin.group, origin.num) : openSync(lesson.s),
    origin ? "返回原题 · 第 " + origin.num + " 题" : "本节练习与应用 →");
  studyMode("book");
  tab("learn");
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
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-open-book]");
  if (b) showBook();
});
function returnToLab() {
  studyMode("lab");
  const part = lab?.workshop?.selected || lab?.selected || "bench";
  const hash = "#" + lesson.id + (part === "bench" ? "" : "/" + part);
  if (location.hash !== hash) history.pushState(null, "", hash);
  tab("learn");
}
$("labMode").onclick = returnToLab;
$("bookMode").onclick = () => $("syncView").hidden ? showBook() : readFromPractice();
$("syncMode").onclick = () => {
  const origin = history.state?.practiceOrigin;
  if (origin) openSync(origin.group, origin.num);
  else openSync(exercise?.group ?? lesson.s, exercise?.num);
};

async function route() {
  const hash = location.hash.slice(1);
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
    if (focused !== wasFocused) window.scrollTo(0, 0);
    return;
  }
  document.body.classList.remove("studio-focus");
  const bookTopic = /^book\/([a-z]+)$/.exec(hash);
  if (bookTopic && lessons.some(item => item.id === bookTopic[1])) {
    if (lesson?.id !== bookTopic[1] || renderedLessonId !== bookTopic[1]) await openLesson(bookTopic[1], false);
    if (location.hash === "#" + hash) showBook();
    return;
  }
  const match = /^sync\/([1-7])(?:\/([1-9]\d*))?$/.exec(hash);
  if (match) {
    if (!lesson || renderedLessonId !== lesson.id) await openLesson(lesson?.id || store.last || "slide", false);
    if (location.hash.slice(1) === hash) openSync(Number(match[1]) - 1, Number(match[2] || 1));
  } else {
    await openLesson(hash || store.last || "slide");
  }
}
route();
window.addEventListener("hashchange", route);
