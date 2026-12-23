# Linux.do Max

一体化整合三个相似脚本，消除多悬浮窗冲突，视觉全面对标 **NodeSeek Max（`sb.sb` 极简双栏）**：

- **NodeSeek Max 风格**：淡方格画布底纹、56px 极简顶栏 + 横排版块导航、隐藏首页超大横幅并紧凑公告条、NodeSeek 单头像卡片行列表（纯 CSS Grid，零破坏 Ember DOM）、居中紧贴四卡右侧栏（`>=1080px` 列表页固定，窄屏/详情页收进抽屉）。
- **linux.do 小助手（增强版）**：个人账号卡片（等级 / Connect 升级进度与明细弹窗 / Credit 积分与 7 日统计 / CDK 分数 / 24h 点赞额度计数 / 排行榜排名）、快捷功能区、黑白灰护眼模式、平滑自动滚屏阅读。（不包含 Cloudflare 5 秒盾绕过或自动回复功能。）
- **LINUXDO ReadBoost v2.2**：帖子页一键启停已读加速、实时百分比进度、首次风险确认、完整延迟/批次参数配置、遇 429 自动中止、切页自动停止。
- **浏览与工具增强**：看过的帖子变灰（5000 条 FIFO）、已回复 `#N`、悬停帖子预览、超长回复折叠渐隐、楼层号复制链接、楼主徽章与原生跨页「只看楼主」、关键词/正则/用户屏蔽、本机用户备注、活跃度与 TL 标签、导出 Markdown。

## 安装

通过 Tampermonkey 直接安装（脚本会跟踪此 URL 自动更新）：

- 安装地址：https://raw.githubusercontent.com/HeLingQi/Tampermonkey/main/linuxdo-max/dist/linuxdo-max.user.js

`src/meta.js` 已包含 `@updateURL` / `@downloadURL` 指向该地址。

首次使用前，在 Chrome 篡改猴中停用旧版 `linux.do 小助手（增强版）` 和 `LINUXDO ReadBoost`（避免界面与请求重复），安装后打开 `https://linux.do/` 即可；顶栏右侧提供「抽屉 / 快捷屏蔽 / 设置」入口，快捷键 `Alt + ,` 打开设置，`Alt + B` 快捷屏蔽。

## 项目结构

```
src/
  index.js            入口：document-start 注入主题，onReady 后注册各模块生命周期
  meta.js             UserScript 元数据与 @updateURL / @downloadURL
  core/
    dom.js            图标、DOM 构造、时间格式化、剪切板与 toast
    lifecycle.js      路由监听、URL/页面类型识别与当前用户名解析
    request.js        请求节奏调度、429 冷却与 CF 挑战识别
    storage.js        配置读写、已读/最近访问、备注、回复与缓存
  features/           各功能模块（account-hub / read-boost / theme / topbar-nav / ...）
  styles/             主题令牌与组件样式（CSS 字符串）
  ui/                 设置弹窗、快捷键屏蔽与设置样式
scripts/build.mjs     用 Bun 打包 src/index.js 并拼接 UserScript 头
tests/                按模块拆分的 Bun 单元测试与产物校验
dist/                 构建产物：linuxdo-max.user.js、linuxdo-max.meta.js
```

## 开发与验证

```bash
bun run build   # 输出 dist/linuxdo-max.user.js 与 dist/linuxdo-max.meta.js
bun test        # 运行单元测试与产物校验
```

## 许可证

脚本自身元数据声明 `GPL-3.0-only`（见 `src/meta.js`）；仓库目录另含 `LICENSE`（MITNC-1.0）。
