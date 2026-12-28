# 观梅：20 人并行优化与验收

用户明确请求 20 人协作，缩短当前优化与设计任务的耗时。所有工作以现有观梅项目为统一目标，不另起项目，不发布外部服务。

## 共同边界

- 保持中文、本地运行、浅灰白与深墨文字、朱红强调的清雅工具界面。
- 不编造成绩、录取保证、准确率或现实预测的确定性。
- 古籍原文与本版扩展约定明确区分；代问他人及考试取象不能冒充统一定法。
- 不修改他人文件，不擅自安装依赖、提交、推送或覆盖用户数据。
- 主协调者负责 App、共享类型、依赖和最终集成。
- 所有角色通过共享板报告完成与问题；遇到依赖，先完成独立部分，并将接口建议交给协调者。

## 文件所有权与分工

| 角色 | 主要产物 |
| --- | --- |
| 古法原文 | docs/quality/gufa-source-audit.md |
| 历法验证 | tests/calendar-boundaries.test.ts |
| 卦理验证 | tests/hexagram-rules.test.ts |
| 学业古法 | docs/quality/academic-classical-rules.md |
| 视觉主设计 | src/styles.css |
| 移动体验 | docs/quality/mobile-ux-audit.md，artifacts/qa/mobile/ |
| 无障碍 | e2e/accessibility.spec.ts |
| 文案流程 | src/lib/copy.ts |
| 视觉评审 | docs/quality/visual-review.md，artifacts/qa/visual-review/ |
| 学业引擎 | src/lib/exam-reading.ts，tests/exam-reading.test.ts |
| 卦象组件 | src/components/Hexagram.tsx，src/components/hexagram.css |
| 学业界面 | src/components/ExamReading.tsx，src/components/exam-reading.css |
| 卦记洞察 | src/lib/insights.ts，tests/insights.test.ts |
| 存储安全 | tests/storage-safety.test.ts |
| 性能优化 | docs/quality/performance-audit.md |
| 边界测试 | e2e/edge-cases.spec.ts |
| 浏览器验收 | docs/quality/browser-visual-qa.md，artifacts/qa/browser/ |
| 隐私安全 | docs/quality/privacy-security-audit.md，tests/privacy-validation.test.ts |
| 记录兼容 | src/lib/record-compat.ts，tests/record-compat.test.ts |
| 集成验收官 | docs/quality/integration-acceptance-plan.md，scripts/acceptance-audit.ts |

共享学业解读接口位于 `src/lib/exam-reading-types.ts`，实现与界面可以基于同一契约并行开发。

## 集成与验收

1. 独立工作并行执行，研究报告和实现返回共享板。
2. 协调者集中接入 App、共享类型和依赖，不并行抢占这些文件。
3. 统一运行单元、类型、构建、端到端、可访问性与真实浏览器检查。
4. 报告实际完成的项目、测试结果及剩余限制，不以角色人数代替验证。
