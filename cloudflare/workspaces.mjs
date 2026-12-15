// Both routes use the same canvas. Send only the controls for the current workspace.
export function workspacePage(html, admin) {
  const space = admin ? 'admin' : 'staff';
  return html.replace(/<!-- (admin|staff) -->([\s\S]*?)<!-- end -->/g,
    (_, role, content) => role === space ? content : '');
}
