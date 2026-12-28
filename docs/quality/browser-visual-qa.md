# 观梅：浏览器与视觉独立验收

日期：2026-12-28  
执行角色：浏览器验收  
项目：`E:/code/gua`  
结论：**10:49 快照中，历史滚动后的 toast 搜索遮挡已修复，实际清空与再搜索可用；但点击“查看”打开原记录后，三个手机尺寸的结果仍留在视口外，不能写整条路径全部通过。雷地豫“解读提前、体用后置”只是历史中间态，第8、9节区分各版本证据。**

本报告仅新增指定 QA 文档及 `artifacts/qa/browser/`，未修改应用源码、安装依赖、提交或推送。所有写入、复盘、收藏和清空测试均发生在新建的独立浏览器上下文中，未打开或覆盖用户的真实浏览器数据。

## 1. 实际所见版本与方法

- 使用已安装的真实 Google Chrome **159.0.8154.113**，Playwright **1.66.1**，Node **24.13.0**。
- 新建隔离 context，无 `storageState`、无既有登录或用户资料。初始 `localStorage` 键为空。
- 桌面：1440×1000、1280×900；手机模拟：320×800、375×812，`isMobile=true`、`hasTouch=true`。另以 320×800、DPR 2 复核卦象细线。
- 自起本机临时 Vite，最终使用 **127.0.0.1:6185**。5183 开始已被其他进程占用，未停止或接管它；没有启动、重启或操作用户的 5173 服务。
- 因其他角色并行修改，最终主要验收使用 **10:12:09Z 冻结的源码副本**，位于 `artifacts/qa/browser/source-snapshot-20261228T101209707Z/`。不是声称验收了后续所有修改。
- `E:/code/gua` 不是 Git 仓库，无法提供 commit SHA。以源码文件 SHA-256 和实际加载模块指纹标识版本。主流程运行期间冻结副本无文件变动。

最终主流程时间：**2026-12-28 10:12:32Z—10:12:57Z**。

关键文件指纹：

| 文件 | SHA-256 前 12 位 |
| --- | --- |
| `src/App.tsx` | `0651999d628f` |
| `src/components/CastingForm.tsx` | `ac117bbfba54` |
| `src/components/ResultPanel.tsx` | `4757e0f6c60a` |
| `src/components/HistoryView.tsx` | `82629c5a77c1` |
| `src/components/Hexagram.tsx` | `cef46dfa1e74` |
| `src/styles.css` | `7313e7be4a4e` |

完整指纹、实际加载的 50 个模块、操作事件、布局尺寸及 console 记录见 [主流程原始证据](E:/code/gua/artifacts/qa/browser/snapshot-1012-browser-evidence.json)。长文与导航压力证据见 [压力检查原始证据](E:/code/gua/artifacts/qa/browser/stress-complete-1012-evidence.json)。

## 2. 实际用户旅程结果

| 旅程 | 桌面 | 320px | 375px | 实际观察 |
| --- | --- | --- | --- | --- |
| 首页、空结果、空历史 | 可见、非空白 | 可见、非空白 | 可见、非空白 | 保持浅灰白、深墨、朱红及左起卦右空结果方向 |
| 日常时间起卦 | 可执行 | 可执行 | 可执行 | 固定测试时间 2025-01-16 16:00；泽火革、天风姤、泽山咸，初爻动，兑体离用 |
| 演算过程 | 可执行 | 可执行 | 可执行 | 年月日时取数、算式、六爻变化表、采用规则可读；方向键可切标签 |
| 卦辞爻辞 | 可执行 | 可执行 | 可执行 | 明确标为离线白话，并注明不是逐字古文 |
| 复盘、收藏、检索、恢复 | 通过 | 通过 | 通过 | 笔记与“有帮助”保存，收藏后可筛选；重新从历史打开能恢复笔记 |
| 学业代问中考成绩 | 有实际结果 | 有实际结果 | 有实际结果 | 对象为家人或亲友、阶段为中考；水山蹇、火水未济、地山谦，五爻动 |
| 古法说明与来源 | 可到达 | 可到达 | 可到达 | 约定、算例、准确性与边界、本地隐私均可到达；跳至章节会聚焦章节 |
| 历史导出与损坏导入保护 | 通过 | 通过 | 通过 | 导出 JSON 含本上下文的 2 条合成卦记；非法 JSON 被拒绝，原有 2 条保留 |
| 刷新恢复 | 通过 | 通过 | 通过 | 问题、历史、草稿与已保存复盘恢复 |
| 重新起卦转普通日常问题 | 通过 | 通过 | 通过 | 后版已清除旧代问/考试背景，不再将普通日常问题标为“家人或亲友·中考” |

主流程每个视口为 **10 项通过、1 项失败**；失败项均是下述“首次点击起卦没有真正提交”，不是把失败忽略后宣称全通过。

### 学业结果的真实内容及边界

实际输入问题为“替外甥女问中考成绩，应该怎样看这次考试？”。使用两数 6、7，测试时间 2025-04-13 06:00，得到：

- 上卦：`6 ÷ 8 = 0 余 6 → 坎（6）`
- 下卦：`7 ÷ 8 = 0 余 7 → 艮（7）`
- 动爻：`6 + 7 + 4 = 17`，`17 ÷ 6 = 2 余 5 → 第 5 爻（5）`
- 本卦水山蹇、互卦火水未济、变卦地山谦；艮土为体、坎水为用，实际界面显示“体克用 · 保留主动空间”。
- 实际白话动爻辞为九五“面临巨大的艰难，志同道合的朋友前来相助”。
- 反思建议包含“核对正式通知或成绩查询渠道，不把卦象当作结果”和“与孩子确认真正需要的帮助”。

所见结果没有给出具体分数、录取保证、准确率或伪精确概率。表单明确说明对象/阶段“不是古籍统一的代问公式，也不预测实际分数”。

**待集成项（仅指 10:12 历史快照）：**该冻结版本的 `App.tsx` 尚未导入/挂接独立 `ExamReading`，学业问题仍走通用 `ResultPanel`。因此本报告证明“学业问题能生成保守的本地结果”，**不能证明新的独立 ExamReading 界面已经在应用内完成集成和视觉验收**。10:26 新快照未重新执行完整学业旅程，不能沿用这条历史状态作新版本结论，也不能据此声称已集成通过。

古法说明页明确区分本版默认日界、闰月、月令、近似真太阳时与余六取上爻；结果演算中也可见“古籍原文 / 本版规则 / 本地提示”的依据。只检查了来源链接的名称与 href，没有访问外部网站，不代替古法原文角色的校勘结论。

## 3. 10:12 历史快照中的可复现问题与建议

以下问题按 10:12 版本记录，最新是否已修复见第 7 节，不能把历史截图当作新版本仍存在或未修复的证明。

### BV-01 · 高：首次点击起卦可能不触发提交

**复现：**输入 201 个“测”，不先离开输入框，直接点“起一卦”。错误文案确实出现，但首次指针操作没有形成按钮 click/submit，焦点没有回到问题框。

**根因已用真实 DOM 事件证实：**

1. `pointerdown`、`mousedown` 在起卦按钮上。
2. textarea 失焦，`onBlur` 插入问题错误和错误摘要。
3. 按钮在按下与松开之间移动；1280×900 实测顶坐标 **828.94 → 899.03px，移动约 70px**。
4. `pointerup` 实际落到 `.form-error-summary`，`click` 的 target 是 FORM，**没有 submit 事件**。
5. 错误布局稳定后第二次点击，出现 submit，焦点正确回到 `question`。

冻结版本已有双 `requestAnimationFrame` 聚焦尝试，但首次点击仍未正确激活提交。因此仅调整焦点时序不足以修复。

**建议：**错误提示出现时保持提交按钮几何位置稳定，例如预留错误区域；或只在明确提交后显示该字段错误。回归应验证“第一次点击就有 submit，且问题框获得焦点”，不是以第二次点击成功代替首次成功。

证据：[首次/第二次点击事件及坐标](E:/code/gua/artifacts/qa/browser/repro-submit-layout-shift.json)、[首次点击真实截图](E:/code/gua/artifacts/qa/browser/repro-first-click-layout-shift.png)。

### BV-02 · 中：手机从结果进入历史时，标题和导入导出留在视口上方

**复现：**320×800 或 375×812，生成一卦后点导航“我的卦记”。

- 320px 实际 `scrollY=389`，历史 h1 顶部约 **-284px**。
- 375px 实际 `scrollY=331`，历史 h1 顶部约 **-226px**。
- 导入/导出按钮及整个历史摘要也在实际视口上方，只看到搜索和记录。
- 手动滚到 0 后，标题与操作正常。1280×900 没有复现这一手机错位。

**建议：**视图 DOM 更新后统一重置滚动位置，并处理 `overflow-anchor`；当前在 React 视图提交前 `scrollTo` 容易受滚动锚定影响。

证据：[320px 导航后实际视口](E:/code/gua/artifacts/qa/browser/stress-complete-1012-mobile-320-01-history-after-cast.png)、[375px 导航后实际视口](E:/code/gua/artifacts/qa/browser/stress-complete-1012-mobile-375-01-history-after-cast.png)、[顶部完整历史](E:/code/gua/artifacts/qa/browser/stress-complete-1012-mobile-320-02-history-top.png)。

### BV-03 · 中：历史摘要有内容但缺少布局样式

真实页面出现“本地卦记 / 已有复盘 / 已收藏”及数字，但没有形成紧凑统计布局。数字逐行散落，说明与提示间隔很大。

- 1280px 实测摘要卡高约 **237.1px**。
- 320px 实测摘要卡高约 **281.9px**。
- 320/375 同时叠加 BV-02，导致摘要在导航后整块不可见；这不是“组件不存在”。

**建议：**为 `history-insights`、`dl/div/dt/dd` 添加紧凑的横排/网格样式，说明单独占一行。手机可将三项排在一行，避免 282px 高卡挤走实际卦记。

证据：[桌面历史真实截图](E:/code/gua/artifacts/qa/browser/snapshot-1012-desktop-1440-09-history.png)、[手机顶部真实截图](E:/code/gua/artifacts/qa/browser/stress-complete-1012-mobile-320-02-history-top.png)。

### BV-04 · 中：toast 可覆盖结果操作及当前正文

桌面 1440×1000 生成结果后，toast 固定覆盖演算标签的实际点击区域。`document.elementFromPoint` 命中 toast 正文，而不是 tab；关闭提示、滚到可视中央后，演算与方向键标签均正常。

手机上反馈占据底部当前结果/复盘说明区域，可点关闭按钮解除。没有将其误判为“演算功能不可用”。

**建议：**给反馈预留位置或避开结果操作区，限制其宽度/位置；即使浮层存在，也不应遮蔽当前需要操作的按钮。除关闭按钮外，避免提示正文截获主要操作的指针事件。

证据：[主流程 hit-test 记录](E:/code/gua/artifacts/qa/browser/snapshot-1012-browser-evidence.json)、[桌面结果及反馈](E:/code/gua/artifacts/qa/browser/snapshot-1012-desktop-1440-06-daily-result.png)、[手机结果及反馈](E:/code/gua/artifacts/qa/browser/snapshot-1012-mobile-320-06-daily-result.png)。

### BV-05 · 低：320×800 首屏起卦按钮只露出一部分

初始 320×800 首页，起卦按钮顶约 **762.4px**、高 **48.5px**，底约 **810.9px**，按钮底部越出 800px 视口约 11px。仍能滚动和起卦，但与“首屏更容易操作”的目标尚有差距。

同版 375×812 的按钮顶约 **743px**、底约 **791.5px**，已能完整看到。

**建议：**320px 轻微压缩首屏垂直间距，保证主操作完整露出，不以缩小正文或触控目标换取空间。

证据：[320 首页](E:/code/gua/artifacts/qa/browser/snapshot-1012-mobile-320-01-home.png)、[375 首页](E:/code/gua/artifacts/qa/browser/snapshot-1012-mobile-375-01-home.png)。

### BV-06 · 低：历史“查看”触控宽度略小于产品目标

在 320/375 的记录视图中，实际可见“查看”按钮为 **41×44px**。高度符合目标，宽度差 3px。主流程其他已测主要控件未发现低于目标的可见尺寸。

**建议：**保证至少 44×44px，可用最小宽度或透明点击扩展，不挤压问题正文。

证据：主流程 `history-search-bookmark`、`history-two-records` 布局记录及 [375 历史截图](E:/code/gua/artifacts/qa/browser/snapshot-1012-mobile-375-09-history.png)。

## 4. 已验证的可读性、布局与异常状态

- **截图不是空白。** 首页、空结果、卦象、算式、复盘、历史、古法说明均实际渲染；关键 PNG 已逐张目视检查，不是仅检查文件存在。
- 320/375 主流程文档宽度等于视口宽度，主要可见文本没有横向越界。长测试使用 **200 个连续 ASCII 字符的问题和 100 字复盘**，结果标题正常折行，历史也能阅读，无水平溢出。
- 320 卦象使用真实阴阳爻数据。DPR 2 下泽火革的阴阳、初爻朱红动爻和爻位清楚；DOM 中阳/阴数据与实际 SVG 两半断口一致。细线较小，但演算表与读屏描述提供额外核对路径。
- 复盘输入、选项和“已保存”状态实际可见；刷新及历史打开后能恢复内容。禁用按钮的浅色用于完成状态，不把浅色文字当作未完成功能。
- 320/375/1280 的清空确认对话框可正常打开，**Escape 可取消、记录仍为 1 条、焦点回到“清空卦记”按钮**。没有删除用户数据。
- 物数 0 的整数错误、真太阳时经度 181 的错误可见，展开规则在已测宽度无横向溢出。
- 隔离 context 主动禁用 `localStorage` 后，仍可生成与查看结果。实际提示为“此浏览器无法使用本地存储。当前卦记仅留在页面中，请复制或导出备份。”，toast 为“卦象已生成，但暂未写入本地存储。”；没有假报已保存。三个视口都能导出当前内存中的 1 条记录，见 [存储禁用复验证据](E:/code/gua/artifacts/qa/browser/storage-disabled-verified.json) 及 [320 实际结果](E:/code/gua/artifacts/qa/browser/storage-verified-320-result.png)。
- 普通主流程与压力检查中，**console.error 和 pageerror 均为 0**；没有观察到问题内容发往外部服务的请求。开发导航时每个主流程 context 有一次 `favicon.svg net::ERR_ABORTED` 请求取消，未影响页面或截图；因此不写成“零请求失败”。

长文与确认截图：[320 长问题](E:/code/gua/artifacts/qa/browser/stress-complete-1012-mobile-320-03-long-question-result.png)、[320 清空确认](E:/code/gua/artifacts/qa/browser/stress-complete-1012-mobile-320-06-delete-confirmation.png)、[320 复盘实际视口](E:/code/gua/artifacts/qa/browser/snapshot-1012-mobile-320-08-reflection-viewport.png)、[320 演算实际视口](E:/code/gua/artifacts/qa/browser/snapshot-1012-mobile-320-07-process-viewport.png)、[320 DPR 2 卦象](E:/code/gua/artifacts/qa/browser/hexagram-320-dpr2.png)。

## 5. 截图使用说明与证据校正

- `*-viewport.png` 是当时的真实视口截图，用于判断实际可见性、固定导航遮挡与首屏。
- 原脚本早期的“元素长截图”会把固定导航和未聚焦的 skip-link 拼贴进长裁图，看起来像导航跑到内容中间、跳过链接浮现。**这是截图裁切机制，不作为真实缺陷报告。**最终改用视口截图和从页面顶部开始的整页截图。
- 最初验收脚本曾错误导入 `expect`、在切走标签后读取已卸载 DOM、漏设存储禁用参数、纠正输入后仍读取已消失的错误文本。已修正，相关 `harness-*` 文件是验收脚本过程记录，**不是应用失败证据**。最终结论以主流程、压力检查、存储复验和真实事件复现为准。
- 首轮发现的“重新起卦后残留代问/中考背景”已在 10:12 冻结版本中复验通过，列为已修复，不再列未解决。

## 6. 验收边界与协调者需接续事项

本报告不等于完整发布验收：未执行生产 build、单元/全量 E2E、完整 WCAG 扫描、真实 iPhone Safari 或手机软键盘测试；手机结果来自 Chrome 移动模拟视口。未验证预测准确率，古籍算例验证也不是现实预测准确性的证明。

建议协调者修复上述问题、完成独立学业组件及历史摘要样式集成后，以新的冻结版本重新执行首次点击、手机历史导航、toast 遮挡与 320/375 学业结果检查，再写最终“全部通过”。

## 7. 10:26 新 CSS 及组件版本的独立复核

本节是最新状态。没有直接采用视觉角色的自测结论，而是重新使用真实 Chrome、独立 context 和新的冻结源码副本取证。

### 版本与范围

- 新冻结副本：`artifacts/qa/browser/source-snapshot-20261228T102606733Z/`，源码捕获时间 **2026-12-28 10:26:06.733Z**。
- `App.tsx` SHA-256 前 12 位：`6498ce42a752`；`styles.css`：`e58e9b984651`。
- 复核时间：**10:27:13Z—10:27:29Z**；临时本机服务 **127.0.0.1:6186**，结束后关闭。
- 有效起卦与反馈：1440×1000、320×640、320×740、375×667。
- 长删除确认：320×568；201 字首次错误：1280×900。
- 新快照在整个复核期间无源码变动。console.error、pageerror 及问题外发请求均为 0。
- 本次只复验指定 CSS/交互及已知遗留，不代替完整学业、古法、存储、全量构建或全应用发布验收。

主证据：[新版 CSS 独立复核](E:/code/gua/artifacts/qa/browser/css-recheck-1026-evidence.json)、[历史标题与长删除专项补证](E:/code/gua/artifacts/qa/browser/css-recheck-1026-detail-evidence.json)。

### 旧问题的最新状态

| 项目 | 独立实测 | 最新状态 |
| --- | --- | --- |
| BV-01 首次点击 | 当前实现只在明确提交后显示新错误。1280×900 首次点击的 pointerdown/up/click/submit 均在按钮 Y=691.64 稳定时发生；第一次 submitCount=1、activeElement=question、无结果；第二次也正常 | **已修复并复验通过** |
| BV-02 手机历史导航 | 四个新视口生成结果后进入历史，实际 scrollY=0；320/375 历史 h1 顶 y=105，导入导出归顶 | **几何归顶已修复**，但 toast 仍遮住手机标题，见下 |
| BV-03 历史摘要 | 三列网格已形成；desktop 摘要高约159.5px，320约153.6px，375约135.6px | **已修复并复验通过** |
| BV-04 toast | desktop y=80—138，演算标签真实 hit 为 tab；手机改为左上 x=12—252、y=102—160，但会覆盖结果 kicker 与历史 h1 | **桌面标签遮挡已修复；手机标题遮挡仍未解决** |
| BV-05 首屏主操作 | 320×640 按钮 y=579.5—628；320×740 y=679.5—728；375×667 y=606.5—655，均在各自首屏内 | **已修复并复验通过** |
| BV-06 历史“查看”宽度 | 本次未重新执行该项测量 | **未重新判定**，不以旧问题或新猜测代替证据 |

首次错误出现后，按钮最终顶坐标仍从691.64变为745.73；这不再代表缺陷。关键是**按下到松开期间按钮不移动，原生 click 成功、submit 发生、焦点返回问题框**。当前实现已满足这些实际行为，无需机械要求错误显示后最终位置绝对不变。

证据：[首次错误新截图与真实事件](E:/code/gua/artifacts/qa/browser/css-recheck-1026-1280x900-201-first-click-error.png)。

### 新发现：手机 toast 仍遮挡关键标题

320×640、320×740、375×667 的结果顶部，`.result-kicker` 的实际中心命中 toast 文本“卦象已生成，卦记已保存到本地。”，不是“你的卦象”。

在历史页，几何上 h1 已回到 y=105，但 320×640、375×667 的标题中心仍被同一 toast 覆盖。关闭 toast 后，`elementFromPoint` 才实际命中“我的卦记”。

因此：**Axe 0 违规与“历史标题在视口几何范围内”都不能证明没有视觉遮挡。**当前手机 toast 应避让结果标题行与历史 h1，或在导航时及时清除旧反馈；在提示存在时也应保留关键标题的实际可见与可点击区域。

证据：[320 结果 toast](E:/code/gua/artifacts/qa/browser/css-recheck-1026-320x640-toast-result.png)、[320 历史标题被遮](E:/code/gua/artifacts/qa/browser/css-recheck-1026-detail-320x640-history-toast-title-obstructed.png)、[375 历史标题被遮](E:/code/gua/artifacts/qa/browser/css-recheck-1026-detail-375x667-history-toast-title-obstructed.png)。

### 新 CSS 的其他已验证项

- 原生有效起卦在1440×1000、320×640、320×740、375×667均首次成功，submit 事件真实发生，生成后的结果标题实际可见。
- desktop toast 位于 y=80—138，不覆盖演算标签；各视口带 toast 的 WCAG 标签扫描均为0违规。
- 历史摘要三列紧凑排列，说明和数字可读；320 没有以前约282px的松散卡。
- 来源页五个“查看原文”链接实际高度均44px，首个链接中心可命中。
- 320×568 清空确认的操作按钮在屏内、可点，Escape 保留记录并返回焦点。**但清空确认文案不再包含200W，不能仅凭“创建了长问题记录”声称已验证200个连续W的描述。**

补充使用**单条删除确认**真正验证长描述：问题描述确实包含200个连续W，整个 dialog 可滚动，描述 client/scroll 宽均236px、无横向裁切；滚到末尾后最后一行在操作区上方，取消/删除均在320×568屏内且中心可命中，Axe0违规，Escape 后记录未删且焦点返回删除按钮。

证据：[长问题真实删除确认初始](E:/code/gua/artifacts/qa/browser/css-recheck-1026-detail-320x568-individual-delete-200W-initial.png)、[滚到末尾](E:/code/gua/artifacts/qa/browser/css-recheck-1026-detail-320x568-individual-delete-200W-bottom.png)、[来源链接实际视口](E:/code/gua/artifacts/qa/browser/css-recheck-1026-375x667-source-links.png)、[历史摘要新视口](E:/code/gua/artifacts/qa/browser/css-recheck-1026-320x640-history.png)。

### 最新结论

上述首次点击、历史归顶、摘要样式和小屏主操作已有独立修复证据。仍有可复现的手机 toast 标题遮挡，所以**这一新 CSS 切片也不能写“全部通过”**。学业独立组件在新版本中的实际集成与完整旅程本次未重跑，原报告的“待集成”只指10:12版本；最终发布验收仍需明确版本和完整证据。

## 8. 10:41 收尾 CSS：既有反例独立复验

本节记录10:41冻结快照的独立复验，不扩展为全项目验收。雷地豫的顺序结论后来被源码撤回，已明确降级为历史证据；其他后续修复仍需各自的新证据。

### 实际版本

- 冻结源码副本：`artifacts/qa/browser/source-snapshot-20261228T104150530Z/`，捕获时间 **2026-12-28 10:41:50.530Z**。
- `App.tsx` SHA-256 前12位：`181ffdecfd0c`；`styles.css`：`485ce7026435`。
- Chrome159、独立 context、127.0.0.1:6187 自有临时 Vite。
- 主复验时间 **10:43:19Z—10:43:27Z**，另补精确样本、顶部日期定位和搜索实际命中测试。
- 所有已测 context 的 console.error、pageerror、外部请求均为0。临时服务在结束后关闭。

主证据：[收尾 CSS 独立复验](E:/code/gua/artifacts/qa/browser/closing-css-1041-evidence.json)、[精确样本与原生取消钮诊断](E:/code/gua/artifacts/qa/browser/closing-css-1041-detail-evidence.json)、[日期预览顶部定位](E:/code/gua/artifacts/qa/browser/closing-css-1041-date-preview-top.json)。

### 日期、预览与行动栏

填写日常问题和固定时间后，主动将视口回到顶部，实测：

| 视口 | 日期输入 | 农历预览 | 起卦行动栏 |
| --- | --- | --- | --- |
| 375×667 | y482.16—527.75 | y556.75—591.34 | y606.50—655.00 |
| 414×736 | y482.16—527.75 | y556.75—591.34 | y675.50—724.00 |

日期输入和预览中心都真实命中自身，且完整位于行动栏上方、在首屏内。此前输入聚焦导致的自动滚动可能改变坐标，因此另外做了 scrollY=0 的严格测量。

**通过。**证据：[375日期预览](E:/code/gua/artifacts/qa/browser/closing-css-1041-375x667-date-preview-top.png)、[414日期预览](E:/code/gua/artifacts/qa/browser/closing-css-1041-414x736-date-preview-top.png)。

### toast 对标题/kicker 的遮挡已修复，旧通知仍在

375×667、414×736 在生成结果后，toast 为 y99—157。结果 kicker 位于 y200.25—219.44，中心命中 `.result-kicker` 的“你的卦象”。

导航到历史后，toast 仍存在，但 h1 位于 y162—195.80，中心真实命中“我的卦记”。375与414均复现。

**结果 kicker 与历史标题的真实命中遮挡已修复。**证据：[375结果](E:/code/gua/artifacts/qa/browser/closing-css-1041-375x667-result-toast.png)、[375历史](E:/code/gua/artifacts/qa/browser/closing-css-1041-375x667-history-toast.png)。

但 `toastPersistedAfterNav=true`，说明旧通知没有随导航清除。它仍能遮挡历史搜索控件，不能将“标题不被遮”扩大为“所有历史控件均不被遮”。

### 768 极矮视口与焦点保留

分别使用 `isMobile=false` 和 `isMobile=true` 的独立 Chrome context，原反例均通过：

1. 768×1024 输入201字并首次原生点击起卦，submitCount=1、activeElement=question、无结果。
2. **不重新聚焦**，直接缩到768×280，焦点仍在 question。
3. 输入实际位置 y117.50—175.50，错误 y185.89—203.89；两者中心分别真实命中 `question`、`question-error`。
4. 初始768×280 可直接点击起卦。行动栏 y223.50—272.00完整在视口内；首次 submitCount=1、错误与问题框均可见，焦点在 question。

**768 原反例及初始280路径通过。**证据：[非移动768保留焦点](E:/code/gua/artifacts/qa/browser/closing-css-1041-768x280-desktop-retained-focus-error.png)、[移动768保留焦点](E:/code/gua/artifacts/qa/browser/closing-css-1041-768x280-mobile-retained-focus-error.png)、[移动768初始直接提交](E:/code/gua/artifacts/qa/browser/closing-css-1041-768x280-mobile-initial-direct-submit.png)。

### 雷地豫普通结果的视觉阅读位置（仅10:41历史中间态）

按主设计提供的固定原样输入复验：问题“这次选择，我该先确认什么？”，类别日常，两数4与8，时间2025-06-20T06:00。

- 实际本卦雷地豫、第16卦、四爻动。
- 375×667：卦象区 y308.02—555.66；标签 y567.66—612.66；解读标题 y624.66—652.70。
- 解读标题在首屏内、中心命中自身；toast 同时存在但位于y99—157，不遮挡标题。
- 体用详情视觉位置在解读之后，因此“卦象→标签/解读→体用详情”的**视觉顺序在这个10:41快照中曾经通过**。

注意该快照的 DOM 源序仍是 `body-use-section` 在 `tabs`、`result-tab-content` 之前。本次只确认当时的视觉位置，不声称 CSS 重排也改变了读屏/DOM顺序。**这一“解读提前、体用后置”结论现已降级为历史证据，不再代表当前源码，见8.4。**

证据：[精确雷地豫样本](E:/code/gua/artifacts/qa/browser/closing-css-1041-375x667-exact-leidiyu-sample.png)。

### 历史查看、搜索与具名清空

375×667、414×736 的历史“查看”按钮实测44×44，中心命中“查看”。有查询时，具名“清空搜索”也为44×44。

原生取消按钮采用独立视觉诊断：正常截图只有具名X；仅在诊断页面中临时隐藏具名清空控件后，输入框内也没有出现原生X，从而确认原生取消钮没有显示。该诊断不修改应用源码或用户数据，也不是普通产品截图。伪元素 computed 值呈 `auto/block`，因此没有单凭这个返回值判断。

**控件结构与尺寸通过；滚动时的实际可点性未全部通过。**证据：[正常搜索](E:/code/gua/artifacts/qa/browser/closing-css-1041-search-native-cancel-normal.png)、[原生取消钮诊断](E:/code/gua/artifacts/qa/browser/closing-css-1041-search-native-cancel-diagnostic-hidden-custom-clear.png)。

### 仍未关闭：旧 toast 挡住历史搜索与清空

375×667 生成结果后进入历史、输入“完成”，为查看记录滚动到列表后：

- toast 仍在，位置 y99—157。
- 搜索输入和44px具名清空控件中心均在 y156.19，实际 `elementFromPoint` 命中 toast 正文，而不是控件。
- “查看”按钮位于y420.19—464.19，中心仍真实命中自身。

因此，**不能因清空按钮存在且44px，就写成历史操作全部可用**。建议在 `navigate()` 和外部 hash 视图变化时清除旧 toast；这也符合主设计和评审对旧反馈的处理建议。

证据：[搜索/清空真实命中记录](E:/code/gua/artifacts/qa/browser/closing-css-1041-search-toast-hit.json)、[实际遮挡截图](E:/code/gua/artifacts/qa/browser/closing-css-1041-375x667-history-search-toast-hit-test.png)。

### 收尾结论

本轮的日期预览、标题/kicker避让、768原反例、初始280行动栏、查看44与原生取消钮隐藏均有独立通过证据。雷地豫顺序是历史中间态，不再计作当前通过项。新增预设断言全部通过，但追加真实滚动命中检查发现旧toast仍遮搜索/清空，故**历史交互仍不能写全部通过**。本次没有重新执行完整学业流程、全量 WCAG、生产构建或全应用发布验收。

### 8.4 后续源码更正：雷地豫顺序不能再算当前通过

主设计在共享板 #474 明确说明，#447 已撤回 `order` 重排，10:41 的“雷地豫y624且体用后置”是中间态。本角色随后只读核对当前 `src/styles.css`：

- 当前文件 SHA-256 前12位为 `94ebb00d9762`，修改时间 `2026-12-28T10:44:50.557Z`。
- `body-use-section`、`tabs`、`result-tab-content` 已没有前述 `order` 重排规则。
- `App.tsx` 在读取时仍为 `181ffdecfd0c`，导航清旧toast未新增，因此不能声称该项也已修复。

据此，**10:41 雷地豫截图与坐标只保留为历史证据，不再作为当前阅读顺序或首屏位置的通过证明。**当前实现回到视觉与DOM一致的“体用→标签→解读”，普通解读入口再次变深；这项既有阅读问题应在新冻结源码上用真实浏览器重新测量，不能沿用历史y624.66—652.70。

日期预览、768焦点保留、历史滚动时旧toast命中搜索/清空等原反例仍有当时的真实证据；后续CSS避让和App清toast修复需分别以新版本验证，不能相互替代。历史搜索遮挡在10:49新版本中已复验修复，见第9节；查看原记录后的实际可见性仍未通过。

## 9. 10:49 历史 sticky 修复与“查看原记录”复验

### 实际版本与范围

- 冻结源码副本：`artifacts/qa/browser/source-snapshot-20261228T104904497Z/`，捕获时间 **2026-12-28 10:49:04.497Z**。
- `App.tsx` SHA-256前12位：`181ffdecfd0c`；`styles.css`：`710610f3374a`。
- 使用Chrome159、独立context、127.0.0.1:6188短生命周期服务。
- 只按原“生成结果→进入历史→搜索→为查看记录滚动→清空/再搜索/查看”路径复验，覆盖320×568、375×667、414×736。
- 各context的console.error、pageerror、外部请求均为0。临时服务结束后关闭。

主证据：[sticky 历史控件独立复验](E:/code/gua/artifacts/qa/browser/history-toast-fix-1049-evidence.json)、[查看原记录可见性补证](E:/code/gua/artifacts/qa/browser/history-open-visibility-1049.json)。

### 搜索与清空遮挡已修复

三个视口在查看记录而滚动后，`.history-controls` 的实际计算样式为 `position:sticky`、`top:161px`、`z-index:200`，背景为不透明浅色。toast仍在y99—157。

| 视口 | 搜索输入 | 44px清空按钮 | 查看按钮 |
| --- | --- | --- | --- |
| 320×568 | y170—214，中心命中自身 | y170—214，中心命中自身 | y323.19—367.19，中心命中自身 |
| 375×667 | y170—214，中心命中自身 | y170—214，中心命中自身 | y420.19—464.19，中心命中自身 |
| 414×736 | y203.19—247.19，中心命中自身 | y203.19—247.19，中心命中自身 | y489.19—533.19，中心命中自身 |

实际点击“清空搜索”后输入值为空；重新输入“完成”后可点击“查看”。这三个实际状态的WCAG标签扫描均为0违规。

无toast时，`.history-controls` 恢复 `position:static`、`top:auto`、`z-index:auto`，没有残留sticky或额外层级。无toast的320普通文档流输入会被顶部导航遮住，这是原有滚动状态，不将其误报为新回归；本次只确认恢复正常文档流。

**搜索、清空及查看控件的sticky修复通过。**证据：[320真实视口](E:/code/gua/artifacts/qa/browser/history-toast-fix-1049-320x568-sticky-controls.png)、[375真实视口](E:/code/gua/artifacts/qa/browser/history-toast-fix-1049-375x667-sticky-controls.png)、[414真实视口](E:/code/gua/artifacts/qa/browser/history-toast-fix-1049-414x736-sticky-controls.png)。

### 仍未通过：查看原记录后结果在视口外

三个视口在点击历史“查看”后等待600ms，实际状态一致：

- `#result-title` 文本为原问题，`activeElement=result-panel`。
- `scrollY=0`，页面停在起卦表单，而不是原结果。
- 320×568：结果标题 y820.14—849.83，超出568高视口。
- 375×667：结果标题 y917.84—947.53，超出667高视口。
- 414×736：结果标题 y917.84—947.53，超出736高视口。
- 手动执行结果 `scrollIntoView` 后，原结果标题分别在y238.14或y237.84出现且可读，说明记录存在、能够显示，但“查看”没有自动把用户带到可见位置。

当前App的结果聚焦使用一次RAF执行 `scrollIntoView`，导航又使用两次RAF执行 `scrollTo(0)`。真实事件与等待结果显示，后者的滚动归零覆盖了结果滚动。需调整“打开历史记录的导航”与“结果聚焦”顺序，保证原结果标题实际进入视口。

**因此，本路径只能判定“清空、再搜索成功；查看后的DOM与焦点更新成功；结果自动可见失败”。** Axe0和activeElement正确不能代替用户实际看到原记录。

证据：[320自动查看后](E:/code/gua/artifacts/qa/browser/history-open-visibility-320x568.png)、[375自动查看后](E:/code/gua/artifacts/qa/browser/history-open-visibility-375x667.png)、[414自动查看后](E:/code/gua/artifacts/qa/browser/history-open-visibility-414x736.png)。




