  function loadImg(file) {
    return new Promise((res, rej) => { const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => res({ img, url }); img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("не картинка")); }; img.src = url; });
  }
  function squareJpeg(img, S, q0, maxLen) {
    const c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d");
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    const m = Math.min(img.naturalWidth, img.naturalHeight), sx = (img.naturalWidth - m) / 2, sy = (img.naturalHeight - m) / 2;
    g.fillStyle = "#fff"; g.fillRect(0, 0, S, S); g.drawImage(img, sx, sy, m, m, 0, 0, S, S);
    let q = q0, d = c.toDataURL("image/jpeg", q); while (d.length > maxLen && q > 0.45) { q -= 0.07; d = c.toDataURL("image/jpeg", q); }
    return d;
  }
  // три размера: 256 px — аватарки (чётко на экранах ×3), 1080 px — фото крупно, 112 px — глобус (правило ≤ 20 000)
  async function shrinkPhoto(file) {
    const { img, url } = await loadImg(file);
    try {
      const m = Math.min(img.naturalWidth, img.naturalHeight);
      return { thumb: squareJpeg(img, Math.min(256, m), 0.9, 45000), big: squareJpeg(img, Math.min(1080, m), 0.9, 420000), small: squareJpeg(img, Math.min(112, m), 0.85, 19000) };
    } finally { URL.revokeObjectURL(url); }
  }

// The photo picker lives next to the avatar, not in the profile form.
function createProfilePhotoActions(avatar, {view, change, restore, canRestore}) {
  const panel = document.createElement("div");
  panel.className = "profile-photo-actions";
  panel.id = "profile-photo-actions";
  panel.hidden = true;
  const button = (label, cls = "btn") => {
    const b = document.createElement("button");
    b.type = "button"; b.className = cls; b.textContent = label;
    return b;
  };
  const show = button("Фото"), edit = button("Изменить фото");
  const reset = button("Вернуть фото Google", "linkbtn profile-photo-reset");
  const input = document.createElement("input");
  input.type = "file"; input.accept = "image/*"; input.hidden = true;
  avatar.classList.add("profile-avatar-action");
  avatar.setAttribute("aria-label", "Действия с фото профиля");
  avatar.setAttribute("aria-controls", panel.id);
  avatar.setAttribute("aria-expanded", "false");
  const setOpen = open => {
    panel.hidden = !open;
    avatar.setAttribute("aria-expanded", String(open));
    reset.hidden = !canRestore();
  };
  avatar.addEventListener("click", () => setOpen(panel.hidden));
  show.addEventListener("click", () => { setOpen(false); avatar.focus(); view(); });
  edit.addEventListener("click", () => input.click());
  let busy = false;
  const perform = async job => {
    if (busy) return;
    busy = true; edit.disabled = reset.disabled = true;
    edit.textContent = "Загружаю…";
    try { await job(); }
    finally {
      busy = false; edit.disabled = reset.disabled = false;
      edit.textContent = "Изменить фото"; reset.hidden = !canRestore();
    }
  };
  input.addEventListener("change", () => {
    const file = input.files?.[0]; input.value = "";
    if (file) void perform(() => change(file));
  });
  reset.addEventListener("click", () => { void perform(restore); });
  panel.append(show, edit, reset, input);
  return panel;
}

export {shrinkPhoto, createProfilePhotoActions};
