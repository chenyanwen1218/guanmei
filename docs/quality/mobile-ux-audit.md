# 观梅移动体验独立审计

## 最终结论

清雅、浅灰白、深墨与朱红的方向适合继续使用。初版阴爻填实、直接点击丢失、错误定位、导航归顶、长文删除确认溢出，以及首屏预览遮挡、toast遮挡、768宽极矮resize焦点出屏、历史小触控目标和历史滚动后搜索/清空遮挡，均有修复后的真实浏览器证据。**但截至2026-12-28 18:53，历史“查看原记录”后自动可见仍复现P1：DOM/焦点正确，页面却留在表单顶部，见第7节。**此前“没有仍复现P0/P1”的表述已由本次独立补充修正。

不能据此宣称“所有移动端与实体键盘全部通过”。320普通结果的解读标题仍在568px首屏之外，属于剩余P2优化；旧toast在切路由时仍保留，但已有空间预留，当前不再遮住标题/kicker及历史滚动后的搜索/清空控件。实体Android/iOS、原生键盘/日期弹层、刘海安全区及全项目生产验收仍由相应验证完成。

## 范围、方法与版本

- 只读审查 [README.md](E:/code/gua/README.md)、[PRODUCT.md](E:/code/gua/PRODUCT.md)、[collaboration-20.md](E:/code/gua/docs/collaboration-20.md) 与 App、组件、样式。仅写本报告与 [mobile截图目录](E:/code/gua/artifacts/qa/mobile)，未修改源码、安装依赖、提交、推送或派任务。
- 本角色独立启动 `127.0.0.1:5181`，未重启用户5173。各场景使用全新浏览器上下文与独立localStorage，不读取/覆盖用户数据；测试结束关闭自己的浏览器与临时服务。
- 真实Chrome，`C:/Program Files/Google/Chrome/Application/chrome.exe`，headless。逐档使用320×568、375×667、414×736、768×1024，不靠拖动桌面窗口代替。
- `isMobile:true`、`hasTouch:true`、DPR2、中文与北京时间；截图采用减少动画模式。768收尾反例分别以非移动和移动上下文运行。
- 280px检查是明确的浏览器可视高度模拟，不是实体Android/iOS软键盘验收。使用原生点击/触摸、真实提交、布局坐标与elementFromPoint命中，不仅根据CSS选择器或矩形相交判定可见性。
- 压力样本由真实界面生成合法记录，随后仅在独立上下文写入200条，备注均不超过1000字。最新历史每页20条，实测总数200、初始20行、“再显示20条”变40行，收藏1条、空搜索与坏JSON导入正确。
- 并行集成中源码持续变化。17:53基线、18:01中间样本、18:35追加反例、18:41–18:44收尾复验、18:47–18:50的历史滚动toast补充，以及18:52历史原记录实际可见性补充分开记录。临时Vite只在本角色进程中使用 `hmr:false/watch:null`，未修改项目配置。`E:/code/gua`不是Git仓库，无提交号。

最后复验源码指纹（18:52:47，SHA-256前12位）：

| 文件 | 指纹 |
| --- | --- |
| App.tsx | 181ffdecfd0c |
| styles.css | 710610f3374a |
| CastingForm.tsx | 19eaf678ebcf |
| ui.tsx | e60db8047324 |
| ResultPanel.tsx | a341841d8fa9 |
| HistoryView.tsx | 8585eecc8070 |
| GuideView.tsx | 8bd01aa6a3d2 |
| hexagram.css | 375803d3fad3 |

## 本次收尾原反例：已独立关闭

### 1. 375/414首屏时间与农历预览不再被固定栏遮挡

18:42全新上下文初始状态，非滚动后截取的“刚好可见”：

| 视口 | 日期输入y范围 | 农历预览y范围 | 起卦按钮y范围 |
| --- | --- | --- | --- |
| 375×667 | 482.16–527.75 | 556.75–591.34 | 606.5–655 |
| 414×736 | 482.16–527.75 | 556.75–591.34 | 675.5–724 |

日期、农历预览、48.5px主按钮均完整位于首屏，预览与按钮之间有足够间隔。输入问题字号16px，整页无横向溢出。见 [closure-375-initial.png](E:/code/gua/artifacts/qa/mobile/closure-375-initial.png)、[closure-414-initial.png](E:/code/gua/artifacts/qa/mobile/closure-414-initial.png)。320×568此前也已确认预览底495.6在按钮y511.5上方。

因此此前“375默认时间输入上沿/整个农历预览在固定栏后”的M1不再成立。建议保留当前避让规则，后续测试仍检查真实命中而不只看整页padding。

### 2. 768宽极矮resize焦点出屏：非移动与移动上下文均通过

此前稳定失败的原路径为：768×1024 → 填201字 → 首次submit，错误出现且activeElement=question → 保持焦点缩至768×280。旧版标签、输入、错误全部出屏；18:35证据 [followup-768-submit-then-shrink.png](E:/code/gua/artifacts/qa/mobile/followup-768-submit-then-shrink.png) 保留为历史反例。

18:42按相同步骤复验，非移动与移动上下文均为：

- 输入 y=117.5–175.5，错误 y=185.89–203.89，页眉底73px，字段为fixed，全部在页眉下方与280px视口内。
- elementFromPoint输入中心命中question，错误中心命中question-error，焦点仍为question。
- “初始768×280 → 填201字 → 首次submit”在两种上下文同样通过；把问题改短后再次提交，实际生成结果并聚焦result-panel。

证据：[closure-768-mobile-submit-then-shrink.png](E:/code/gua/artifacts/qa/mobile/closure-768-mobile-submit-then-shrink.png)、[closure-768-desktop-submit-then-shrink.png](E:/code/gua/artifacts/qa/mobile/closure-768-desktop-submit-then-shrink.png)、[closure-768-mobile-initial-short.png](E:/code/gua/artifacts/qa/mobile/closure-768-mobile-initial-short.png)。此前768泛化通过曾过宽、后又被明确撤回；现在是根据该原反例重新取得的实际通过，而非恢复旧结论。

### 3. toast不再遮结果kicker与历史h1

真实界面生成结果后，手机toast位于 y=99–157；结果kicker约 y=200.25–219.44，中心命中result-kicker自身。截图没有以关闭toast后的状态冒充通过，见 [closure-375-result-toast.png](E:/code/gua/artifacts/qa/mobile/closure-375-result-toast.png)。

立即切“我的卦记”并等待实际帧，旧toast仍存在，但历史h1在 y=162–195.80，中心命中history-title，焦点也正确。关闭toast后标题回到约y100，同样命中自身。320/375/414一致，768标题也可见且命中自身。见 [closure-375-history-toast.png](E:/code/gua/artifacts/qa/mobile/closure-375-history-toast.png)。

此前“手机toast y102–160直接覆盖kicker/h1”的M2已关闭。**旧toast在切历史后仍出现**，只是当前不再遮挡标题或关键结果；关于导航时清旧提示的App建议仍可由协调者收尾，不能写成“提示已随路由清除”。

### 4. 普通结果手机先读解读，体用详情仍在后方

使用公开固定的 `2025-06-12T22:00`、默认年月日时法、日常类别，填写“这次选择要注意什么？”并真实起卦，实际得到**雷地豫，第16卦，四爻动**。不拿水山蹇或另一种起卦方式的预期替代本次样本。

18:43实测，320/375/414的tabs与“卦意解读”在视觉上均先于体用区：

| 视口 | 解读标题top | 标题bottom | 体用区top | 标题完整在首屏 |
| --- | ---: | ---: | ---: | --- |
| 320×568 | 640.61 | 668.66 | 1475.50 | 否 |
| 375×667 | 624.17 | 652.22 | 1410.97 | 是 |
| 414×736 | 624.17 | 652.22 | 1362.88 | 是 |
| 768×1024 | 906.75 | 936.44 | 544.91 | 是，但非本次手机重排范围 |

375结果截图能同时看到问题、本卦/动爻、三个详情标签和解读标题，toast存在也不遮住这些区域；见 [closure-375-result-toast.png](E:/code/gua/artifacts/qa/mobile/closure-375-result-toast.png)。这与主设计#422所报雷地豫样本y624一致。此前375/414“解读入口被体用长段压到y950以后”的问题已改善。

320的视觉顺序已正确，但标题仍在首屏外，不能把375/414的通过泛化成“所有手机首屏均可读完解读”。详细依据与免责仍保留，不靠删内容换取这一改善。

### 5. 历史查看44px，清除搜索只有一个真实操作

320/375/414的“查看”按钮均实测44×44，768为47×44；实际点击能打开对应结果。历史搜索填写“雷地豫”后，真实Chrome截图只显示一个“清空搜索”按钮，为44×44，点击后搜索值变空、记录恢复。见 [closure-375-search-filled.png](E:/code/gua/artifacts/qa/mobile/closure-375-search-filled.png)。

CSS隐藏原生search取消装饰；`getComputedStyle`对WebKit伪元素仍返回默认值，因此没有把该返回值当成“原生按钮仍可见”的缺陷，而是检查实际截图与DOM按钮数量。此前查看41px和双重清除的M4已关闭。

### 6. 历史滚动后搜索/清空被toast遮挡：旧反例真实，当前版本已修复

@浏览器验收 #469 提供的10:41冻结快照反例成立：历史页存在旧toast、为查看记录滚动后，search/clear位于y134.19–178.19，中心y156.19被y99–157的toast命中。证据保留在 [旧冻结反例截图](E:/code/gua/artifacts/qa/browser/closing-css-1041-375x667-history-search-toast-hit-test.png) 与 [旧命中数据](E:/code/gua/artifacts/qa/browser/closing-css-1041-search-toast-hit.json)。这证明标题/kicker有空间并不代表所有历史控件已无遮挡。

18:47–18:50在当前样式上独立复验相同既有路径。当前规则让带toast的历史controls成为sticky，位于页眉与通知下方。精确使用“今天要完成哪一件事情？/日常/两数4与8/2025-06-20T06:00”真实生成雷地豫，历史搜索填“雷地豫”，toast仍存在时执行查看按钮的自然scrollIntoView，375与显式scrollY309均得到：

- 输入与44×44具名清空钮均在y170–214，中心分别命中history-search与自身；toast在y99–157，与它们分离。
- 查看按钮y420.19–464.19，中心命中自身；真实鼠标点击搜索能聚焦，点击清空能把查询置空；点击查看后的DOM与焦点正确，但18:52补充确认原记录未自动滚到可见处，见第7节。
- 320/375/414自然查看滚动路径均通过，实际scrollY分别323/309/291；关闭toast后同样可操作，无pageerror。

证据：[history-toast-latest-natural.png](E:/code/gua/artifacts/qa/mobile/history-toast-latest-natural.png)、[history-toast-latest-309.png](E:/code/gua/artifacts/qa/mobile/history-toast-latest-309.png)。当前最新样式指纹710610f3374a，App仍181ffdecfd0c。因此这是**旧冻结版本失败、当前版本修复后的通过**，不否认浏览器验收当时的反例，也不沿用旧截图作为当前未修状态。

## 当前未关闭：历史原记录实际可见性

### 7. P1：点击“查看”后留在表单顶部，原结果在视口外

18:52按 @浏览器验收 #490 的既有路径独立复现。当前App181ffdecfd0c、styles710610f3374a，全新上下文生成“今天要完成哪一件事情？”（日常、两数4与8、2025-06-20T06:00），进入历史，搜索“雷地豫”、清空、再搜索、关闭toast，点击“查看”，等待600ms：

| 视口 | scrollY | activeElement | 结果标题y范围 | 实际可见 |
| --- | ---: | --- | --- | --- |
| 320×568 | 0 | result-panel | 915.63–945.31 | 否 |
| 375×667 | 0 | result-panel | 1015.33–1045.02 | 否 |
| 414×736 | 0 | result-panel | 994.94–1024.63 | 否 |

标题文本与焦点正确，记录确实存在，但用户仍看见表单。手动 `result-panel.scrollIntoView({block:'start'})` 后，标题在三宽分别y173.63/174.33/173.94且中心命中result-title，证明不是缺记录或无结果。证据：[history-open-visibility-320.png](E:/code/gua/artifacts/qa/mobile/history-open-visibility-320.png)、[history-open-visibility-375.png](E:/code/gua/artifacts/qa/mobile/history-open-visibility-375.png)、[history-open-visibility-414.png](E:/code/gua/artifacts/qa/mobile/history-open-visibility-414.png)。与 [浏览器验收原始测量](E:/code/gua/artifacts/qa/browser/history-open-visibility-1049.json) 一致。

根因：[App.tsx:134-142](E:/code/gua/src/App.tsx#L134) 的navigate即使在 `focusHeading=false` 也排双RAF `scrollTo(0)`；[App.tsx:109-119](E:/code/gua/src/App.tsx#L109) 的focusResult滚动随后被覆盖。DOM存在与焦点进入结果不足以证明用户能看见记录。

最小修复建议：历史onOpen使用明确的result导航策略，切cast视图/内部hash但不排归顶；由focusResult effect在视图提交后唯一负责聚焦与滚动。普通导航继续scrollTo0，不应撤销已验证的历史/古法归顶修复。通过条件：三宽点击查看后600ms内结果标题在页眉下方且真实命中，activeElement=result-panel；无需用户手动滚动，不以增加等待掩盖滚动顺序冲突。

## 仍需注意的低优先项与边界

### P2 · 320普通结果的解读标题仍略低于首屏

雷地豫样本在320×568的解读标题top640.61、bottom668.66，tabs top583.61，均未完整进入568首屏。见 [closure-320-result-toast.png](E:/code/gua/artifacts/qa/mobile/closure-320-result-toast.png)。若继续优化，可在320进一步压缩三卦区的纵向占用，让标签/解读入口提前；不要缩小正文、删除算式或免责。375/414已通过，不应为该优化回退它们的当前布局。

### 非阻断 · 旧toast的路由语义

切历史时仍能看见上一操作“卦象已生成，卦记已保存到本地。”它现在不遮标题，因此不是原M2的回归。建议导航时清旧瞬时toast，将持久保存状态留在页面内，避免语义残留。协调者可最小修改App完成；本角色只报告。

### 验证边界

实体Android/iOS软键盘、原生日期弹层、刘海底部安全区、系统大字号、横竖屏与完整读屏用户旅程未在本次验证。768极矮面板中的输入仍实测14px；不据桌面Chrome断言iOS一定放大，也不把本次280px模拟称为原生键盘通过。

## 既有关键路径与保留证据

| 项目 | 独立复验状态与证据 |
| --- | --- |
| 阴爻被填实/本卦线过窄（旧P0） | 新版SVG保留真正断口与“动”文字，四宽本卦线42.86/52.14/66.14/84px，互/变卦60px，无内部或页面溢出。见 [recheck-320-hexagram.png](E:/code/gua/artifacts/qa/mobile/recheck-320-hexagram.png)。 |
| 输入后首次点击起卦丢失（旧P0） | 320×568/740、375×667、414×736、768×1024全新页填问题后直接点击，全部有submit并生成结果；touch.tap亦通过。18:43收尾正常起卦仍真实成功。 |
| 空数字、201字、时间/经度错误 | 全新上下文正常四宽有submit，输入与完整错误可见；320/375/414的280模拟高度三序列也通过，768原resize反例在收尾修复后通过。早期仅凭矩形相交判断遮挡的结论已撤回。 |
| 长结果底部导航不归顶 | 四宽依次进历史→古法→起卦，scrollY=0，焦点分别history-title、guide-title、cast-page-title，标题在页眉下方。最新toast场景历史h1也能真实命中自身。 |
| 结果/古法双重顶部偏移 | 双重补偿已消除；古法约定目标顶边约页眉底边+16px，焦点正确。见 [recheck-320-guide-conventions.png](E:/code/gua/artifacts/qa/mobile/recheck-320-guide-conventions.png)。 |
| 200连续W删除确认横向溢出 | 四宽描述自然换行，scrollWidth=clientWidth，操作可见；取消默认聚焦、取消后恢复原按钮通过。见 [recheck-320-long-delete-dialog.png](E:/code/gua/artifacts/qa/mobile/recheck-320-long-delete-dialog.png)。 |
| 历史摘要裸样式/200条全列表 | 三列紧凑摘要，总数200、初始20行、加载更多至40、收藏1条、空搜索正确。见 [recheck-200-history-summary-320.png](E:/code/gua/artifacts/qa/mobile/recheck-200-history-summary-320.png)。 |
| 历史查看与搜索清除 | 当前44×44目标及单一清除按钮实际生效，见上文及 [closure-375-search-filled.png](E:/code/gua/artifacts/qa/mobile/closure-375-search-filled.png)。但点击查看后原记录实际可见性仍未通过，见第7节。 |

## 起卦、复盘、历史与古法的实际体验

### 输入、错误与键盘

上/下数与物数使用numeric输入提示，时间为datetime-local，经度number且−180/180。数输入Enter能提交，问题/复盘Enter插入换行。手机起卦输入及复盘输入16px。复盘可输入中文、选择帮助程度、保存并恢复；六爻演算表在四宽无自身横向溢出。极矮当前字段面板能显示标签、输入和错误，但280px模拟不等于实体键盘验收。

### 历史与古法

历史空状态的“去起第一卦”为123×44，200条与坏JSON导入未见console/pageerror或外部请求。损坏历史/草稿的保护警告能分开显示并提供备份与确认入口，不把本审查当存储安全认证。四宽实际打开古法目录、约定与隐私，点击两个“载入算例”：观梅占得泽火革/天风姤/泽山咸，牡丹占得天风姤/火风鼎，正文与卦名无溢出。见 [recheck-320-guide-example-plum.png](E:/code/gua/artifacts/qa/mobile/recheck-320-guide-example-plum.png)。

### 学业既有路径

此前实际代问“孩子今年参加中考，我作为家人需要关注哪些学习与休息安排？”识别为家人或亲友/中考，四宽可操作、无溢出，依据默认关闭，成绩边界可见。视觉评审#400另已独立复验精简summary为320高159.6、375高133，明显改善；本角色此次按#422只重测普通结果与既有控制路径，未把旧1104px学业测量当最新状态，也未冒称重跑完整学业。

## 审查中的证据纠正与限制

- 初测200条时备注超过1000字，被完整性校验正常拒绝，纠正fixture后才作200条结论。旧“200行全渲染”只属旧版本，当前分页明确区分。
- 部分早期脚本同页goto根地址没有完整重载，旧结果污染下一错误场景；后续错误测试改为全新上下文，不能据旧脚本的“result仍在”判为表单失败。
- 早期以矩形相交判280高度错误被挡，实际层级/命中核验后撤回。768通过也曾泛化过宽，18:35明确撤回并在主设计修复后重新取得本次真实通过；历史反例图保留，不覆盖。
- 一次非移动768初短测试脚本错误调用tap，属于测试驱动问题，改为click后完成，不把脚本错误算产品失败。
- 正常与压力真实浏览器路径未见应用外部请求、console错误或pageerror；本机样式正则扫描未报P0，但不替代浏览器或全项目检查。构建、单测、生产E2E、原文与安全认证由对应角色/协调者统一完成。

## 最终建议与截图索引

当前既有移动反例尚未全部关闭：第7节历史查看原记录自动可见P1需App修复。保留两项非阻断建议：320解读入口继续前移，以及切路由清旧toast。不要为追求所有内容同屏而删除完整算式、依据、成绩/医疗等边界。

- `baseline-*`：17:53起初始缺陷基线。
- `case-*`、`current-*`、`stress-*`、`valid-200-*`：并行集成阶段证据，状态以报告为准。
- `recheck-*`、`final-*`、`followup-768-*`：修复过程与历史反例，不能直接当当前未修状态。
- `closure-*`：18:42–18:44针对主设计#422的最终独立复验；`history-toast-*`：18:47–18:50针对浏览器验收#469历史滚动遮挡的补充复验；`history-open-visibility-*`：18:52原记录实际可见性失败证据，当前结论以这些实测为准。
- `simulated-keyboard-*`：明确为可视高度模拟，不代表实体软键盘。
- 临时5181首次曾到30分钟后台上限停止，后续仅重启自己的5181并禁用HMR；最终关闭该服务，未触碰5173。
