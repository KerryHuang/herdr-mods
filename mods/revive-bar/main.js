import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { appHome, checking, layout, readTextFile, run, settings, terminals, theme } from "herdr";
import { classify, summary } from "./state.js";

const BLOCK = "revive-bar";
const HEIGHT = 29;
const NARROW = 160;

const findNode = (node, id) => node?.id === id ? node
  : (node?.children ?? []).reduce((found, child) => found ?? findNode(child, id), null);

export default class ReviveBar extends View {
  init(_props, cx) {
    this.seen = new Map();
    this.installed = true;
    this.narrow = false;
    if (checking()) return;
    // 終端機一有變動就會重畫；計時器只負責讓 30 秒的等待到期。
    cx.timer.every(10000, (cx) => { this.look(cx); cx.notify(); });
    this.look(cx);
  }

  look(cx) {
    cx.spawn(async (cx) => {
      let text = null;
      try { text = await readTextFile(`${appHome()}/mods/revive/mod.json`); } catch { /* 沒裝 */ }
      const installed = text !== null;
      if (installed === this.installed) return;
      this.installed = installed;
      cx.notify();
    });
  }

  fit() {
    const node = findNode(layout(), BLOCK);
    const px = this.narrow ? 1 : HEIGHT;
    if (node && node.size?.px !== px) run("layout.resize", { id: BLOCK, px });
  }

  row(t) {
    const state = classify(terminals(), this.seen, Date.now());
    this.seen = state.seen;
    const { text, level, tooltip } = summary(state, this.installed);
    const color = level === "critical" ? t.ansi1 : level === "warning" ? t.ansi3 : t.dim;
    return h_flex().id("revive-bar-row").flex_1().items_center().gap(6).px(14).text_size(12).tooltip(tooltip)
      .when(this.installed, el => el.cursor_pointer().hover(s => s.bg(t.hover))
        .on_click(() => run("mod.open", { name: "revive" })))
      .child(svg("mods/revive-bar/icon.svg").size(14).flex_none().text_color(color))
      .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child("對話接回"))
      .child(div().flex_none().text_color(color).child(text))
      .when(this.installed, el => el.child(div().flex_none().text_color(t.dim).child("›")));
  }

  render() {
    const t = theme();
    return v_flex().id("revive-bar-root").size_full().overflow_hidden()
      .on_size_change((size, cx) => {
        this.narrow = size.width / (settings().zoom || 1) < NARROW;
        this.fit();
        cx.notify();
      })
      .when(!this.narrow, el => el
        .child(div().h(1).mx(14).flex_none().bg(t.border))
        .child(this.row(t)));
  }
}
