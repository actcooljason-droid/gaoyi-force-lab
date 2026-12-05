import { lessons, groups, sections } from "./course.mjs";
import { exercises } from "./exercises.mjs";
import { slideControls, drawSlide, slideState, pen } from "./lab.mjs";
import { openBook, openQuestion } from "./reader.mjs";

const $ = (id) => document.getElementById(id);
const esc = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const action = (id, label, cls = "") =>
  '<button id="' + id + '" class="' + cls + '">' + label + "</button>";
const pageButton = (n, label) =>
  '<button data-page="' + n + '">' + label + "</button>";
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
  questionGroups = [...sections, "复习与提高 A 组", "复习与提高 B 组"];
let lesson,
  scene,
  lab,
  activeQuiz = 0,
  treeMode = "知识树",
  verifyMode = "即时验证",
  group = 0,
  exercise = null,
  frame = 0,
  running = false,
  epoch = 0;
function quizKey(i) {
  return lesson.id + "/" + i;
}
function rec(i) {
  return (records[quizKey(i)] ??= {});
}
function tab(name) {
  document.querySelector("main").dataset.tab = name;
  if (matchMedia("(max-width:890px)").matches) window.scrollTo(0, 0);
  document
    .querySelectorAll(".mobile button")
    .forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
}
document
  .querySelectorAll(".mobile button")
  .forEach((b) => (b.onclick = () => tab(b.dataset.tab)));
function progress() {
  const ok = lessons.filter((l) =>
    l.questions.every((_, i) => records[l.id + "/" + i]?.correct),
  ).length;
  $("progress").textContent =
    "已验证 " + ok + " / " + lessons.length + " 个知识点";
}
function needsReview(id, i) {
  const a = records[id + "/" + i];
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
                (l.questions.every((_, j) => records[l.id + "/" + j]?.correct)
                  ? " ✓"
                  : "") +
                "</button>",
            )
            .join("") +
          "</details>"
        );
      })
      .join("") +
    "<hr>" +
    action("allEx", "全章教材练习");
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
  $("allEx").onclick = () => {
    verifyMode = "教材练习";
    exercise = null;
    verification();
    tab("verify");
  };
  progress();
}
function stop() {
  running = false;
  cancelAnimationFrame(frame);
  if ($("play")) $("play").textContent = "▶ 播放";
}
async function openLesson(id) {
  const stamp = ++epoch;
  stop();
  lesson =
    lessons.find((l) => l.id === id) || lessons.find((l) => l.id === "slide");
  activeQuiz = 0;
  verifyMode = "即时验证";
  group = lesson.s;
  exercise = null;
  store.last = lesson.id;
  save();
  history.replaceState(null, "", "#" + lesson.id);
  const nextScene =
    lesson.id === "slide"
      ? { controls: slideControls, draw: drawSlide }
      : (await import("./scenes.mjs")).sceneFor(lesson.id);
  if (stamp !== epoch) return;
  scene = nextScene;
  lab = labs[lesson.id] ??= {
    values: Object.fromEntries(scene.controls.map((c) => [c.key, c.value])),
    t: 0,
    reveal: false,
    points: [],
    prediction: "",
  };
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
  const friction = lesson.id === "slide";
  $("learn").innerHTML =
    '<p class="kicker">' +
    groups[lesson.g] +
    "　/　第 " +
    lesson.page +
    " 页</p><h1>" +
    lesson.title +
    '</h1><p class="intro">' +
    lesson.task +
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
    '</div></section><div class="card"><h2>从现象到规律</h2><p>' +
    lesson.law +
    "</p>" +
    pageButton(lesson.page, "查看教材第 " + lesson.page + " 页") +
    "</div>" +
    action("goQuiz", "进入验证 →");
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
  const related = exercises.filter((e) => e.lesson === lesson.id);
  if (related.length) {
    const box = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "相关教材题（" + related.length + "）";
    box.append(summary);
    for (const e of related) {
      const button = document.createElement("button");
      button.className = "leaf";
      button.textContent =
        questionGroups[e.group] + " · 第 " + e.num + " 题　" + e.title;
      button.onclick = () => {
        group = e.group;
        exercise = e;
        verifyMode = "教材练习";
        verification();
        tab("verify");
        $("work").scrollIntoView({ block: "start" });
      };
      box.append(button);
    }
    $("learn").querySelector(".card").append(box);
  }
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
  $("goQuiz").onclick = () => {
    tab("verify");
    $("verify").scrollIntoView({ block: "start" });
    $("verify").querySelector("input,button")?.focus({ preventScroll: true });
  };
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
    measure();
  }
  draw();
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
    '<p class="kicker">学习验证</p><h2>' +
    lesson.title +
    '</h2><div class="tabs">' +
    ["即时验证", "教材练习"]
      .map(
        (n) =>
          '<button data-v="' +
          n +
          '" class="' +
          (n === verifyMode ? "active" : "") +
          '">' +
          n +
          "</button>",
      )
      .join("") +
    '</div><div id="work"></div>';
  $("verify")
    .querySelectorAll("[data-v]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          verifyMode = b.dataset.v;
          verification();
        }),
    );
  if (verifyMode === "教材练习") return bookwork();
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
      pageButton(lesson.page, "回到教材") +
      " " +
      action("backLab", "再做实验") +
      "</div>";
    $("backLab").onclick = () => {
      tab("learn");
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
function bookwork() {
  const list = exercises.filter((e) => e.group === group);
  const e = exercise;
  const key = e ? "book/" + group + "/" + e.num : "";
  const r = e ? (records[key] ??= {}) : {};
  $("work").innerHTML =
    '<div class="card"><label>同步练习栏目<select id="exgroup">' +
    questionGroups
      .map(
        (n, i) =>
          '<option value="' +
          i +
          '" ' +
          (group === i ? "selected" : "") +
          ">" +
          esc(n) +
          "</option>",
      )
      .join("") +
    '</select></label><div class="exlist">' +
    list
      .map(
        (x) =>
          '<button data-ex="' +
          x.num +
          '" class="' +
          (x === e ? "active" : "") +
          '">' +
          x.num +
          "</button>",
      )
      .join("") +
    "</div>" +
    (e
      ? "<h3>第 " +
        e.num +
        " 题 · " +
        esc(e.title) +
        "</h3>" +
        action("original", "查看题面与配图", "primary") +
        '<label>我的解答<textarea id="draftEx" rows="4">' +
        esc(r.draft) +
        "</textarea></label>" +
        action("checkEx", "核对答案") +
        '<div id="solution"></div>'
      : "<p>选择题号，查看原题、记录解法并核对各小问。</p>") +
    "</div>";
  $("exgroup").onchange = (x) => {
    group = +x.target.value;
    exercise = null;
    bookwork();
  };
  $("work")
    .querySelectorAll("[data-ex]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          exercise = list.find((x) => x.num === +b.dataset.ex);
          bookwork();
        }),
    );
  if (!e) return;
  $("original").onclick = () => openQuestion(e);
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
      action("related", "复习相关知识点") +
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
    $("related").onclick = () => openLesson(e.lesson);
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
  const b = e.target.closest("[data-page]");
  if (b) openBook(+b.dataset.page);
});
openLesson(location.hash.slice(1) || store.last || "slide");

window.addEventListener("hashchange", () => {
  const id = location.hash.slice(1);
  if (id !== lesson?.id) openLesson(id);
});
