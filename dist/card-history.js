// One timeline per open project. Only copy the sanitized SVGs that will change.
// Swapping detached nodes on restore avoids parsing embedded photos again.
export function editHistory(project, invalidatePreview) {
  const undo = [], redo = [];

  function record(entry) {
    undo.push(entry);
    if (undo.length > 20) undo.shift();
    redo.length = 0;
  }

  function layout() {
    return { title: project.title, pages: project.pages.map(page => [page, page.name]) };
  }

  return {
    get canUndo() { return undo.length > 0; },
    get canRedo() { return redo.length > 0; },
    artwork(page, affected = [page]) {
      record({ page, copies: affected.map(p => ({ page: p, svg: p.svg.cloneNode(true) })) });
    },
    structure(page, after = page) {
      record({ page, after, layout: layout() });
    },
    step(direction) {
      const [from, to] = direction === 'undo' ? [undo, redo] : [redo, undo];
      const entry = from.pop();
      if (!entry) return null;
      const focus = entry.page;
      if (entry.layout) {
        const previous = entry.layout;
        entry.layout = layout();
        [entry.page, entry.after] = [entry.after, entry.page];
        project.title = previous.title;
        project.pages = previous.pages.map(([page, name]) => {
          page.name = name;
          return page;
        });
        for (const [page] of entry.layout.pages)
          if (!project.pages.includes(page)) invalidatePreview(page);
      } else {
        for (const item of entry.copies) {
          const { page } = item;
          [page.svg, item.svg] = [item.svg, page.svg];
          page.ref = null;
          invalidatePreview(page);
        }
      }
      to.push(entry);
      return project.pages.indexOf(focus);
    },
  };
}
