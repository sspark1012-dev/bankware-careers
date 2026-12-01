(function () {
  "use strict";
  const S = window.Studio, el = S.el;
  const $ = function (id) { return document.getElementById(id); };
  const KEY = "bwg-blog-posts", MAX = 50;
  let posts = load(), currentId = null, variant = 0, lastKey = "", draft = "";

  function load() {
    try {
      const list = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(list) ? list.filter(function (p) { return p && typeof p.id === "string" && typeof p.markdown === "string"; }) : [];
    } catch (e) { return []; }
  }
  function save(next) {
    try { localStorage.setItem(KEY, JSON.stringify(next)); posts = next; return true; } catch (e) { return false; }
  }
  function titleOf(md) {
    const m = md.match(/^#\s+(.+)$/m);
    return m ? m[1].trim() : "제목 없는 글";
  }

  // 글에 필요한 마크다운만 화면 요소로 바꿉니다. HTML은 글자로 처리하고 링크는 https 주소만 허용합니다.
  function inline(node, text) {
    const re = /\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g;
    let at = 0, m;
    while ((m = re.exec(text))) {
      node.append(text.slice(at, m.index));
      const a = el("a", "", m[1]);
      a.href = m[2];
      a.target = "_blank";
      a.rel = "noopener";
      node.append(a);
      at = m.index + m[0].length;
    }
    node.append(text.slice(at));
    return node;
  }
  function render(md) {
    const box = document.createDocumentFragment();
    let list = null;
    md.split(/\r?\n/).forEach(function (raw) {
      const line = raw.trim();
      if (!line) { list = null; return; }
      if (line.startsWith("- ")) {
        if (!list) { list = el("ul"); box.append(list); }
        list.append(inline(el("li"), line.slice(2)));
        return;
      }
      list = null;
      const h = line.match(/^(#{1,3})\s+(.+)$/);
      box.append(h ? el(["h2", "h3", "h4"][h[1].length - 1], "", h[2]) : inline(el("p"), line));
    });
    return box;
  }

  function show(md) {
    draft = md;
    $("article").replaceChildren(render(md));
    $("editor").value = md;
    $("empty").hidden = true;
    $("result").hidden = false;
    const plain = $("article").textContent.replace(/\s+/g, " ").trim().length;
    $("count").textContent = "공백 포함 " + plain.toLocaleString("ko-KR") + "자";
    const saved = posts.find(function (p) { return p.id === currentId; });
    const same = !!saved && saved.markdown === md;
    $("state").textContent = same ? "블로그 목록에 게시됨" : saved ? "수정한 내용이 아직 게시되지 않음" : "게시하지 않은 초안";
    $("state").classList.toggle("cyan", same);
    $("post").textContent = saved ? "수정한 글 게시" : "블로그 목록에 게시";
    $("post").disabled = same;
  }
  function editing(on) {
    $("editor").hidden = !on;
    $("article").hidden = on;
    $("edit").textContent = on ? "미리보기" : "글 수정";
    if (on) $("editor").focus();
  }
  function post() {
    posts = load(); // 다른 탭에서 게시한 글을 덮어쓰지 않도록 다시 읽습니다.
    const now = new Date().toISOString();
    const old = posts.find(function (p) { return p.id === currentId; });
    if (!old && posts.length >= MAX) return "full";
    const id = old ? old.id : String(Date.now()) + Math.random().toString(36).slice(2, 7);
    const item = { id: id, title: titleOf(draft), markdown: draft, date: old ? old.date : now, updated: now };
    const ok = save([item].concat(posts.filter(function (p) { return p.id !== id; })));
    if (ok) currentId = id;
    renderList();
    show(draft);
    return ok ? "ok" : "storage";
  }
  function postMessage(result, okText) {
    if (result === "ok") return S.say($("message"), okText);
    S.say($("message"), result === "full"
      ? "블로그 목록에는 글을 50개까지 저장할 수 있습니다. 기존 글을 삭제한 뒤 다시 게시해 주세요. 지금 만든 글은 초안으로 남아 있습니다."
      : "이 브라우저에 글을 저장하지 못했습니다. 글을 복사하거나 파일로 저장해 주세요.", true);
  }

  function generate() {
    try {
      const c = S.compose({ topic: $("topic").value, notes: $("notes").value, count: Number($("length").value) });
      const key = [c.topic, $("notes").value, $("length").value, $("audience").value].join("|");
      variant = key === lastKey ? variant + 1 : 0;
      lastKey = key;
      const article = S.makeArticle(c, { audience: $("audience").value, variant: variant });
      currentId = null;
      editing(false);
      show(article.markdown);
      $("used").textContent = c.mode === "data"
        ? "사용한 자료: " + c.used.join(", ") + ". 입력한 주제와 맞는지 확인해 주세요."
        : "직접 입력한 내용으로 만들었습니다. 사실과 다른 내용이 없는지 확인해 주세요." + (c.left ? " 글 길이에 맞추느라 마지막 " + c.left + "줄은 넣지 않았습니다." : "");
      if ($("autopost").checked) postMessage(post(), "글을 만들어 블로그 목록에 게시했습니다.");
      else S.say($("message"), "초안을 만들었습니다. 확인한 뒤 게시해 주세요.");
    } catch (e) {
      if (!e.code) throw e;
      S.say($("message"), e.message, true);
      $(e.code === "topic" ? "topic" : "notes").focus();
    }
  }

  function renderList() {
    const box = $("posts");
    box.replaceChildren();
    $("posts-count").textContent = posts.length + "개";
    if (!posts.length) { box.append(el("p", "muted", "아직 게시한 글이 없습니다.")); return; }
    posts.forEach(function (p) {
      const card = el("article", "card post");
      const body = el("div");
      const date = new Date(p.date);
      body.append(el("p", "code", isNaN(date) ? "" : date.toLocaleDateString("ko-KR")), el("h3", "", p.title || titleOf(p.markdown)));
      const row = el("div", "tools");
      const open = el("button", "tool", "글 보기");
      open.type = "button";
      open.addEventListener("click", function () {
        currentId = p.id;
        editing(false);
        show(p.markdown);
        $("used").textContent = "블로그 목록에서 불러온 글입니다.";
        $("result").scrollIntoView({ block: "start" });
      });
      const del = el("button", "tool", "삭제");
      del.type = "button";
      del.addEventListener("click", function () {
        if (!del.dataset.sure) {
          del.dataset.sure = "1";
          del.textContent = "한 번 더 누르면 삭제";
          setTimeout(function () { delete del.dataset.sure; del.textContent = "삭제"; }, 4000);
          return;
        }
        if (!save(load().filter(function (x) { return x.id !== p.id; }))) {
          S.say($("message"), "글을 삭제하지 못했습니다. 브라우저의 저장 설정을 확인해 주세요.", true);
          return;
        }
        if (currentId === p.id) { currentId = null; show(draft); }
        renderList();
        S.say($("message"), "글을 삭제했습니다.");
      });
      row.append(open, del);
      card.append(body, row);
      box.append(card);
    });
  }

  function html() {
    const box = el("div");
    box.append(render(draft));
    return box.innerHTML;
  }
  function fileName(ext) {
    return (titleOf(draft).replace(/[\\/:*?"<>|]/g, "").trim().slice(0, 50) || "blog") + ext;
  }

  $("studio-form").addEventListener("submit", function (e) { e.preventDefault(); generate(); });
  $("edit").addEventListener("click", function () { editing($("editor").hidden); });
  $("editor").addEventListener("input", function () {
    const text = $("editor").value;
    const pos = $("editor").selectionStart;
    show(text);
    $("editor").setSelectionRange(pos, pos);
  });
  $("post").addEventListener("click", function () {
    if (!draft.trim()) return S.say($("message"), "게시할 내용을 입력해 주세요.", true);
    postMessage(post(), "블로그 목록에 게시했습니다.");
  });
  $("copy").addEventListener("click", async function () {
    let ok = false;
    try {
      await navigator.clipboard.write([new ClipboardItem({
        "text/html": new Blob([html()], { type: "text/html" }),
        "text/plain": new Blob([$("article").innerText || $("article").textContent], { type: "text/plain" })
      })]);
      ok = true;
    } catch (e) { ok = await S.copyText(draft); }
    S.say($("message"), ok ? "글을 복사했습니다. 블로그 글쓰기 화면에 붙여 넣으세요." : "글을 복사하지 못했습니다. '글 수정'을 누른 뒤 직접 복사해 주세요.", !ok);
  });
  $("save-html").addEventListener("click", function () {
    const title = el("p", "", titleOf(draft)).innerHTML;
    const page = '<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + title + "</title>\n</head>\n<body>\n" + html() + "\n</body>\n</html>\n";
    S.download(new Blob([page], { type: "text/html;charset=utf-8" }), fileName(".html"));
  });
  $("save-md").addEventListener("click", function () {
    S.download(new Blob([draft], { type: "text/markdown;charset=utf-8" }), fileName(".md"));
  });

  S.sampleTopics($("samples"), $("topic"), generate);
  renderList();
})();
