import type { ExamReadingFactor, ExamReadingResult } from './exam-reading-types'
import { POSITIONS, elementRelation, seasonalState } from './trigram'
import type { AcademicStage, CastComputation, ElementRelation, FiveElement, Hexagram, InquirySubject, SeasonalState, Trigram } from './types'

export interface AcademicQuestionContext {
  subject: InquirySubject
  subjectDetail: string | null
  subjectLabel: string
  stage: AcademicStage
  explicitPredictionAsk: boolean
}

interface TrigramAcademicImagery {
  keyword: string
  caution: string
  reflection: string
  action: string
}

interface ClassicalScriptureQuote {
  labelNote: string
  original: string
  imagery: string
}

const SOURCES: readonly { label: string; url: string }[] = [
  {
    label: '《梅花易数》卷一原文（维基文库）',
    url: 'https://zh.wikisource.org/wiki/%E6%A2%85%E8%8A%B1%E6%98%93%E6%95%B8/%E5%8D%B7%E4%B8%80',
  },
  {
    label: '《梅花易数》卷二原文（维基文库）',
    url: 'https://zh.wikisource.org/wiki/%E6%A2%85%E8%8A%B1%E6%98%93%E6%95%B8/%E5%8D%B7%E4%BA%8C',
  },
  {
    label: '《周易》经传原文（维基文库）',
    url: 'https://zh.wikisource.org/wiki/%E5%91%A8%E6%98%93',
  },
  {
    label: '《周易·蹇卦》原文（维基文库）',
    url: 'https://zh.wikisource.org/wiki/%E5%91%A8%E6%98%93/%E8%B9%87',
  },
  {
    label: '六十四卦离线白话经文数据（HarmonicOdyssey/zhouyi · MIT）',
    url: 'https://github.com/HarmonicOdyssey/zhouyi',
  },
]

const STRONG_ACADEMIC_PATTERN = new RegExp(
  [
    '(?:^|[^年])中考(?![评核])',
    '高考', '小升初', '初升高', '高招', '普招', '统考', '联考', '会考', '学考',
    '学业水平', '分班考', '入学考', '升学考', '毕业考', '结业考', '补考', '重考', '模考', '模拟考',
    '期中考', '期末考', '周测', '月考', '段考', '摸底考',
    '考研', '考硕', '考博', '考公', '公考', '国考', '省考', '考编', '事业编', '考教师编', '教资', '教师资格',
    '资格证', '考级', '专升本', '专转本', '插班考', '自主招生', '单招', '艺考', '体考', '军考', '法考', '医考', '司考', '注会',
    '雅思', '托福', '四六级', '四级考', '六级考', 'CET[- ]?[46]', 'IELTS', 'TOEFL', 'GRE', 'GMAT', 'SAT', 'JLPT', 'MBA', 'MPA', 'GPA',
    '保研', '推免', '直博', '申博', '留学申请', '升学宴', '录取通知书', '分数线', '投档线', '提档线', '录取线', '放榜', '查分',
    '志愿填报', '填报志愿', '报志愿', '填志愿', '志愿录取', '高考志愿', '中考志愿', '志愿滑档', '滑档', '退档', '补录',
    '考试', '考分', '考上', '考不', '考得', '考过', '考取', '考场', '考题', '考卷', '考点', '考期', '考运', '备考', '应考', '赴考', '赶考',
    '报考', '招考', '监考', '加考', '延考', '停考', '缓考', '免考', '考学', '学子', '考生',
    '学业', '学习', '复习', '温书', '功课', '课业', '读书', '念书', '上学', '升学', '求学', '就学', '在读', '在校',
    '挂科', '及格', '满分', '高分', '低分', '绩点', '奖学金', '学位', '学历', '学霸', '学渣', '偏科', '弱科', '强科',
    '刷题', '错题', '自习', '早读', '晚自习', '补课', '辅导班', '补习班', '学习方法', '学习效率', '学习状态', '学习压力',
    '高考生', '中考生', '重点高中', '重点中学', '重点大学', '双一流', '985', '211', '一本', '二本', '本科', '专科', '职高', '普高',
    '高中', '初中', '中学', '小学', '大学', '学院', '高校', '研究生', '硕士', '博士', '留级', '跳级', '转学', '择校', '选校',
    '选专业', '转专业', '换专业', '报专业', '专业选择', '专业课', '跨专业',
    '毕业论文', '学位论文', '学术', '学科', '必修课', '选修课', '选科', '文理分科', '文理科',
  ].join('|'),
  'i',
)

const NON_ACADEMIC_SCORE_CONTEXT = /(工作|销售|业绩|炒股|股票|基金|投资|生意|经营|公司|项目|门店|订单|营收|利润|经商|年终考核|年中考核|年终考评|绩效考核)/
const STUDENT_CUE_OVERRIDE = /(孩子|女儿|闺女|儿子|学生|外甥女|外甥|姨甥|甥女|侄子|侄女|弟弟|妹妹|考试|学业|学习|期中|期末|模拟|中考|高考|功课|课业)/
const NON_ACADEMIC_ADMISSION_CONTEXT = /(公司|入职|求职|招聘|offer|面试录用|单位录用)/i
const SCHOOL_ADMISSION_OVERRIDE = /(学校|大学|高中|中考|高考|考研|学业|考试|学院|志愿|研究生|硕士|博士|录取通知书)/
const NON_ACADEMIC_ROMANCE_CONTEXT = /(喜欢|暗恋|恋爱|表白|在一起|结婚|缘分|复合|分手|感情|追求|追到|脱单|婚姻|相亲)/
const NON_ACADEMIC_BUSINESS_SCHOOL_CONTEXT = /(商铺|开店|投资学校|学校旁买房|学区房投资|租金)/
const NON_ACADEMIC_LAW_DEFENSE_CONTEXT = /(法庭|法律|被告|原告|刑事|民事|诉讼|庭上|庭审)答辩/
const ACADEMIC_THESIS_OVERRIDE = /(毕业|学位|学术|导师|学校|大学|学院|硕士|博士|开题)/
const NON_ACADEMIC_RANK_CONTEXT = /(股票|基金|财富|富豪|销售|业绩|游戏|带货|网红|热搜|品牌|行业|公司)/
const NON_ACADEMIC_TERM_CONTEXT = /(项目|合同|财务|季度|年度)期[中末]/
const NON_ACADEMIC_NEGATION_PREFIX = /^\s*(不问|不是问|不谈|无关)(考试|学业|学习|中考|高考|考研|读书)/
const CRISIS_DISTRESS_PATTERN = /(自杀|自残|轻生|不想活|结束生命|伤害自己|活不下去)/

const SELF_SUBJECT_PATTERN = /(本人|我自己|我的|自己这次|我这次|我最近|我想|我要|我该|我能否|我能|我这)/
const FAMILY_RELATION_PATTERN = /(外甥女|外甥|姨甥|甥女|闺女|侄子|侄女|儿子|女儿|孩子|小孩|弟弟|妹妹|哥哥|姐姐|表弟|表妹|表哥|表姐|孙子|孙女|自家孩子|亲戚家小孩|亲友家孩子)/
const OTHER_PERSON_PATTERN = /(朋友|同学|室友|闺蜜|发小|同事家孩子|别人|他人|朋友家孩子)/
const PROXY_PREFIX_PATTERN = /(替|帮|代|为|给)[^？。，,]{0,6}(问|测|占|看|算|起卦)/

const EXPLICIT_PREDICTION_ASK_PATTERN = /(多少分|几分|分数线|能考多少|能考上吗|考得上吗|考不上|能录取吗|录取吗|稳吗|稳过|包过|必过|一定能|概率|几率|成功率|准确率|多大把握|能不能过|能过吗|能上岸吗|有多大希望)/

const TRIGRAM_ACADEMIC_IMAGERY: Record<string, TrigramAcademicImagery> = {
  乾: {
    keyword: '主动担当与目标坚定',
    caution: '同时需留意用力过猛、刚愎急躁或忽视细节。',
    reflection: '在备考或日常学习中，哪一部分最需要自己主动扛起责任、稳定推进？',
    action: '把最核心的学习目标拆成可自主推进的清晰步骤，减少依赖空想或临时突击。',
  },
  兑: {
    keyword: '沟通表达与和悦交流',
    caution: '同时需防止停留在轻松交流而缺少扎实落笔与专注练习。',
    reflection: '有哪些学过的知识点或疑难问题，还没有用自己的话讲清楚、问明白？',
    action: '把模糊的知识点写成自测题或口述提纲，通过常规请教或复述检验是否真正理解。',
  },
  离: {
    keyword: '明晰辨别与审题核对',
    caution: '火象易明而易躁，宜防只看表面或情绪起伏影响节奏。',
    reflection: '目前哪些知识板块或考试要求仍需逐项核实，而不是凭印象判断？',
    action: '核对考纲范围、题型规则与错题成因，把“看清问题”落实到具体清单上。',
  },
  震: {
    keyword: '警醒行动与及时调整',
    caution: '雷象偏动，宜防仓促忙乱或三分钟热度，需把变动纳入稳定计划。',
    reflection: '面对接下来的复习节奏或临时变化，准备如何稳住步伐、分步行动？',
    action: '设定最小可执行的今日任务并立即启动，用稳定的小步行动消化焦虑。',
  },
  巽: {
    keyword: '循序渗透与耐心积累',
    caution: '风行无定，宜防犹豫不决或受外界杂音干扰主线。',
    reflection: '可以把哪项目标拆成每天能落地的小步骤，并定期核对反馈？',
    action: '按周拆分复习清单，保持稳定节奏并依据练习反馈微调顺序。',
  },
  坎: {
    keyword: '谨慎审慎与直面难点',
    caution: '坎象重险阻与反复，宜防被压力吓退或回避真实短板。',
    reflection: '当前学习或备考中最需要正视的具体难点是什么，可以如何逐项拆解？',
    action: '列出最容易失分或卡壳的具体难点，优先逐项核实与针对性练习，不凭担忧下结论。',
  },
  艮: {
    keyword: '知止定力与明确界限',
    caution: '山象主止，宜防停滞不前或过度自我封闭。',
    reflection: '哪些无效内耗或超出可控范围的担忧需要先停一停、划出界限？',
    action: '暂停低效的重复刷题与焦虑猜想，划定每日专注时段，集中精力巩固基础与错题。',
  },
  坤: {
    keyword: '踏实承载与稳固基础',
    caution: '坤象偏静，宜防被动拖延或缺少主动检验。',
    reflection: '已有的基础、作息与常规学习支持中，哪些环节可以进一步稳住？',
    action: '稳住作息、基础概念与常规学习计划，按部就班积累并定期自测效果。',
  },
}

const HEXAGRAM_ACADEMIC_THEMES: Record<number, string> = {
  1: '刚健自强、守正推进',
  2: '柔顺承载、厚积稳行',
  3: '草创起步、先立基础不躁进',
  4: '虚心求教、循序启蒙',
  5: '沉稳蓄力、待时而进',
  6: '止争明辨、按规则务实处理',
  7: '纪律有序、稳守章法',
  8: '亲和协作、择善相依',
  9: '小有蓄积、尚未充盈宜继续积累',
  10: '谨慎践行、循礼务实',
  11: '上下相通、循序顺畅',
  12: '暂时阻滞闭塞、宜守正蓄力',
  13: '同道共学、开阔坦诚',
  14: '充实丰足、宜清醒持盈',
  15: '谦逊踏实、慎终如始',
  16: '和乐有备、宜先立预案',
  17: '顺应节奏、随时调整',
  18: '正视积弊、及时梳理整改',
  19: '亲临督进、居安思危',
  20: '静观自省、核实全局',
  21: '直面梗阻、逐项打通',
  22: '条理修饰、重质而不唯表',
  23: '剥落损耗、宜收敛固本',
  24: '回归本位、恢复节奏',
  25: '守正务实、不存侥幸妄念',
  26: '厚积储备、沉稳蓄养',
  27: '专注涵养、自食其力固根基',
  28: '负荷偏重、及时调衡防失衡',
  29: '重险审慎、守信笃行渡难关',
  30: '明辨依附、清晰有条理',
  31: '诚心感受、稳步相应',
  32: '持之以恒、长期主义见功',
  33: '暂避纷扰、聚焦可控小事',
  34: '气势充沛、尤须守正不躁',
  35: '明进而有序、凭积累循序展露',
  36: '光曜受抑、艰难中守正蓄光',
  37: '各安其位、先稳内部与日常节奏',
  38: '视角有异、先从具体小事着手',
  39: '行步艰难、守中持节以度阻',
  40: '纾解困阻、及早回归安稳节奏',
  41: '精简节制、聚焦核心不贪多',
  42: '增益进修、趁势补齐短板',
  43: '果断决断、先正己而后除弊',
  44: '偶遇新况、保持审慎分寸',
  45: '汇聚心力、集中突破重点',
  46: '循序渐进、积小以上达',
  47: '身处困顿、少空言而重实证',
  48: '守常滋养、完善基础方法',
  49: '因时调整方法、以实效取信',
  50: '更新方法、稳固根基以成新器',
  51: '警醒戒慎、临变不乱',
  52: '知止定静、明确界限沉淀',
  53: '循序推进、稳扎稳打',
  54: '位序未稳、忌急躁冒进',
  55: '充实饱满、宜居盛思明防偏差',
  56: '在外或过渡之际、守正谨慎',
  57: '谦和顺入、细化渗透与沟通',
  58: '和悦交流、以理解带动表达',
  59: '涣散须收心、重新凝聚主线',
  60: '张弛有度、节制而不过苛',
  61: '内心笃诚、踏实重信',
  62: '从小处扎实用力、忌好高骛远',
  63: '初具条理、防松懈以善终',
  64: '事尚未成、慎终如始防功亏一篑',
}

const MOVING_LINE_POSITION_IMAGERY: Record<1 | 2 | 3 | 4 | 5 | 6, { stage: string; meaning: string; action: string }> = {
  1: {
    stage: '初爻 · 起步与基础',
    meaning: '象征基础初立与起始阶段，重在把最初的概念、习惯与准备步骤打扎实，不宜躁进求速',
    action: '先检查最基础的概念、公式或常错点是否真正过关，把起步环节做稳。',
  },
  2: {
    stage: '二爻 · 内修与稳步',
    meaning: '居下卦之中位，传统象意偏于内修务实、稳步持中，重在日常积累而不务虚名',
    action: '保持稳定的日常复盘节奏，以实际掌握程度而非表面时长检验复习效果。',
  },
  3: {
    stage: '三爻 · 转折与临界',
    meaning: '居下卦之极、内外交界，常提示压力集中或阶段转折，宜细查盲区、稳慎过渡',
    action: '重点梳理承上启下的薄弱章节，对易出错的环节逐项核验，避免临近转折时慌乱。',
  },
  4: {
    stage: '四爻 · 过渡与外显',
    meaning: '入上卦之始，象征由内部积累转向检验或应对外部要求，重在清晰衔接与审慎应对',
    action: '按正式考试或考核的时间要求做定时演练，检查审题、步骤与时间分配是否清晰。',
  },
  5: {
    stage: '五爻 · 主位与持中',
    meaning: '居上卦之中位，传统视为关键枢纽，重在把握核心主线、守持中道与合理节度',
    action: '聚焦最影响整体把握的核心板块，合理分配精力与作息，守住节奏与分寸。',
  },
  6: {
    stage: '上爻 · 收束与极点',
    meaning: '居全卦之终，象征阶段收束或状态至极，重在审视全局、知止有度，防过亢或松懈',
    action: '跳出局部细节回看整体准备状态，及时收束无效内耗，以平稳状态迎接后续安排。',
  },
}

const CLASSICAL_SCRIPTURES: Readonly<Record<string, ClassicalScriptureQuote>> = {
  '39:5': {
    labelNote: '《周易·蹇卦》九五爻辞、《小象》',
    original: '九五爻辞：“大蹇，朋来。”《小象》曰：“大蹇朋来，以中节也。”',
    imagery: '九五居上卦之中、处蹇难之时，故《小象》称“以中节也”（不可附会为“中考”双关），强调身处艰难阻滞之际仍守持中道与节度；同卦《周易·蹇》辅助背景有《彖》曰“蹇，难也，险在前也。见险而能止”及《大象》曰“山上有水，蹇；君子以反身修德”。移作学业反思象意：面对备考或学业中的艰难环节，宜稳住节奏、守住节度，把注意力收回到自身可核实的准备与常规求助渠道上；本版无现场外应，“朋来”仅作经文象意参考，不补造具体人物或具体事件',
  },
  '1:1': {
    labelNote: '《周易·乾卦》初九爻辞、《象》',
    original: '初九爻辞：“潜龙，勿用。”《象》曰：“潜龙勿用，阳在下也。”',
    imagery: '阳气潜藏于下、时机未足，传统象意提示在起步或积累阶段先沉潜蓄力、扎实打基础，不必急于显露或冒进',
  },
  '1:2': {
    labelNote: '《周易·乾卦》九二爻辞、《象》',
    original: '九二爻辞：“见龙在田，利见大人。”《象》曰：“见龙在田，德施普也。”',
    imagery: '才德初显于外而守持中正，移作学业反思象意：可检验近期积累是否扎实，并通过常规请教与核验稳步改进；无现场外应，不补造具体人物出现',
  },
  '1:3': {
    labelNote: '《周易·乾卦》九三爻辞、《象》',
    original: '九三爻辞：“君子终日乾乾，夕惕若厉，无咎。”《象》曰：“终日乾乾，反复道也。”',
    imagery: '处内外交界而能昼夜勤勉、心存戒慎，传统象意提示在关键过渡期保持持续用功与查漏补缺，不因熟悉而生轻忽',
  },
  '1:4': {
    labelNote: '《周易·乾卦》九四爻辞、《象》',
    original: '九四爻辞：“或跃在渊，无咎。”《象》曰：“或跃在渊，进无咎也。”',
    imagery: '审时度势、进退有据，移作学业反思象意：按自身实际掌握情况调整复习节奏与应试策略，进退之间保持清醒判断',
  },
  '1:5': {
    labelNote: '《周易·乾卦》九五爻辞、《象》',
    original: '九五爻辞：“飞龙在天，利见大人。”《象》曰：“飞龙在天，大人造也。”',
    imagery: '居中得正、刚健明达，传统象意提示把握核心方向与踏实积累，同时保持审慎务实，不把象意直接等同于现实分数或保证',
  },
  '1:6': {
    labelNote: '《周易·乾卦》上九爻辞、《象》',
    original: '上九爻辞：“亢龙有悔。”《象》曰：“亢龙有悔，盈不可久也。”',
    imagery: '刚健过极则难持久，传统象意提示学习备考宜张弛有度，避免过亢紧绷或自满疏忽。本次为上九单独动，并非六爻皆动，不套用用九口径',
  },
  '2:1': {
    labelNote: '《周易·坤卦》初六爻辞、《象》',
    original: '初六爻辞：“履霜，坚冰至。”《象》曰：“履霜坚冰，阴始凝也；驯致其道，至坚冰也。”',
    imagery: '见微知著、及早防范，移作学业反思象意：留意日常细小的错题与松懈苗头，及早纠正以免积成较大短板',
  },
  '2:2': {
    labelNote: '《周易·坤卦》六二爻辞、《象》',
    original: '六二爻辞：“直方大，不习无不利。”《象》曰：“六二之动，直以方也；不习无不利，地道光也。”',
    imagery: '居下卦之中、内正直而外合宜，传统象意提示学业准备重在平日端正踏实、规律稳固，形成可靠习惯',
  },
  '2:3': {
    labelNote: '《周易·坤卦》六三爻辞、《象》',
    original: '六三爻辞：“含章可贞。或从王事，无成有终。”《象》曰：“含章可贞，以时发也；或从王事，知光大也。”',
    imagery: '内含条理而不急于外露，守正务实、善始善终，移作学业反思象意：重视扎实积累与稳步推进，不急功近利',
  },
  '2:4': {
    labelNote: '《周易·坤卦》六四爻辞、《象》',
    original: '六四爻辞：“括囊，无咎无誉。”《象》曰：“括囊无咎，慎不害也。”',
    imagery: '收敛谨言慎行、减少无谓干扰，移作学业反思象意：在关键准备期宜少些外界比较与空谈，专注完成自己可控的复习任务',
  },
  '2:5': {
    labelNote: '《周易·坤卦》六五爻辞、《象》',
    original: '六五爻辞：“黄裳，元吉。”《象》曰：“黄裳元吉，文在中也。”',
    imagery: '居尊位而能守中谦下、文德在中，传统象意提示学业上以沉稳谦逊与扎实内功为本，不骄不躁',
  },
  '2:6': {
    labelNote: '《周易·坤卦》上六爻辞、《象》',
    original: '上六爻辞：“龙战于野，其血玄黄。”《象》曰：“龙战于野，其道穷也。”',
    imagery: '阴柔至极而失和，传统象意提示注意避免身心透支或内部冲突失衡，及时减压回归平稳节奏。本次为上六单独动，并非六爻皆动，不套用用六口径',
  },
  '1:yong': {
    labelNote: '《周易·乾卦》用九辞、《象》',
    original: '用九辞：“见群龙无首，吉。”《象》曰：“用九，天德不可为首也。”',
    imagery: '刚健而能谦和变通、不独占刚强。本版仅在六爻皆动模式下参考此句，不自动换算为考试吉凶或成绩',
  },
  '2:yong': {
    labelNote: '《周易·坤卦》用六辞、《象》',
    original: '用六辞：“利永贞。”《象》曰：“用六永贞，以大终也。”',
    imagery: '以持久守正而善终。本版仅在六爻皆动模式下参考此句，不自动换算为考试吉凶或成绩',
  },
}

const RELATION_LABELS: Record<ElementRelation, string> = {
  比和: '比和',
  用生体: '用生体',
  体克用: '体克用',
  体生用: '体生用',
  用克体: '用克体',
}

const BODY_USE_CLASSICAL_EXPLANATION: Record<ElementRelation, string> = {
  比和: '体用同属一种五行，传统称为“比和”，可观察自身准备节奏与所问之事是否协调一致',
  用生体: '用卦五行生体卦五行，传统称为“用生体”，可观察已有学习条件与常规支持如何辅助自身积累',
  体克用: '体卦五行克用卦五行，传统称为“体克用”，偏向可主动拆解与应对眼前难点，但不等于必然达标',
  体生用: '体卦五行生用卦五行，传统称为“体生用”，传统上提示精力有所耗泄，宜留意投入分配与作息边界',
  用克体: '用卦五行克体卦五行，传统称为“用克体”，传统上提示压力与阻力偏重，宜先核实具体困难、稳住步伐',
}

const RELATION_HEADLINE_HINT: Record<ElementRelation, string> = {
  比和: '体用比和，宜稳扎根基、同频推进',
  用生体: '用生体，宜梳理可用支持、踏实积累',
  体克用: '体克用，宜主动拆解难点、守正笃行',
  体生用: '体生用，宜分清主次、防精力过度耗散',
  用克体: '用克体，宜先核实阻力、稳住节奏',
}

const SEASONAL_EXPLANATION: Record<SeasonalState, string> = {
  旺: '时令正旺，传统象意偏向主体气力相对充足，仍需踏实核验细节，不可掉以轻心',
  相: '时令得相，传统象意偏向处于有生扶的态势，宜把握节奏稳步推进',
  休: '时令处休，传统象意偏向宜休整蓄力、稳步调养，不宜硬拼消耗',
  囚: '时令处囚，传统象意偏向易受掣肘或施展受限，宜先理顺基础与外部条件',
  死: '时令处死，传统象意偏向气势较弱，更宜回归基础、稳守可控范围，不作吉凶定论',
}

const STAGE_ACTION_HINT: Record<AcademicStage, string> = {
  中考: '对照当地中考考试说明与日常模考记录，把薄弱学科拆成每周可核实的具体知识点。',
  高考: '依据最新考试大纲与历次真题错题分布，区分“已稳拿分”与“仍易失分”的模块，依次查漏。',
  其他考试: '先核实考试安排、评分规则与大纲范围，把复习重点落到真实考查内容上。',
  日常学习: '把当前课程或阶段目标拆成可检查的小任务，用实际练习与复述检验掌握情况。',
  未指定: '先明确具体是准备哪一门考试或哪一段学习任务，再对照客观进度安排下一步。',
}

function normalizeQuestion(question: string): string {
  return typeof question === 'string' ? question.replace(/\s+/g, ' ').trim() : ''
}

function stripTrailingPeriod(text: string): string {
  return text.replace(/[。！？]+$/, '')
}

function trigramLabel(trigram: Trigram): string {
  return `${trigram.name}（${trigram.nature}）`
}

export function isAcademicQuestion(question: string): boolean {
  const normalized = normalizeQuestion(question)
  if (!normalized) return false
  if (NON_ACADEMIC_NEGATION_PREFIX.test(normalized)) return false
  if (STRONG_ACADEMIC_PATTERN.test(normalized)) {
    if (
      /(暗恋|喜欢|恋爱|表白|结婚|缘分|复合|分手)/.test(normalized)
      && !/(考试|学业|学习|成绩|学校|作业|复习|备考|中考|高考|考研|论文|毕业|上课|课程|课业|分班|升学|录取|志愿)/.test(normalized)
      && /(老师|同学|班主任|导师)/.test(normalized)
    ) {
      return false
    }
    return true
  }

  if (/(有待考证|值得考证|无从考证|真实考证|史料考证)/.test(normalized) && !/(考试|考证|考级|学业|学习)/.test(normalized)) {
    return false
  }
  if (/成绩/.test(normalized) && (!NON_ACADEMIC_SCORE_CONTEXT.test(normalized) || STUDENT_CUE_OVERRIDE.test(normalized))) {
    return true
  }
  if (/(录取|投档)/.test(normalized) && (!NON_ACADEMIC_ADMISSION_CONTEXT.test(normalized) || SCHOOL_ADMISSION_OVERRIDE.test(normalized))) {
    return true
  }
  if (/(期中|期末)/.test(normalized) && (!NON_ACADEMIC_TERM_CONTEXT.test(normalized) || STUDENT_CUE_OVERRIDE.test(normalized))) {
    return true
  }
  if (/志愿/.test(normalized) && (!/志愿者/.test(normalized) || /(填报|高考|中考|升学|录取|学校)/.test(normalized))) {
    return true
  }
  if (/(论文|答辩)/.test(normalized) && (!NON_ACADEMIC_LAW_DEFENSE_CONTEXT.test(normalized) || ACADEMIC_THESIS_OVERRIDE.test(normalized))) {
    return true
  }
  if (/分数/.test(normalized) && !/(感情|恋爱|婚姻|长相|颜值|满意|酒店|餐厅|菜品|服务|打分)/.test(normalized)) {
    return true
  }
  if (/通知书/.test(normalized) && !/(律师|法院|催款|拆迁|解聘|离职|面试|体检|税务|处罚)/.test(normalized)) {
    return true
  }
  if (/学校/.test(normalized) && (!NON_ACADEMIC_BUSINESS_SCHOOL_CONTEXT.test(normalized) || STUDENT_CUE_OVERRIDE.test(normalized))) {
    return true
  }
  if (/上岸/.test(normalized) && (!NON_ACADEMIC_ROMANCE_CONTEXT.test(normalized) || STUDENT_CUE_OVERRIDE.test(normalized))) {
    return true
  }
  if (/(排名|名次)/.test(normalized) && (!NON_ACADEMIC_RANK_CONTEXT.test(normalized) || STUDENT_CUE_OVERRIDE.test(normalized))) {
    return true
  }
  if (/班主任/.test(normalized) && !NON_ACADEMIC_ROMANCE_CONTEXT.test(normalized)) {
    return true
  }
  if (/导师/.test(normalized) && !/(人生导师|创业导师|投资导师)/.test(normalized)) {
    return true
  }
  if (/(同学)/.test(normalized) && !NON_ACADEMIC_ROMANCE_CONTEXT.test(normalized) && /(复习|一起|沟通|相处|关系|学习|考试|成绩|班级|同班)/.test(normalized)) {
    return true
  }
  if (/(数学|语文|英语|物理|化学|政治|历史|地理|生物)考|(?:能考|会考|要考|去考|怕考|想考|在考|刚考|没考|再考|大考|小考)/.test(normalized)) {
    return true
  }
  return false
}

export function extractAcademicContext(question: string): AcademicQuestionContext {
  const normalized = normalizeQuestion(question)
  let subject: InquirySubject = '未说明'
  let subjectDetail: string | null = null

  const familyMatch = normalized.match(FAMILY_RELATION_PATTERN)
  const otherPersonMatch = normalized.match(OTHER_PERSON_PATTERN)
  const hasProxyPrefix = PROXY_PREFIX_PATTERN.test(normalized)

  if (familyMatch) {
    subject = '家人或亲友'
    subjectDetail = familyMatch[1]
  } else if (otherPersonMatch && !SELF_SUBJECT_PATTERN.test(normalized.replace(otherPersonMatch[1], ''))) {
    subject = '其他人'
    subjectDetail = otherPersonMatch[1]
  } else if (hasProxyPrefix || /(替他人|帮人问|代问他人|替人问|问他人)/.test(normalized)) {
    subject = '其他人'
    subjectDetail = '他人'
  } else if (SELF_SUBJECT_PATTERN.test(normalized)) {
    subject = '本人'
  }

  let stage: AcademicStage = '未指定'
  if (/中考|初升高/.test(normalized)) {
    stage = '中考'
  } else if (/高考|高招|普招|填报志愿|志愿填报|报志愿/.test(normalized)) {
    stage = '高考'
  } else if (/(考研|考硕|考博|考公|公考|国考|省考|考编|事业编|公务员|教资|教师资格|资格证|考证|考级|期末|期中|模考|模拟考|会考|学考|学业水平|小升初|专升本|艺考|法考|雅思|托福|四六级|CET|IELTS|TOEFL|GRE|GMAT|SAT|复试|初试|笔试|考场|考试|分数|成绩|录取|志愿|上岸)/.test(normalized)) {
    stage = '其他考试'
  } else if (/(学习|学业|读书|复习|备考|功课|课业|作业|上课|偏科|论文|答辩|保研|推免|留学|专业|学校|高中|初中|大学|研究生|硕士|博士)/.test(normalized)) {
    stage = '日常学习'
  }

  const subjectLabel = subject === '家人或亲友'
    ? (subjectDetail ? `代问家人或亲友（${subjectDetail}）` : '代问家人或亲友')
    : subject === '其他人'
      ? (subjectDetail && subjectDetail !== '他人' ? `代问他人（${subjectDetail}）` : '代问他人')
      : subject === '本人'
        ? '本人'
        : '未明确说明对象'

  const explicitPredictionAsk = EXPLICIT_PREDICTION_ASK_PATTERN.test(normalized)

  return { subject, subjectDetail, subjectLabel, stage, explicitPredictionAsk }
}

function computeBodyUseRelation(body: Trigram, use: Trigram): ElementRelation {
  const relation = elementRelation(body.element, use.element)
  return { same: '比和', generates: '体生用', generated: '用生体', controls: '体克用', controlled: '用克体' }[relation] as ElementRelation
}

function compareTrigramToBody(trigram: Trigram, body: Trigram): string {
  const rel = elementRelation(body.element, trigram.element)
  return {
    same: '比和',
    generates: '体生（耗泄）',
    generated: '生扶体卦',
    controls: '体克（可制）',
    controlled: '克体（制约）',
  }[rel]
}

function compareChangedUseToBody(changedUse: Trigram, body: Trigram): string {
  const rel = elementRelation(changedUse.element, body.element)
  return {
    same: '比和',
    generates: '变生体（生扶体卦）',
    generated: '体生变（体气泄之）',
    controls: '变克体（对体有制约）',
    controlled: '体克变（体可制变）',
  }[rel]
}

function safeMovingLine(movingLine: number): 1 | 2 | 3 | 4 | 5 | 6 {
  if (movingLine >= 1 && movingLine <= 6 && Number.isInteger(movingLine)) {
    return movingLine as 1 | 2 | 3 | 4 | 5 | 6
  }
  return 1
}

function hexagramAcademicTheme(hexagram: Hexagram): string {
  return HEXAGRAM_ACADEMIC_THEMES[hexagram.number] || `${hexagram.upper.theme}与${hexagram.lower.theme}`
}

function getScripture(hexagram: Hexagram, movingLine: 1 | 2 | 3 | 4 | 5 | 6, isAllChanging: boolean): ExamReadingResult['scripture'] {
  if (isAllChanging) {
    const yong = hexagram.text.yong
    if (yong) {
      const classicalYong = CLASSICAL_SCRIPTURES[`${hexagram.number}:yong`]
      const label = classicalYong
        ? `本卦「${hexagram.fullName}」· 六爻皆动参考「${yong.label}」（${classicalYong.labelNote}与离线白话）`
        : `本卦「${hexagram.fullName}」· 六爻皆动参考「${yong.label}」（离线白话）`
      const text = classicalYong
        ? `${classicalYong.original}｜离线白话：${yong.text}`
        : `${yong.text}（本卦白话卦辞：${stripTrailingPeriod(hexagram.text.judgment)}。）`
      const interpretation = `${classicalYong ? `${classicalYong.imagery}。` : '本条为离线白话经文释义（非逐字古文）。'}离线白话经文原文：${yong.text}须明确说明：本版先天起卦余六仅为第6爻单独变化，并非六爻皆动；此仅在记录明确处于六爻皆动模式时保留经文参考，不自动换算为吉凶、分数或录取结论。`
      return { label, text, interpretation }
    }
    return {
      label: `本卦「${hexagram.fullName}」· 六爻皆动离线白话卦辞`,
      text: hexagram.text.judgment,
      interpretation: `本卦处于六爻皆动模式且无“用九/用六”专辞。离线白话卦辞原文：${hexagram.text.judgment}本版先天起卦余六仅为第6爻单独变化，并非六爻皆动；此处保留离线白话卦辞供传统义理阅读（非逐字古文），不强行划分体用，也不直断考试结果。`,
    }
  }

  const lineEntry = hexagram.text.lines[movingLine - 1] || { label: POSITIONS[movingLine - 1], text: hexagram.text.judgment }
  const classicalQuote = CLASSICAL_SCRIPTURES[`${hexagram.number}:${movingLine}`]
  const remainderSixNote = movingLine === 6
    ? (hexagram.text.yong
        ? `本次动爻由余六得出，为「${lineEntry.label}」单独变化，并非六爻皆动，故不套用「${hexagram.text.yong.label}」口径。`
        : '本次动爻由余六得出，为上爻（第6爻）单独变化，并非六爻皆动。')
    : ''

  if (classicalQuote) {
    return {
      label: `本卦「${hexagram.fullName}」· 动爻「${lineEntry.label}」（${classicalQuote.labelNote}与离线白话爻辞）`,
      text: `${classicalQuote.original}｜离线白话爻辞：${lineEntry.text}`,
      interpretation: `${classicalQuote.imagery}。离线白话爻辞原文：${lineEntry.text}${remainderSixNote}以上用于传统象意与学业反思参考，不输出具体成绩或录取保证。`,
    }
  }

  return {
    label: `本卦「${hexagram.fullName}」· 动爻「${lineEntry.label}」离线白话爻辞`,
    text: `${lineEntry.text}（本卦白话卦辞：${stripTrailingPeriod(hexagram.text.judgment)}。）`,
    interpretation: `本条引用项目内置的离线白话爻辞与卦辞（属现代汉语白话释义，非逐字古文）。本卦「${hexagram.fullName}」呈“${hexagramAcademicTheme(hexagram)}”之象，${POSITIONS[movingLine - 1]}动提示观察当前学业节奏中的重点与调整空间。离线白话爻辞原文：${lineEntry.text}${remainderSixNote}经文用于义理反思参考，不直接对应现实成绩或录取结果。`,
  }
}

export function createExamReading(computation: CastComputation, question: string): ExamReadingResult | null {
  if (!isAcademicQuestion(question)) return null

  const normalizedQuestion = normalizeQuestion(question)
  const context = extractAcademicContext(normalizedQuestion)
  const { hexagram, nuclear, changed, calendar } = computation
  const movingLine = safeMovingLine(computation.movingLine)
  const isAllChanging = computation.bodyUseMode === 'all-changing' || !computation.body || !computation.use
  const body = isAllChanging ? null : computation.body
  const use = isAllChanging ? null : computation.use
  const movingSide = isAllChanging ? null : (computation.movingSide || (movingLine <= 3 ? 'lower' : 'upper'))
  const monthBranch = calendar?.monthBranch || '当月'
  const monthEl: FiveElement = calendar?.monthElement || '土'
  const movingYao = hexagram.text.lines[movingLine - 1] || { label: POSITIONS[movingLine - 1], text: hexagram.text.judgment }
  const posInfo = MOVING_LINE_POSITION_IMAGERY[movingLine]
  const upperImg = TRIGRAM_ACADEMIC_IMAGERY[hexagram.upper.name] || TRIGRAM_ACADEMIC_IMAGERY.乾
  const lowerImg = TRIGRAM_ACADEMIC_IMAGERY[hexagram.lower.name] || TRIGRAM_ACADEMIC_IMAGERY.坤
  const nuclearTheme = hexagramAcademicTheme(nuclear)
  const changedTheme = hexagramAcademicTheme(changed)

  let relation: ElementRelation | null = null
  let bodySeason: SeasonalState | null = null
  let nuclearUpperRel = ''
  let nuclearLowerRel = ''
  let changedUse: Trigram | null = null
  let changedStatic: Trigram | null = null
  let changedUseRel = ''

  if (body && use && !isAllChanging) {
    relation = computeBodyUseRelation(body, use)
    bodySeason = seasonalState(body.element, monthEl)
    nuclearUpperRel = compareTrigramToBody(nuclear.upper, body)
    nuclearLowerRel = compareTrigramToBody(nuclear.lower, body)
    if (movingSide === 'lower') {
      changedUse = changed.lower
      changedStatic = changed.upper
    } else {
      changedUse = changed.upper
      changedStatic = changed.lower
    }
    changedUseRel = compareChangedUseToBody(changedUse, body)
  }

  // 1. headline
  let headline: string
  if (isAllChanging) {
    headline = `「${hexagram.fullName}」· 六爻皆动，守正审势（学业象意参考）`
  } else if (hexagram.number === 39 && movingLine === 5) {
    headline = `「水山蹇」· 蹇难之中守中持节，${RELATION_LABELS[relation!]}宜主动拆解`
  } else {
    headline = `「${hexagram.fullName}」· ${RELATION_HEADLINE_HINT[relation!]}`
  }

  // 2. summary
  const isProxy = context.subject === '家人或亲友' || context.subject === '其他人'
  const examLabel = context.stage === '未指定' ? '学业与考试' : context.stage
  const proxyWho = context.subjectDetail && context.subjectDetail !== '他人'
    ? context.subjectDetail
    : (context.subject === '家人或亲友' ? '家人或亲友' : '他人')
  const subjectIntro = isProxy
    ? `代问${examLabel}（${proxyWho}），分清起卦代问者、所问考生与所问事项`
    : context.subject === '本人'
      ? `本人所问“${examLabel}”象意`
      : `“${examLabel}”象意（未说明对象，不替你推定）`

  const movingSummaryText = movingLine === 6
    ? `上爻（${movingYao.label}）动`
    : `${movingYao.label}动`
  const hexagramOverview = isAllChanging
    ? `本卦「${hexagram.fullName}」六爻皆动（非本版余六），互「${nuclear.fullName}」、变「${changed.fullName}」，不自动划分体用。`
    : `本卦「${hexagram.fullName}」${movingSummaryText}，互「${nuclear.fullName}」、变「${changed.fullName}」，体卦${body!.name}（${body!.element}）、用卦${use!.name}（${use!.element}）为${RELATION_LABELS[relation!]}，${monthBranch}月令下体${body!.element}为“${bodySeason}”。`

  const summary = `${subjectIntro}；${hexagramOverview}`

  // 3. scripture
  const scripture = getScripture(hexagram, movingLine, isAllChanging)

  // 4. factors (strictly separating classical vs convention!)
  const factors: ExamReadingFactor[] = []

  factors.push({
    label: '问事对象与学业阶段',
    value: `${context.subjectLabel} · ${context.stage === '未指定' ? '未指定阶段' : context.stage}`,
    explanation: isProxy
      ? `问题涉及起卦代问者、所问考生${context.subjectDetail && context.subjectDetail !== '他人' ? `（${context.subjectDetail}）` : ''}与所问事项（${examLabel}）三层角色。《梅花易数》卷一“象数易理篇之一·为人占”有“凡为人占，其例不一”原文，但卷一二并无“代问他人现代考试”的统一模板。本版保守约定：体卦以所问考生为核心关注对象、用卦对应考试事项，属本版明示约定而非古籍定法；且严格按起卦动爻划分体用，${context.subject === '家人或亲友' && context.subjectDetail ? `不因“${context.subjectDetail}”等亲属称谓以兑（少女）或离（中女）改写本卦体用` : '不因代问称谓以兑（少女）或离（中女）改写本卦体用'}。`
      : `《梅花易数》卷二“求名占第九”有“以体为主，用为名”等原文，但并非现代考试分数或录取公式；本次按${context.subjectLabel}所问的“${examLabel}”主题提供象意反思，属于本版明示的主题映射，并非古籍统一模板。`,
    basis: 'convention',
  })

  if (body && use && relation && bodySeason) {
    factors.push({
      label: '体用与五行生克',
      value: `体卦${body.name}（${body.element}） / 用卦${use.name}（${use.element}） · ${RELATION_LABELS[relation]}`,
      explanation: `动爻在${movingSide === 'lower' ? `下卦（初至三爻），故上卦${body.name}为体、下卦${use.name}为用` : `上卦（四至上爻），故下卦${body.name}为体、上卦${use.name}为用`}，用卦取自本卦。依《梅花易数》卷二“体用总诀”“体卦为主，用卦为事”与卷二“体用”所载规则，${BODY_USE_CLASSICAL_EXPLANATION[relation]}。这是传统象意参考，不直接对应现实分数或录取结果。`,
      basis: 'classical',
    })

    factors.push({
      label: '月令衰旺（本版五态约定）',
      value: `${monthBranch}月令（${monthEl}旺） · 体${body.element}为${bodySeason}`,
      explanation: `《梅花易数》卷二“衰旺论”有“既明生克，当看衰旺”的原文依据；体卦${body.name}属${body.element}，在${monthBranch}月令（${monthEl}旺）下按传统时令分类的本版五态查表记为“${bodySeason}”。${SEASONAL_EXPLANATION[bodySeason]}须明确说明：完整五态查表属本版实现约定，不逐项挂为古籍原文，更不等同于实际考试成败。`,
      basis: 'convention',
    })
  } else {
    factors.push({
      label: '六爻皆动与体用口径',
      value: '六爻皆动 · 本版不自动划分体用',
      explanation: '本版先天起卦余六仅指第6爻单独变化、并非六爻皆动（按通行实现约定，非《梅花易数》卷一“爻以六除”逐字原文）；若记录为六爻皆动，本版不强行划分体用，也不将未核实的推测冒充古法标准。',
      basis: 'convention',
    })
  }

  factors.push({
    label: '本卦与动爻经文象意',
    value: isAllChanging ? `${hexagram.fullName} · 六爻皆动参考` : `${hexagram.fullName} · ${movingYao.label}动`,
    explanation: hexagram.number === 39 && movingLine === 5 && !isAllChanging
      ? `本卦「水山蹇」（上坎水下艮山）五爻动。依《周易·蹇卦》九五爻辞“大蹇，朋来”及《小象》曰“大蹇朋来，以中节也”（原句、离线白话及同卦《彖》传、《大象》辅助背景已列上方，精确来源见《周易·蹇卦》），传统义理重在艰难之中守中持节、反身修德，可移作学业反思参考，无现场外应时不补造具体人物事件，也不可把“以中节也”附会为中考双关。`
      : isAllChanging
        ? `本卦「${hexagram.fullName}」（上卦${hexagram.upper.name}为${hexagram.upper.nature}、下卦${hexagram.lower.name}为${hexagram.lower.nature}），离线白话卦辞详见上方（非逐字古文）。`
        : `本卦「${hexagram.fullName}」（上卦${hexagram.upper.name}为${hexagram.upper.nature}、下卦${hexagram.lower.name}为${hexagram.lower.nature}，传统象意偏向“${hexagramAcademicTheme(hexagram)}”），${posInfo.stage}（${movingYao.label}），离线白话爻辞详见上方（本卦白话卦辞：“${stripTrailingPeriod(hexagram.text.judgment)}”，属离线白话释义而非逐字古文）。`,
    basis: 'classical',
  })

  const qianKunNuclearNote = hexagram.number === 1 || hexagram.number === 2
    ? '另《梅花易数》卷一“互卦起例”载有“乾坤无互，互其变卦”的异说，本版仍按中四爻取互、未采用该例外。'
    : ''
  factors.push({
    label: '互卦结构（过程参考）',
    value: `${nuclear.fullName}（上互${nuclear.upper.name}·${nuclear.upper.element} / 下互${nuclear.lower.name}·${nuclear.lower.element}）`,
    explanation: `互卦取本卦二三四爻为下互、三四五爻为上互，得「${nuclear.fullName}」。《梅花易数》卷二“体用总诀”有“互乃中间之应，变乃末后之期”的传统位置依据，其离线白话卦辞为“${stripTrailingPeriod(nuclear.text.judgment)}”，可作为观察学习过程的参照。${qianKunNuclearNote}`.trim(),
    basis: 'classical',
  })

  if (body && !isAllChanging) {
    factors.push({
      label: '互卦上下五行比较（本版约定）',
      value: `上互${nuclear.upper.name}（${nuclear.upper.element}）${nuclearUpperRel} / 下互${nuclear.lower.name}（${nuclear.lower.element}）${nuclearLowerRel}`,
      explanation: `《梅花易数》卷二“体用”明言“互变亦用也”；本版将互卦上互（${nuclear.upper.name}属${nuclear.upper.element}）与下互（${nuclear.lower.name}属${nuclear.lower.element}）分别同体卦（${body.name}属${body.element}）作五行生克比较，得“上互${nuclearUpperRel}、下互${nuclearLowerRel}”。这是本版公开采用的约定比较，不称为唯一古法算法。`,
      basis: 'convention',
    })
  }

  factors.push({
    label: '变卦结构（变化参考）',
    value: `${changed.fullName}（动爻阴阳相换）`,
    explanation: isAllChanging
      ? `变卦为「${changed.fullName}」，动爻阴阳相换见《梅花易数》卷一“爻以六除”，卷二“体用总诀”有“变乃末后之期”的传统位置依据，离线白话卦辞为“${stripTrailingPeriod(changed.text.judgment)}”，不等同于已确定的结果。`
      : `本卦第 ${movingLine} 爻由${hexagram.lines[movingLine - 1] ? '阳变阴' : '阴变阳'}，得变卦「${changed.fullName}」${movingLine === 6 ? '（余六取上爻单独变化，非六爻皆动）' : ''}。动爻阴阳相换见《梅花易数》卷一“爻以六除”，卷二“体用总诀”有“变乃末后之期”的传统位置依据，离线白话卦辞为“${stripTrailingPeriod(changed.text.judgment)}”，不等同于既定成绩或录取结果。`,
    basis: 'classical',
  })

  if (body && changedUse && changedStatic && !isAllChanging) {
    factors.push({
      label: '变卦五行比较（本版约定）',
      value: `原用卦位置变为${changedUse.name}（${changedUse.element}） · 相对体卦${changedUseRel}`,
      explanation: `《梅花易数》卷二“体用”明言“互变亦用也”；本版取原用卦位置在变卦中对应的三爻卦（${changedUse.name}属${changedUse.element}）与体卦（${body.name}属${body.element}）作五行比较，得“${changedUseRel}”；变卦另一三爻卦为${changedStatic.name}（${changedStatic.element}）。须明确说明：这是本版明示的变用五行比较口径，不称为唯一古法算法，须结合现实学业情况一并考量。`,
      basis: 'convention',
    })
  }

  factors.push({
    label: '外应缺失与边界',
    value: '无现场外应 · 不补造具体人物事件',
    explanation: '《梅花易数》卷二“静占”载“凡占在静室，无所闻见，则无外卦，即不论外卦”，但原文后段尚有“但以全卦年月日值五行衰旺之气，以体用决之”；本版未实现全卦年月日值五行衰旺与完整古籍静占，仅按所选单一月令与本卦体用作有限简化，且未采集现场声色、人物与偶然动静等外应，不补造具体人物与突发事件。',
    basis: 'convention',
  })

  // 5. process (互卦过程 + 明确标注的本版互卦五行比较)
  const nuclearUpperImg = TRIGRAM_ACADEMIC_IMAGERY[nuclear.upper.name] || upperImg
  const nuclearLowerImg = TRIGRAM_ACADEMIC_IMAGERY[nuclear.lower.name] || lowerImg
  const processElementNote = body && !isAllChanging
    ? `按本版明示的互卦上下五行比较约定，上互${nuclear.upper.name}（${nuclear.upper.element}）相对体卦${body.name}（${body.element}）为“${nuclearUpperRel}”，下互${nuclear.lower.name}（${nuclear.lower.element}）相对体卦为“${nuclearLowerRel}”；须注意这种上下五行比较属于本版约定、并非唯一古法，仅用于辅助检视过程节奏。`
    : '本次为六爻皆动状态，本版不强行以体卦与互卦作五行生克比较，仅保留互卦传统过程象意作参考。'

  const nuclearDimensionText = nuclear.upper.name === nuclear.lower.name
    ? `可从“${nuclearUpperImg.keyword}”这一核心维度并结合上下同气相呼应的特点检视中间环节`
    : `可从“${nuclearUpperImg.keyword}”与“${nuclearLowerImg.keyword}”两个维度检视中间环节`

  const process = `过程参考取自互卦「${nuclear.fullName}」（上互${trigramLabel(nuclear.upper)}，下互${trigramLabel(nuclear.lower)}），传统象意偏向“${nuclearTheme}”。在备考或学习推进中，${nuclearDimensionText}，互卦离线白话卦辞亦提示“${stripTrailingPeriod(nuclear.text.judgment)}”。${processElementNote}本版无现场外应，不据此补造过程中的具体人物或突发事件。`

  // 6. outcome (变卦 + 动爻象意 + 适用条件 + 严禁成绩/录取/准确率/概率)
  const isJian95 = hexagram.number === 39 && movingLine === 5 && !isAllChanging
  const changedUpperImg = TRIGRAM_ACADEMIC_IMAGERY[changed.upper.name] || upperImg
  const changedLowerImg = TRIGRAM_ACADEMIC_IMAGERY[changed.lower.name] || lowerImg
  const polarityNote = !isAllChanging
    ? (hexagram.lines[movingLine - 1]
        ? `动爻${movingYao.label}属阳爻发动，偏于在主动推进或明确要求中作出调整；`
        : `动爻${movingYao.label}属阴爻发动，偏于在细节落实与节奏收敛中逐步转化；`)
    : ''

  const changedElementNote = body && changedUse && !isAllChanging
    ? `原用卦位置由${use!.name}（${use!.element}）变为${changedUse.name}（${changedUse.element}），按本版变用五行比较约定相对体卦${body.name}（${body.element}）为“${changedUseRel}”（此为本版约定，非唯一古法）。`
    : '本次处于六爻皆动状态，本版不以单一变用五行公式作推断。'

  const specialConditionNote = isJian95
    ? '就水山蹇九五“大蹇，朋来”与《小象》“以中节也”而言，“先难后助”为本版传统取象概括，既非《周易·蹇》原句，亦非《梅花易数》原句（卷二“体用总诀”“用吉变凶者，先吉后凶；用凶变吉者，先凶后吉”系就用卦与变卦生克先后而言），不可将“以中节也”附会为中考双关；其适用条件在于：先正视眼前实际存在的学业阻力，自身稳住中道与准备节度，并主动核实利用既有学习资料与常规求助渠道（缺乏对应经文依据时不套用）。本版无现场外应，不补造具体人物相助，也不直断分数或录取结果。'
    : `若将“${hexagram.fullName}”${isAllChanging ? '' : movingYao.label}与变卦「${changed.fullName}」（偏向“${changedTheme}”）结合来看，传统象意提示后续可重点在“${changedUpperImg.keyword}”与“${changedLowerImg.keyword}”上作务实调整。这类象意倾向的前提是把反思落实到真实复习与客观核验上，缺少现场外应时不补造具体人物事件，也不代表现实考试结果。`

  const predictionAskNote = context.explicitPredictionAsk
    ? '你的问题中涉及具体分数、录取或通过概率，本版明确不提供此类预测或概率估算，实际结果须以真实准备与官方公布为准。'
    : '传统象意只反映倾向与反思条件，不输出具体成绩、不作录取保证，也不提供准确率或伪精确概率。'

  const remainderSixOutcomeNote = movingLine === 6 && !isAllChanging
    ? `本次动爻由余六得出，表示第6爻（${movingYao.label}）单独变化，并非六爻皆动。`
    : ''

  const outcome = `变化参考取自变卦「${changed.fullName}」（上${trigramLabel(changed.upper)}下${trigramLabel(changed.lower)}），离线白话卦辞提示“${stripTrailingPeriod(changed.text.judgment)}”。${polarityNote}${posInfo.meaning}。${remainderSixOutcomeNote}${changedElementNote}${specialConditionNote}${predictionAskNote}`

  // 7. reflectionQuestions
  const subjectQuestion = isProxy
    ? `作为${context.subjectLabel}，目前关于${context.stage === '未指定' ? '这件学业事项' : context.stage}的哪些情况是已核实事实，是否与当事人平和沟通过真实进度与需要，哪些只是担忧或推测？`
    : `围绕这次${context.stage === '未指定' ? '学业事项' : context.stage}，目前已经掌握的客观信息有哪些，哪些还停留在担忧或主观猜测？`

  const trigramReflection = body
    ? (TRIGRAM_ACADEMIC_IMAGERY[body.name]?.reflection || upperImg.reflection)
    : upperImg.reflection

  const secondReflection = isJian95
    ? `面对眼前感到吃力的环节，能否在“${body ? body.theme : hexagram.upper.theme}”与“${lowerImg.keyword}”之间守住合理节度，并分清哪些困难可以通过常规求助与逐项拆解来应对？`
    : `${trigramReflection}在「${hexagram.fullName}」${isAllChanging ? '' : movingYao.label}的象意提醒下，最需要稳住的是哪一环节？`

  const reflectionQuestions = [
    subjectQuestion,
    secondReflection,
    `从过程参考（互卦「${nuclear.fullName}」）到后续调整（变卦「${changed.fullName}」），如果实际进展与预期不同，我准备依据哪些事实及时修正计划？`,
  ]

  // 8. actions (no fabricated people or events!)
  const relationActionMap: Record<ElementRelation, string> = {
    比和: '核对当前学习计划与目标是否一致，保持规律作息与稳定练习节奏，不临时打乱步伐。',
    用生体: '梳理手头已有的教材、错题本与常规答疑渠道，把现有可用的学习条件整理成可执行清单。',
    体克用: '把备考难点拆成可逐项核实的小问题，按优先级依次落实练习，不凭猜测下结论。',
    体生用: '明确每日专注学习的时间上限与休息边界，把精力集中在关键短板，避免无效耗散。',
    用克体: '先核实造成阻力的具体薄弱点与真实原因，稳住基础节奏，不凭焦虑贸然下结论。',
  }
  const proxyTarget = context.subject === '家人或亲友' ? '孩子' : '当事人'
  const subjectAction = isProxy
    ? `与当事人平和核实真实的复习进度与需要，不把卦象判断当作对${proxyTarget}的定论或施压依据，尊重实际努力与官方安排。`
    : upperImg.action

  const lineSpecificAction = isJian95
    ? '把目前感到吃力的环节逐条列明，守住每天可完成的基础目标，必要时按常规渠道主动请教核实，不被动等待。'
    : posInfo.action

  const actions = [
    STAGE_ACTION_HINT[context.stage],
    relation && !isAllChanging ? relationActionMap[relation] : '列出已知复习进度与仍待确认的信息，先稳住基础作息与常规学习步骤。',
    lineSpecificAction,
    subjectAction,
  ]

  // 9. cautions (disclaimers & boundary notices)
  const cautions: string[] = [
    '本解读仅供传统文化象意阅读与学业反思参考，不输出具体成绩、不作录取保证，也不提供准确率或伪精确概率。真实成绩、分数线与录取结果须以考试机构和学校正式公布为准。',
    '本版为纯本地排盘，未采集现场外应，不补造具体人物（如某位老师、亲友或同学）与具体突发事件，也不虚构考场经过。',
    '古法依据与本版约定已分开标注：本版互卦/变卦上下五行比较、代问他人视角与考试阶段取象均属本版明示约定，不称为唯一古法或古籍统一模板。',
  ]
  if (CRISIS_DISTRESS_PATTERN.test(normalizedQuestion)) {
    cautions.unshift('若此刻有伤害自己或轻生的念头，请优先保证安全，立即联系身边可信赖的人以及当地急救或心理援助服务；本地卦象解读不能替代现实紧急支持。')
  }
  if (isProxy) {
    const examantText = context.subjectDetail && context.subjectDetail !== '他人' ? `（${context.subjectDetail}）` : ''
    const kinshipGuard = context.subject === '家人或亲友' && context.subjectDetail
      ? `，且不因“${context.subjectDetail}”等亲属称谓以兑（少女）或离（中女）改写体用`
      : '，且不以兑（少女）或离（中女）改写体用'
    cautions.push(`本次属于代问他人学业。起卦代问者、所问考生${examantText}与所问考试事项在本版中分开标示；体卦以所问考生为核心关注对象、用卦对应考试事项属本版保守约定${kinshipGuard}。不要把卦象当作对${proxyTarget}的定论或施压依据，应先通过平和沟通与客观事实了解真实需要。《梅花易数》卷一“象数易理篇之一·为人占”虽有“凡为人占，其例不一”，但卷一二并无统一的现代考试代问模板。`)
  } else if (context.subject === '未说明') {
    cautions.push('问题中未明确写明所问对象是本人还是他人，本版不替你推定；如为代问他人，建议在问题中写明对象与关系。')
  }
  if (isJian95) {
    cautions.push('“先难后助”为本版结合水山蹇九五所作的传统取象概括，既非《周易·蹇》原句，亦非《梅花易数》原句，不可将“以中节也”附会为中考双关；缺乏对应经文依据时不套用。')
  }
  if (movingLine === 6 && !isAllChanging) {
    cautions.push(`本次动爻按本版通行实现约定由余六取上爻得出，表示第6爻（${movingYao.label}）单独变化，并非六爻皆动，不套用六爻皆动或用九、用六的断法。`)
  }
  if (relation === '用克体') {
    cautions.push('本次体用关系为“用克体”。即便《梅花易数》卷二“求名占第九”有“用克体，名不可成”一类传统术数断语，也不可直接换算为现实“成绩不成”或“不能录取”；实际情况须结合真实备考与官方信息判断。')
  }
  if (context.explicitPredictionAsk) {
    cautions.push('你的问题涉及具体分数、录取或通过概率预期；本版明确拒绝预测分数或录取保证，也不给出概率或准确率数字。')
  }
  if (calendar?.warnings?.length) {
    for (const warning of calendar.warnings) {
      if (!cautions.includes(warning)) cautions.push(warning)
    }
  }

  // 10. conventions
  const conventions: string[] = [
    '古法参考：体用依动爻所在三爻卦划分（用卦取自本卦），结合体用五行生克、《梅花易数》卷二“衰旺论”“既明生克，当看衰旺”的衰旺原则、互卦/变卦结构及《周易》经文与离线白话爻辞作传统象意参考。',
    '本版约定（月令五态与互变五行比较）：本版采用旺相休囚死五态查表，并将互卦上互/下互与变卦原用卦位置对应的三爻卦分别同体卦作五行比较（《梅花易数》卷二“体用”明言“互变亦用也”），均属本版明示实现口径，不称为唯一古法算法。',
    `本版约定（考试与代问取象）：《梅花易数》卷一“象数易理篇之一·为人占”虽有“凡为人占，其例不一”，而卷二“求名占第九”有“以体为主，用为名”“用克体，名不可成”等传统术数断语而非现代考试分数公式；代问时以体卦对应所问考生、用卦对应考试事项，将卦象与动爻象意映射到“${examLabel}”${isProxy ? '及代问他人视角' : ''}，均属本版明示约定，不冒充古籍统一模板，也不以亲属称谓改写体用。`,
    '本版约定（先天起卦兼参经文）：《梅花易数》卷二“占卜总决”主张成卦后先看《周易》爻辞，而紧接“先天后天论”明言“先天卦断吉凶，止以卦论，不甚用《易》之爻辞”；本版在先天起卦基础上兼参动爻经文与离线白话作义理反思，属本版保守取径。',
    '本版约定（余六、静占与非预测边界）：余六取上爻单独变化属本版通行实现约定（非《梅花易数》卷一“爻以六除”逐字原文）；无外应依卷二“静占”不补造外卦，但未实现古籍全卦年月日衰旺与完整静占算法；纯本地固定规则生成，不调用 AI、不补造具体人物事件，不输出具体成绩、录取保证、准确率或伪精确概率。',
  ]
  if (computation.conventions?.length) {
    for (const item of computation.conventions) {
      if (!conventions.includes(item)) conventions.push(item)
    }
  }

  return {
    headline,
    summary,
    scripture,
    factors,
    process,
    outcome,
    reflectionQuestions,
    actions,
    cautions,
    conventions,
    sources: SOURCES.map((item) => ({ ...item })),
  }
}
