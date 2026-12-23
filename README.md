# Tampermonkey

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)

个人 Tampermonkey 用户脚本合集，每个脚本一个子目录，独立维护文档与更新日志。

## 脚本列表

| 脚本 | 版本 | 平台 | 说明 |
|---|---|---|---|
| [微博关注列表定律 Pro](weibo-follow-law/) | `v0.5.8` | 微博 Web | 后台静默扫描关注列表，按关注/粉丝比例与种子库 Risk Score 自动拉黑，支持黑白名单与一键拉黑按钮 |
| [Linux.do Max](linuxdo-max/) | `v2.2.2` | Linux.do | 整合 NodeSeek 极简双栏主题、账号卡片、ReadBoost 已读加速、帖子过滤与 Markdown 导出等增强 |

## 安装

在 Tampermonkey 中打开对应脚本的 Raw 地址即可安装，脚本内置 `@updateURL` / `@downloadURL` 自动跟踪 `main` 分支更新：

- 微博关注列表定律 Pro：<https://raw.githubusercontent.com/HeLingQi/Tampermonkey/main/weibo-follow-law/weibo_follow_law_pro.user.js>
- Linux.do Max：<https://raw.githubusercontent.com/HeLingQi/Tampermonkey/main/linuxdo-max/dist/linuxdo-max.user.js>

各脚本的使用说明、配置项与判定逻辑见子目录 README。

## 目录结构

```text
.
├── LICENSE                       仓库级许可证（MITNC-1.0）
├── README.md                     仓库索引（本文件）
├── weibo-follow-law/
│   ├── README.md                 使用说明、判定逻辑与配置
│   ├── CHANGELOG.md              更新日志
│   └── weibo_follow_law_pro.user.js
└── linuxdo-max/
    ├── README.md                 功能、安装与项目结构
    ├── CHANGELOG.md              更新日志
    ├── LICENSE                   子项目许可证（MITNC-1.0）
    ├── package.json              Bun 构建/测试脚本
    ├── src/                      源码（core / features / styles / ui）
    ├── scripts/build.mjs         构建脚本
    ├── tests/                    单元测试
    └── dist/                     linuxdo-max.user.js、linuxdo-max.meta.js
```

## 目录约定

- 每个脚本一个 `kebab-case` 子目录，目录内自带 `README.md` 与 `CHANGELOG.md`。
- 构建产物与源码同目录维护（如 `linuxdo-max/dist/`），可直接由 Raw 地址安装并自动更新。
- 脚本文件与子目录文档统一使用根目录 `LICENSE`，除非子目录另有许可证。
