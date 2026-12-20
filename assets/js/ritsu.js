const root = document.documentElement;

function currentScheme() {
  const set = root.dataset.theme;
  if (set === "dark" || set === "light") return set;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function initModeToggle() {
  for (const btn of document.querySelectorAll("[data-mode-toggle]")) {
    btn.setAttribute("aria-pressed", String(currentScheme() === "dark"));
    btn.addEventListener("click", () => {
      const next = currentScheme() === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      btn.setAttribute("aria-pressed", String(next === "dark"));
      try {
        localStorage.setItem("pref-theme", next);
      } catch {
        // Private mode can throw on storage; the toggle still works for this page.
      }
    });
  }
}

function initLangMenu() {
  for (const menu of document.querySelectorAll("[data-lang]")) {
    const summary = menu.querySelector("summary");
    const close = (refocus) => {
      if (!menu.open) return;
      menu.open = false;
      if (refocus) summary.focus();
    };
    document.addEventListener("click", (e) => {
      if (!menu.contains(e.target)) close(false);
    });
    menu.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
      }
    });
    menu.addEventListener("focusout", (e) => {
      if (e.relatedTarget && !menu.contains(e.relatedTarget)) close(false);
    });
  }
}

function normalise(text) {
  return (text || "").toLowerCase().normalize("NFKC");
}

function score(entry, terms) {
  let total = 0;
  for (const term of terms) {
    const inTitle = entry.t.includes(term);
    const inSummary = entry.s.includes(term);
    const inBody = entry.c.includes(term);
    if (!inTitle && !inSummary && !inBody) return 0;
    total += (inTitle ? 8 : 0) + (inSummary ? 3 : 0) + (inBody ? 1 : 0);
  }
  return total;
}

function renderResults(list, hits) {
  list.replaceChildren(
    ...hits.map(({ item }) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = item.permalink;
      const title = document.createElement("span");
      title.className = "seek__title";
      title.textContent = item.title;
      const meta = document.createElement("span");
      meta.className = "seek__summary";
      meta.textContent = `${item.date}　${item.summary}`;
      a.append(title, meta);
      li.append(a);
      return li;
    }),
  );
}

function initSearch() {
  const form = document.querySelector("[data-search]");
  if (!form) return;
  const input = form.querySelector("input[type=search]");
  const status = form.querySelector("[data-search-status]");
  const list = form.querySelector("[data-search-results]");
  let index = null;

  const load = () => {
    if (index) return Promise.resolve(index);
    input.disabled = true;
    status.textContent = form.dataset.tLoading;
    return fetch(form.dataset.index)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((data) => {
        index = data.map((item) => ({
          item,
          t: normalise(item.title),
          s: normalise(item.summary),
          c: normalise(item.content),
        }));
        input.disabled = false;
        input.focus();
        return index;
      })
      .catch(() => {
        input.disabled = false;
        status.textContent = form.dataset.tFailed;
        return [];
      });
  };

  const run = () => {
    const q = normalise(input.value).trim();
    const terms = q.split(/\s+/).filter(Boolean);
    if (!terms.length) {
      list.replaceChildren();
      status.textContent = "";
      return;
    }
    load().then((entries) => {
      const hits = entries
        .map((e) => ({ item: e.item, s: score(e, terms) }))
        .filter((h) => h.s > 0)
        .sort((a, b) => b.s - a.s);
      renderResults(list, hits);
      status.textContent = hits.length ? form.dataset.tFound.replace("{n}", hits.length) : form.dataset.tNone;
      const url = new URL(location.href);
      url.searchParams.set("q", input.value);
      history.replaceState(null, "", url);
    });
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    run();
  });
  input.addEventListener("input", run);
  input.addEventListener("focus", load, { once: true });

  const q = new URLSearchParams(location.search).get("q");
  if (q) {
    input.value = q;
    run();
  }
}

function justify(grid) {
  const items = [...grid.querySelectorAll(".tsuzuri__item")];
  if (!items.length) return;
  const css = getComputedStyle(grid);
  const gap = parseFloat(css.columnGap) || 0;
  const target = parseFloat(css.getPropertyValue("--row-px")) || 260;
  const width = grid.clientWidth;
  if (!width) return;
  const ratios = items.map((li) => parseFloat(getComputedStyle(li).getPropertyValue("--r")) || 0.6667);
  const total = ratios.reduce((a, b) => a + b, 0);
  const rows = Math.min(items.length, Math.max(1, Math.round((total * target) / width)));
  const cuts = [];
  let acc = 0;
  let next = 1;
  ratios.forEach((r, k) => {
    const before = acc;
    acc += r;
    const mark = (next * total) / rows;
    if (next < rows && acc >= mark && k < ratios.length - 1) {
      cuts.push(mark - before < acc - mark && k > (cuts.at(-1) ?? -1) + 0 && before > 0 ? k : k + 1);
      next += 1;
    }
  });
  const bounds = [0, ...cuts.filter((c, n, a) => c > (a[n - 1] ?? 0) && c < items.length), items.length];
  for (let b = 0; b < bounds.length - 1; b += 1) {
    const row = ratios.slice(bounds[b], bounds[b + 1]);
    const sum = row.reduce((a, c) => a + c, 0);
    const h = Math.min((width - gap * (row.length - 1)) / sum, target * 1.6);
    row.forEach((r, n) => {
      const li = items[bounds[b] + n];
      li.style.flex = "none";
      li.style.inlineSize = `${Math.floor(r * h * 100) / 100}px`;
      li.style.blockSize = `${Math.floor(h * 100) / 100}px`;
    });
  }
  grid.classList.add("is-justified");
}

function initJustify() {
  const grids = [...document.querySelectorAll(".tsuzuri__grid")];
  if (!grids.length) return;
  const run = () => grids.forEach(justify);
  run();
  if ("ResizeObserver" in window) {
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(run);
    });
    grids.forEach((g) => ro.observe(g));
  }
}

function initGallery() {
  const dialog = document.querySelector("[data-viewer]");
  const galleries = [...document.querySelectorAll("[data-gallery]")];
  if (!dialog || !galleries.length || typeof dialog.showModal !== "function") return;

  const img = dialog.querySelector("[data-viewer-img]");
  const stage = dialog.querySelector("[data-viewer-stage]");
  const count = dialog.querySelector("[data-viewer-count]");
  const strip = dialog.querySelector("[data-viewer-strip]");
  const panel = dialog.querySelector("[data-viewer-panel]");
  const infoBtn = dialog.querySelector("[data-viewer-info]");
  const caption = dialog.querySelector("[data-viewer-caption]");
  const exif = dialog.querySelector("[data-viewer-exif]");
  const prevBtn = dialog.querySelector("[data-viewer-prev]");
  const nextBtn = dialog.querySelector("[data-viewer-next]");
  const preloaded = new Set();
  let items = [];
  let gallery = null;
  let index = 0;
  let opener = null;
  let pushed = false;

  const preload = (i) => {
    const it = items[i];
    if (!it || preloaded.has(it.full)) return;
    preloaded.add(it.full);
    const p = new Image();
    p.decoding = "async";
    p.src = it.full;
  };

  const setZoom = (on) => {
    img.classList.toggle("is-zoomed", on);
    img.style.transform = on ? "scale(2)" : "";
  };

  const show = (i) => {
    index = (i + items.length) % items.length;
    const it = items[index];
    setZoom(false);
    img.classList.add("is-loading");
    img.style.backgroundImage = `url("${it.thumb}")`;
    img.width = it.w;
    img.height = it.h;
    img.alt = it.alt;
    const done = () => {
      if (img.dataset.want === it.full) img.classList.remove("is-loading");
    };
    img.dataset.want = it.full;
    img.onload = done;
    img.onerror = done;
    if (img.getAttribute("src") !== it.full) img.src = it.full;
    if (img.complete && img.naturalWidth) done();
    count.textContent = gallery.dataset.tOf.replace("{i}", index + 1).replace("{n}", items.length);
    caption.textContent = it.caption;
    exif.textContent = it.exif;
    infoBtn.hidden = !it.caption && !it.exif;
    if (infoBtn.hidden) {
      panel.hidden = true;
      infoBtn.setAttribute("aria-expanded", "false");
    }
    prevBtn.disabled = items.length < 2;
    nextBtn.disabled = items.length < 2;
    for (const [k, b] of [...strip.children].entries()) {
      const btn = b.firstElementChild;
      btn.setAttribute("aria-current", String(k === index));
      if (k === index) btn.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
    }
    preload(index + 1);
    preload(index - 1);
    history.replaceState(history.state, "", `#${it.id}`);
  };

  const close = () => {
    if (!dialog.open) return;
    dialog.close();
  };

  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("viewer-open");
    img.removeAttribute("src");
    history.replaceState(history.state, "", location.pathname + location.search);
    if (pushed) {
      pushed = false;
      history.back();
    }
    opener?.focus({ preventScroll: true });
  });

  const open = (g, i, trigger, push = true) => {
    gallery = g;
    opener = trigger || null;
    items = [...g.querySelectorAll(".tsuzuri__link")].map((a) => ({
      full: a.dataset.full,
      thumb: a.dataset.thumb,
      w: +a.dataset.w,
      h: +a.dataset.h,
      caption: a.dataset.caption || "",
      exif: a.dataset.exif || "",
      alt: a.querySelector("img")?.alt || "",
      id: a.parentElement.id,
      link: a,
    }));
    strip.replaceChildren(
      ...items.map((it, k) => {
        const li = document.createElement("li");
        const b = document.createElement("button");
        b.type = "button";
        b.className = "viewer__thumb";
        b.style.backgroundImage = `url("${it.thumb}")`;
        b.setAttribute("aria-label", g.dataset.tOf.replace("{i}", k + 1).replace("{n}", items.length));
        b.addEventListener("click", () => show(k));
        li.append(b);
        return li;
      }),
    );
    document.documentElement.classList.add("viewer-open");
    dialog.showModal();
    if (push && !pushed) {
      history.pushState({ viewer: true }, "");
      pushed = true;
    }
    show(i);
    if (opener) opener = items[i].link;
  };


  for (const g of galleries) {
    g.addEventListener("click", (e) => {
      const a = e.target.closest(".tsuzuri__link");
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      open(g, +a.dataset.index, a);
    });
  }

  prevBtn.addEventListener("click", () => show(index - 1));
  nextBtn.addEventListener("click", () => show(index + 1));
  dialog.querySelector("[data-viewer-close]").addEventListener("click", close);
  infoBtn.addEventListener("click", () => {
    const on = panel.hidden;
    panel.hidden = !on;
    infoBtn.setAttribute("aria-expanded", String(on));
  });
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") show(index + 1);
    else if (e.key === "ArrowLeft") show(index - 1);
    else if (e.key === "Home") show(0);
    else if (e.key === "End") show(items.length - 1);
    else if (e.key === "i") infoBtn.click();
    else return;
    e.preventDefault();
  });
  stage.addEventListener("click", (e) => {
    if (e.target === stage) close();
  });
  img.addEventListener("dblclick", () => setZoom(!img.classList.contains("is-zoomed")));

  let startX = 0;
  let startY = 0;
  let tracking = false;
  stage.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || img.classList.contains("is-zoomed")) return;
    tracking = true;
    startX = e.clientX;
    startY = e.clientY;
  });
  stage.addEventListener("pointerup", (e) => {
    if (!tracking) return;
    tracking = false;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1));
    else if (dy > 96 && Math.abs(dy) > Math.abs(dx) * 1.5) close();
  });
  stage.addEventListener("pointercancel", () => {
    tracking = false;
  });

  const target = () => {
    const m = location.hash.match(/^#(g\d+)-(\d+)$/);
    const g = m && document.getElementById(m[1]);
    if (!g?.matches("[data-gallery]")) return null;
    const n = g.querySelectorAll(".tsuzuri__link").length;
    return { g, i: Math.min(Math.max(0, +m[2] - 1), n - 1) };
  };
  const sync = () => {
    const t = target();
    if (!t) {
      if (dialog.open) {
        pushed = false;
        close();
      }
      return;
    }
    if (dialog.open && gallery === t.g) {
      if (t.i !== index) show(t.i);
      return;
    }
    open(t.g, t.i, null, false);
  };
  addEventListener("popstate", sync);
  addEventListener("hashchange", sync);
  sync();
}

initModeToggle();
initLangMenu();
initSearch();
initJustify();
initGallery();
