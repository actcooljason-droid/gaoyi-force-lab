export function studioFrame(figure, statusId = "readout") {
  return `<nav class="studio-nav" aria-label="实验环节"><div class="studio-tabs"></div><a class="studio-expand"></a></nav>
    <section class="studio-card" aria-labelledby="studio-title">
      <div class="studio-heading"><h2 id="studio-title"></h2><p data-instruction></p></div>
      <div class="studio-stage">${figure}<div class="studio-pieces"></div></div>
      <div class="studio-inspector" role="group" aria-label="实验读数与操作">
        <div class="studio-meters" aria-label="实验读数"></div>
        <div class="studio-footer"><p class="studio-status" id="${statusId}"></p><div class="studio-tools"></div></div>
      </div>
      <span class="studio-sr" data-announce aria-live="polite"></span>
    </section>`;
}

export function fitStudioBoard(stage) {
  if (!stage.clientWidth || !window.matchMedia("(orientation: landscape) and (min-width: 640px)").matches) return;
  const board = stage.getBoundingClientRect();
  const below = stage.closest(".studio-card").getBoundingClientRect().bottom - board.bottom;
  const border = stage.offsetHeight - stage.clientHeight;
  // Coordinates are relative to the document so scrolling never changes the drawing scale.
  const surround = Math.ceil(window.scrollY + board.top + below + border) + "px";
  if (stage.style.getPropertyValue("--studio-surround") !== surround)
    stage.style.setProperty("--studio-surround", surround);
}
