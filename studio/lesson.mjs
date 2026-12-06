import {
  magnitude,
  minus,
  modes,
  nextRound,
  plus,
  readBench,
  readChallenge,
  rounds,
  setGrip,
  start,
  swapRopes,
  viewport,
} from "./model.mjs";
import { drawBench, drawChallenge, drawPlot } from "./drawing.mjs";

const names = { bench: "实物实验台", plot: "矢量绘图板", challenge: "合力挑战" };
const gripNames = { A: "测力计 A", B: "测力计 B", S: "单绳测力计", P: "预测箭头" };
const symbols = { A: "F₁", B: "F₂", S: "单绳", P: "预测" };
const format = (n, digits = 2) => (Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n).toFixed(digits);
const bearing = (p) =>
  magnitude(p) < 0.005 ? "无方向" : ((Math.round((Math.atan2(p.y, p.x) * 180) / Math.PI) + 360) % 360) + "°";
const sign = (n) => (n > 0.005 ? "+" : "") + format(n);

export function mountStudio(host, saved) {
  let mode,
    state,
    view,
    observation,
    grips = [],
    scheduled = 0;
  const active = new Map();
  host.innerHTML = `
    <nav class="studio-nav" aria-label="选择实验版本"><div class="studio-tabs"></div><a class="studio-expand"></a></nav>
    <section class="studio-card" aria-labelledby="studio-title">
      <div class="studio-heading"><h2 id="studio-title"></h2><p data-instruction></p></div>
      <div class="studio-stage"><canvas aria-hidden="true"></canvas><div class="studio-pieces"></div></div>
      <div class="studio-meters" aria-label="实验读数"></div>
      <div class="studio-footer"><p class="studio-status" id="readout"></p><div class="studio-tools"></div></div>
      <span class="studio-sr" data-announce aria-live="polite"></span>
    </section>`;
  const get = (s) => host.querySelector(s);
  const stage = get(".studio-stage"),
    canvas = get("canvas"),
    ctx = canvas.getContext("2d");
  const tabletLandscape = window.matchMedia("(orientation: landscape) and (min-width: 700px) and (min-height: 540px)");
  const pieces = get(".studio-pieces"),
    tools = get(".studio-tools"),
    status = get(".studio-status");
  const nav = get(".studio-tabs"),
    expand = get(".studio-expand");
  for (const id of modes) {
    const link = document.createElement("a");
    link.dataset.mode = id;
    link.textContent = names[id];
    nav.append(link);
  }
  const meters = Array.from({ length: 3 }, () => {
    const item = document.createElement("div");
    item.innerHTML =
      '<span class="meter-name"></span><strong></strong><small></small><span class="meter-direction"></span>';
    get(".studio-meters").append(item);
    return item;
  });
  function metric(i, title, number, unit, color, direction = "") {
    const box = meters[i];
    box.dataset.color = color;
    box.children[0].textContent = title;
    box.children[1].textContent = number;
    box.children[2].textContent = unit;
    box.children[3].textContent = direction;
  }
  function force(i, title, vector, color) {
    metric(i, title, format(magnitude(vector)), "N", color, mode === "bench" ? "" : bearing(vector));
  }
  function button(id, value, primary = false) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.action = id;
    b.textContent = value;
    if (primary) b.className = "studio-primary";
    tools.append(b);
    return b;
  }
  function instruction(title, message) {
    get("#studio-title").textContent = title;
    get("[data-instruction]").textContent = message;
  }
  function structure() {
    active.clear();
    pieces.replaceChildren();
    tools.replaceChildren();
    grips = [];
    const ids = mode === "bench" ? (state.mark ? ["S"] : ["A", "B"]) : mode === "plot" ? ["A", "B"] : ["P"];
    for (const id of ids) {
      let body;
      if (mode === "bench") {
        body = document.createElement("span");
        body.className = "studio-body-grip";
        body.dataset.grip = id;
        body.setAttribute("aria-hidden", "true");
        pieces.append(body);
      }
      const handle = document.createElement("button");
      handle.type = "button";
      handle.className = "studio-grip";
      handle.dataset.grip = id;
      handle.setAttribute(
        "aria-label",
        "拖动" + (mode === "plot" ? symbols[id] + " 箭头" : gripNames[id]) + "，方向键可微调",
      );
      handle.innerHTML =
        '<span aria-hidden="true">' + (mode === "bench" ? (id === "S" ? "F" : id) : "") + "</span>";
      pieces.append(handle);
      grips.push({ id, handle, body });
    }
    if (mode === "bench") {
      instruction(
        state.mark ? "一根绳能把结点拉回 O 吗？" : "两根绳怎样拉动同一个结点？",
        state.mark
          ? "拖动紫色把手 F，让金属环的中心回到刚才留下的 O 标记。"
          : "拖动测力计 A、B 的表身或尾端。选好位置后，记录结点，再换单绳。",
      );
      button("swap", state.mark ? "回到双绳" : "记录 O 点，换单绳", true);
    } else if (mode === "plot") {
      instruction(
        "两个分力怎样合成一个力？",
        "拖动 F₁、F₂ 的箭头尖端，看紫色合力 R 怎样变化。每个大格代表 1 N。",
      );
      for (const [id, title] of [
        ["parallelogram", "平行四边形"],
        ["tip", "首尾相接"],
      ]) {
        const b = button(id, title);
        b.setAttribute("aria-pressed", String(state.construction === id));
      }
    } else {
      instruction(
        "第 " + (state.round + 1) + " / " + rounds.length + " 关　" + rounds[state.round].name,
        "青色、紫色箭头给出两个分力。拖动金色箭头画出合力，再检验你的预测。",
      );
      button("check", "检验预测", true);
      button("hint", state.hint ? "收起作图提示" : "作图提示").setAttribute(
        "aria-pressed",
        String(state.hint),
      );
      button("next", state.round === rounds.length - 1 ? "再挑战一次" : "下一关", true).hidden = true;
    }
    button("reset", "重置");
    render();
  }
  function update() {
    status.removeAttribute("data-result");
    if (mode === "bench") {
      const b = readBench(state);
      if (!state.mark) {
        force(0, "测力计 A", b.meters.A.vector, "A");
        force(1, "测力计 B", b.meters.B.vector, "B");
        force(2, "两力的合力", b.total, "R");
        status.textContent = "合力方向 " + bearing(b.total) + "，以水平向右为 0°。";
      } else {
        force(0, "当前单绳", b.total, "R");
        force(1, "原双绳合力", state.originalForce, "A");
        metric(2, "结点距 O", format(100 * b.distance, 1), "cm", "neutral");
        status.textContent = b.matched
          ? "已复现 O 点（相距不超过 0.6 cm）。同一橡皮条的伸长和方向在实验精度内相同。"
          : "让金属环靠近 O。单绳方向 " +
            bearing(b.total) +
            "，原合力方向 " +
            bearing(state.originalForce) +
            "。";
        if (b.matched) status.dataset.result = "success";
      }
      return b;
    }
    if (mode === "plot") {
      const sum = plus(state.grips.A, state.grips.B);
      force(0, "分力 F₁", state.grips.A, "A");
      force(1, "分力 F₂", state.grips.B, "B");
      force(2, "合力 R", sum, "R");
      status.textContent =
        "合力的水平分量 " +
        sign(sum.x) +
        " N，竖直分量 " +
        sign(sum.y) +
        " N。" +
        (magnitude(sum) < 0.005 ? "两力相互抵消。" : "方向 " + bearing(sum) + "。");
      return;
    }
    const q = readChallenge(state);
    force(0, "分力 F₁", q.a, "A");
    force(1, "分力 F₂", q.b, "B");
    force(2, "我的预测", state.grips.P, "P");
    const passed = state.checked && q.matched;
    get('[data-action="check"]').hidden = passed;
    get('[data-action="next"]').hidden = !passed;
    if (passed) {
      status.dataset.result = "success";
      status.textContent =
        (state.round === rounds.length - 1 ? "三关完成。" : "预测正确。") +
        "合力为 " +
        format(magnitude(q.answer)) +
        " N，" +
        (magnitude(q.answer) ? "方向 " + bearing(q.answer) : "两个分力完全抵消") +
        "。";
    } else if (state.checked) {
      const dx = q.difference.x,
        dy = q.difference.y;
      const horizontal = Math.abs(dx) > 0.18 ? (dx > 0 ? "右" : "左") : "",
        vertical = Math.abs(dy) > 0.18 ? (dy > 0 ? "上" : "下") : "";
      status.dataset.result = "retry";
      status.textContent =
        "预测与合力相差 " +
        format(q.error) +
        " N。把金色箭头的尖端向" +
        horizontal +
        vertical +
        "移，再试一次。";
    } else {
      status.textContent = "预测方向 " + bearing(state.grips.P) + "。每一圈代表 1 N，正右方为 0°。";
    }
    return q;
  }
  function translatedTip(id) {
    return mode === "plot" && state.construction === "tip" && id === "B";
  }
  function gripPosition(id) {
    return translatedTip(id) ? plus(state.grips.A, state.grips.B) : state.grips[id];
  }
  function placeGrips() {
    const places = grips.map((g) => view.pixel(gripPosition(g.id)));
    const centers = places.map((p) => ({ ...p }));
    // Keep both tips individually reachable when forces coincide or cancel.
    if (centers.length === 2) {
      const [a, b] = centers;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        dist = Math.hypot(dx, dy);
      if (dist < 48) {
        const ux = dist > 0.01 ? dx / dist : 0,
          uy = dist > 0.01 ? dy / dist : 1,
          offset = (48 - dist) / 2;
        a.x -= ux * offset;
        a.y -= uy * offset;
        b.x += ux * offset;
        b.y += uy * offset;
      }
    }
    grips.forEach(({ id, handle, body }, i) => {
      const at = centers[i],
        tip = places[i];
      if (at.x !== tip.x || at.y !== tip.y) {
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(at.x, at.y);
        ctx.lineWidth = 1.3;
        ctx.setLineDash([2, 2]);
        ctx.strokeStyle = "#526878";
        ctx.stroke();
        ctx.setLineDash([]);
      }
      handle.style.left = at.x + "px";
      handle.style.top = at.y + "px";
      if (body) {
        const ring = view.pixel(observation.point),
          dx = tip.x - ring.x,
          dy = tip.y - ring.y;
        body.style.left = ring.x + dx * 0.55 + "px";
        body.style.top = ring.y + dy * 0.55 + "px";
        body.style.width = Math.max(44, Math.min(124, view.scale * 0.122, Math.hypot(dx, dy) * 0.64)) + "px";
        body.style.transform = "translate(-50%, -50%) rotate(" + Math.atan2(dy, dx) + "rad)";
      }
    });
  }
  function render() {
    if (!mode) return;
    observation = update();
    if (!active.size && tabletLandscape.matches && stage.clientWidth) {
      const board = stage.getBoundingClientRect();
      const below = stage.parentElement.getBoundingClientRect().bottom - board.bottom;
      const border = stage.offsetHeight - stage.clientHeight;
      // Measure from the page origin so scrolling or dragging never zooms the board.
      const surround = Math.ceil(window.scrollY + board.top + below + border);
      stage.style.setProperty("--studio-surround", surround + "px");
    }
    const w = stage.clientWidth,
      h = stage.clientHeight;
    if (w < 1 || h < 1) return;
    // Keep the paper fixed underneath the finger. Reframe edge cases on release.
    if (mode !== "plot" || !active.size || view?.width !== w || view?.height !== h)
      view = viewport(mode, w, h, state.grips);
    const ratio = window.devicePixelRatio || 1,
      pw = Math.round(w * ratio),
      ph = Math.round(h * ratio);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.setTransform(pw / w, 0, 0, ph / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (mode === "bench") drawBench(ctx, view, state, observation);
    else if (mode === "plot") drawPlot(ctx, view, state);
    else drawChallenge(ctx, view, state, observation);
    placeGrips();
  }
  function schedule() {
    if (scheduled) return;
    scheduled = requestAnimationFrame(() => {
      scheduled = 0;
      render();
    });
  }
  function announce() {
    get("[data-announce]").textContent =
      meters.map((m) => m.textContent).join("，") + "。" + status.textContent;
  }
  pieces.onpointerdown = (e) => {
    const target = e.target.closest("[data-grip]");
    if (!target || !view || (e.pointerType === "mouse" && e.button !== 0)) return;
    const id = target.dataset.grip;
    if ([...active.values()].some((d) => d.id === id)) return;
    e.preventDefault();
    const handle = grips.find((g) => g.id === id).handle;
    handle.focus({ preventScroll: true });
    handle.classList.add("is-held");
    active.set(e.pointerId, {
      id,
      handle,
      x: e.clientX,
      y: e.clientY,
      initial: { ...gripPosition(id) },
      scale: view.scale,
    });
    target.setPointerCapture(e.pointerId);
  };
  function move(e) {
    const d = active.get(e.pointerId);
    if (!d) return;
    const tip = {
      x: d.initial.x + (e.clientX - d.x) / d.scale,
      y: d.initial.y - (e.clientY - d.y) / d.scale,
    };
    setGrip(mode, state, d.id, translatedTip(d.id) ? minus(tip, state.grips.A) : tip);
    schedule();
  }
  function release(e) {
    const d = active.get(e.pointerId);
    if (!d) return;
    if (e.type === "pointerup" && (e.clientX !== d.x || e.clientY !== d.y)) move(e);
    d.handle.classList.remove("is-held");
    active.delete(e.pointerId);
    render();
    announce();
  }
  pieces.onpointermove = move;
  pieces.onpointerup = pieces.onpointercancel = pieces.onlostpointercapture = release;
  pieces.onkeydown = (e) => {
    const shift = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[e.key];
    const id = e.target.dataset.grip;
    if (!shift || !id) return;
    e.preventDefault();
    const p = state.grips[id],
      step = (mode === "bench" ? 0.002 : 0.05) * (e.shiftKey ? 5 : 1);
    setGrip(mode, state, id, { x: p.x + shift[0] * step, y: p.y + shift[1] * step });
    render();
    announce();
  };
  tools.onclick = (e) => {
    const id = e.target.closest("[data-action]")?.dataset.action;
    if (!id) return;
    if (id === "reset") {
      state = saved[mode] = start(mode);
    }
    if (id === "swap") swapRopes(state);
    if (id === "parallelogram" || id === "tip") state.construction = id;
    if (id === "hint") state.hint = !state.hint;
    if (id === "check") state.checked = true;
    if (id === "next") nextRound(state);
    structure();
    announce();
    let focusTarget = id;
    if (id === "check" && state.checked && readChallenge(state).matched) focusTarget = "next";
    if (id === "next") focusTarget = "check";
    get('[data-action="' + focusTarget + '"]')?.focus({ preventScroll: true });
  };
  function select(id, focused) {
    const desired = modes.includes(id) ? id : "bench";
    const prefix = focused ? "#studio/" : "#equivalent/";
    for (const a of nav.children) {
      a.href = prefix + a.dataset.mode;
      if (a.dataset.mode === desired) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    expand.href = (focused ? "#equivalent/" : "#studio/") + desired;
    expand.textContent = focused ? "返回课程" : "展开实验";
    if (desired !== mode) {
      mode = desired;
      state = saved[mode] ??= start(mode);
      saved.selected = mode;
      host.dataset.mode = mode;
      structure();
    } else render();
  }
  const observer = new ResizeObserver(schedule);
  observer.observe(stage);
  window.addEventListener("resize", schedule);
  return {
    select,
    dispose() {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(scheduled);
      active.clear();
    },
  };
}
