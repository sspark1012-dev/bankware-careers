(function () {
  "use strict";
  const S = window.Studio, el = S.el;
  const $ = function (id) { return document.getElementById(id); };
  const BODY = '"Plus Jakarta Sans", "Noto Sans KR", "Malgun Gothic", sans-serif';
  const DATA_FONT = '"Space Grotesk", "Noto Sans KR", sans-serif';
  const W = 1080, PAD = 96;
  const THEMES = {
    navy: { bg: "#0b192c", text: "#ffffff", sub: "#dce9ff", accent: "#00d2ff", line: "rgba(0,210,255,0.09)", rule: "rgba(255,255,255,0.22)" },
    white: { bg: "#ffffff", text: "#0b1c30", sub: "#44474c", accent: "#0066ff", line: "rgba(0,102,255,0.06)", rule: "#cbd5e1" },
    blue: { bg: "#0050cc", text: "#ffffff", sub: "#e5eeff", accent: "#8ee9ff", line: "rgba(255,255,255,0.07)", rule: "rgba(255,255,255,0.35)" }
  };
  let content = null, cards = [], views = [], height = 1350, theme = THEMES.navy, job = 0;

  function wrap(ctx, text, width) {
    const lines = [];
    String(text).split("\n").forEach(function (para) {
      let line = "";
      para.split(/\s+/).filter(Boolean).forEach(function (word) {
        const next = line ? line + " " + word : word;
        if (ctx.measureText(next).width <= width) { line = next; return; }
        if (line) lines.push(line);
        line = "";
        Array.from(word).forEach(function (ch) {
          if (line && ctx.measureText(line + ch).width > width) { lines.push(line); line = ""; }
          line += ch;
        });
      });
      if (line) lines.push(line);
    });
    return lines;
  }

  // 칸에 맞을 때까지 글자를 줄입니다. 가장 작은 크기에서도 넘치면 끝을 줄이고 cut으로 알립니다.
  function fit(ctx, text, o) {
    let size = o.max, lines;
    for (;;) {
      ctx.font = o.weight + " " + size + "px " + BODY;
      lines = wrap(ctx, text, W - PAD * 2);
      if (lines.length * size * o.lead <= o.height || size <= o.min) break;
      size -= 2;
    }
    const most = Math.max(1, Math.floor(o.height / (size * o.lead)));
    const cut = lines.length > most;
    if (cut) {
      lines = lines.slice(0, most);
      let last = lines[most - 1];
      while (last && ctx.measureText(last + "…").width > W - PAD * 2) last = last.slice(0, -1);
      lines[most - 1] = last + "…";
    }
    return { lines: lines, size: size, step: size * o.lead, height: lines.length * size * o.lead, cut: cut, weight: o.weight };
  }
  function put(ctx, block, y, color) {
    ctx.font = block.weight + " " + block.size + "px " + BODY;
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    block.lines.forEach(function (line, i) { ctx.fillText(line, PAD, y + block.step * (i + 0.5)); });
    return y + block.height;
  }

  function draw(canvas, card, index, total) {
    const t = theme, H = height;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = t.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 72; x < W; x += 72) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 72; y < H; y += 72) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = t.text;
    ctx.font = "700 34px " + BODY;
    ctx.fillText("뱅크웨어글로벌", PAD, 112);
    ctx.textAlign = "right";
    ctx.fillStyle = t.accent;
    ctx.font = "700 32px " + DATA_FONT;
    ctx.fillText(index + 1 + " / " + total, W - PAD, 112);
    ctx.textAlign = "left";
    ctx.fillStyle = t.rule;
    ctx.fillRect(PAD, H - 144, W - PAD * 2, 2);
    ctx.fillStyle = t.sub;
    ctx.font = "600 28px " + BODY;
    ctx.fillText("bankwareglobal.com", PAD, H - 92);

    const top = 208, bottom = H - 192;
    let room = bottom - top, number = 0;
    if (card.type === "point") { number = 168; room -= number; }
    const cover = card.type === "cover";
    const title = fit(ctx, card.title, { weight: 800, max: cover ? 100 : 76, min: 44, lead: 1.28, height: room * (cover ? 0.6 : 0.42) });
    const gap = 44;
    const body = fit(ctx, card.body, { weight: 500, max: cover ? 44 : 48, min: 30, lead: 1.6, height: room - title.height - gap });
    let y = top + Math.max(0, (bottom - top - number - title.height - gap - body.height) / 2);
    if (card.type === "point") {
      ctx.fillStyle = t.accent;
      ctx.font = "700 128px " + DATA_FONT;
      ctx.textBaseline = "middle";
      ctx.fillText(String(card.no).padStart(2, "0"), PAD - 4, y + 64);
      y += number;
    }
    y = put(ctx, title, y, t.text);
    ctx.fillStyle = t.accent;
    ctx.fillRect(PAD, y + 12, 88, 6);
    put(ctx, body, y + gap, t.sub);
    return title.cut || body.cut;
  }

  async function loadFonts() {
    if (!document.fonts || !document.fonts.load) return;
    const text = "뱅크웨어글로벌 0123456789/… " + cards.map(function (c) { return c.title + c.body; }).join("");
    const jobs = ["500", "700", "800"].map(function (w) { return document.fonts.load(w + ' 48px "Noto Sans KR"', text); })
      .concat(["500", "600", "700", "800"].map(function (w) { return document.fonts.load(w + ' 48px "Plus Jakarta Sans"', text); }),
        [document.fonts.load('700 48px "Space Grotesk"', text)]);
    await Promise.race([Promise.allSettled(jobs), new Promise(function (r) { setTimeout(r, 4000); })]);
  }

  function redraw(i) {
    const cut = draw(views[i].canvas, cards[i], i, cards.length);
    views[i].canvas.setAttribute("aria-label", (i + 1) + "번 카드. " + cards[i].title + ". " + cards[i].body);
    views[i].warn.hidden = !cut;
  }
  function caption() { $("caption").value = S.makeCaption(content, cards); }

  function build() {
    const box = $("cards");
    box.replaceChildren();
    views = cards.map(function (card, i) {
      const item = el("article", "card news");
      const canvas = el("canvas");
      canvas.setAttribute("role", "img");
      const warn = el("p", "warn", "글이 길어 일부가 줄임표로 표시됐습니다. 내용을 줄여 주세요.");
      warn.hidden = true;
      item.append(canvas, warn);
      [["title", "제목", 2], ["body", "내용", 4]].forEach(function (f) {
        const label = el("label", "", i + 1 + "번 카드 " + f[1]);
        const input = el("textarea");
        input.id = "card-" + i + "-" + f[0];
        input.rows = f[2];
        input.value = card[f[0]];
        label.htmlFor = input.id;
        let timer;
        input.addEventListener("input", function () {
          card[f[0]] = input.value;
          redraw(i);
          caption();
          // 새로 입력한 글자의 글꼴을 불러온 뒤 다시 그립니다.
          clearTimeout(timer);
          timer = setTimeout(async function () { await loadFonts(); if (views[i] && views[i].canvas === canvas) redraw(i); }, 400);
        });
        item.append(label, input);
      });
      const save = el("button", "tool", "이 카드 저장(PNG)");
      save.type = "button";
      save.addEventListener("click", async function () {
        const blob = await png(canvas);
        if (blob) S.download(blob, name(i));
        else S.say($("message"), "이미지를 만들지 못했습니다. 다시 시도해 주세요.", true);
      });
      item.append(save);
      box.append(item);
      return { canvas: canvas, warn: warn };
    });
    views.forEach(function (_, i) { redraw(i); });
    caption();
  }
  function name(i) { return "card-" + String(i + 1).padStart(2, "0") + ".png"; }
  function png(canvas) { return new Promise(function (r) { canvas.toBlob(r, "image/png"); }); }

  async function generate() {
    try {
      const total = Number($("total").value);
      const next = S.compose({ topic: $("topic").value, notes: $("notes").value, count: total - 2 });
      const mine = ++job;
      content = next;
      cards = S.makeCards(next);
      height = Number($("size").value);
      theme = THEMES[$("theme").value];
      S.say($("message"), "카드뉴스를 만들고 있습니다.");
      await loadFonts();
      if (mine !== job) return;
      build();
      $("empty").hidden = true;
      $("result").hidden = false;
      $("used").textContent = next.mode === "data"
        ? "사용한 자료: " + next.used.join(", ") + ". 입력한 주제와 맞는지 확인해 주세요."
        : "직접 입력한 내용으로 만들었습니다. 사실과 다른 내용이 없는지 확인해 주세요." +
          (next.left ? " 카드 수에 맞추느라 마지막 " + next.left + "줄은 넣지 않았습니다." : "") +
          (cards.length < total ? " 입력한 내용에 맞춰 " + cards.length + "장을 만들었습니다." : "");
      S.say($("message"), "카드뉴스 " + cards.length + "장을 만들었습니다.");
    } catch (e) {
      if (!e.code) throw e;
      S.say($("message"), e.message, true);
      $(e.code === "topic" ? "topic" : "notes").focus();
    }
  }

  // 크기와 색상만 바꿀 때는 고친 글을 그대로 둡니다.
  ["size", "theme"].forEach(function (id) {
    $(id).addEventListener("change", function () {
      height = Number($("size").value);
      theme = THEMES[$("theme").value];
      views.forEach(function (_, i) { redraw(i); });
    });
  });
  $("studio-form").addEventListener("submit", function (e) { e.preventDefault(); generate(); });
  $("save-all").addEventListener("click", async function () {
    const button = $("save-all");
    button.disabled = true;
    try {
      const files = [];
      for (let i = 0; i < views.length; i++) {
        const blob = await png(views[i].canvas);
        if (!blob) throw new Error("png");
        files.push({ name: name(i), bytes: new Uint8Array(await blob.arrayBuffer()) });
      }
      S.download(new Blob([S.makeZip(files)], { type: "application/zip" }), "card-news.zip");
      S.say($("message"), "카드 " + files.length + "장을 ZIP 파일로 만들었습니다.");
    } catch (e) {
      S.say($("message"), "ZIP 파일을 만들지 못했습니다. 카드를 한 장씩 저장해 주세요.", true);
    } finally { button.disabled = false; }
  });
  $("copy").addEventListener("click", async function () {
    const ok = await S.copyText($("caption").value);
    if (!ok) $("caption").select();
    S.say($("message"), ok ? "게시글과 해시태그를 복사했습니다." : "복사하지 못했습니다. 선택된 글을 직접 복사해 주세요.", !ok);
  });

  S.sampleTopics($("samples"), $("topic"), generate);
})();
