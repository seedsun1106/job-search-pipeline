# 投递流水线 · 软件实体（迁移前快照）

> **开发根目录已迁至 `spec/`。本目录仅保留迁移前快照，不再作为现行规格或代码的维护位置。**

本目录是投递流水线的 **Spec Kit 结构项目管理基线**，不是软件实现。当前只有规格、架构、任务和契约，不包含可运行应用或扩展。

## 基线与生成方式

- 需求来源：`../22-原型PRD-投递流水线.md` **v12**（603 行，读取 revision `9f1fa534...`）。
- 辅助来源：`../23-原型v12-说明.md`、`../24-分层清单-原型与软件实体.md`。
- 技术决策来源：DSH 默认工作区 `投递流水线-产品方向与技术方案-交接包.md` v6.1。
- 本目录由 agent 按 Spec Kit 的目录与文档分层**手工生成**；本机未安装 `specify` CLI，未声称由 CLI 自动生成。
- 当前功能规格：`specs/001-delivery-pipeline/spec.md`。原始 PRD 是只读输入快照；此后的需求演进通过本规格升版，不并行维护两份“最新需求”。

## 给执行 agent 的阅读顺序

1. `AGENTS.md`：导航入口，不复制项目规则。
2. `.specify/memory/constitution.md`：全局唯一产品与技术原则。
3. `.specify/memory/file-policy.md`：文件职责、读写权限、状态与更新流程。
4. `.specify/feature.json`：通过 `currentFeature` 定位当前功能目录。
5. 当前功能的 `spec.md` → `plan.md` → `tasks.md` → 相关 `checklists/`。
6. 按任务需要读取 `research.md`、`data-model.md`、`contracts/`、`quickstart.md` 和代码测试。

后续新功能复用 `.specify/templates/`，在 `specs/` 下创建新的编号目录；切换功能时更新 `feature.json`，不另建“当前功能.md”。

## 当前状态

- [x] Spec Kit 项目文件结构
- [x] 需求规格、实施计划、任务拆解
- [x] JSON Schema 初稿
- [ ] 契约评审与样例数据
- [ ] 软件实体代码
- [ ] 真实采集、真实 agent 结果和端到端验证

原型中的演示数据、模拟发送和固定分析结果不得写成实体能力。
