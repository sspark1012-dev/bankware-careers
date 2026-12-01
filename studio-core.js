/* 블로그스튜디오와 카드뉴스생성기가 함께 쓰는 기능입니다. 입력한 내용은 외부로 보내지 않습니다. */
(function (root) {
  "use strict";
  const inNode = typeof module !== "undefined";
  const source = inNode ? require("./studio-data.js") : { STUDIO_DATA: STUDIO_DATA, STUDIO_CHECKED: STUDIO_CHECKED };
  const DATA = source.STUDIO_DATA;

  function normalize(text) {
    return String(text || "").toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
  }

  // 뜻이 넓은 단어는 1점만 주어 "현대화", "신입" 같은 구체적인 단어를 먼저 따릅니다.
  const BROAD = ["코어뱅킹", "corebanking", "채용", "뱅크웨어", "bankware"];

  // 겹치는 단어는 가장 긴 것만 점수에 넣습니다. 예: "경력채용"과 "경력"
  function score(entry, topic) {
    const hits = entry.keys.map(normalize).filter(function (k) { return k && topic.includes(k); });
    return hits.filter(function (k) { return !hits.some(function (o) { return o !== k && o.includes(k); }); })
      .reduce(function (sum, k) { return sum + (BROAD.includes(k) ? 1 : k.length); }, 0);
  }

  function findEntries(topic) {
    const t = normalize(topic);
    return DATA.map(function (entry) { return { entry: entry, score: score(entry, t) }; })
      .filter(function (x) { return x.score > 0; })
      .sort(function (a, b) { return b.score - a.score; })
      .map(function (x) { return x.entry; });
  }

  function parseNotes(notes) {
    return String(notes || "").split(/\r?\n/)
      .map(function (line) { return line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim(); })
      .filter(Boolean)
      .map(function (line, i) {
        const m = line.match(/^([^:：]{1,40})[:：]\s+(.+)$/);
        return m ? [m[1].trim(), m[2].trim()] : ["핵심 내용 " + (i + 1), line];
      });
  }

  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  // 주제와 핵심 내용으로 글과 카드에 쓸 재료를 만듭니다.
  function compose(options) {
    const topic = String(options.topic || "").trim().replace(/\s+/g, " ");
    const count = options.count;
    if (topic.length < 2) throw fail("topic", "주제를 두 글자 이상 입력해 주세요.");

    const notes = parseNotes(options.notes);
    if (notes.length === 1) throw fail("notes", "핵심 내용은 두 줄 이상 입력해 주세요. 비워 두면 회사 자료에서 찾습니다.");
    if (notes.length) {
      const picked = notes.slice(0, count);
      return {
        mode: "notes", topic: topic, title: topic, points: picked, sources: [], used: [],
        summary: topic + "에 관한 핵심 내용 " + picked.length + "가지를 정리했습니다.",
        tags: makeTags(topic.split(" "), false), left: notes.length - picked.length
      };
    }

    const found = findEntries(topic);
    if (!found.length) throw fail("nomatch", "이 주제와 맞는 회사 자료를 찾지 못했습니다. 핵심 내용을 두 줄 이상 입력하면 그 내용으로 만들 수 있습니다.");

    const main = found[0];
    const points = [];
    const sources = [];
    const used = [];
    const order = [main].concat(main.related.map(function (id) { return DATA.find(function (d) { return d.id === id; }); }));
    order.forEach(function (entry) {
      if (points.length >= count) return;
      entry.points.slice(0, count - points.length).forEach(function (p) { points.push(p); });
      used.push(entry.title);
      if (!sources.some(function (s) { return s[1] === entry.source[1]; })) sources.push(entry.source);
    });
    return {
      mode: "data", topic: topic, title: main.title, summary: main.summary, points: points,
      sources: sources, used: used, left: 0, checked: source.STUDIO_CHECKED,
      tags: makeTags(main.keys.filter(function (k) { return /[가-힣]/.test(k); }).slice(0, 4), true)
    };
  }

  function makeTags(words, withCompany) {
    const base = withCompany ? ["뱅크웨어글로벌", "금융IT"] : [];
    const list = base.concat(words).map(function (w) { return String(w).replace(/[^0-9A-Za-z가-힣]/g, ""); })
      .filter(function (w) { return w.length > 1; });
    return Array.from(new Set(list)).slice(0, 7);
  }

  function makeArticle(c, options) {
    const n = c.points.length;
    const titles = [c.title, c.title + " 한눈에 보기", c.title + " 핵심 정리"];
    const audience = {
      customer: ["금융시스템을 검토하는 분을 위한 글입니다.", "제품 도입은 [공식 문의 페이지](https://www.bankwareglobal.com/en/contact)에서 문의할 수 있습니다."],
      applicant: ["뱅크웨어글로벌에 관심 있는 지원자를 위한 글입니다.", "최신 채용공고는 [공식 채용사이트](https://careers.bankwareglobal.com/jobs)에서 확인할 수 있습니다."],
      general: ["", "자세한 회사 정보는 [공식 홈페이지](https://www.bankwareglobal.com/)에서 확인할 수 있습니다."]
    }[options.audience];
    const lines = ["# " + titles[options.variant % titles.length], "", [c.summary, audience[0]].filter(Boolean).join(" "), ""];
    c.points.forEach(function (p) { lines.push("## " + p[0], "", p[1], ""); });
    lines.push("## 핵심 요약", "");
    c.points.forEach(function (p) { lines.push("- " + p[0]); });
    lines.push("", audience[1], "");
    if (c.sources.length) {
      lines.push("출처: " + c.sources.map(function (s) { return "[" + s[0] + "](" + s[1] + ")"; }).join(", ") + " (" + c.checked + " 확인)", "");
    }
    if (c.tags.length) lines.push(c.tags.map(function (t) { return "#" + t; }).join(" "));
    return { markdown: lines.join("\n").trim() + "\n", sections: n };
  }

  function makeCards(c) {
    const cards = [{ type: "cover", title: c.title, body: c.summary }];
    c.points.forEach(function (p, i) { cards.push({ type: "point", no: i + 1, title: p[0], body: p[1] }); });
    cards.push({
      type: "end", title: "더 알아보기",
      body: c.mode === "data"
        ? "자세한 내용은 뱅크웨어글로벌 공식 홈페이지에서 확인해 주세요.\n출처: " + c.sources.map(function (s) { return s[0]; }).join(", ") + " (" + c.checked + " 확인)"
        : "더 궁금한 내용은 뱅크웨어글로벌 공식 홈페이지에서 확인해 주세요."
    });
    return cards;
  }

  // 카드에서 고친 내용이 게시글에도 반영되도록 카드를 기준으로 만듭니다.
  function makeCaption(c, cards) {
    const lines = [cards[0].title, "", cards[0].body, ""];
    cards.filter(function (x) { return x.type === "point"; })
      .forEach(function (x) { lines.push(x.no + ". " + x.title); });
    lines.push("", cards[cards.length - 1].body, "", c.tags.map(function (t) { return "#" + t; }).join(" "));
    return lines.join("\n").trim();
  }

  /* 압축하지 않은 ZIP 파일을 만듭니다. files: [{ name, bytes }] */
  const CRC = (function () {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function makeZip(files) {
    const enc = new TextEncoder();
    const now = new Date();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const parts = [];
    const central = [];
    let offset = 0;
    files.forEach(function (f) {
      const name = enc.encode(f.name);
      const common = [[2, 20], [2, 0x0800], [2, 0], [2, time], [2, date], [4, crc32(f.bytes)], [4, f.bytes.length], [4, f.bytes.length], [2, name.length], [2, 0]];
      const local = pack([[4, 0x04034b50]].concat(common));
      central.push(pack([[4, 0x02014b50], [2, 20]].concat(common, [[2, 0], [2, 0], [2, 0], [4, 0], [4, offset]])), name);
      parts.push(local, name, f.bytes);
      offset += local.length + name.length + f.bytes.length;
    });
    const size = central.reduce(function (s, p) { return s + p.length; }, 0);
    const end = pack([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, offset], [2, 0]]);
    const all = parts.concat(central, [end]);
    const out = new Uint8Array(offset + size + end.length);
    let at = 0;
    all.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }
  function pack(fields) {
    const out = new Uint8Array(fields.reduce(function (s, f) { return s + f[0]; }, 0));
    const view = new DataView(out.buffer);
    let at = 0;
    fields.forEach(function (f) {
      if (f[0] === 2) view.setUint16(at, f[1], true); else view.setUint32(at, f[1], true);
      at += f[0];
    });
    return out;
  }

  const api = { DATA: DATA, findEntries: findEntries, parseNotes: parseNotes, compose: compose, makeArticle: makeArticle, makeCards: makeCards, makeCaption: makeCaption, makeZip: makeZip, crc32: crc32 };
  if (inNode) { module.exports = api; return; }

  api.el = function (tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  api.download = function (blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  };
  api.copyText = async function (text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
  };
  api.say = function (node, text, isError) {
    node.textContent = text;
    node.classList.toggle("error", !!isError);
  };
  api.sampleTopics = function (box, input, run) {
    ["코어뱅킹 현대화", "디지털은행 준비", "신입 채용 절차", "공급망금융", "클라우드 전환"].forEach(function (t) {
      const b = api.el("button", "sample", t);
      b.type = "button";
      b.addEventListener("click", function () { input.value = t; document.getElementById("notes").value = ""; run(); });
      box.appendChild(b);
    });
  };
  root.Studio = api;

  // 좁은 화면에서 현재 메뉴가 보이도록 메뉴 줄만 옆으로 움직입니다.
  const nav = document.querySelector(".top nav");
  const current = nav && nav.querySelector("[aria-current]");
  if (current) nav.scrollLeft = current.offsetLeft - nav.offsetLeft - 20;
})(typeof window !== "undefined" ? window : globalThis);
