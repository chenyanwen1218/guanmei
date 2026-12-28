# 观梅：独立视觉评审

评审日期：2026-12-28。角色：视觉评审。性质：独立、只读；最后集中复验约为北京时间 **18:22–18:58**。本报告不代替项目最终集成验收。

## 一、当前结论

**浅灰白、深墨文字、少量朱红的清雅工具方向成立，应继续保留，不需要换风格或增加装饰。**

在本轮独立视觉复测范围内，早期卦象错误、输入错误遮挡、首次提交吞点击、导航归顶、短屏当前字段与极矮首屏、长文删除对话框，以及新收尾的日期预览避让、手机标题与历史搜索无遮挡、768×280 焦点后缩放可见性，均已看到修复。当前优先收敛：

1. **历史点击“查看”后记录数据恢复，但结果标题仍在视口外。** 600ms 与后续等待后都没有可见标题，不能用 DOM 文本代替可见性。
2. **普通结果的视觉与读屏顺序已恢复一致，但解读入口重新变深。** 之前“首屏解读通过”的中间态结论必须撤回。
3. **手机学业阅读链已改善，但完整解读尚未全部容纳。** 摘要与附加卦辞括注均已精简，边界保持可见。
4. **日常类别自动出现学业背景时，375 主按钮仍在首屏之外。** 明确选择学业的分支已改善，两个分支应一致。
5. **导航时旧 toast 尚未清除。** 当前控件已不被遮挡，但保留旧页反馈仍是状态一致性问题。

本轮视觉复测中，上述早期 P0 已未再复现；**这不等于项目所有缺陷、构建、单测或可访问性均已通过。**

## 二、方法、版本与边界

- 读取产品约定、README、协作文档与界面源码；使用项目已有 Chrome／Playwright，在本角色独立的 `127.0.0.1:5182` 临时 Vite 上实际操作。
- 每个场景使用新的浏览器上下文，没有使用用户浏览器资料、5173 服务或用户数据。问题、200 字连续 W 文本与笔记都是 QA 隔离样例，不是真实成绩或现实预测。
- 覆盖 1440×1000、1280×900、1280×768、320×568、320×640、320×740、375×667、375×812、414×896、768×1024。
- 记录真实 mousedown、mouseup、click、submit 与 focus 事件，检查输入和错误中心实际命中，不仅看源码或元素是否存在。
- 当前稳定场景关闭了仅用于开发的 HMR WebSocket，避免并行编辑重置 QA 草稿；没有修改产品源码、安装依赖、提交或推送。
- 末次历史控件复验时的源码指纹包括：`styles.css=710610f3374a`、`App.tsx=181ffdecfd0c`；结果组件为 `ResultPanel.tsx=a341841d8fa9`，学业为 `exam-reading.ts=27cc205d876b`、`ExamReading.tsx=97652c0d99c3`、`exam-reading.css=30103f89563a`。源码仍可能继续被协调者修正，报告带时间点。
- 本机是 **Windows Chrome 的桌面／移动视口模拟**。键盘相关检查通过缩矮视口到 320×420、320／375／414／768×280 模拟键盘占位，不是实际 iOS／Android 系统键盘验证。没有宣称真机通过、全量构建通过或正式 WCAG 验收通过。

**截图注意：**早期超高元素截图可能将固定页头合成在长图中间，这类长图不能单独作为真实遮挡证据。当前问题均有正常视口截图与元素命中支持。`frozen-*`、`recheck-*`、`verified-*`、`closed-*` 属于不同阶段，不能混用为同一版本的通过结论。

## 三、已独立验证、应保留的改善

### 品牌、字体与颜色

- 浅底、深墨、朱红三个视觉角色明确，没有黑底金光、整页卷轴、人物山水或无意义仿古装饰。
- “观”字朱印已明确，当前 [favicon.svg](E:/code/gua/public/favicon.svg) 也使用“观”，品牌图标一致。没有继续重复“观”造成冗余可见名称的视觉负担。
- 宋体用于品牌和主标题，黑体用于操作与长文，符合传统文化工具的目的。不要为“清雅”进一步淡化正文。
- 在 Windows Chrome 实测，主标题字体包含 SimSun，正文包含 Microsoft YaHei，不应仅凭 CSS 字体名称宣称跨系统一致。
- 早期实测浅底上表单标签对比约 6.99:1、辅助提示约 5.40:1。当前仍使用清楚的深墨文字与克制的朱红，整体配色无需重做。
- 新版正文 14px、手机输入 16px 的层级与可读性更好。手机输入字号是避免 iOS 自动放大的合理设计，但本轮没有以真机证明。

### 卦象真实性

- 阴阳爻改为数据驱动的对称 SVG，断口真正空白；动爻有朱红、图标和“动”字，不只靠颜色。爻位更清楚。
- 以“水地比”抽查，本卦数据 `[0,0,0,0,1,0]`，第 6 爻单独动；实际六行的爻位、阴阳、动爻标记相符。卦名与线条相符。
- 初版“阴爻被父背景填成实线”的重大缺陷已由旧截图、旧 CSS 和像素取样独立确认，当前已看到修复。此项是图形真实性抽查，不是整套古法算法的验证。

### 输入与首次提交

| 场景 | 当前独立结果 |
| --- | --- |
| 320×640、320×740、375×667，日常时间法，填写问题→选择→时间→首次点击 | 每次都有真实 submit 与结果，按钮按下／松开仅 active 态 1px 差，位置稳定 |
| 320×568、375×812 的日常时间法 | 首次点击成功；320×568 新主按钮 `y=511.5–560` 可见、预览底 `495.6` 在其上方 |
| 320×740 正常动画偏好下的日常起卦 | 首次点击成功，没有依赖“减少动画”才可用 |
| 375×812、1280×900，201 字问题首次点击 | 原生 submit 正确，错误可见，活动元素为 question |
| 320×740、375×812、1280×900，空首数先聚焦再点起卦 | 原生 submit 正确，upper-number 与完整错误可见、实际命中正确 |

错误不再因失焦插入而使按钮在 mousedown／mouseup 之间移动。原“普通流首次错误下移约 53–97px、点击落到 FORM”的反例已经不再复现。

[201 字错误当前状态](E:/code/gua/artifacts/qa/visual-review/closed-static-long-question-1280x900.png)、[空首数错误当前状态](E:/code/gua/artifacts/qa/visual-review/closed-number-error-320x740.png)。

### 输入错误与模拟短屏

- 固定行动栏不再因输入焦点或错误插入改变几何；日期输入与错误在 320×740、375×667 均完整可见且命中自身。
- 将 320×640／320×740／375×667 的视口缩到 320×420，当前字段面板能保留标签与输入：标签约 `y=113–132.5`，日期输入约 `y=138.5–184.1`，中心实际命中。行动按钮回普通流，不盖住当前输入。
- 18:32 的新 280px 模拟键盘检查中，320／375／414 的 201 字错误均约 `y=201.6–222`、输入约 `y=133.2–191.2`，中心命中自身，标签与日期也可见。320×568 新首屏按钮完整可见，原生起卦成功。
- **768×1024→201 字首次提交→保持焦点缩至 768×280** 的原反例，18:43 在桌面与移动上下文均通过：输入 `y=117.5–175.5`，错误 `y=185.9–203.9`，中心分别命中 question／question-error；标签与按钮也可见。初始 768×280 的有效起卦真实生成结果。这是布局视口复验通过，不是实体键盘证明。
- 这些是**布局视口模拟结果**，不是实体键盘的系统行为通过。

[模拟短屏当前字段](E:/code/gua/artifacts/qa/visual-review/closed-keyboard-field-375.png)、[320×568 新首屏](E:/code/gua/artifacts/qa/visual-review/latest-320x568-first-screen.png)、[320×280 问题错误](E:/code/gua/artifacts/qa/visual-review/latest-keyboard-question-error-320x280.png)、[768×280 原反例当前通过](E:/code/gua/artifacts/qa/visual-review/closure-768-submit-resize-mobile.png)。

### 跳转、删除与反馈

- 320／375 的结果到达、古法约定目录的双重顶部补偿已消除。此前结果约 `y=252` 的旧到达位置已不再复现，目标位于页头下方安全间距内。
- 从长结果切到历史，当前 320×568、375×812、1440×1000 均 `scrollY=0`，活动元素为 `history-title`，标题分别约 `y=105／105／87`，归顶和焦点正确。
- 18:42 的收尾复验中，375×667／414×736 在日期聚焦时，日期、标签与农历预览均可见且中心命中；375 预览约 `y=527.8–562.3`，栏 `y=606.5`；414 预览约 `y=556.8–591.3`，栏 `y=675.5`。
- 200 个连续 W 的删除确认在 320×568 实际显示完整：对话框 `y=16–552`，描述 client/scroll 宽均 236，文本 Range 宽约 227.9，没有横向溢出；取消与删除按钮可见，Escape 可关闭。
- 桌面保存提示不盖结果标签；手机通知有实际预留空间。toast 存在时，结果 kicker `y=200.7` 中心命中 kicker，历史 h1 `y=162` 中心命中 H1。
- 18:50 原历史滚动路径已通过：320×568／375×667 在 toast 存在时，搜索与清空均 `y=170–214` 且中心命中；查看按钮约 `y=323／420` 实际可点。414×736 搜索／清空 `y=406–450`、查看 `y=692–736` 也可实际命中。
- 实际点击清空后搜索值为空且记录保留；重新搜索“这次”并点击查看，原“这次选择，我该先确认什么？”与雷地豫数据恢复到 DOM。**但结果标题实际仍在视口外，不能写成记录已可见打开**，见当前 P1。关闭 toast 后控件恢复普通文档流，历史控件不再被旧通知拦截。
- 历史查看按钮实宽实高 44，滚入视口后中心真实命中；搜索实际只显示一个 44px 的具名“清空搜索”控件，原生取消控件不再出现在画面中。不要仅凭伪元素 computed style 字符串误判存在两个可见清除钮。
- 新历史洞察样式在 375 回顶时清楚：三列实际计数、自然说明、搜索框在首屏内，不再让无样式列表占满首屏。

[当前长文删除确认](E:/code/gua/artifacts/qa/visual-review/closed-long-delete-320x568.png)、[当前历史标题与提示无遮挡](E:/code/gua/artifacts/qa/visual-review/closure-history-heading-375x667.png)、[历史清空控件](E:/code/gua/artifacts/qa/visual-review/closure-history-clear-375x667.png)、[历史查看实际命中](E:/code/gua/artifacts/qa/visual-review/closure-history-view-hit-375x667.png)。

### 学业依据与键盘

- 真实 App 的“考试学业”区已经接入，依据、建议、约定与来源使用原生 details 默认关闭，完整内容保留。
- “体用、月令与互变依据 9 项”及“学习与反思建议”的 summary 高度至少约 44px，Enter 可开关，焦点仍在 summary。
- 修正 QA 定位器、先等待焦点滚动完成后，320／375／1440 的展开与关闭均保持 summary 的 y 坐标不变，焦点不跳。没有把“聚焦一个屏外 summary 时自然滚入视口”误判为展开跳动。
- 学业来源边界、实际成绩不判断与传统象意说明默认可读。但手机首屏阅读链仍过长，见下文。

## 四、当前待处理的视觉问题

优先级：**P1** 为明显影响必要阅读、操作或定位的问题；**P2** 为精修。本轮未见再复现的旧 P0 不重复列为当前失败。

### 已见修复：手机提示遮挡与 768×280 焦点后缩放

18:42–18:43 的收尾复验中，手机 toast 存在时 kicker／历史 h1 均实际命中自身；768 原“填 201 字→首次 submit→保持焦点缩至 280”路径在桌面与移动上下文均输入、错误、标签可见，初始 280 有效起卦也成功。旧图仅用于追溯，不再列为当前失败。导航时旧 toast 是否清除仍是状态一致性问题，见下文。

[手机提示无遮挡当前证据](E:/code/gua/artifacts/qa/visual-review/closure-history-heading-375x667.png)、[768 原路径当前证据](E:/code/gua/artifacts/qa/visual-review/closure-768-submit-resize-mobile.png)。

### 已见修复：旧 toast 的历史搜索／清空遮挡

18:50 按生成结果→切历史→搜索→滚动查看原路径独立复验：320×568／375×667 在 toast 存在时，搜索与清空均为 `y=170–214`、中心命中自身；查看按钮也可实际点击。414×736 搜索／清空 `y=406–450`、查看 `y=692–736` 均可命中。真实点击清空后值为空且记录保留，重新搜索后原问题／雷地豫数据恢复到 DOM。关闭 toast 后控件回普通文档流。

**结论：**历史控件被 toast 拦截的 P1 已见修复，旧遮挡图只作历史证据。**这不包含点击查看后的结果可见性**：18:53 已另验标题在屏外，见下一项。导航时旧 toast 是否清除仍是状态一致性问题。

**证据：**[320 历史控件当前状态](E:/code/gua/artifacts/qa/visual-review/history-sticky-toast-recheck-320x568.png)、[375 历史控件当前状态](E:/code/gua/artifacts/qa/visual-review/history-sticky-toast-recheck-375x667.png)。

### P1：历史查看恢复数据，但结果标题仍在屏外

18:53 在 320×568／375×667／414×736 点击历史“查看”后，等待 600ms，再额外等待 1200ms。三个场景均 `scrollY=0`、活动元素为 `result-panel`，问题文本与雷地豫 DOM 恢复正确，但标题不可见、中心无法命中：

- 320×568：panel `y=910.6`，标题 `y=979.6–1009.3`。
- 375×667：panel `y=1008.3`，标题 `y=1077.3–1107.0`。
- 414×736：panel `y=987.9`，标题 `y=1056.9–1086.6`。

**代价：**用户点击查看后仍看到起卦页顶部，而不是刚打开的卦记。焦点在结果区不等于结果区在可见位置，DOM 有文字也不等于已向用户展示。

**建议：**指挥官修复历史打开记录后的视图切换与结果定位时序，确保标题实际位于页头下方可见区。复验必须等待真实渲染，并检查标题 rect 与中心命中，不能只核对 title 文本或卦名。

**证据：**[320 重开后可见性](E:/code/gua/artifacts/qa/visual-review/reopened-record-visibility-320x568.png)、[375 重开后可见性](E:/code/gua/artifacts/qa/visual-review/reopened-record-visibility-375x667.png)、[414 重开后可见性](E:/code/gua/artifacts/qa/visual-review/reopened-record-visibility-414x736.png)。

### P1：手机学业摘要已缩短，完整阅读链仍未全部进入首屏

依据与建议默认折叠、精简 summary、移除动爻后重复本卦白话卦辞括注都已生效。18:47 当前真实 App 样本固定公历 `2025-06-20T06:00`，记录为“雷地豫、九四动”；本报告只使用本次实际阅读位置，不沿用其他样本的卦理预期。

| 视口 | 当前首屏阅读链位置 |
| --- | --- |
| 320×740 | summary `276.9–436.4`，高约 159.6；动爻标题 `559.6`；解读约 `785.5`，仍在 740 高视口外 |
| 375×812 | summary `250.8–383.8`，高约 133；动爻标题 `509.0`；解读约 `734.9–1024.9`，标题入屏但完整内容未全部容纳 |
| 1440×1000 | 断语、动爻白话与解读可同屏，层级成立 |

**结论：**summary 过长和附加括注冗余均已明显改善，不能继续写成原样未修；手机完整阅读链则是部分解决。320 当前组件高约 4584，375 约 3830。完整本卦卦辞仍可在“查看本卦卦辞”原生 details 与通用“卦辞爻辞”标签核对，不是删除经文。

**建议：**保留当前精简、原生折叠与可读字号，不再机械缩字或删除必要边界。代问区分、本版取象口径与实际成绩边界仍须可见，“先难后助”等概括紧邻适用条件与非原文直译说明。

**证据：**[320 当前学业阅读链](E:/code/gua/artifacts/qa/visual-review/after-order-withdrawal-academic-320x740.png)、[375 当前学业阅读链](E:/code/gua/artifacts/qa/visual-review/after-order-withdrawal-academic-375x812.png)。

### P1：普通结果语义顺序已恢复一致，但解读入口重新变深

**版本说明：**18:42 的“先解读后体用、解读标题 y624 在首屏”是已撤回的 CSS order 中间态。主设计在 #447 撤回视觉重排后，本报告于 18:47 独立复验，当前不能再引用 y624 作为首屏通过结论。

当前使用明确样本：问题“这次选择，我该先确认什么？”，类别日常，两数起卦，4 与 8，时间 `2025-06-20T06:00`，实际记录雷地豫九四。

- 375×667：体与用 `y=567.7–935.8`，标签 `y=953.8`，解读标题 `y=1010.8`，已重新在首屏之外。
- 1440×1000：体与用 `y=631.3–914.1`，标签 `y=932.1`，解读标题 `y=993.1`。
- 当前 bodyUse、tabs、正文的 computed order 都为 `0`；DOM、视觉与 ariaSnapshot 一致为“卦象 → 体与用 → 标签 → 解读”。先前语义不一致已通过撤回消除。

**代价：**阅读优先级重新变深，但现在没有靠视觉重排掩盖语义顺序问题。若要兼顾“解读先出现”和“视觉／读屏一致”，需要真实内容结构调整。

**建议：**由指挥官在 ResultPanel 把 body-use-section 的真实 DOM 整块移到解读正文之后，同时保留安全提示与暂停卦象的优先级。CSS 不再冒充 DOM 顺序；不要恢复已撤回的首屏通过结论。

**证据：**[当前撤回后普通结果，375×667](E:/code/gua/artifacts/qa/visual-review/after-order-withdrawal-result-375x667.png)。[先前 y624 中间态](E:/code/gua/artifacts/qa/visual-review/closure-result-reading-375x667.png) 仅作历史证据。

### P1：自动学业背景分支没有获得同样的首屏预算

375×812 当前复测：

- **明确选择学业**：按钮 `y=753.3–801.8`，完整在首屏。
- **保持日常类别，输入“替外甥女问中考成绩……”自动出现对象与阶段**：按钮 `y=802.5–851.0`，仍在屏外。

**建议：**让自动识别背景与明确学业分支使用一致的紧凑布局，或把背景补充做成明确可展开的可选输入，同时保留已识别值、可修改能力、时间与古法边界。极矮视口可牺牲按钮首屏，但不能牺牲必要输入；这里是 812 高，不是极矮视口。

**证据：**[明确学业首屏](E:/code/gua/artifacts/qa/visual-review/closed-academic-cta-explicit-375x812.png)、[自动学业背景首屏](E:/code/gua/artifacts/qa/visual-review/closed-academic-cta-auto-daily-375x812.png)。

### P2：导航时保留旧 toast 的状态一致性

当前标题、结果 kicker 与历史搜索／清空控件均有实际避让，不再把 toast 写成遮挡失败。但切到历史后，上一页“卦象已生成，卦记已保存到本地”等反馈仍可保留。

**建议：**在明确 navigate／外部 hash 视图切换时清除旧 toast，不要在刚起卦 notify 时清除。当前是反馈与页面状态的一致性收尾，不是控件不可点。

### P2：小幅一致性与语义精修

- 早期输入边框对比约 2.78:1，可略微加深达到非文本边界常用的 3:1；当前无需换整体配色。
- 桌面“本卦 → 互卦 → 变卦”的连续箭头可能被读成时间顺序。更清楚的表达是本卦为主，互卦与变卦分别标明与本卦的关系及取法。
- 窄屏“上／五／四／三／二／初”可配可见“爻位”提示，不能只靠鼠标 title 解释。当前动爻文字、12px 爻位与真实线条应保留。

这些属于精修，不应挤占上述必要阅读与操作问题的修复优先级。

## 五、保留与不做

- 保留浅灰白、深墨、少量朱红，桌面左起卦右结果、手机上下排列。
- 不改为黑底金光、神秘占卜首页或整页古卷轴，不加人物山水、神像、梅花照片、花瓣或无意义动效。
- 不进一步淡化正文与辅助文字。清雅不能以低可读性为代价。
- 不删时间、日界、体用、古法／本版约定与实际成绩边界来换表面简洁。
- 不靠缩小字号、只改 CSS 视觉顺序、假收起或组件 fixture 冒充实际阅读改进。
- 不把角色人数、Chrome 视口模拟或本地算法一致称为真机、整体质量或现实预测准确已验证。

## 六、证据索引

| 证据 | 用途 |
| --- | --- |
| [初版桌面空状态](E:/code/gua/artifacts/qa/visual-review/desktop-empty-1440x1000.png) | 初始品牌、表单与空结果基线 |
| [初版阴爻填实](E:/code/gua/artifacts/qa/visual-review/desktop-result-panel.png) | 已定位且已修复的图形真实性问题 |
| [当前首次长文错误](E:/code/gua/artifacts/qa/visual-review/closed-static-long-question-1280x900.png) | 原生点击与错误焦点通过 |
| [当前空数错误](E:/code/gua/artifacts/qa/visual-review/closed-number-error-320x740.png) | 首次提交与输入、错误可见通过 |
| [当前短屏输入](E:/code/gua/artifacts/qa/visual-review/closed-keyboard-field-375.png) | 视口模拟当前字段面板通过 |
| [当前长文删除](E:/code/gua/artifacts/qa/visual-review/closed-long-delete-320x568.png) | 自然换行、完整确认与操作可见 |
| [18:28 导航与手机提示旧版](E:/code/gua/artifacts/qa/visual-review/closed-nav-history-375x812.png) | 曾覆盖标题，现已修复，仅作历史证据 |
| [早期学业阅读链，320](E:/code/gua/artifacts/qa/visual-review/verified-academic-chain-320x740.png) | 旧长摘要基线，后续已精简 |
| [早期学业阅读链，375](E:/code/gua/artifacts/qa/visual-review/verified-academic-chain-375x812.png) | 旧阅读链基线，后续已改善但未全部容纳 |
| [历史洞察新版](E:/code/gua/artifacts/qa/visual-review/verified-history-insights-top-375x812.png) | 三列计数与搜索首屏清楚 |
| [古法目录复验，375](E:/code/gua/artifacts/qa/visual-review/recheck-guide-conventions-375x812.png) | 早期双重补偿问题已修复；18:14 证据 |
| [学业组件独立样例](E:/code/gua/artifacts/qa/visual-review/exam-component-fixture-full-320.png) | 早期独立排版检查，不冒充当前 App 集成证据 |
| [320×568 新首屏](E:/code/gua/artifacts/qa/visual-review/latest-320x568-first-screen.png) | 主按钮可见，原生首次起卦成功 |
| [320×280 问题错误](E:/code/gua/artifacts/qa/visual-review/latest-keyboard-question-error-320x280.png) | 当前字段与错误在可用区 |
| [18:32 768 原反例旧版](E:/code/gua/artifacts/qa/visual-review/latest-keyboard-question-error-768x280.png) | 曾出屏，现已修复，仅作历史证据 |
| [320 精简学业摘要](E:/code/gua/artifacts/qa/visual-review/latest-compact-academic-320x740.png) | 摘要已缩短，动爻可见，解读仍在下方 |
| [375 精简学业摘要](E:/code/gua/artifacts/qa/visual-review/latest-compact-academic-375x812.png) | 摘要已缩短，解读仅刚进入屏底 |
| [日期与预览，375×667](E:/code/gua/artifacts/qa/visual-review/closure-date-preview-375x667.png) | 输入、标签、预览均避开固定栏 |
| [普通结果，375×667 已撤回中间态](E:/code/gua/artifacts/qa/visual-review/closure-result-reading-375x667.png) | 旧 CSS order 首屏状态，不是当前结论 |
| [历史标题无遮挡，375×667](E:/code/gua/artifacts/qa/visual-review/closure-history-heading-375x667.png) | toast 存在时 h1 仍实际命中自身 |
| [768 原路径当前通过](E:/code/gua/artifacts/qa/visual-review/closure-768-submit-resize-mobile.png) | 焦点保留缩放后输入、错误与标签可见 |
| [历史清空，375×667](E:/code/gua/artifacts/qa/visual-review/closure-history-clear-375x667.png) | 单个具名 44px 清空控件 |
| [撤回后普通结果，375×667](E:/code/gua/artifacts/qa/visual-review/after-order-withdrawal-result-375x667.png) | 当前语义顺序一致，但解读入口重新变深 |
| [历史滚动后旧提示，375×667](E:/code/gua/artifacts/qa/visual-review/after-order-withdrawal-history-scroll-toast-375x667.png) | 旧遮挡反例，现已修复，仅作历史证据 |
| [当前学业阅读链，320](E:/code/gua/artifacts/qa/visual-review/after-order-withdrawal-academic-320x740.png) | 重复括注已移除，解读仍在首屏外 |
| [当前学业阅读链，375](E:/code/gua/artifacts/qa/visual-review/after-order-withdrawal-academic-375x812.png) | 标题入屏，完整解读仍未全部容纳 |
| [历史控件避开旧提示，320×568](E:/code/gua/artifacts/qa/visual-review/history-sticky-toast-recheck-320x568.png) | 搜索、清空、查看原路径实际可点 |
| [历史控件避开旧提示，375×667](E:/code/gua/artifacts/qa/visual-review/history-sticky-toast-recheck-375x667.png) | 滚动后控件在 toast 下方 |
| [历史重开后结果可见性，320](E:/code/gua/artifacts/qa/visual-review/reopened-record-visibility-320x568.png) | 数据恢复但标题在屏外，未通过 |
| [历史重开后结果可见性，375](E:/code/gua/artifacts/qa/visual-review/reopened-record-visibility-375x667.png) | 数据恢复但标题在屏外，未通过 |
| [历史重开后结果可见性，414](E:/code/gua/artifacts/qa/visual-review/reopened-record-visibility-414x736.png) | 数据恢复但标题在屏外，未通过 |

目录保留了更多过程图，但优先使用上表证据。旧 P0 图与当前通过图不可混用。

## 七、收敛验收顺序

1. **保留已修输入能力：**默认、固定栏、普通流、首次错误和真实点击不得回流到吞点击状态。
2. **保留可见性成果：**日期与预览避开行动栏、toast 不盖标题、768 焦点后缩放可见，均不得回流；真实键盘仍需补充验证。
3. **历史打开记录必须实际可见：**查看后等待真实渲染，标题位于页头下方且中心可命中；不能以 DOM 文本或焦点代替。
4. **兼顾阅读优先与语义一致：**当前语义顺序已通过撤回 CSS order 恢复一致，解读入口重新变深；需要真实 DOM 结构调整，不沿用中间态首屏通过。
5. **继续收敛学业阅读：**保留已移除重复括注的结果、边界、动爻原句／白话与解读，真实测量而非机械缩字。
6. **覆盖自动背景分支：**明确学业与自动识别背景的一致首屏预算。
7. **最后微调一致性：**导航时清旧 toast，保留已验证的控件避让，再处理边界对比、卦图关系与爻位提示等精修。

真实 Android Chrome、iOS Safari 的键盘、安全区、滚动和字体，以及完整构建、单测、正式可访问性检查仍由最终验收补充。

**当前判断：现有方向值得保留，提交与错误交互、日期预览避让、手机标题与历史控件无遮挡、768 原焦点后缩放反例均已看到修复。历史查看虽恢复数据，但结果标题仍在屏外，必须修复真实定位；普通结果的语义顺序已恢复一致，解读入口重新变深，先前首屏通过已撤回。还需收尾学业阅读链与自动背景首屏，不需要一次视觉大改。**
