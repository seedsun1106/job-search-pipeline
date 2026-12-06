# 项目文件管理与 Agent 读写边界（P-01）

## 文件树

```text
投递流水线-软件实体/
├─ README.md
├─ AGENTS.md
├─ .gitignore                  阻断真实数据、备份、凭据和构建产物入库
├─ .specify/
│  ├─ feature.json             当前功能唯一指针；目录固定为 specs/<currentFeature>
│  ├─ memory/
│  │  ├─ constitution.md       产品与技术不可破坏约束
│  │  └─ file-policy.md        本文件
│  └─ templates/               新功能的 spec/plan/tasks/checklist 模板
├─ docs/
│  └─ source-baseline.md       外部来源、版本与读取时点
└─ specs/001-delivery-pipeline/
   ├─ spec.md                  当前唯一功能需求源
   ├─ plan.md                  技术实施方案
   ├─ research.md              已决技术问题及理由
   ├─ data-model.md            实体、状态、ID、隐私和迁移
   ├─ tasks.md                 任务依赖、状态与真实验证
   ├─ quickstart.md            最小验收路径
   ├─ checklists/requirements.md
   └─ contracts/*.schema.json  机器可校验契约
```

未来代码目录预定为 `apps/web/`、`apps/extension/`、`packages/contracts/`、`packages/analysis/`、`tests/`；创建后必须补充到这里，不允许散落到业务需求工作区根目录。

## 权限矩阵

| 文件 / 目录 | Agent 默认权限 | 限制与升级条件 |
|---|---|---|
| `../22-原型PRD-投递流水线.md`、23、24 | 只读 | 外部原始输入；不得在本项目中静默改写 |
| `AGENTS.md`、constitution、file-policy | 只读 | 改治理规则需用户明确批准；AGENTS 只写导航 |
| `.specify/feature.json` | 受控更新 | 只存当前功能目录名；开始或切换功能时更新，不复制需求或进度 |
| `spec.md` | 读取；受控更新 | 澄清、补充验收可改；改变目标、范围或人工门控先批准 |
| `plan.md`、research、data-model | 读写 | 仅在 spec 范围内；重大架构变化先批准并记录 |
| `contracts/` | 读写 | 新增可选字段可向后兼容；删字段、改含义、收紧必填属破坏性变更，先批准 |
| `tasks.md` | 读写 | 状态和验证随代码同步；不得伪造测试证据 |
| `quickstart.md` | 读写 | 与当前实现同步 |
| `checklists/` | 受控更新 | 只检查需求质量；agent 不得自行把验收勾成已通过 |
| 未来应用、扩展、包和测试代码 | 读写 | 仅限任务范围；不得写入真实个人数据或凭据 |
| 真实备份、简历、消息、任务包输出 | 不提交仓库 | 使用本地忽略目录；公开反馈再次强脱敏 |

## 冲突处理

1. 当前用户明确要求优先于旧文件，但必须留下变更记录。
2. spec 与代码冲突：在收敛前以用户最新明确要求为行为目标；随后必须修改 spec 或代码使二者一致，不能默认代码永久优先。
3. plan 与 spec 冲突：先修 plan；若技术上确实无法实现，再向用户提出 spec 变更。
4. tasks 与代码冲突：以实际文件和测试结果重新核查任务状态，不以旧勾选为准。
5. 同一文件的多处描述必须一起更新；禁止只在附录写“以此为准”来掩盖正文矛盾。

## 统一工作流：spec → plan → tasks → analyze → implement → converge

1. **需求变化**：先确认是否属于当前 `feature.json` 指向的功能；确属需求变化时先更新 `spec.md`，必要时澄清歧义，不先改代码。
2. **方案变化**：需求稳定后更新 `plan.md`，同步受影响的 `research.md`、`data-model.md` 和 `contracts/`；破坏性契约按权限矩阵确认。
3. **实施任务**：从 `plan.md` 拆分或修订 `tasks.md`，标明依赖、验证方式和未决事项；不另建平行任务台账。
4. **实施前检查**：使用 `checklists/requirements.md` 检查规格质量，并人工检查 spec、plan、数据模型、契约和任务是否一致。不一致先修正文档，再进入实现；checklist 不代表开发进度。
5. **实现与回填**：按任务实施，同时更新受影响代码、测试、quickstart 和 tasks 状态；只有存在真实验证证据才能标“已完成”。
6. **收敛交付**：逐项对照 spec 验收，汇总通过、未通过、未验证和待拍板项，检查文件树与契约版本。新发现需要改变目标时回到第 1 步；仅技术调整回到第 2 步。
7. **功能切换**：新功能复制 `.specify/templates/` 到新的 `specs/00X-xxx/`，再更新 `feature.json`。旧功能目录保留，但仍被维护或实现继续引用时必须同步更新；长期历史交 Git，不复制 `spec-v2` 等平行目录。

“clarify / analyze / converge”在本项目是必须执行的检查动作，不额外生成平行文档；结果写入已有的 spec、plan、tasks 或 checklist。

## 状态词汇

- `未开始`：尚未实施。
- `进行中`：已有改动但未完成验收。
- `已完成`：实现存在且有对应验证证据。
- `未验证`：实现可能存在，但没有足够测试；不能算作已完成。
- `受阻`：存在明确外部依赖，写清等待什么。
