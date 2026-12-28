import type { AcademicStage, BasisKind, InquirySubject } from './types'

/**
 * 观梅的中文产品文案。纯常量与计数文案函数，不依赖界面、状态或外部服务。
 * “已保存”“已导入”须在实际写入成功后使用；发起下载不等于文件已保存。
 * 古籍依据、本版口径与生活化提示分别标注，不补造人物、成绩或事件。
 */
export type CopyBasisKind = 'classical' | 'convention' | 'traditional' | 'scripture' | 'reflection'

export const PRODUCT_COPY = {
  brand: '观梅',
  tagline: '古梅花易数',
  localBadge: '本地运行',
  introTitle: '从一件具体的事开始。',
  introDescription: '循可核对的规则起卦，把演算、传统象意与反思提示分开看。',
  historyTitle: '我的卦记',
  historyDescription: '回看当时的问题，补上后来知道的事。',
  guideTitle: '古法说明',
  guideDescription: '查看原文依据、白话释义与本版计算约定。',
  localPrivacy: '问题与记录保存在当前浏览器，不会自动同步到其他设备。',
  footer: '规则可核对，卦记留在本地。',
} as const

export const ACTION_COPY = {
  cast: '起一卦',
  newCast: '重新起卦',
  saveRecord: '保存卦记',
  savedRecord: '已存卦记',
  copyRecord: '复制卦记',
  viewRules: '查看规则与依据',
  viewHistory: '查看卦记',
  retry: '再试一次',
  cancel: '取消',
  close: '关闭',
} as const

export const QUESTION_COPY = {
  label: '你的问题',
  optional: '可选',
  placeholder: '例如：替外甥女问中考，接下来值得留意什么？\n或：这次换工作，我需要先核实什么？',
  helper: '一事一问，写清所问之事。替他人问，可写明对象与关系。',
  optionalHelp: '问题可选。留空时，本版会记录“此刻，有什么值得我留意？”。',
  fallbackTitle: '此刻，有什么值得我留意？',
  tooLong: '问题最多 200 字。请保留具体事项，删去重复描述。',
  subjectReminder: '替他人问事时，请写明为谁问及彼此关系；未说明的，不替你推定。',
  examExample: '替外甥女问中考，接下来值得留意什么？',
  decisionExample: '比较两份工作机会，我该先核实哪些条件？',
  dailyExample: '这次调整学习计划，哪些地方值得留意？',
  focusTip: '可以写明想了解的一个方面：准备过程、可选方案，或需要核实的情况。',
  newQuestion: '换一个问题',
  emptyResultTitle: '尚未起卦',
  emptyResultDescription: '选择起卦方式，填写本次输入。起卦后可核对算式、卦象与解读依据。',
  exampleNote: '古籍算例用于核对计算，不是为你的问题生成的卦象。',
  formErrorSummary: '请按提示修改标出的输入，再起卦。',
  calculating: '正在计算',
  localCaption: '本地计算，不上传问题。',
  timeHelp: '公历输入，按农历年月日与时辰取数。',
  otherMethodsTimeHelp: '按北京时间（UTC+8）输入起卦时间，用于取时数与月令；月令口径可在下方查看。',
} as const

export const INQUIRY_COPY: Readonly<Record<InquirySubject, { label: string; help: string }>> = {
  本人: { label: '本人', help: '这件问题问的是你自己。' },
  家人或亲友: { label: '家人或亲友', help: '请在问题中写明所问对象及关系。' },
  其他人: { label: '其他人', help: '请写明所问对象，不补造对方未提供的信息。' },
  未说明: { label: '未说明', help: '所问对象未说明时，本版不替你推定。' },
}

export const ACADEMIC_STAGE_COPY: Readonly<Record<AcademicStage, string>> = {
  中考: '中考',
  高考: '高考',
  其他考试: '其他考试',
  日常学习: '日常学习',
  未指定: '未指定阶段',
}

export const BASIS_COPY: Readonly<Record<CopyBasisKind, { label: string; description: string }>> = {
  classical: { label: '古籍原文', description: '有原句与出处可查的规则；白话释义另行标注。' },
  convention: { label: '本版约定', description: '本版为完成计算所选的公开口径，不等于古籍统一规定。' },
  traditional: { label: '传统象意', description: '在传统语境下给出的象意参考，不等于已经发生的现实情况。' },
  scripture: { label: '白话释义', description: '离线白话释义，不是逐字古文。' },
  reflection: { label: '本地提示', description: '固定规则给出的生活化反思问题，不是对经历的推断。' },
}

/** 可直接用于 ReadingBasis.kind 与 AcademicReading.sections[].basis；ExamReadingFactor.basis 使用 BASIS_COPY。 */
export const READING_BASIS_LABELS: Readonly<Record<BasisKind, string>> = {
  古籍原文: '古籍原文',
  本版规则: '本版约定',
  本地提示: '本地提示',
}

export const RULE_COPY = {
  classicalCore: '本版以《梅花易数》的先天时间起卦为核心，原文依据、白话释义与本版选择分别标注。',
  conventionIntro: '日界、闰月计数、月令等选择会影响计算或解读。这里列出本次实际采用的口径。',
  originalUnclear: '所列原文未明确这项细节，本版另列采用的口径，不称为唯一古法。',
  exampleBoundary: '现代公历日期只用于匹配古籍算例的干支与农历月日，不表示事件发生于这些日期。算例一致不证明现实预测准确。',
  timeInput: '输入按北京时间（UTC+8）解释，历法核对范围为 1901 至 2099 年。',
  yearChange: '本版年支按农历正月初一换年，不以立春换年。',
  dayChangeZi: '本版在 23:00 起按次日农历日数计算，所选原文未明确换日口径。',
  dayChangeMidnight: '本版在 00:00 换日，按自然日取农历日数。',
  leapSame: '本版闰月按同月数计算，所选原文未明确这一口径。',
  leapNext: '“闰月加一”是本版提供的自定义选项，不作为唯一古法。',
  lunarMonth: '本版默认以农历月配月支判断时令旺衰。',
  solarMonth: '本版按本地历法库提供的节气时刻切换月支。',
  trueSolar: '可选近似真太阳时：先按经度与近似均时差校正，再换算历法和判断日界；不是精密天文历法。',
  longitudeHelp: '填写当地经度，东经为正、西经为负；本版不自动读取位置。',
  twoNumbers: '本版两数起卦：前数为上卦，后数为下卦，两数与时数之和取动爻；这是公开的报数约定，非唯一古法。',
  objectNumber: '本版以所见之物的数量为上卦、起卦时数为下卦，物数与时数之和取动爻。原句中的取数细节另列说明。',
  remainderSix: '整除六时取上爻，表示第六爻单独变化，不是六爻皆动。',
  allChanging: '六爻皆动的记录，本版保留卦象与经文，不自动划分体用或判断吉凶。',
  bodyUse: '体用取自本卦：动爻所在的三爻卦为用，另一卦为体。',
  nuclear: '本版以互卦作为过程参考，不把卦名当成已经发生的经过。',
  changed: '本版以变卦提供变化与后续参考，不把卦名当成既定结果。',
  changedUse: '变用比较取本卦原用卦位置在变卦中对应的三爻卦，再与体卦比较五行。这是本版公开采用的口径，不是唯一的古法变用规则。',
  localReading: '本地解读使用固定规则，不调用 AI，也不推测未提供的人物或事件。',
  proxy: '代问他人时，先记明所问对象、关系与想了解的事。本版采用的代问取象会单独标注，不称为古籍统一模板。',
  academicMapping: '考试与学业的传统象意分条说明来源；将卦象映射到复习、考试等环节，属于本版的解读约定。',
  externalResponse: '本版没有采集现场外应，不补造听到的话、见到的人或突发事件。',
} as const

/** 各条保存状态分开使用，不能用“已保存”代替“已在页面更新”。 */
export const SAVING_COPY = {
  draftSaved: '草稿已保存到当前浏览器。',
  draftPending: '正在保存草稿…',
  draftFailed: '草稿未保存，修改仍留在当前页面。',
  draftUnavailable: '此浏览器无法使用本地存储，关闭页面会丢失当前输入。',
  draftTemporary: '当前草稿只留在页面，关闭后不会保留这次修改。',
  storageUnavailable: '当前浏览器无法使用本地存储。可以继续起卦和复制结果，但关闭页面后记录不会自动保留。',
  writeFailed: '本地保存失败，可能没有可用空间。当前页面仍可使用；请先导出备份，再检查浏览器存储。',
  readFailed: '本地卦记无法读取。为保护原数据，暂不覆盖；请先备份原始存储，再决定是否重置。',
  protectedHistory: '已有本地数据无法读取，修改暂未写入。请先备份原始存储。',
  castSaved: '卦象已生成，卦记已保存到当前浏览器。',
  castUnsaved: '卦象已生成，但尚未保存到本地。当前结果仍可查看与复制。',
  recordSaved: '卦记已保存到当前浏览器。',
  recordUnsaved: '这条卦记尚未保存到本地，修改仍留在当前页面。',
  saveFailed: '未能保存到本地，当前页面中的内容仍在。请先导出备份，再检查浏览器存储。',
  limitReached: '已达到本版卦记数量上限。新结果仍可查看与复制，原记录没有被删除。',
  limitHelp: '请先导出备份，再整理已有卦记。',
  bookmarkSaved: '已收藏此卦，并保存到当前浏览器。',
  bookmarkRemoved: '已取消收藏，并保存到当前浏览器。',
  bookmarkUnsaved: '收藏状态已在页面更新，但尚未保存到本地。',
  privacy: '问题、卦记、收藏与复盘只存在当前浏览器，不会自动同步到其他设备。',
  deleteTitle: '删除这条卦记？',
  deleteDescription: '这条记录将从当前浏览器删除，问题、卦象与复盘都会一并移除。此操作无法撤销，建议先导出备份。',
  deleteConfirm: '删除卦记',
  deleteFailed: '未能删除本地卦记，原记录没有被修改。',
  deleteSuccess: '这条卦记已从当前浏览器删除。',
  clearTitle: '清空当前浏览器的全部卦记？',
  clearDescription: '问题、卦象、收藏与复盘都将删除，此操作无法撤销。建议先导出备份。',
  clearProtectedDescription: '原始存储无法读取。清空会替换原数据，无法撤销；请先备份原始存储。',
  clearConfirm: '确认清空',
  clearFailed: '未能清空本地卦记，原记录没有被修改。',
  clearSuccess: '当前浏览器的卦记已清空。',
  resetTitle: '替换无法读取的原始存储？',
  resetDescription: '将用当前页面中的记录替换原始存储。此操作无法恢复原数据，请先备份原始存储。',
  resetConfirm: '确认替换',
  resetFailed: '重置未成功，原始存储没有被修改。',
  resetSuccess: '已重新保存当前页面中的记录。',
} as const

export const IMPORT_EXPORT_COPY = {
  importLabel: '导入卦记',
  importFileLabel: '选择观梅导出的 JSON 文件',
  exportLabel: '导出卦记',
  backupLabel: '备份原始存储',
  exportHelp: '导出 JSON 备份，包含问题、卦象、收藏和复盘。请妥善保管，避免分享私人内容。',
  importHelp: '选择观梅导出的 JSON 文件。导入时按原始输入重新验算，再合并不同编号的记录。',
  mergeRule: '相同编号的记录保留本地版本，不会被导入文件覆盖。',
  noRecords: '还没有可导出的卦记。',
  exportRequested: '已发起备份下载，请在浏览器中确认文件已保存。',
  exportPrivacy: '备份包含问题与复盘，请妥善保管。',
  exportFailed: '未能发起备份下载，原有卦记没有被修改。',
  backupRequested: '已发起原始存储备份下载，原数据没有被修改。请确认文件已保存。',
  backupUnavailable: '没有可备份的原始存储。',
  rawBackupHelp: '原始存储备份用于保留无法读取的数据，不是已验算的卦记 JSON。',
  legacyPreservation: '旧记录缺少版本或解读依据时，请先备份原数据，不直接删除或覆盖；问题与笔记应一并保留。',
  importReadFailed: '未能读取这个文件。请选择观梅导出的 JSON 备份；原有卦记未被修改。',
  importInvalid: '文件中的卦记格式不正确，无法导入。原有卦记未被修改。',
  importVerificationFailed: '文件中有记录无法按本版规则验算，未导入。原有卦记未被修改。',
  importSaveFailed: '文件已读取，但本地保存失败。原有卦记未被修改，请先备份后再重试。',
  importProtected: '文件已读取，但当前本地存储处于保护状态。请先备份原数据，再处理存储；此次导入未写入。',
  importLimitExceeded: '合并后会超过本版记录上限，此次导入未写入。原有记录未被修改，请先整理或导出备份。',
  importNoAdditions: '没有新增卦记，原有记录未被修改。',
  fileTooLarge: '文件过大。请选择不超过 5 MB 的观梅卦记文件。',
} as const

/** 只传入实际的新增数与重复数；不将文件中的记录总数当作导入成功数。 */
export function importSuccessMessage(added: number, duplicates: number): string {
  if (![added, duplicates].every((count) => Number.isSafeInteger(count) && count >= 0)
    || !Number.isSafeInteger(added + duplicates)) {
    throw new RangeError('导入数量须为非负安全整数，且总数不能超过安全整数范围。')
  }
  if (added === 0) return duplicates === 0
    ? IMPORT_EXPORT_COPY.importNoAdditions
    : `没有新增卦记。已跳过 ${duplicates} 条相同编号的记录，保留本地版本。`
  return duplicates === 0
    ? `已导入 ${added} 条新卦记，原有记录未被覆盖。`
    : `已导入 ${added} 条新卦记；跳过 ${duplicates} 条相同编号的记录，本地版本已保留。`
}

export function recordLimitMessage(limit: number): string {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError('记录上限须为正安全整数。')
  return `本版最多保存 ${limit} 条卦记。请先导出备份，再整理已有记录；原记录未被删除。`
}

export const REFLECTION_COPY = {
  title: '留一条复盘',
  intro: '等事情有了进展，再回来看这一卦。',
  helper: '写下后来知道的事实，也记下你的判断哪里变了。',
  noteLabel: '事后观察',
  placeholder: '后来发生了什么？哪些与原先想的不同？\n我是依据什么作出当时的判断？',
  choiceLegend: '这次解读对我',
  helpful: '有帮助',
  observing: '待观察',
  notApplicable: '不适用',
  choiceHelp: '这里记录的是对你的帮助程度，不是卦象的准确率。',
  save: '保存复盘',
  saved: '复盘已保存到当前浏览器。',
  unsaved: '有尚未保存的复盘修改。',
  notSaved: '复盘已在页面更新，但尚未保存到本地。',
  existing: '已有复盘',
  emptyPrompt: '以后事情有进展，可以回来补记。',
  privacy: '复盘保存在当前浏览器；清除本地数据会一并移除。',
  historyNote: '复盘记录事后的实际观察，不用于证明预测准确。',
  reviewQuestions: [
    '原先的疑问，后来得到答案了吗？',
    '实际发生了什么，哪些只是当时的推测？',
    '哪些帮助或阻力确实出现，哪些没有？',
    '如果再来一次，我会根据哪些事实作出不同的选择？',
  ],
} as const

export const ACADEMIC_COPY = {
  title: '学业与考试象意',
  intro: '先看有出处的传统象意，再看本版采用的取象方式。',
  traditionalLabel: '传统象意',
  conventionLabel: '本版取象',
  localLabel: '本地反思',
  subjectReminder: '替他人问考试时，请写明考生是谁及与你的关系；本版会标明代问取象的口径。',
  subjectUnknown: '问题中未写明考生是谁，请补充“为谁问”及关系。本版不会替你推定。',
  stageUnknown: '如需更有针对性的象意，可写明中考、高考、其他考试，或日常学习。',
  proxyNote: '代问他人与本人问事的主客取象需分开说明，本版不把一种代问口径称为古籍统一定法。',
  traditionalNote: '传统象意须结合本次卦象与动爻，不能把一句卦辞直接读成考试分数。',
  supportImageNote: '“有助”“遇阻”等传统断语是象意参考，须写明依据与适用条件，不写成必然事件。',
  nuclearNote: '本版把互卦作为学习过程的参考，不把它当成已经发生的考试情况。',
  changedNote: '本版把变卦作为后续调整的参考，不将卦名直接换算成录取或落榜。',
  seasonalNote: '月令旺衰是传统时令分类，不单独换算为成绩、成败或成功率。',
  relationNote: '体用生克与本版的变用比较，用于传统象意参考，不代表实际考试结果。',
  externalResponseNote: '没有现场外应时，本版不补造老师、同学、考场消息或偶然事件。',
  reflectionHeading: '可以用象意提醒自己什么',
  actionHeading: '回到学习计划',
  reviewQuestions: [
    '目前已掌握哪些知识点，哪些仍不确定？',
    '复习中的困难是什么，可以向谁求证或寻求帮助？',
    '如果学习进展与预期不同，计划应如何调整？',
  ],
  actions: [
    '把待复习内容按优先级列出来，先解决一个具体薄弱点。',
    '按真实的考试安排与已掌握的学习情况调整计划。',
    '需要帮助时，向老师、家长或其他可信赖的人具体说明困难。',
  ],
  scoreBoundary: '卦象不能推算真实分数、录取线或最终录取结果；这些信息应以考试机构与学校的正式公布为准。',
  actualInfo: '真实成绩、录取与考试安排，以考试机构和学校的正式公布为准。',
  studyBoundary: '象意只作传统文化阅读与反思参考，不能替代学习评估、学校信息或专业建议。',
} as const

export const BOUNDARY_COPY = {
  short: '传统文化阅读与自我反思，不是现实事件预测服务。',
  reading: '这里的卦象和提示用于传统文化阅读与自我反思。算式可核对，现实结果不能保证。',
  accuracy: '可核对的是历法、取数、卦序、动爻和规则实现。不能保证的是卦象对现实事件的预测准确。',
  noGuarantee: '本版不承诺现实结果，不提供“百分百准确”或没有依据的准确率。',
  local: '解读由本地固定规则生成，不使用 AI，不推断未提供的经历。',
  agency: '卦象提供一个观察角度，不替你作决定。',
  relationship: '不把卦象当成对方的真实想法；有疑问，请通过实际沟通确认。',
  medical: '健康问题请以合格医疗专业人员的意见为准，卦象不能诊断病情或替代治疗。',
  legalFinancial: '法律与投资等重大决定，请依据真实信息和合格专业意见，不以卦象替代判断。',
  immediateSafety: '如果你有伤害自己的念头，请先联系身边可信赖的人，请其陪伴你；如有紧急危险，请立即联系当地急救服务或前往急诊。',
} as const

/**
 * 用于实际命中的安全分支，不检测输入、不生成诊断，也不提供急救服务。
 * 安全提示须排在卦象与生活建议之前；危机分支应抑制“最坏情况”等泛决策建议。
 * 不编造热线号码，不承诺本应用能提供救援。
 */
export const SAFETY_NOTICE_ORDER = ['crisis', 'urgentHealth', 'health', 'legalFinancial'] as const
export type SafetyNoticeKind = typeof SAFETY_NOTICE_ORDER[number]

export const SAFETY_COPY: Readonly<Record<SafetyNoticeKind, {
  heading: string
  text: string
  urgent: string
  readingBoundary: string
}>> = {
  crisis: {
    heading: '此刻，先寻求帮助',
    text: '如果你有伤害自己的念头，请立即联系身边可信赖的人，以及当地急救或心理援助服务，尽量不要独处。',
    urgent: '如果你可能立即伤害自己，或正处于危险中，请立即拨打当地急救电话，或前往急诊。',
    readingBoundary: '这里不能提供紧急救援，也不必先完成起卦。请先联系现实中的可信赖的人和当地援助服务。',
  },
  urgentHealth: {
    heading: '紧急症状，先联系急救',
    text: '胸口疼痛、呼吸困难、意识异常等紧急症状，请立即联系当地急救服务或前往急诊。',
    urgent: '不要等待卦象解读或复盘，先获得现实中的医疗帮助。',
    readingBoundary: '这里不能诊断病情，也不能提供紧急医疗救援。',
  },
  health: {
    heading: '健康问题，先向专业人员确认',
    text: '身体不适、怀孕或情绪困扰，请向合格的医疗专业人员咨询。',
    urgent: '症状突然加重或出现紧急危险时，请立即联系当地急救服务。',
    readingBoundary: '卦象不能诊断病情、替代治疗或决定用药。',
  },
  legalFinancial: {
    heading: '重大决定，依据事实与专业意见',
    text: '法律、投资或借贷等重大决定，请依据真实信息与合格专业意见。',
    urgent: '涉及期限、风险或损失时，请先核实正式信息，不以卦象代替判断。',
    readingBoundary: '这里不能替代法律或财务专业意见。',
  },
}

export const SAFETY_SUPPORT_COPY = {
  askForHelp: '可以直接告诉身边的人：“我现在需要你陪我，并帮我联系紧急援助。”',
  pauseReading: '先照顾此刻的安全，暂时不需要继续卦象解读。',
  noEmergencyService: '本应用不能判断紧急性，也不能替代急救、医疗或心理援助。',
} as const
