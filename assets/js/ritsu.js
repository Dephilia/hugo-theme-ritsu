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
    status.textContent = "載入索引中";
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
        status.textContent = "索引載入失敗，請重新整理";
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
      status.textContent = hits.length ? `找到 ${hits.length} 篇` : "沒有符合的文章";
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

initModeToggle();
initSearch();
