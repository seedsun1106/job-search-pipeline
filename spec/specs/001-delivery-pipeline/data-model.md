# Data Model

## 通用规则

- 应用内部实体使用本地随机 UUID；禁止用数组下标或可变标题作引用。
- 原始 `source_job_id` / 平台消息 ID 只在采集导入边界用于去重；业务导出、公开反馈和证据链不携带原始 ID。
- 若需跨导入匹配，使用约定哈希并承认字典反推风险；无原始 ID 时优先保存证据原文 + 内容哈希。无 ID 且无原文时拒绝建立可追溯证据。
- 所有边界对象带 `schema_version`；任务另有 `prompt_version`，适配器另有 `adapter_version`。
- 哈希输入使用规范化 JSON：UTF-8、键排序、统一换行；文本匹配使用 NFKC、大小写和全半角规范化，规则随版本固定。

## 核心实体

### Job / JobRevision

`job_id` 本地 UUID；保存公司、岗位、JD、来源、采集时间、双轴判定、意愿状态、当前 rev。`source_url` 属敏感来源信息，公开反馈默认移除。JobRevision 保存同岗快照，不覆盖历史。

### Requirement / Want / Override / FactLog

要求点保留 JD 段、类型、模型命中、证据；Want 分底线/加分，`-1` 为 JD 未写。Override 引用本地 job/requirement/want ID，保存 from/to/by/at；人工优先，可撤销。FactLog 只追加，记录所有人工事实修改。

### Batch / Script / GateResult / Send

Batch 使用 PRD 状态机；Script 关联 job 和批次，保存原文、编辑文本、prompt_version；GateResult 保存 8 闸门逐项结果；Send 以本地 job_id 唯一防重复计数，发送状态不等于节点推断结果。

### Conversation / Message

本地 conversation_id、message_id、job_id；保存方向、时间、文本、采集版本。重复导入按边界规则去重。未关联岗位的消息进待处理队列，不参与推断。

### NodeInference（只追加）

```json
{
  "inference_id": "本地 UUID",
  "job_id": "本地岗位 UUID",
  "conversation_id": "本地会话 UUID",
  "input_message_ids": ["有序本地消息 UUID"],
  "message_content_set_hash": "只哈希有序规范化消息内容",
  "rule_version": "实现自动写入",
  "config_snapshot": {},
  "config_hash": "只哈希规范化 config_snapshot",
  "node_id": "PRD 固定枚举",
  "matched_rules": ["命中规则、阈值、优先级"],
  "inferred_at": "时间戳"
}
```

- 输入按 job_id 聚合已采集且已关联岗位、推断时刻前已导入的消息；待处理队列不参与。
- 重放读 input_message_ids；哈希只做完整性和重算优化。
- 幂等键：`(job_id, message_content_set_hash, rule_version, config_hash)`。
- rule_version 由代码自动读取，与 git tag / implementation 记录绑定；逻辑或规范化变化必须升版。
- 人工改判引用 inference_id，另存并追加 fact_log；有效节点为“最新人工改判 > 最新机器推断”。
- 重算新增记录，旧结论被替代时标 superseded，不删除历史。

### CapabilityStandard / ProjectEvidence / CalibrationLog

市场标准（岗位族×能力×档位）、我的项目证据、HR 校准三池分开。档位 0～4；模型候选必须逐条人工确认；校准只追加 std_log，不覆盖市场原值。

### AgentTask / ValidationReport / EvaluationRun

任务记录 task_id、类型、输入范围、schema_version、prompt_version、输出和导入结果。错误报告保存字段路径和修复提示。评测运行记录输入集版本、prompt 版本、新旧输出 diff 和一致/变好/变差计数。

## 全量备份

`backup_schema_version`、exported_at、app_version 及以下 stores：jobs、revisions、requirements、wants、overrides、fact_logs、batches、scripts、gate_results、sends、conversations、messages、node_inferences、capability_standards、project_evidence、calibration_logs、agent_tasks、evaluation_runs、settings、quota_ledger。

备份不包含 API key；公开反馈不是全量备份。迁移按版本逐级执行，先备份、失败保留原数据；恢复后必须检查所有 inference/override 引用。

## 状态与有效值

- 批次：screening → confirming → reviewing → sending → observing → reviewed。
- 审核队列：`confirmed=true && verdict!=不投 && !sent`。
- 意愿：1 满足 / 0 未满足 / -1 JD 未写，-1 不进分母。
- 节点：存 PRD 定义的 node_id，不存可变显示名。
- 任务：未开始/进行中/已完成/未验证/受阻，完成必须有验证证据。
