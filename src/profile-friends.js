// Keep the first three accessible friends visible; only fetch the rest on demand.
export function mountFoldedFriends(container, ids, ownRow, loadRow, limit = 3) {
  const doc = container.ownerDocument;
  const preview = doc.createElement("div"), extra = doc.createElement("div"), toggle = doc.createElement("button");
  preview.className = "ff-preview";
  extra.className = "ff-extra";
  toggle.className = "ff-more";
  toggle.type = "button";
  if (ownRow) preview.append(ownRow);
  container.append(preview, extra, toggle);
  let cursor = 0, expanded = false, loading = false;
  function sync() {
    extra.hidden = !expanded;
    toggle.setAttribute("aria-expanded", String(expanded));
    toggle.textContent = expanded ? "Свернуть" : "Показать ещё";
    toggle.hidden = cursor >= ids.length && !extra.childElementCount;
  }
  async function fill() {
    if (loading) return;
    loading = true;
    try {
      while (cursor < ids.length && (expanded || preview.childElementCount < limit)) {
        const count = expanded ? 8 : limit - preview.childElementCount;
        const batch = ids.slice(cursor, cursor + count);
        cursor += batch.length;
        const rows = await Promise.all(batch.map(async id => {
          try { return await loadRow(id); } catch { return null; }
        }));
        for (const row of rows) {
          if (row) (preview.childElementCount < limit ? preview : extra).append(row);
        }
        sync();
      }
    } finally {
      loading = false;
      sync();
    }
  }
  toggle.addEventListener("click", () => {
    expanded = !expanded;
    sync();
    if (expanded) void fill();
  });
  sync();
  return fill();
}
