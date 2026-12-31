// 編輯、尋找／取代與外部修改的規則。不依賴 herdr，可用 node --test 測。

export const MAX_LENGTH = 400000;

// 編輯時一律用 LF，存檔再還原；混用換行、或轉換後還原不了的檔案，原樣交給編輯器。
export function decode(raw) {
  const bom = raw.startsWith("\uFEFF"), body = bom ? raw.slice(1) : raw;
  const crlf = body.includes("\r\n"), lf = /(?<!\r)\n/.test(body);
  const eol = crlf && (lf || body.includes("\r\r\n")) ? "mixed" : crlf ? "\r\n" : "\n";
  return { text: eol === "\r\n" ? body.replaceAll("\r\n", "\n") : body, eol, bom };
}

export function encode(text, { eol, bom }) {
  return (bom ? "\uFEFF" : "") + (eol === "\r\n" ? text.replace(/\r?\n/g, "\r\n") : text);
}

export function findMatches(text, query, caseSensitive) {
  if (!query) return [];
  const pattern = new RegExp(query.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&"), caseSensitive ? "gu" : "giu");
  return Array.from(text.matchAll(pattern), m => ({ start: m.index, end: m.index + m[0].length }));
}

export function nextMatch(matches, from, backwards) {
  if (!matches.length) return -1;
  if (backwards) {
    const i = matches.findLastIndex(m => m.end <= from);
    return i < 0 ? matches.length - 1 : i;
  }
  const i = matches.findIndex(m => m.start >= from);
  return i < 0 ? 0 : i;
}

export function replaceMatches(text, matches, replacement) {
  let out = "", at = 0;
  for (const { start, end } of matches) {
    out += text.slice(at, start) + replacement;
    at = end;
  }
  return out + text.slice(at);
}

export function readonlyReason({ on, length }) {
  if (on) return "遠端檔案";
  if (length > MAX_LENGTH) return "檔案太大";
  return null;
}

export function noticeText({ notice, error, readonly }) {
  if (notice === "conflict") return "檔案已在外部修改";
  if (error) return error;
  if (notice === "deleted") return readonly ? "檔案已被刪除" : "檔案已被刪除，按儲存會重新建立";
  return null;
}

export function diskState({ disk, base, dirty }) {
  if (disk === base) return "same";
  if (disk === null) return "deleted";
  return dirty ? "conflict" : "reload";
}

// 尋找列的預覽：這一筆在第幾行，以及同一行的前後文。
export function snippet(text, { start, end }) {
  const from = text.lastIndexOf("\n", start - 1) + 1, to = text.indexOf("\n", end);
  // 用字元切，不把 emoji 切成一半
  const before = Array.from(text.slice(start === 0 ? 0 : from, start)), after = Array.from(text.slice(end, to < 0 ? text.length : to).slice(0, 200));
  return {
    line: text.slice(0, start).split("\n").length,
    before: before.length > 12 ? "…" + before.slice(-12).join("") : before.join(""),
    hit: text.slice(start, end),
    after: after.slice(0, 60).join(""),
  };
}
