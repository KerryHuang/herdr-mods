// 編輯、尋找／取代與外部修改的規則。不依賴 herdr，可用 node --test 測。

export const MAX_LENGTH = 400000;

// 編輯時一律用 LF，存檔再還原；混用換行的檔案原樣交給編輯器。
export function decode(raw) {
  const bom = raw.startsWith("\uFEFF"), body = bom ? raw.slice(1) : raw;
  const crlf = body.includes("\r\n"), lf = /(?<!\r)\n/.test(body);
  const eol = crlf && lf ? "mixed" : crlf ? "\r\n" : "\n";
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

export function diskState({ disk, base, dirty }) {
  if (disk === base) return "same";
  if (disk === null) return "deleted";
  return dirty ? "conflict" : "reload";
}
