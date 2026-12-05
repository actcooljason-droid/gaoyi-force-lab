const by = (id) => document.getElementById(id);
let question = null,
  cropped = false;
let db,
  doc,
  page = 64,
  serial = 0,
  renderTask,
  loading;
async function library() {
  return (loading ??= import("./vendor/pdf/pdf.min.mjs").then((m) => {
    m.GlobalWorkerOptions.workerSrc = new URL(
      "./vendor/pdf/pdf.worker.min.mjs",
      import.meta.url,
    ).href;
    return m;
  }));
}
function storage() {
  return (db ??= new Promise((ok, no) => {
    const r = indexedDB.open("force-textbook", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("books");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
}
async function saved(write) {
  const d = await storage();
  return new Promise((ok, no) => {
    const t = d.transaction("books", write ? "readwrite" : "readonly"),
      s = t.objectStore("books"),
      r = write ? s.put(write, "book") : s.get("book");
    t.oncomplete = () => ok(r.result);
    t.onerror = () => no(t.error);
  });
}
async function loadFile(blob) {
  const data = new Uint8Array(await blob.arrayBuffer());
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
  if (
    hash !== "5526e040458d39c4cebe7f405aaee6f40a8326c526164f7029743c08ba0a373c"
  )
    throw Error(
      "文件版本不匹配。请选择课程所用的人教版物理必修第一册 PDF（134 页）。",
    );
  const lib = await library();
  doc = await lib.getDocument({
    data,
    cMapUrl: "./vendor/pdf/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "./vendor/pdf/standard_fonts/",
    wasmUrl: "./vendor/pdf/wasm/",
  }).promise;
}
async function show() {
  const stamp = ++serial;
  const cropArea = by("croppedPages");
  cropArea.replaceChildren();
  by("bookCanvas").hidden = cropped;
  by("toggleCrop").hidden = !question;
  by("toggleCrop").textContent = cropped ? "展开整页" : "只看题面";
  by("prevPage").hidden = by("nextPage").hidden = cropped;
  by("bookTitle").textContent = "教材原页 · 印刷第 " + page + " 页";
  by("prevPage").disabled = page <= 56;
  by("nextPage").disabled = page >= 81;
  if (!doc) return;
  renderTask?.cancel();
  try {
    if (cropped && question) {
      for (const region of question.regions) {
        const pdfPage = await doc.getPage(region.page + 5),
          v = pdfPage.getViewport({ scale: 2 });
        const tmp = document.createElement("canvas");
        tmp.width = v.width;
        tmp.height = v.height;
        await pdfPage.render({
          canvasContext: tmp.getContext("2d"),
          viewport: v,
        }).promise;
        if (stamp !== serial) return;
        const c = document.createElement("canvas");
        c.width = Math.ceil(tmp.width * region.w);
        c.height = Math.ceil(tmp.height * region.h);
        c.getContext("2d").drawImage(
          tmp,
          region.x * tmp.width,
          region.y * tmp.height,
          c.width,
          c.height,
          0,
          0,
          c.width,
          c.height,
        );
        cropArea.append(c);
      }
      by("bookMsg").textContent =
        "第 " + question.num + " 题 · " + question.title;
      return;
    }
    const p = await doc.getPage(page + 5);
    if (stamp !== serial) return;
    const v = p.getViewport({ scale: 1.7 }),
      canvas = by("bookCanvas");
    canvas.width = v.width;
    canvas.height = v.height;
    renderTask = p.render({
      canvasContext: canvas.getContext("2d"),
      viewport: v,
    });
    await renderTask.promise;
    if (stamp === serial)
      by("bookMsg").textContent =
        "印刷第 " + page + " 页 · PDF 第 " + (page + 5) + " 页";
  } catch (e) {
    if (e.name !== "RenderingCancelledException")
      by("bookMsg").textContent = e.message;
  }
}
export function openQuestion(e) {
  return openBook(e.page, e);
}
by("toggleCrop").onclick = () => {
  cropped = !cropped;
  show();
};
export async function openBook(n, e = null) {
  question = e;
  cropped = !!e;
  page = n;
  if (!by("reader").open) by("reader").showModal();
  by("bookMsg").textContent =
    "首次使用请选择本机教材，文件仅在本浏览器中读取。";
  await show();
  if (!doc) {
    try {
      const b = await saved();
      if (b && !doc) await loadFile(b);
      await show();
    } catch (e) {
      by("bookMsg").textContent = "请选择教材以重新载入。";
    }
  }
}
by("pdfFile").onchange = async (e) => {
  const b = e.target.files[0];
  if (!b) return;
  try {
    await loadFile(b);
    await show();
    try {
      await saved(b);
    } catch {
      by("bookMsg").textContent += " · 本次可读，下次需重新选择。";
    }
  } catch (x) {
    by("bookMsg").textContent = x.message;
  }
  e.target.value = "";
};
by("prevPage").onclick = () => {
  page = Math.max(56, page - 1);
  show();
};
by("nextPage").onclick = () => {
  page = Math.min(81, page + 1);
  show();
};
by("closeBook").onclick = () => by("reader").close();
