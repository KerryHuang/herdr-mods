import { View, div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { appHome, checking, exec, home, layout, readTextFile, run, setShared, settings, shared, theme, window } from "herdr";
import { barFraction, formatReset, parseQuota, severityOf, staleLabel, summarize } from "./quota.js";
import { SIZE, panelHeight, parseGpu, parseSystem } from "./system.js";

const BLOCK = "usage-panel";
const COLLAPSED = "usage-panel.collapsed";
const NARROW = 160;
// herdr 內建的程式圖示，路徑相對於 herdr 的 home。
const ICONS = { claude: "icons/claude.svg", codex: "icons/codex.svg", agy: "icons/antigravity.svg" };
const EXEC = { timeout: 20000 };

const findNode = (node, id) => node?.id === id ? node
  : (node?.children ?? []).reduce((found, child) => found ?? findNode(child, id), null);
const collapsed = () => ({ quota: false, system: false, ...shared(COLLAPSED) });
const levelColor = (t, severity) => severity === "critical" ? t.ansi1 : severity === "warning" ? t.ansi3 : t.ansi2;
const visible = () => window()?.visible !== false;

export default class UsagePanel extends View {
  init(_props, cx) {
    this.quota = { rows: null, error: "讀取中" };
    this.system = parseSystem(null);
    this.narrow = false;
    this.busy = false;
    this.quotaRead = 0;
    this.wasVisible = true;
    if (checking()) return;
    cx.timer.every(30000, (cx) => this.refresh(cx));
    this.refresh(cx);
  }

  refresh(cx) {
    this.readQuota(cx);
    // 視窗隱藏時不一定會 render，這裡記下來，顯示時才補抓得到。
    if (visible()) this.readSystem(cx);
    else this.wasVisible = false;
    this.fit();
  }

  readQuota(cx) {
    const read = ++this.quotaRead;
    cx.spawn(async (cx) => {
      let quota;
      try {
        quota = parseQuota(await readTextFile(`${home()}/.ai-usage-bar/quota.json`));
      } catch (e) {
        quota = { rows: null, error: `quota.json 讀取失敗：${e}` };
      }
      if (read !== this.quotaRead) return;
      this.quota = quota;
      cx.notify();
    });
  }

  readSystem(cx) {
    if (this.busy) return;
    this.busy = true;
    cx.spawn(async (cx) => {
      const attempt = async (command, args) => {
        try { return await exec(command, args, EXEC); } catch { return null; }
      };
      try {
        const dir = `${appHome()}/mods/usage-panel`;
        if (window()?.platform === "macos") {
          this.system = parseSystem(await attempt("/bin/sh", [`${dir}/sysinfo.sh`]));
          return;
        }
        const [sys, gpu] = await Promise.all([
          attempt("powershell.exe", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden",
            "-ExecutionPolicy", "Bypass", "-File", `${dir}/sysinfo.ps1`]),
          attempt("nvidia-smi", ["--query-gpu=utilization.gpu", "--format=csv,noheader,nounits"]),
        ]);
        this.system = { ...parseSystem(sys), gpu: parseGpu(gpu) };
      } finally {
        this.busy = false;
        cx.notify();
      }
    });
  }

  // 收合或側欄變窄時，讓版面區塊跟著變高矮。
  fit() {
    const node = findNode(layout(), BLOCK);
    const px = panelHeight(collapsed(), this.narrow);
    if (node && node.size?.px !== px) run("layout.resize", { id: BLOCK, px });
  }

  toggle(part) {
    const state = collapsed();
    setShared(COLLAPSED, { ...state, [part]: !state[part] });
    this.fit();
  }

  button(t, id, glyph, label, action) {
    return h_flex().id(id).size(20).flex_none().items_center().justify_center().rounded(5)
      .text_color(t.dim).hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer()
      .tooltip(label).on_click(action).child(glyph);
  }

  header(t, title, ...right) {
    return h_flex().h(SIZE.header).flex_none().items_center().justify_between()
      .child(div().text_size(11.5).font_medium().text_color(t.dim).child(title))
      .child(h_flex().gap(2).items_center().children(right));
  }

  quotaRow(t, row, now) {
    const color = row.percent === null ? t.dim : levelColor(t, row.severity);
    return h_flex().id(`quota-${row.key}`).h(SIZE.row).flex_none().items_center().gap(6)
      .when(row.stale, el => el.opacity(0.6))
      .when(Boolean(row.note), el => el.tooltip(this.quota.error ?? row.note))
      .child(image(ICONS[row.key]).w(14).h(14).flex_none())
      .child(div().w(42).flex_none().text_color(t.foreground).child(row.label))
      .child(div().flex_1().min_w(0).h(6).rounded_full().overflow_hidden().bg(t.hover)
        .child(div().h(6).w(`${Math.round(barFraction(row.percent) * 100)}%`).bg(color)))
      .child(h_flex().w(34).flex_none().justify_end().font_medium().text_color(color)
        .child(row.percent === null ? "--" : `${Math.round(row.percent)}%`))
      .child(h_flex().w(68).flex_none().justify_end().text_size(11).text_color(t.dim)
        .child(formatReset(row.resetsAt, now)));
  }

  stat(t, label, value) {
    return h_flex().gap(4).items_center()
      .child(div().text_color(t.dim).child(label))
      .child(div().font_medium().text_color(value === null ? t.dim : levelColor(t, severityOf(value))).child(value === null ? "--" : `${value}%`));
  }

  body(t) {
    const state = collapsed();
    const now = new Date();
    const { battery } = this.system;
    const rows = summarize(this.quota.rows, now);
    const chevron = closed => closed ? "›" : "⌄";
    return v_flex().size_full().px(14).py(SIZE.pad).text_size(12)
      .child(this.header(t, "AI 額度（已用）",
        div().text_size(11).text_color(t.ansi3).child(staleLabel(rows, now)),
        this.button(t, "usage-refresh", "⟳", "重讀額度檔與系統狀態（不會叫 AiUsageBar 重新查詢）",
          (_e, cx) => this.refresh(cx)),
        this.button(t, "usage-toggle-quota", chevron(state.quota), state.quota ? "展開額度" : "收合額度",
          (_e, cx) => { this.toggle("quota"); cx.notify(); })))
      .when(!state.quota, el => el.children(rows.map(row => this.quotaRow(t, row, now))))
      .child(div().h(SIZE.divider).flex_none().bg(t.border))
      .child(this.header(t, "本機",
        div().text_size(11).text_color(t.dim)
          .child(battery === false ? "" : `電池 ${battery === null ? "--" : `${battery}%`}`),
        this.button(t, "usage-toggle-system", chevron(state.system), state.system ? "展開本機狀態" : "收合本機狀態",
          (_e, cx) => { this.toggle("system"); cx.notify(); })))
      .when(!state.system, el => el.child(h_flex().h(SIZE.row).flex_none().items_center().justify_between()
        .child(this.stat(t, "CPU", this.system.cpu))
        .child(this.stat(t, "GPU", this.system.gpu))
        .child(this.stat(t, "MEM", this.system.mem))
        .child(this.stat(t, "DISK", this.system.disk))));
  }

  render(cx) {
    const shown = visible();
    if (shown && !this.wasVisible && !checking()) this.refresh(cx);
    this.wasVisible = shown;
    return v_flex().id("usage-panel-root").size_full().overflow_hidden()
      .on_size_change((size, cx) => {
        this.narrow = size.width / (settings().zoom || 1) < NARROW;
        this.fit();
        cx.notify();
      })
      .when(!this.narrow, el => el.child(this.body(theme())));
  }
}
