# Agent 阅读入口

本文件只负责导航；项目规则以 `.specify/memory/constitution.md` 和 `.specify/memory/file-policy.md` 为唯一来源，不在此复制。

开始工作前：
1. 读取 `.specify/memory/constitution.md`。
2. 读取 `.specify/memory/file-policy.md`。
3. 读取 `.specify/feature.json`，将 `currentFeature` 拼到 `specs/` 下定位当前功能。
4. 依次读取当前功能的 `spec.md`、`plan.md`、`tasks.md` 和相关 `checklists/`。
5. 只按任务需要读取 `research.md`、`data-model.md`、`contracts/`、`quickstart.md` 及相关代码和测试。

新功能使用 `.specify/templates/` 创建独立的 `specs/00X-xxx/`；切换当前功能时更新 `feature.json`。需求变化与交付检查遵循 `file-policy.md` 的统一工作流。
