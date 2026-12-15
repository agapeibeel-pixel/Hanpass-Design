// The first card is already editable. Keep outstanding SVG downloads bounded
// even when a design contains the maximum 100 artboards.
export async function loadRemaining(pages, signal, load, refresh) {
  const pending = pages.flatMap((page, index) => page.svg ? [] : [index]);
  let next = 0;
  async function worker() {
    while (!signal.aborted && next < pending.length) {
      const index = pending[next++];
      const page = pages[index];
      try {
        const loaded = await load(page.item, signal);
        if (signal.aborted) return;
        // A rename or history entry can already refer to this page object.
        Object.assign(page, loaded);
        delete page.item;
        delete page.failed;
      } catch {
        if (signal.aborted) return;
        page.failed = true;
      }
      refresh(index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, pending.length) }, worker));
}
