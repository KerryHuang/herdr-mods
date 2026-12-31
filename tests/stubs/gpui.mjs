// 只夠跑 main.js 邏輯的假元件；畫面不在這裡測。
export class View {}
const element = () => new Proxy(() => {}, { get: (_t, name) => name === "then" ? undefined : () => element() });
export const div = element, svg = element, v_flex = element, h_flex = element;
export const Editor = { new: element }, Input = { new: element }, TextView = { markdown: element };
class Text {
  constructor(o = {}) { this.options = o; this.text = o.value ?? ""; this.range = { start: 0, end: 0 }; this.handlers = {}; }
  value() { return this.text; }
  set_value(v) { this.text = v; this.range = { start: 0, end: 0 }; } // 跟真的一樣不觸發 change
  selected_range() { return this.range; }
  set_selected_range(r) { this.range = r; }
  replace(v) {
    const { start, end } = this.range;
    this.text = this.text.slice(0, start) + v + this.text.slice(end);
    this.range = { start: start + v.length, end: start + v.length };
    this.handlers.change?.({}, this.cx);
  }
  on(event, handler) { this.handlers[event] = handler; return true; }
  focus() { this.focused = true; } blur() {}
  release() { this.released = true; return true; }
}
Text.prototype.cx = { notify() {} };
export const EditorState = { new: o => new Text(o) }, InputState = { new: o => new Text(o) };
