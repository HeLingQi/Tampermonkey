export const SETTINGS_CSS = `
:host {
  all: initial;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  color-scheme: light;
  --s-panel: #ffffff;
  --s-panel-alt: #fafbfc;
  --s-panel-hover: #f2f4f7;
  --s-line: #e0e2e8;
  --s-line-soft: #eef0f3;
  --s-line-strong: #c7cad5;
  --s-text: #1c1c1e;
  --s-muted: #555a6a;
  --s-subtle: #6b6f7e;
  --s-brand: #1c1c1e;
  --s-brand-soft: #fff4c4;
  --s-action: #1c1c1e;
  --s-action-hover: #2c2c34;
  --s-action-text: #ffffff;
  --s-focus: #e0a800;
  --s-ring: rgb(255 208 47 / 0.22);
  --s-danger: #cf2b2b;
  --s-danger-soft: #fbd4d4;
  --s-warning-soft: #fff4c4;
  --s-warning-text: #746019;
  --s-backdrop: rgb(5 0 56 / 0.42);
  --s-shadow: 0 20px 54px -10px rgb(5 0 56 / 0.2);
}

:host([data-dark="1"]) {
  color-scheme: dark;
  --s-panel: #14151c;
  --s-panel-alt: #1a1b24;
  --s-panel-hover: #20222c;
  --s-line: #2a2c38;
  --s-line-soft: #20222c;
  --s-line-strong: #3a3d4c;
  --s-text: #e7e8ef;
  --s-muted: #a8abbb;
  --s-subtle: #8b8fa1;
  --s-brand: #ffd02f;
  --s-brand-soft: #2e2717;
  --s-action: #eef0f6;
  --s-action-hover: #ffffff;
  --s-action-text: #14151c;
  --s-focus: #ffd02f;
  --s-ring: rgb(255 208 47 / 0.14);
  --s-danger: #ff9999;
  --s-danger-soft: #341a1a;
  --s-warning-soft: #2e2717;
  --s-warning-text: #ffd977;
  --s-backdrop: rgb(3 2 12 / 0.68);
  --s-shadow: 0 20px 54px -10px rgb(0 0 0 / 0.65);
}

*, *::before, *::after {
  box-sizing: border-box;
}

.backdrop {
  position: fixed;
  inset: 0;
  background: var(--s-backdrop);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 2147483000;
}

.dialog {
  width: 720px;
  max-width: 100%;
  height: 580px;
  max-height: calc(100vh - 40px);
  display: flex;
  flex-direction: column;
  background: var(--s-panel);
  color: var(--s-text);
  border: 1px solid var(--s-line);
  border-radius: 14px;
  box-shadow: var(--s-shadow);
  overflow: hidden;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid var(--s-line-soft);
  flex-shrink: 0;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-mark {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: #18181b;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.brand-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--s-text);
}

.brand-ver {
  font-size: 11px;
  color: var(--s-subtle);
  background: var(--s-panel-alt);
  border: 1px solid var(--s-line-soft);
  border-radius: 9999px;
  padding: 2px 7px;
}

.close-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--s-muted);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.close-btn:hover {
  background: var(--s-panel-hover);
  color: var(--s-text);
}

.tabs {
  display: flex;
  gap: 4px;
  padding: 10px 18px;
  border-bottom: 1px solid var(--s-line-soft);
  background: var(--s-panel-alt);
  flex-shrink: 0;
  overflow-x: auto;
}

.tab-btn {
  height: 30px;
  padding: 0 13px;
  border: 1px solid transparent;
  border-radius: 9999px;
  background: transparent;
  color: var(--s-muted);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 140ms ease, color 140ms ease;
}

.tab-btn:hover {
  background: var(--s-panel-hover);
  color: var(--s-text);
}

.tab-btn.is-active {
  background: var(--s-action);
  color: var(--s-action-text);
}

.body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.card {
  background: var(--s-panel-alt);
  border: 1px solid var(--s-line);
  border-radius: 12px;
  padding: 14px 16px;
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.card-info {
  flex: 1 1 auto;
  min-width: 0;
}

.card-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--s-text);
  margin: 0;
}

.card-desc {
  font-size: 12px;
  line-height: 1.5;
  color: var(--s-subtle);
  margin: 4px 0 0;
}

.fields {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--s-line-soft);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.field-label {
  font-size: 12.5px;
  color: var(--s-muted);
}

/* Switch 开关 */
.switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 38px;
  height: 22px;
  flex-shrink: 0;
  cursor: pointer;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
  position: absolute;
}

.slider {
  position: absolute;
  inset: 0;
  background: var(--s-line-strong);
  border-radius: 9999px;
  transition: background-color 160ms ease;
}

.slider::before {
  content: "";
  position: absolute;
  left: 3px;
  top: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffffff;
  transition: transform 160ms ease;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.2);
}

.switch input:checked + .slider {
  background: var(--s-action);
}

.switch input:checked + .slider::before {
  transform: translateX(16px);
}

/* Segmented 分段控件 */
.segmented {
  display: inline-flex;
  padding: 2px;
  border-radius: 9px;
  border: 1px solid var(--s-line);
  background: var(--s-panel);
  gap: 2px;
}

.seg-btn {
  height: 26px;
  padding: 0 10px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--s-muted);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.seg-btn:hover {
  color: var(--s-text);
}

.seg-btn.is-active {
  background: var(--s-action);
  color: var(--s-action-text);
}

/* 输入框与文本域 */
.input, .textarea {
  width: 100%;
  border: 1px solid var(--s-line);
  border-radius: 8px;
  background: var(--s-panel);
  color: var(--s-text);
  font-size: 12.5px;
  font-family: inherit;
  padding: 7px 10px;
  outline: none;
}

.input-sm {
  width: 96px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.textarea {
  min-height: 76px;
  resize: vertical;
  line-height: 1.5;
}

.input:focus, .textarea:focus {
  border-color: var(--s-focus);
  box-shadow: 0 0 0 3px var(--s-ring);
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 31px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--s-line);
  background: var(--s-panel);
  color: var(--s-text);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}

.btn:hover {
  background: var(--s-panel-hover);
}

.btn-primary {
  background: var(--s-action);
  color: var(--s-action-text);
  border-color: var(--s-action);
}

.btn-primary:hover {
  background: var(--s-action-hover);
}

.btn-danger {
  color: var(--s-danger);
  border-color: transparent;
  background: var(--s-danger-soft);
}

.btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 9999px;
  font-size: 11.5px;
  background: var(--s-panel);
  border: 1px solid var(--s-line);
  color: var(--s-muted);
}

.status-pill.is-warn {
  background: var(--s-warning-soft);
  color: var(--s-warning-text);
  border-color: transparent;
}

.notes-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.note-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--s-panel);
  border: 1px solid var(--s-line-soft);
  font-size: 12.5px;
}

.note-user {
  font-weight: 600;
  color: var(--s-text);
}

.note-val {
  flex: 1 1 auto;
  color: var(--s-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 9999px;
  background: var(--s-panel);
  border: 1px solid var(--s-line);
  font-size: 12px;
  color: var(--s-text);
}

.chip-del {
  border: none;
  background: transparent;
  color: var(--s-subtle);
  cursor: pointer;
  padding: 0;
  font-size: 13px;
  line-height: 1;
}

.chip-del:hover {
  color: var(--s-danger);
}

.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 18px;
  border-top: 1px solid var(--s-line-soft);
  background: var(--s-panel-alt);
  font-size: 12px;
  color: var(--s-subtle);
  flex-shrink: 0;
}

.shortcut {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  padding: 1px 5px;
  border-radius: 5px;
  border: 1px solid var(--s-line);
  background: var(--s-panel);
  color: var(--s-muted);
}

/* 快捷屏蔽浮层 */
.qb-backdrop {
  position: fixed;
  inset: 0;
  background: var(--s-backdrop);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 90px;
  z-index: 2147483001;
}

.qb-dialog {
  width: 440px;
  max-width: calc(100vw - 24px);
  background: var(--s-panel);
  color: var(--s-text);
  border: 1px solid var(--s-line);
  border-radius: 14px;
  box-shadow: var(--s-shadow);
  padding: 16px 18px;
}

.qb-add-row {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.about-kv {
  display: flex;
  justify-content: space-between;
  font-size: 12.5px;
  padding: 5px 0;
  border-bottom: 1px dashed var(--s-line-soft);
}

.about-kv:last-child {
  border-bottom: none;
}

@media (max-width: 640px) {
  .dialog {
    height: calc(100vh - 20px);
    max-height: none;
    border-radius: 12px;
  }
}
`;
