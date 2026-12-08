import { articles, bookFigures } from "./textbook.mjs";
import { lessons, sections } from "./course.mjs";

function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

function physicsText(tag, text) {
  const element = node(tag);
  // Preserve searchable text while displaying the textbook's force subscripts.
  for (const part of text.split(/(F(?:max|[1-4][xy]?|[Nf压])|G[xy])/g)) {
    if (/^(?:F(?:max|[1-4][xy]?|[Nf压])|G[xy])$/.test(part))
      element.append(part[0], node("sub", part.slice(1)));
    else element.append(part);
  }
  return element;
}

function blockElement(block) {
  if (typeof block === "string") return physicsText("p", block);
  if (block.heading) return node("h2", block.heading);
  if (block.equation) {
    const formula = physicsText("p", block.equation);
    formula.className = "bookEquation";
    return formula;
  }
  if (block.table) {
    const { caption, head, rows } = block.table;
    const table = node("table");
    table.createCaption().textContent = caption;
    const titleRow = table.createTHead().insertRow();
    for (const value of head) {
      const th = node("th", value);
      th.scope = "col";
      titleRow.append(th);
    }
    const body = table.createTBody();
    for (const values of rows) {
      const row = body.insertRow();
      for (const value of values) row.insertCell().textContent = value;
    }
    const scroll = node("div");
    scroll.className = "dataTable";
    scroll.append(table);
    return scroll;
  }
  const { id, caption, page } = bookFigures[block.figure];
  const figure = node("figure");
  const image = node("img");
  image.src = "./book-figures/" + id + ".webp";
  image.alt = caption;
  const label = /^\d/.test(id) ? "图 " + id + "　" : "";
  figure.append(image, node("figcaption", label + caption + " · 第 " + page + " 页"));
  return figure;
}

export function renderBook(container, lesson, selectTopic, openExercises, practiceLabel, returnToExperiment, chapterEdges={}) {
  const article = articles[lesson.id];
  const source = node("p", "人教版 · 物理必修第一册　/　第 " + article.pages + " 页");
  source.className = "kicker";
  const select = node("select");
  select.setAttribute("aria-label", "教材正文目录");
  sections.forEach((name, i) => {
    const group = node("optgroup");
    group.label = "第 " + (i + 1) + " 节　" + name;
    for (const id of Object.keys(articles)) {
      const topic = lessons.find(item => item.id === id);
      if (topic.s !== i) continue;
      group.append(new Option(topic.title, id, false, id === lesson.id));
    }
    select.append(group);
  });
  select.onchange = () => selectTopic(select.value);
  const picker = node("label", "教材正文目录");
  picker.className = "sectionPicker";
  picker.append(select);
  const paper = node("section");
  paper.className = "card bookPaper";
  paper.append(...article.blocks.map(blockElement));
  const practice = node("button", practiceLabel);
  practice.onclick = openExercises;
  const pager = node("nav");
  pager.className = "bookPager";
  pager.setAttribute("aria-label", "正文翻页");
  const index = select.selectedIndex;
  for (const [label, offset] of [["← 上一部分", -1], ["下一部分 →", 1]]) {
    const destination = select.options[index + offset];
    const button = node("button");
    button.type = "button";
    button.append(node("span", label));
    button.disabled = !destination && !chapterEdges[offset];
    if (destination) {
      button.append(node("strong", destination.label));
      button.onclick = () => selectTopic(destination.value);
    } else if (chapterEdges[offset]) {
      button.append(node("strong",chapterEdges[offset].title));
      button.onclick=chapterEdges[offset].open;
    }
    pager.append(button);
  }
  const footer=node("div");
  footer.className="actions";
  footer.append(practice);
  if (returnToExperiment) {
    const back=node("button","返回实验");
    back.onclick=returnToExperiment;
    footer.append(back);
  }
  container.replaceChildren(source, node("h1", lesson.title), picker, paper, pager, footer);
}
