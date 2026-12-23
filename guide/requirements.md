# RetroSyn 前端需求文档（骨架阶段）

## 产品定位

- 一句话：移动优先的有机合成分析与实验记录应用。
- 目标用户：有机合成研究人员 / 工艺化学研究者。
- 核心价值：项目（目标产物）→ 路线 → 步骤 → 实验记录全链路，本地离线可用、AI 辅助分析。

## 页面规划（首期骨架）

| 页面 | 路由 | 说明 |
| --- | --- | --- |
| 项目列表 | `/projects` | 首页；项目卡片、筛选、新建项目 |
| 笔记 | `/notes` | 经验总结列表与编辑 |
| 工具 | `/tools` | 物质查询 / 结构式工具 / 投料计算器 |
| 我的 | `/me` | 账号、配额、设置入口 |

后续页面（详 docs/retrosyn/06-ui-pages-and-buttons.md）：项目详情、路线详情、步骤详情、实验详情、搜索、消息、设置、分享。

## 数据与接口

- 唯一后端：CoreFlow `/api/retrosyn/v1`（见 docs/retrosyn/08-backend-structure.md）。
- 本地存储：SQLite + FTS5 + Outbox（后续接入）。
- 认证：Web Cookie / Android OAuth2.1 PKCE 或 Device Flow。

## 权限

- `retrosyn:project:*` / `retrosyn:experiment:*` / `retrosyn:note:*` / `retrosyn:job:run` / `retrosyn:llm:use` 等，详见 docs/retrosyn/04-security-and-auth.md。

## 设计约束

- 手机优先 + 桌面大屏；feature-first；lucide 图标；D1–D7（LiquidGlass 壳层为指定例外）。
- 12 个 LLM 分析模块全部启用，在步骤详情各位置以按钮触发分析，不做勾选式统一面板。
- PDF 导出非首期。
- 拍照识别走 OCR。
