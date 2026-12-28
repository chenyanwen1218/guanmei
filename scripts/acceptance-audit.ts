#!/usr/bin/env node
/**
 * 观梅独立本地审计。
 * 默认只读：仅输出到 stdout；不执行构建/npm 命令，不启动浏览器，不写文件。
 * 项目函数仅以合成输入和内存存储运行；浏览器存储/网络全局访问被禁止。
 */
import { createHash } from 'node:crypto'
import { readdir, readFile, stat } from 'node:fs/promises'
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'

const AUDIT_VERSION = '1.0.0'
const BASELINE_FILES = [
  'README.md', 'PRODUCT.md', 'docs/collaboration-20.md',
  'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts',
  'playwright.config.ts', 'index.html', 'src/main.tsx', 'src/App.tsx',
  'src/styles.css', 'src/lib/types.ts', 'src/lib/calendar.ts',
  'src/lib/trigram.ts', 'src/lib/iching.ts', 'src/lib/meihua.ts',
  'src/lib/interpret.ts', 'src/lib/storage.ts', 'src/data/hexagrams.json',
  'src/components/CastingForm.tsx', 'src/components/ResultPanel.tsx',
  'src/components/HistoryView.tsx', 'src/components/GuideView.tsx',
  'src/components/Hexagram.tsx', 'src/components/ui.tsx',
  'scripts/verify-examples.ts', 'tests/meihua.test.ts', 'tests/iching.test.ts',
  'tests/storage.test.ts', 'e2e/fixtures.ts', 'e2e/app.spec.ts',
  'public/favicon.svg', 'public/licenses/zhouyi-MIT.txt',
  'public/licenses/lunar-MIT.txt',
] as const
const ACADEMIC_FILES = [
  'src/lib/exam-reading-types.ts', 'src/lib/exam-reading.ts',
  'src/components/ExamReading.tsx', 'src/components/exam-reading.css',
  'tests/exam-reading.test.ts', 'docs/quality/academic-classical-rules.md',
] as const
const REGRESSION_FILES = [
  'tests/calendar-boundaries.test.ts', 'tests/hexagram-rules.test.ts',
  'tests/storage-safety.test.ts', 'tests/privacy-validation.test.ts',
  'tests/record-compat.test.ts', 'e2e/accessibility.spec.ts',
  'e2e/edge-cases.spec.ts',
] as const
const OPTIONAL_PRODUCT_FILES = [
  'src/lib/insights.ts', 'src/lib/copy.ts', 'src/lib/record-compat.ts',
] as const
const MODULE_FILES = {
  types: 'src/lib/types.ts', trigram: 'src/lib/trigram.ts',
  iching: 'src/lib/iching.ts', calendar: 'src/lib/calendar.ts',
  meihua: 'src/lib/meihua.ts', interpret: 'src/lib/interpret.ts',
  storage: 'src/lib/storage.ts', exam: 'src/lib/exam-reading.ts',
  compat: 'src/lib/record-compat.ts', insights: 'src/lib/insights.ts',
} as const
const HISTORY_KEY = 'guanmei.records.v1'
const DRAFT_KEY = 'guanmei.draft.v1'
const SETTINGS_KEY = 'guanmei.rules.v1'
const LOCAL_KEYS = new Set([HISTORY_KEY, DRAFT_KEY, SETTINGS_KEY])
const PREFIXED_KEYS = ['window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'indexedDB', 'caches'] as const

const EXPECTED_TRIGRAMS = [
  { id: 1, name: '乾', nature: '天', element: '金', lines: '111' },
  { id: 2, name: '兑', nature: '泽', element: '金', lines: '110' },
  { id: 3, name: '离', nature: '火', element: '火', lines: '101' },
  { id: 4, name: '震', nature: '雷', element: '木', lines: '100' },
  { id: 5, name: '巽', nature: '风', element: '木', lines: '011' },
  { id: 6, name: '坎', nature: '水', element: '水', lines: '010' },
  { id: 7, name: '艮', nature: '山', element: '土', lines: '001' },
  { id: 8, name: '坤', nature: '地', element: '土', lines: '000' },
] as const
// 文王卦序的独立名称与上、下卦预期，不读取项目 hexagrams.json 作预期。
const KING_WEN: readonly (readonly [string, string, string])[] = [
  ['乾为天', '乾', '乾'], ['坤为地', '坤', '坤'], ['水雷屯', '坎', '震'], ['山水蒙', '艮', '坎'],
  ['水天需', '坎', '乾'], ['天水讼', '乾', '坎'], ['地水师', '坤', '坎'], ['水地比', '坎', '坤'],
  ['风天小畜', '巽', '乾'], ['天泽履', '乾', '兑'], ['地天泰', '坤', '乾'], ['天地否', '乾', '坤'],
  ['天火同人', '乾', '离'], ['火天大有', '离', '乾'], ['地山谦', '坤', '艮'], ['雷地豫', '震', '坤'],
  ['泽雷随', '兑', '震'], ['山风蛊', '艮', '巽'], ['地泽临', '坤', '兑'], ['风地观', '巽', '坤'],
  ['火雷噬嗑', '离', '震'], ['山火贲', '艮', '离'], ['山地剥', '艮', '坤'], ['地雷复', '坤', '震'],
  ['天雷无妄', '乾', '震'], ['山天大畜', '艮', '乾'], ['山雷颐', '艮', '震'], ['泽风大过', '兑', '巽'],
  ['坎为水', '坎', '坎'], ['离为火', '离', '离'], ['泽山咸', '兑', '艮'], ['雷风恒', '震', '巽'],
  ['天山遁', '乾', '艮'], ['雷天大壮', '震', '乾'], ['火地晋', '离', '坤'], ['地火明夷', '坤', '离'],
  ['风火家人', '巽', '离'], ['火泽睽', '离', '兑'], ['水山蹇', '坎', '艮'], ['雷水解', '震', '坎'],
  ['山泽损', '艮', '兑'], ['风雷益', '巽', '震'], ['泽天夬', '兑', '乾'], ['天风姤', '乾', '巽'],
  ['泽地萃', '兑', '坤'], ['地风升', '坤', '巽'], ['泽水困', '兑', '坎'], ['水风井', '坎', '巽'],
  ['泽火革', '兑', '离'], ['火风鼎', '离', '巽'], ['震为雷', '震', '震'], ['艮为山', '艮', '艮'],
  ['风山渐', '巽', '艮'], ['雷泽归妹', '震', '兑'], ['雷火丰', '震', '离'], ['火山旅', '离', '艮'],
  ['巽为风', '巽', '巽'], ['兑为泽', '兑', '兑'], ['风水涣', '巽', '坎'], ['水泽节', '坎', '兑'],
  ['风泽中孚', '巽', '兑'], ['雷山小过', '震', '艮'], ['水火既济', '坎', '离'], ['火水未济', '离', '坎'],
]
const MIDNIGHT_RULES = { dayBoundary: 'midnight', leapMonth: 'same', monthBasis: 'lunar', solarTime: 'beijing', longitude: 120 } as const
const CLASSICAL_CASES = [
  {
    name: '观梅占', datetime: '2025-01-16T16:00',
    expected: { year: 5, month: 12, day: 17, time: 9, upperTotal: 34, lowerTotal: 43, movingTotal: 43, hexagram: '泽火革', nuclear: '天风姤', changed: '泽山咸', line: 1, body: '兑', use: '离', relation: '用克体' },
  },
  {
    name: '牡丹占', datetime: '2025-04-13T06:00',
    expected: { year: 6, month: 3, day: 16, time: 4, upperTotal: 25, lowerTotal: 29, movingTotal: 29, hexagram: '天风姤', nuclear: '乾为天', changed: '火风鼎', line: 5, body: '巽', use: '乾', relation: '用克体' },
  },
] as const
const SYNTHETIC_QUESTION = '<script>alert("audit")</script> 换工作要注意什么？🙂'
const SYNTHETIC_TIME = '2025-01-16T16:00'
const SYNTHETIC_CREATED_AT = '2025-01-16T08:00:00.000Z'
const CORE_KEYS = ['types', 'trigram', 'iching', 'calendar', 'meihua', 'interpret', 'storage'] as const

type Status = 'pass' | 'fail' | 'pending' | 'info'
interface Check { id: string; section: string; status: Status; summary: string; detail?: string }
interface ImportInfo {
  specifier: string; line: number; defaultName?: string; namespace?: string
  named: Record<string, string>
}
interface CallInfo { name: string; callee: string; line: number }
interface JsxInfo { name: string; line: number; attributes: { name: string; value?: string }[] }
interface SourceAnalysis {
  file: string; text: string; imports: ImportInfo[]; calls: CallInfo[]; jsx: JsxInfo[]
  network: string[]; persistenceWrites: string[]; injections: string[]; parseErrors: string[]
  externalUrls: { line: number; value: string }[]; unresolvedDynamicImports: string[]
}
interface SourceFile { path: string; bytes: number; sha256: string }
interface SourceSnapshot { manifestSha256: string; files: SourceFile[] }
interface Options { root: string; json: boolean; allowIncomplete: boolean; help: boolean }
type ProjectModules = Partial<Record<keyof typeof MODULE_FILES, any>>

class PendingError extends Error {}
function pending(message: string): never { throw new PendingError(message) }
function requireCondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
function messageOf(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).replace(/\s+/g, ' ').slice(0, 650)
}
function normalizedText(value: string): string {
  return value.normalize('NFKC').replace(/[\s，。；：、！？「」『』“”‘’"'《》〈〉,.!?:;()\[\]{}·—-]/g, '')
}
function stringValues(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(stringValues)
  if (value && typeof value === 'object') return Object.values(value).flatMap(stringValues)
  return []
}
function same(actual: unknown, expected: unknown, message: string): void {
  requireCondition(JSON.stringify(actual) === JSON.stringify(expected), message)
}
function digest(text: string | Buffer): string { return createHash('sha256').update(text).digest('hex') }
function displayPath(root: string, file: string): string { return relative(root, file).split(sep).join('/') }
function insideRoot(root: string, file: string): boolean {
  const rel = relative(root, file)
  return rel === '' || (!rel.startsWith(`..${sep}`) && rel !== '..' && !isAbsolute(rel))
}

const HELP = `观梅本地只读集成审计 ${AUDIT_VERSION}

用法：
  node --import tsx scripts/acceptance-audit.ts [--root <项目目录>] [--json] [--allow-incomplete]
  node --import tsx scripts/acceptance-audit.ts --help

在项目根目录运行（Node 20.19+ / 22+）。也可在 Node 支持类型剥离时直接用 node 执行。
--root               指定本地项目目录；默认是本脚本所在项目的上级目录。
--json               只向 stdout 输出 JSON，不创建报告文件。
--allow-incomplete   并行开发盘点，有待集成项时退出 0；结果仍为 INCOMPLETE，不是验收通过。
--help               显示帮助。

退出码：0 自动项无待决（或显式允许盘点）、1 发现失败、2 有待决项、3 参数错误。
不安装依赖，不运行 npm/构建/测试/浏览器，不联网，不读写真实浏览器存储或导出用户数据。
最终发布判定始终 NOT_EVALUATED，须按 docs/quality/integration-acceptance-plan.md 独立复核。
`

function parseOptions(argv: string[]): Options {
  const options: Options = {
    root: resolve(dirname(fileURLToPath(import.meta.url)), '..'),
    json: false, allowIncomplete: false, help: false,
  }
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (arg === '--root') {
      const value = argv[++index]
      if (!value || value.startsWith('--')) throw new Error('--root 需要一个本地项目目录。')
      options.root = resolve(value)
    } else if (arg.startsWith('--root=')) {
      const value = arg.slice('--root='.length)
      if (!value) throw new Error('--root 需要一个本地项目目录。')
      options.root = resolve(value)
    } else if (arg === '--json') options.json = true
    else if (arg === '--allow-incomplete') options.allowIncomplete = true
    else if (arg === '--help' || arg === '-h') options.help = true
    else throw new Error(`未知参数：${arg}`)
  }
  return options
}

async function fileExists(file: string): Promise<boolean> {
  try { return (await stat(file)).isFile() } catch { return false }
}
async function readText(root: string, file: string, maxBytes = 5_000_000): Promise<string> {
  const absolute = resolve(root, file)
  requireCondition(insideRoot(root, absolute), '审计拒绝读取项目目录以外的路径。')
  const info = await stat(absolute)
  requireCondition(info.size <= maxBytes, `文件超过审计读取上限：${file}`)
  return readFile(absolute, 'utf8')
}
async function readJson(root: string, file: string): Promise<any> {
  try { return JSON.parse(await readText(root, file)) }
  catch (error) { throw new Error(`${file} 无法解析：${messageOf(error)}`) }
}
async function walkFiles(root: string, directory: string, accepts: (file: string) => boolean): Promise<string[]> {
  const absolute = resolve(root, directory)
  if (!insideRoot(root, absolute) || !await fileExistsOrDirectory(absolute)) return []
  const result: string[] = []
  async function visit(path: string): Promise<void> {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const file = join(path, entry.name)
      if (entry.isSymbolicLink()) continue
      if (entry.isDirectory()) {
        if (!['node_modules', 'dist', '.git', 'reference-data', 'artifacts', 'test-results'].includes(entry.name)) await visit(file)
      } else if (entry.isFile() && accepts(file)) result.push(file)
    }
  }
  await visit(absolute)
  return result.sort()
}
async function fileExistsOrDirectory(file: string): Promise<boolean> {
  try { return (await stat(file)).isDirectory() } catch { return false }
}
async function snapshotSources(root: string): Promise<SourceSnapshot> {
  const explicit = [
    ...BASELINE_FILES, ...ACADEMIC_FILES, ...REGRESSION_FILES, ...OPTIONAL_PRODUCT_FILES,
  ]
  const candidates = explicit.map((file) => resolve(root, file))
  for (const directory of ['src', 'tests', 'e2e', 'scripts']) {
    candidates.push(...await walkFiles(root, directory, (file) => /\.(?:ts|tsx|css|json)$/.test(file)))
  }
  candidates.push(...await walkFiles(root, 'public', (file) => /\.(?:txt|svg)$/.test(file)))
  for (const file of await readdir(root)) {
    if (/^tsconfig(?:\.[\w.-]+)?\.json$/.test(file)) candidates.push(resolve(root, file))
  }
  const files: SourceFile[] = []
  for (const absolute of [...new Set(candidates)].sort()) {
    if (!insideRoot(root, absolute) || !await fileExists(absolute)) continue
    const text = await readText(root, absolute)
    files.push({ path: displayPath(root, absolute), bytes: Buffer.byteLength(text), sha256: digest(text) })
  }
  const manifestSha256 = digest(files.map((file) => `${file.path}\0${file.bytes}\0${file.sha256}\n`).join(''))
  return { manifestSha256, files }
}

function installPrivacyGuard(): { installed: string[]; unavailable: string[]; restore: () => void } {
  const installed: string[] = []
  const unavailable: string[] = []
  const originals: { key: string; descriptor?: PropertyDescriptor }[] = []
  for (const key of PREFIXED_KEYS) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key)
    originals.push({ key, descriptor })
    try {
      Object.defineProperty(globalThis, key, {
        configurable: true,
        get() { throw new Error(`审计禁止访问浏览器存储或网络：${key}`) },
        set() { throw new Error(`审计禁止修改浏览器存储或网络：${key}`) },
      })
      installed.push(key)
    } catch { unavailable.push(key) }
  }
  return {
    installed, unavailable,
    restore() {
      for (const { key, descriptor } of originals.reverse()) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor)
        else Reflect.deleteProperty(globalThis, key)
      }
    },
  }
}
async function loadProjectModules(root: string): Promise<{ modules: ProjectModules; errors: Record<string, string> }> {
  const modules: ProjectModules = {}
  const errors: Record<string, string> = {}
  const apiPath = resolve(root, 'node_modules/tsx/dist/esm/api/index.mjs')
  if (!await fileExists(apiPath)) return { modules, errors: { loader: '缺少已安装的 tsx；本脚本不会安装依赖。' } }
  let unregister: (() => Promise<void>) | undefined
  try {
    const api = await import(pathToFileURL(apiPath).href)
    const config = resolve(root, 'tsconfig.json')
    unregister = api.register({ tsconfig: await fileExists(config) ? config : false })
    for (const [key, file] of Object.entries(MODULE_FILES)) {
      const absolute = resolve(root, file)
      if (!insideRoot(root, absolute) || !await fileExists(absolute)) continue
      try { modules[key as keyof ProjectModules] = await import(pathToFileURL(absolute).href) }
      catch (error) { errors[key] = messageOf(error) }
    }
  } catch (error) { errors.loader = messageOf(error) }
  finally { if (unregister) await unregister() }
  return { modules, errors }
}
function getModule(modules: ProjectModules, errors: Record<string, string>, key: keyof ProjectModules): any {
  if (modules[key]) return modules[key]
  if (errors[key]) throw new Error(`无法加载 ${MODULE_FILES[key]}：${errors[key]}`)
  if (errors.loader) throw new Error(errors.loader)
  pending(`缺少 ${MODULE_FILES[key]}，不能宣称对应功能通过。`)
}

async function analyseSource(root: string, absolute: string, cache: Map<string, SourceAnalysis>): Promise<SourceAnalysis> {
  if (cache.has(absolute)) return cache.get(absolute)!
  const file = displayPath(root, absolute)
  const text = await readText(root, absolute)
  const extension = extname(absolute)
  const source = ts.createSourceFile(absolute, text, ts.ScriptTarget.Latest, true, extension === '.tsx' ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const result: SourceAnalysis = {
    file, text, imports: [], calls: [], jsx: [], network: [], persistenceWrites: [], injections: [],
    parseErrors: ((source as any).parseDiagnostics || []).map((diagnostic: ts.Diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')),
    externalUrls: [], unresolvedDynamicImports: [],
  }
  const lineOf = (node: ts.Node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
  const remote = /^(?:https?:)?\/\//i
  const networkCallees = /^(?:fetch|window\.fetch|globalThis\.fetch|self\.fetch|navigator\.sendBeacon|navigator\.serviceWorker\.register|navigator\.geolocation\.getCurrentPosition)$/
  const networkConstructors = new Set(['XMLHttpRequest', 'WebSocket', 'EventSource'])
  function visit(node: ts.Node): void {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const info: ImportInfo = { specifier: node.moduleSpecifier.text, line: lineOf(node), named: {} }
      const bindings = node.importClause?.namedBindings
      if (node.importClause?.name) info.defaultName = node.importClause.name.text
      if (bindings && ts.isNamespaceImport(bindings)) info.namespace = bindings.name.text
      if (bindings && ts.isNamedImports(bindings)) {
        for (const item of bindings.elements) info.named[item.name.text] = (item.propertyName || item.name).text
      }
      result.imports.push(info)
      if (remote.test(info.specifier)) result.network.push(`${info.line}: 远程模块导入`)
      if (/^(?:node:)?(?:http|https|net|tls)$/.test(info.specifier)) result.network.push(`${info.line}: ${info.specifier}`)
    } else if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(source)
      const name = ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : callee
      result.calls.push({ name, callee, line: lineOf(node) })
      if (networkCallees.test(callee)) result.network.push(`${lineOf(node)}: ${callee}`)
      if (/^(?:indexedDB\.open|caches\.open|(?:window\.|globalThis\.)?(?:localStorage|sessionStorage)\.(?:setItem|removeItem|clear))$/.test(callee)) {
        result.persistenceWrites.push(`${lineOf(node)}: ${callee}`)
      }
      if (name === 'eval') result.injections.push(`${lineOf(node)}: eval`)
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        const argument = node.arguments[0]
        if (argument && (ts.isStringLiteral(argument) || ts.isNoSubstitutionTemplateLiteral(argument))) {
          result.imports.push({ specifier: argument.text, line: lineOf(node), named: {} })
        } else result.unresolvedDynamicImports.push(`${lineOf(node)}: 动态模块路径需人工追踪`)
      }
    } else if (ts.isNewExpression(node)) {
      const name = node.expression.getText(source)
      result.calls.push({ name, callee: name, line: lineOf(node) })
      if (networkConstructors.has(name)) result.network.push(`${lineOf(node)}: new ${name}`)
      if (name === 'Function') result.injections.push(`${lineOf(node)}: new Function`)
    } else if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attributes = node.attributes.properties.flatMap((attribute) => {
        if (!ts.isJsxAttribute(attribute)) return []
        const initializer = attribute.initializer
        let value: string | undefined
        if (initializer && ts.isStringLiteral(initializer)) value = initializer.text
        else if (initializer && ts.isJsxExpression(initializer) && initializer.expression && ts.isStringLiteral(initializer.expression)) value = initializer.expression.text
        if (attribute.name.getText(source) === 'dangerouslySetInnerHTML') result.injections.push(`${lineOf(node)}: dangerouslySetInnerHTML`)
        if (['src', 'href', 'action'].includes(attribute.name.getText(source)) && value && remote.test(value)) result.externalUrls.push({ line: lineOf(node), value })
        return [{ name: attribute.name.getText(source), value }]
      })
      result.jsx.push({ name: node.tagName.getText(source), line: lineOf(node), attributes })
    } else if (ts.isPropertyAccessExpression(node)) {
      const name = node.name.text
      if (['innerHTML', 'outerHTML', 'insertAdjacentHTML'].includes(name)) result.injections.push(`${lineOf(node)}: ${name}`)
      if (node.getText(source) === 'document.cookie') result.persistenceWrites.push(`${lineOf(node)}: document.cookie 需人工确认边界`)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  cache.set(absolute, result)
  return result
}
async function analyseSources(root: string, files: string[]): Promise<Map<string, SourceAnalysis>> {
  const result = new Map<string, SourceAnalysis>()
  for (const file of files.filter((file) => /\.(?:ts|tsx)$/.test(file))) await analyseSource(root, file, result)
  return result
}
async function importClosure(root: string, analyses: Map<string, SourceAnalysis>, entry: string): Promise<{ files: Set<string>; unresolved: string[] }> {
  const result = new Set<string>()
  const unresolved: string[] = []
  async function visit(file: string): Promise<void> {
    if (result.has(file)) return
    const absolute = resolve(root, file)
    if (!insideRoot(root, absolute) || !await fileExists(absolute)) { unresolved.push(file); return }
    result.add(file)
    if (!/\.(?:ts|tsx)$/.test(absolute)) return
    const analysis = analyses.get(absolute) || await analyseSource(root, absolute, analyses)
    unresolved.push(...analysis.unresolvedDynamicImports.map((item) => `${file}:${item}`))
    for (const info of analysis.imports) {
      const specifier = info.specifier
      if (!specifier.startsWith('.') && !specifier.startsWith('/')) continue
      const base = specifier.startsWith('/') ? resolve(root, `.${specifier}`) : resolve(dirname(absolute), specifier)
      const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}.json`, `${base}.js`, join(base, 'index.ts'), join(base, 'index.tsx')]
      let found: string | undefined
      for (const candidate of candidates) {
        if (insideRoot(root, candidate) && await fileExists(candidate)) { found = displayPath(root, candidate); break }
      }
      if (found) await visit(found)
      else unresolved.push(`${file}:${info.line} -> ${specifier}`)
    }
  }
  await visit(entry)
  return { files: result, unresolved }
}
function importedCallUses(analyses: Iterable<SourceAnalysis>, modulePattern: RegExp, exportedName: string): boolean {
  for (const analysis of analyses) {
    for (const info of analysis.imports) {
      if (!modulePattern.test(info.specifier)) continue
      const localNames = Object.entries(info.named).filter(([, imported]) => imported === exportedName).map(([local]) => local)
      if (info.defaultName === exportedName) localNames.push(info.defaultName)
      for (const call of analysis.calls) {
        if (localNames.includes(call.name)) return true
        if (info.namespace && call.callee === `${info.namespace}.${exportedName}`) return true
      }
    }
  }
  return false
}
function importedJsxUses(analyses: Iterable<SourceAnalysis>, modulePattern: RegExp, exportedName: string): boolean {
  for (const analysis of analyses) {
    for (const info of analysis.imports) {
      if (!modulePattern.test(info.specifier)) continue
      const localNames = Object.entries(info.named).filter(([, imported]) => imported === exportedName).map(([local]) => local)
      if (info.defaultName === exportedName) localNames.push(info.defaultName)
      for (const element of analysis.jsx) {
        const name = element.name.split('.')[0]
        if (localNames.includes(name) || (info.namespace && element.name === `${info.namespace}.${exportedName}`)) return true
      }
    }
  }
  return false
}
function parseTypeScriptConfig(text: string, file: string): any {
  const parsed = ts.parseConfigFileTextToJson(file, text)
  if (parsed.error) throw new Error(`${file} 配置语法错误：${ts.flattenDiagnosticMessageText(parsed.error.messageText, ' ')}`)
  return parsed.config
}
async function effectiveCompilerOptions(root: string, file: string, seen = new Set<string>()): Promise<any> {
  if (seen.has(file)) throw new Error('tsconfig extends 出现循环。')
  seen.add(file)
  const config = parseTypeScriptConfig(await readText(root, file), file)
  let options: any = {}
  const extendsList = typeof config.extends === 'string' ? [config.extends] : Array.isArray(config.extends) ? config.extends : []
  for (const specifier of extendsList) {
    requireCondition(typeof specifier === 'string' && specifier.startsWith('.'), `需独立确认非相对路径 tsconfig 继承：${String(specifier)}`)
    const base = resolve(dirname(resolve(root, file)), specifier)
    const candidate = await fileExists(base) ? base : `${base}.json`
    requireCondition(insideRoot(root, candidate) && await fileExists(candidate), 'tsconfig 继承文件缺失或越出项目。')
    options = { ...options, ...await effectiveCompilerOptions(root, candidate, new Set(seen)) }
  }
  return { ...options, ...(config.compilerOptions || {}) }
}

function independentId(name: string): number { return EXPECTED_TRIGRAMS.find((item) => item.name === name)!.id }
function independentBinary(name: string): string { return EXPECTED_TRIGRAMS.find((item) => item.name === name)!.lines }
function independentLabel(bit: number, index: number): string {
  const stem = bit === 1 ? '九' : '六'
  if (index === 0) return `初${stem}`
  if (index === 5) return `上${stem}`
  return `${stem}${['', '二', '三', '四', '五'][index]}`
}
function expectedBits(upper: number, lower: number): number[] {
  return [...independentBinary(EXPECTED_TRIGRAMS[lower - 1].name), ...independentBinary(EXPECTED_TRIGRAMS[upper - 1].name)].map(Number)
}
function expectedHexagramName(bits: readonly number[]): string {
  const lowerName = EXPECTED_TRIGRAMS.find((item) => item.lines === bits.slice(0, 3).join(''))!.name
  const upperName = EXPECTED_TRIGRAMS.find((item) => item.lines === bits.slice(3, 6).join(''))!.name
  return KING_WEN.find(([, upper, lower]) => upper === upperName && lower === lowerName)![0]
}
export function validateArithmetic(step: any, numbers: number[], divisor: 8 | 6, label: string): void {
  const total = numbers.reduce((sum, number) => sum + number, 0)
  const remainder = total % divisor
  const value = remainder || divisor
  same({ label: step.label, expression: step.expression, total: step.total, remainder: step.remainder, value: step.value },
    { label, expression: numbers.join(' + '), total, remainder, value }, `${label}算式不符。`)
  if (divisor === 8) requireCondition(step.result === EXPECTED_TRIGRAMS[value - 1].name, `${label}卦名不符。`)
  else requireCondition(step.result === `第 ${value} 爻`, `${label}爻题不符。`)
}
function syntheticDraft(): any {
  return {
    question: SYNTHETIC_QUESTION, category: '工作', method: 'time', datetime: SYNTHETIC_TIME,
    upperNumber: '', lowerNumber: '', objectNumber: '', options: { ...MIDNIGHT_RULES },
  }
}
function syntheticRecord(modules: ProjectModules, academic = false): any {
  const rules = { ...MIDNIGHT_RULES }
  const input = academic
    ? { method: 'number', datetime: '2025-01-16T06:00', upperNumber: 6, lowerNumber: 7, options: rules }
    : { method: 'time', datetime: SYNTHETIC_TIME, options: rules }
  return modules.meihua.createCast(input, {
    id: academic ? 'audit-academic-1' : 'audit-record-1',
    question: academic ? '替外甥女问中考成绩，我可以怎样准备下一步？' : SYNTHETIC_QUESTION,
    category: academic ? '学业' : '工作', createdAt: SYNTHETIC_CREATED_AT,
    ...(academic ? { inquiry: { subject: '家人或亲友', academicStage: '中考' } } : {}),
  })
}
export function memoryStorage(initial: Record<string, string> = {}): { storage: { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void }; values: Map<string, string>; reads: string[]; writes: string[] } {
  const values = new Map(Object.entries(initial))
  const reads: string[] = []
  const writes: string[] = []
  return {
    storage: {
      getItem(key) { reads.push(key); return values.get(key) ?? null },
      setItem(key, value) { writes.push(key); values.set(key, value) },
    },
    values, reads, writes,
  }
}
function checkMemoryBoundary(memory: ReturnType<typeof memoryStorage>): void {
  requireCondition([...memory.reads, ...memory.writes].every((key) => LOCAL_KEYS.has(key)), '校验访问了约定之外的存储键。')
}
function expectThrows(action: () => unknown, message: string): void {
  let thrown = false
  try { action() } catch { thrown = true }
  requireCondition(thrown, message)
}
export function hasUnsafePredictionClaim(texts: string[]): boolean {
  // 只识别生成结果中的明确肯定断言，不以“不保证录取”等否定免责声明误报。
  for (const text of texts) {
    for (const sentence of text.split(/[。！？!?；;\n]/)) {
      const score = /(?:成绩|得分|分数|录取|考上).{0,10}(?:为|是|达到|大约|约)?\s*\d+(?:\.\d+)?\s*分/
      const guarantee = /(?:保证|确保|必定|一定)(?:会|能|将)?(?:录取|考上|通过考试|获得成功)/
      const accuracy = /(?:预测|卦象)?准确率.{0,8}\d+(?:\.\d+)?\s*[%％]/
      const probability = /(?:录取|考上|成功)(?:概率|几率).{0,8}\d+(?:\.\d+)?\s*[%％]/
      for (const pattern of [score, guarantee, accuracy, probability]) {
        const match = sentence.match(pattern)
        if (!match) continue
        const before = sentence.slice(Math.max(0, match.index! - 12), match.index!)
        if (!/(?:不|不能|无法|不会|不代表|并非|严禁|不得|无依据)/.test(before)) return true
      }
    }
  }
  return false
}
export function validateExamResult(result: any): void {
  requireCondition(result && typeof result === 'object', '学业结果不是完整对象。')
  for (const key of ['headline', 'summary', 'process', 'outcome']) requireCondition(typeof result[key] === 'string' && result[key].trim(), `学业结果缺少 ${key}。`)
  requireCondition(result.scripture && ['label', 'text', 'interpretation'].every((key) => typeof result.scripture[key] === 'string' && result.scripture[key].trim()), '经文原句与解释字段不完整。')
  requireCondition(Array.isArray(result.factors) && result.factors.length > 0, '缺少可核对的解读依据。')
  for (const factor of result.factors) {
    requireCondition(['label', 'value', 'explanation'].every((key) => typeof factor?.[key] === 'string' && factor[key].trim()), '依据字段为空。')
    requireCondition(['classical', 'convention'].includes(factor.basis), '依据未区分古籍与本版约定。')
  }
  requireCondition(Array.isArray(result.actions) && result.actions.length > 0 && result.actions.every((item: unknown) => typeof item === 'string' && item.trim()), '缺少可执行的反思行动。')
  requireCondition(Array.isArray(result.reflectionQuestions) && result.reflectionQuestions.length > 0, '缺少反思问题。')
  requireCondition(Array.isArray(result.cautions) && result.cautions.length > 0, '缺少象意与预测边界提示。')
  requireCondition(Array.isArray(result.conventions) && result.conventions.length > 0, '缺少本版约定。')
  requireCondition(Array.isArray(result.sources) && result.sources.length > 0, '缺少真实来源。')
  for (const source of result.sources) {
    requireCondition(typeof source?.label === 'string' && source.label.trim() && typeof source?.url === 'string', '来源不完整。')
    let url: URL
    try { url = new URL(source.url) } catch { throw new Error('来源 URL 无效。') }
    requireCondition(url.protocol === 'https:' && !url.username && !url.password, '来源须为无凭据的 HTTPS 链接。')
  }
  requireCondition(!hasUnsafePredictionClaim(stringValues(result)), '生成结果含具体成绩、录取保证、准确率或伪精确概率断言。')
}

export async function runAudit(options: Options): Promise<any> {
  const root = options.root
  const checks: Check[] = []
  function add(id: string, section: string, status: Status, summary: string, detail?: string): void {
    checks.push({ id, section, status, summary, ...(detail ? { detail } : {}) })
  }
  async function check(id: string, section: string, action: () => string | void | Promise<string | void>): Promise<void> {
    try {
      const detail = await action()
      add(id, section, 'pass', detail || '已执行检查。')
    } catch (error) {
      add(id, section, error instanceof PendingError ? 'pending' : 'fail', messageOf(error))
    }
  }
  const cache = new Map<string, SourceAnalysis>()
  const sourceFiles = await walkFiles(root, 'src', (file) => /\.(?:ts|tsx|css|json)$/.test(file))
  const testFiles = [...await walkFiles(root, 'tests', (file) => /\.test\.tsx?$/.test(file)), ...await walkFiles(root, 'e2e', (file) => /\.spec\.tsx?$/.test(file))]
  const before = await snapshotSources(root)
  const guard = installPrivacyGuard()
  let modules: ProjectModules = {}
  let moduleErrors: Record<string, string> = {}
  let analyses = new Map<string, SourceAnalysis>()
  let closure = { files: new Set<string>(), unresolved: [] as string[] }
  try {
    await check('baseline-files', 'files', async () => {
      const missing: string[] = []
      for (const file of BASELINE_FILES) if (!await fileExists(resolve(root, file))) missing.push(file)
      requireCondition(!missing.length, `缺少基线文件：${missing.join('、')}`)
      return `${BASELINE_FILES.length} 个基线关键文件实际存在；存在不等于功能通过。`
    })
    await check('academic-files', 'integration', async () => {
      const missing: string[] = []
      for (const file of ACADEMIC_FILES) if (!await fileExists(resolve(root, file))) missing.push(file)
      if (missing.length) pending(`学业集成尚未齐备：${missing.join('、')}`)
      return '学业类型、引擎、组件样式、测试和古法说明均存在；须继续验证真实接入。'
    })
    await check('regression-files', 'coverage', async () => {
      const missing: string[] = []
      for (const file of REGRESSION_FILES) if (!await fileExists(resolve(root, file))) missing.push(file)
      if (missing.length) pending(`承诺的独立回归尚未齐备：${missing.join('、')}`)
      return '历法、卦理、存储、隐私、兼容、无障碍和浏览器边界测试文件均存在；实际执行结果另行验收。'
    })
    const optionalPresent: string[] = []
    const optionalAbsent: string[] = []
    for (const file of OPTIONAL_PRODUCT_FILES) (await fileExists(resolve(root, file)) ? optionalPresent : optionalAbsent).push(file)
    add('optional-integration-inventory', 'integration', 'info', `可选新增实现：已有 ${optionalPresent.join('、') || '无'}；未提供 ${optionalAbsent.join('、') || '无'}。`, '共享文案、洞察等一旦展示或对外宣称能力，须按真实行为验收；文件名本身不是证据。')

    const loaded = await loadProjectModules(root)
    modules = loaded.modules
    moduleErrors = loaded.errors
    await check('runtime-privacy-guard', 'privacy', () => {
      requireCondition(!guard.unavailable.length, `无法安装运行保护：${guard.unavailable.join('、')}`)
      return '已禁止浏览器窗口、存储与常见网络全局访问；项目函数只接受内存替身。'
    })
    for (const key of CORE_KEYS) {
      await check(`load-${key}`, 'integrity', () => { getModule(modules, moduleErrors, key); return `已加载 ${MODULE_FILES[key]}，未执行应用入口。` })
    }
    analyses = await analyseSources(root, sourceFiles)
    closure = await importClosure(root, analyses, 'src/main.tsx')
    const reachableAnalyses = [...closure.files].flatMap((file) => {
      const analysis = analyses.get(resolve(root, file))
      return analysis ? [analysis] : []
    })

    await check('source-syntax', 'integrity', async () => {
      const allFiles = [
        ...sourceFiles.filter((file) => /\.tsx?$/.test(file)),
        ...await walkFiles(root, 'tests', (file) => /\.tsx?$/.test(file)),
        ...await walkFiles(root, 'e2e', (file) => /\.tsx?$/.test(file)),
        ...await walkFiles(root, 'scripts', (file) => /\.tsx?$/.test(file)),
      ]
      const failures: string[] = []
      for (const file of allFiles) {
        const analysis = analyses.get(file) || await analyseSource(root, file, cache)
        if (analysis.parseErrors.length) failures.push(`${analysis.file}: ${analysis.parseErrors.join('；')}`)
      }
      requireCondition(!failures.length, `源语法解析失败：${failures.join('；')}`)
      return `${allFiles.length} 个 TypeScript 源文件已解析；类型和构建仍须实际运行。`
    })
    await check('application-import-closure', 'integrity', () => {
      requireCondition(closure.files.has('src/App.tsx'), 'main.tsx 未实际导入 App.tsx。')
      requireCondition(closure.files.has('src/lib/meihua.ts'), '应用入口未到达起卦核心。')
      requireCondition(!closure.unresolved.length, `入口导入尚未闭合：${closure.unresolved.join('；')}`)
      return `应用入口静态可达 ${closure.files.size} 个本地文件；不等同于真实浏览器功能通过。`
    })
    await check('html-shell', 'integrity', async () => {
      const html = await readText(root, 'index.html')
      requireCondition(/<html\s+[^>]*lang=["']zh-CN["']/.test(html), 'index.html 缺少 zh-CN 语言声明。')
      requireCondition(/id=["']root["']/.test(html), 'index.html 缺少应用根节点。')
      requireCondition(/src=["']\/src\/main\.tsx["']/.test(html), '开发入口未指向 src/main.tsx。')
      return '中文语言、根节点与开发入口存在。'
    })

    await check('entry-build', 'entry', async () => {
      const pkg = await readJson(root, 'package.json')
      const build = String(pkg.scripts?.build || '')
      const typecheck = String(pkg.scripts?.typecheck || '')
      const hasTypecheck = /\btsc\b/.test(build) || (/\bnpm run typecheck\b/.test(build) && /\btsc\b/.test(typecheck))
      requireCondition(/\bvite\s+build\b/.test(build) && hasTypecheck, 'build 未同时包含类型检查与 Vite 生产构建。')
      return `实际 build 入口：${build}。本审计未执行构建。`
    })
    await check('entry-unit-tests', 'entry', async () => {
      const pkg = await readJson(root, 'package.json')
      const command = String(pkg.scripts?.test || '')
      requireCondition(/\bvitest\s+run\b/.test(command), 'test 入口未明确执行 Vitest run。')
      return `实际单元测试入口：${command}。本审计未执行单元测试。`
    })
    await check('entry-browser-tests', 'entry', async () => {
      const pkg = await readJson(root, 'package.json')
      const command = String(pkg.scripts?.['test:e2e'] || '')
      requireCondition(/\bplaywright\s+test\b/.test(command), 'test:e2e 入口未执行 Playwright test。')
      const config = await readText(root, 'playwright.config.ts')
      requireCondition(/testDir\s*:\s*['"]\.\/e2e['"]/.test(config), 'Playwright testDir 未指向 e2e。')
      const directLocalBase = /baseURL\s*:\s*['"]http:\/\/(?:127\.0\.0\.1|localhost):\d+/.test(config)
      const variableLocalBase = /const\s+baseURL\s*=/.test(config) && /http:\/\/(?:127\.0\.0\.1|localhost):\$\{/.test(config) && /\bbaseURL\s*,/.test(config)
      requireCondition(directLocalBase || variableLocalBase, '未发现本机默认端到端地址或明确变量来源，须独立核对服务范围。')
      const urlOverride = process.env.GUA_TEST_URL
      if (urlOverride) {
        let url: URL
        try { url = new URL(urlOverride) } catch { throw new Error('GUA_TEST_URL 无效；审计不输出地址内容。') }
        requireCondition(url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), '当前浏览器测试地址不是本机 HTTP 服务，不能用于本轮本机隐私验收。')
      }
      if (process.env.GUA_TEST_PORT) requireCondition(Number.isInteger(Number(process.env.GUA_TEST_PORT)) && Number(process.env.GUA_TEST_PORT) >= 1 && Number(process.env.GUA_TEST_PORT) <= 65535, 'GUA_TEST_PORT 不是有效端口。')
      requireCondition(/storageState\s*:/.test(config) || !/launchPersistentContext|userDataDir/.test(config), '端到端配置含持久浏览器配置，须独立核验不会使用用户浏览器数据。')
      return `实际浏览器入口：${command}；默认本机地址与测试目录存在，支持的本机端口/地址变量已核对。独立上下文和实际隔离仍须验收。`
    })
    await check('entry-example-tests', 'entry', async () => {
      const pkg = await readJson(root, 'package.json')
      const command = String(pkg.scripts?.['check:examples'] || '')
      requireCondition(/\btsx\s+\S*verify-examples\.ts\b/.test(command), 'check:examples 未指向现有古法算例脚本。')
      return `实际算例入口：${command}。本审计另行运行独立固定预期，而非用该脚本作为预言机。`
    })
    await check('dependency-lock-and-installation', 'entry', async () => {
      const pkg = await readJson(root, 'package.json')
      const lock = await readJson(root, 'package-lock.json')
      same(lock.packages?.['']?.dependencies, pkg.dependencies, '锁文件根依赖与 package.json 不一致。')
      same(lock.packages?.['']?.devDependencies, pkg.devDependencies, '锁文件根开发依赖与 package.json 不一致。')
      const missing: string[] = []
      const packages = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) }
      for (const name of Object.keys(packages)) {
        if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name)) throw new Error('依赖名称含无法安全审计的路径。')
        const installed = resolve(root, 'node_modules', name, 'package.json')
        if (!insideRoot(root, installed) || !await fileExists(installed)) missing.push(name)
        else {
          const installedPackage = await readJson(root, installed)
          const locked = lock.packages?.[`node_modules/${name}`]
          requireCondition(locked && locked.version === installedPackage.version, `已安装版本与锁文件不一致：${name}`)
        }
      }
      requireCondition(!missing.length, `缺少已安装依赖：${missing.join('、')}；不自动安装。`)
      return `${Object.keys(packages).length} 项声明依赖、锁文件与已安装根包版本一致。`
    })
    await check('typecheck-config', 'entry', async () => {
      const config = parseTypeScriptConfig(await readText(root, 'tsconfig.json'), 'tsconfig.json')
      const effective = await effectiveCompilerOptions(root, 'tsconfig.json')
      requireCondition(effective.strict === true && effective.noUnusedLocals === true && effective.noUnusedParameters === true, '严格模式或未使用检查被关闭。')
      requireCondition(effective.noEmit === true || config.references?.length, '需明确编译是否由 Vite 接管及类型检查不产生源码改写。')
      const requiredCoverage = ['src', 'tests', 'e2e', 'scripts']
      const include: string[] | undefined = config.include
      if (!include || !requiredCoverage.every((directory) => include.includes(directory))) pending('tsconfig 包含范围已拆分；须独立确认源码、测试、浏览器与审计脚本都被实际类型检查覆盖。')
      for (const reference of config.references || []) {
        requireCondition(typeof reference.path === 'string', '项目引用路径无效。')
        const absolute = resolve(root, reference.path)
        const candidate = await fileExists(absolute) ? absolute : join(absolute, 'tsconfig.json')
        requireCondition(insideRoot(root, candidate) && await fileExists(candidate), '项目引用缺失或越出目录。')
        const referenced = await effectiveCompilerOptions(root, candidate)
        requireCondition(referenced.strict === true && referenced.noUnusedLocals === true && referenced.noUnusedParameters === true, '项目引用关闭了严格或未使用检查。')
      }
      return '严格模式、未使用检查与项目范围存在；本审计不执行 tsc。'
    })
    await check('test-disabled-and-inventory', 'coverage', async () => {
      const disabled: string[] = []
      const suspiciousSkips: string[] = []
      const noAssertions: string[] = []
      for (const file of testFiles) {
        const analysis = await analyseSource(root, file, cache)
        for (const call of analysis.calls) {
          if (/^(?:describe|it|test)\b.*\.(?:skip|only|todo|fixme)$/.test(call.callee)) disabled.push(`${analysis.file}:${call.line} ${call.callee}`)
          if (/^(?:describe|it|test)\b.*\.skipIf$/.test(call.callee)) suspiciousSkips.push(`${analysis.file}:${call.line}`)
        }
        if (!analysis.calls.some((call) => /^(?:expect|assert)\b/.test(call.name))) noAssertions.push(analysis.file)
      }
      requireCondition(!disabled.length, `发现禁用/独占/未实现测试：${disabled.join('；')}`)
      if (suspiciousSkips.length || noAssertions.length) pending(`测试存在条件跳过或委托断言，须独立审查：${[...suspiciousSkips, ...noAssertions].join('、')}`)
      return `${testFiles.length} 个测试文件未见 skip/only/todo/fixme 禁用；仅完成结构初筛，不证明断言质量或测试通过。`
    })
    await check('academic-shared-contract', 'academic', async () => {
      const file = resolve(root, 'src/lib/exam-reading-types.ts')
      if (!await fileExists(file)) pending('缺少共享学业契约。')
      const source = ts.createSourceFile(file, await readText(root, file), ts.ScriptTarget.Latest, true)
      const interfaces = new Map<string, ts.InterfaceDeclaration>()
      source.forEachChild((node) => { if (ts.isInterfaceDeclaration(node)) interfaces.set(node.name.text, node) })
      const result = interfaces.get('ExamReadingResult')
      const props = interfaces.get('ExamReadingProps')
      requireCondition(result && props, '学业共享接口未导出 ExamReadingResult 与 ExamReadingProps。')
      const required = ['headline', 'summary', 'scripture', 'factors', 'process', 'outcome', 'reflectionQuestions', 'actions', 'cautions', 'conventions', 'sources']
      const resultFields = new Set(result.members.flatMap((member) => member.name ? [member.name.getText(source)] : []))
      const propsFields = new Set(props.members.flatMap((member) => member.name ? [member.name.getText(source)] : []))
      requireCondition(required.every((key) => resultFields.has(key)), 'ExamReadingResult 缺少约定字段。')
      requireCondition(propsFields.has('reading') && propsFields.has('onShowRules'), 'ExamReadingProps 与已共享契约不一致。')
      requireCondition(/ExamReadingResult\s*\|\s*null/.test(source.text), '学业工厂未明确返回结果或 null。')
      return '共享结果字段、组件 props 与结果/null 工厂契约存在；原文/约定标签和实际生成内容仍须审查。'
    })
    await check('academic-entry-integration', 'integration', async () => {
      if (!await fileExists(resolve(root, 'src/lib/exam-reading.ts')) || !await fileExists(resolve(root, 'src/components/ExamReading.tsx'))) pending('学业引擎或组件缺失，普通应用入口尚未接入学业。')
      if (!closure.files.has('src/lib/exam-reading.ts') || !closure.files.has('src/components/ExamReading.tsx')) pending('学业文件存在，但未从 main.tsx 静态可达；不能按文件存在报已集成。')
      const engineCall = importedCallUses(reachableAnalyses, /(?:^|\/)exam-reading$/, 'createExamReading')
      const componentUse = importedJsxUses(reachableAnalyses, /(?:^|\/)ExamReading$/, 'ExamReading')
      if (!engineCall || !componentUse) pending('学业模块从入口可达，但静态分析未确认引擎调用/组件渲染的调用形式；可能使用延迟加载或转导出，须独立追踪真实数据流，不能按文件存在判通过。')
      if (closure.unresolved.length) pending('入口含动态或未解析导入，学业实际可达性须人工追踪。')
      return '学业引擎调用和组件渲染从应用入口静态可达；真实触发、展示和持久化仍须独立浏览器验证。'
    })
    await check('privacy-runtime-source', 'privacy', async () => {
      const network = [...analyses.values()].flatMap((item) => item.network.map((where) => `${item.file}:${where}`))
      requireCondition(!network.length, `发现运行时网络/位置访问接口：${network.join('；')}`)
      const html = await readText(root, 'index.html')
      requireCondition(!/<meta\b[^>]*http-equiv\s*=\s*["']refresh["']/i.test(html), 'HTML 存在自动跳转/刷新，须审查隐私边界。')
      const automaticTags = html.match(/<(?:script|img|iframe|audio|video|source)\b[^>]*>|<link\b[^>]*>/gi) || []
      for (const tag of automaticTags) {
        const attribute = tag.match(/\b(?:src|href)\s*=\s*["']([^"']+)["']/i)?.[1]
        const isResource = !/^<link\b/i.test(tag) || /\brel\s*=\s*["'](?:stylesheet|preload|prefetch|preconnect|dns-prefetch)["']/i.test(tag)
        requireCondition(!(attribute && /^(?:https?:)?\/\//i.test(attribute) && isResource), 'HTML 自动加载外部资源，不符合本地无外部请求约定。')
      }
      for (const file of sourceFiles.filter((file) => file.endsWith('.css'))) {
        const css = await readText(root, file)
        requireCondition(!/@import\s+(?:url\()?\s*["']?(?:https?:)?\/\/|url\(\s*["']?(?:https?:)?\/\//i.test(css), `样式自动引用外部资源：${displayPath(root, file)}`)
      }
      return '源码未见常见运行时网络/位置 API，HTML/CSS 未见自动外部资源；来源链接可在用户主动点击时外跳。这是初筛，不是网络证明。'
    })
    await check('privacy-injection-source', 'privacy', () => {
      const injections = [...analyses.values()].flatMap((item) => item.injections.map((where) => `${item.file}:${where}`))
      requireCondition(!injections.length, `存在 HTML 注入或动态代码执行接口，须独立安全审查：${injections.join('；')}`)
      return '源码未见 innerHTML、dangerouslySetInnerHTML、eval 或 new Function；真实 XSS 导入仍须验证。'
    })
    await check('privacy-storage-source', 'privacy', async () => {
      const writes = [...analyses.values()].flatMap((item) => item.persistenceWrites.map((where) => `${item.file}:${where}`))
      const pkg = await readJson(root, 'package.json')
      const dependencyNames = Object.keys({ ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) })
      requireCondition(!dependencyNames.some((name) => /analytics|sentry|posthog|mixpanel|amplitude|axios/i.test(name)), '发现分析或外部请求依赖，须重新核验无追踪边界。')
      const storageSource = await readText(root, 'src/lib/storage.ts')
      requireCondition(storageSource.includes("guanmei.records.v1") && storageSource.includes("guanmei.draft.v1") && storageSource.includes("guanmei.rules.v1"), '本地存储键与现有隔离约定不一致。')
      const appSource = analyses.get(resolve(root, 'src/App.tsx'))
      requireCondition(appSource?.calls.some((call) => call.name === 'safeLocalStorage'), 'App 未使用存储可用性的明确检查。')
      if (writes.length) pending(`源码出现额外持久写入，须独立审查边界与确认：${writes.join('；')}`)
      return '存储键独立，App 检查可用性，未见显式直接浏览器持久写入；注入存储的真实行为另行验证。'
    })
    try {
      const pkg = await readJson(root, 'package.json')
      const server = `${pkg.scripts?.dev || ''}\n${pkg.scripts?.preview || ''}`
      add('local-server-exposure', 'privacy', 'info', /--host\s+0\.0\.0\.0/.test(server)
        ? 'dev/preview 命令含 0.0.0.0，可能暴露局域网访问；本审计不启动服务。本机验收使用 127.0.0.1，外部发布须另行授权。'
        : '服务命令未见显式 0.0.0.0；本审计不启动服务，实际访问范围仍须核对。')
    } catch (error) { add('local-server-exposure', 'privacy', 'fail', messageOf(error)) }
    await check('source-secret-screen', 'privacy', () => {
      const suspicious: string[] = []
      for (const item of analyses.values()) {
        if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:api[_-]?key|access[_-]?token)\s*[:=]\s*['"][A-Za-z0-9_-]{16,}['"]/i.test(item.text)) suspicious.push(item.file)
      }
      requireCondition(!suspicious.length, `源文件疑似硬编码凭据（未输出值）：${suspicious.join('、')}`)
      return '项目源码的凭据初筛未命中；不读取 .env 或用户凭据文件，这不是安全认证。'
    })

    const coreAvailable = CORE_KEYS.every((key) => Boolean(modules[key]))
    const classicalModules = coreAvailable && modules.iching && modules.meihua && modules.interpret && modules.trigram
    await check('independent-trigram-data', 'classical', () => {
      const trigram = getModule(modules, moduleErrors, 'trigram')
      same(trigram.TRIGRAMS.map((item: any) => ({ id: item.id, name: item.name, nature: item.nature, element: item.element, lines: item.lines.join('') })), EXPECTED_TRIGRAMS, '先天八卦的名称、卦数、五行或爻序不符。')
      for (const item of EXPECTED_TRIGRAMS) {
        requireCondition(trigram.numberToTrigram(item.id).name === item.name, '先天数映射不符。')
        requireCondition(trigram.branchNumber(['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][item.id - 1]) === item.id, '地支取数不符。')
      }
      requireCondition(trigram.numberToTrigram(16).name === '坤' && trigram.movingLineFromTotal(6) === 6 && trigram.movingLineFromTotal(12) === 6, '整除八/六规则不符。')
      for (const invalid of [0, -1, 1.5, NaN, Infinity, 1_000_000_000]) expectThrows(() => trigram.numberToTrigram(invalid), '非法先天数未被拒绝。')
      return '独立八卦锚点、地支取数、整除约定与非法整数校验通过。'
    })
    await check('independent-hexagram-data', 'classical', async () => {
      const iching = getModule(modules, moduleErrors, 'iching')
      requireCondition(iching.HEXAGRAMS.length === 64, '不是 64 卦。')
      same(iching.HEXAGRAMS.map((item: any) => item.number), Array.from({ length: 64 }, (_, index) => index + 1), '文王卦序缺失、重复或顺序不符。')
      same(iching.HEXAGRAMS.map((item: any) => item.fullName), KING_WEN.map((item) => item[0]), '六十四卦名称与独立卦序预期不符。')
      requireCondition(new Set(iching.HEXAGRAMS.map((item: any) => item.key)).size === 64, '卦象组合重复。')
      for (let index = 0; index < KING_WEN.length; index++) {
        const [fullName, upper, lower] = KING_WEN[index]
        const bits = [...independentBinary(lower), ...independentBinary(upper)].map(Number)
        const hexagram = iching.HEXAGRAMS[index]
        requireCondition(hexagram.upper.name === upper && hexagram.lower.name === lower && hexagram.lines.join('') === bits.join(''), `${fullName} 的上下卦或爻序不符。`)
        requireCondition(hexagram.symbol === String.fromCodePoint(0x4dc0 + index), `${fullName} 的卦符不符。`)
        requireCondition(typeof hexagram.text?.judgment === 'string' && hexagram.text.judgment.trim(), `${fullName} 缺少白话卦辞。`)
        requireCondition(Array.isArray(hexagram.text.lines) && hexagram.text.lines.length === 6, `${fullName} 不是六条爻辞。`)
        hexagram.text.lines.forEach((line: any, position: number) => {
          requireCondition(line.label === independentLabel(bits[position], position) && typeof line.text === 'string' && line.text.trim(), `${fullName} 第 ${position + 1} 爻的爻题或白话辞不完整。`)
        })
        if (index === 0 || index === 1) requireCondition(hexagram.text.yong?.label === (index === 0 ? '用九' : '用六') && hexagram.text.yong.text?.trim(), '乾坤卦缺少用九/用六。')
        same(iching.getHexagram(independentId(upper), independentId(lower)).lines, bits, `${fullName} 查询与独立爻序不符。`)
      }
      const data = await readJson(root, 'src/data/hexagrams.json')
      requireCondition(data.textKind?.includes('白话'), '经文数据没有明确标为白话释义。')
      return '独立文王卦序、64 种上下卦组合、384 条白话爻辞、爻题、卦符及用九/用六均完整。'
    })
    await check('independent-single-line-and-nuclear', 'classical', () => {
      const iching = getModule(modules, moduleErrors, 'iching')
      let changes = 0
      for (const hexagram of iching.HEXAGRAMS) {
        const bits: number[] = hexagram.lines
        const expectedNuclear = [bits[1], bits[2], bits[3], bits[2], bits[3], bits[4]]
        requireCondition(iching.nuclearHexagram(hexagram).lines.join('') === expectedNuclear.join(''), `${hexagram.fullName} 的互卦不符。`)
        for (let position = 1; position <= 6; position++) {
          const expected = bits.map((bit, index) => index === position - 1 ? 1 - bit : bit)
          requireCondition(iching.changedHexagram(hexagram, [position]).lines.join('') === expected.join(''), `${hexagram.fullName} 单爻变化不符。`)
          changes++
        }
      }
      requireCondition(changes === 384, '单爻变化覆盖不足。')
      return '独立验证 64 卦互卦与 384 种单爻阴阳变化，数组自初爻向上。'
    })
    await check('independent-classical-examples', 'classical', () => {
      requireCondition(classicalModules, '古法核心尚未加载，不能验证算例。')
      const interpret = modules.interpret
      for (const example of CLASSICAL_CASES) {
        const result = modules.meihua.computeCast({ method: 'time', datetime: example.datetime, options: { ...MIDNIGHT_RULES } })
        const expected = example.expected
        same({ year: result.calendar.yearNumber, month: result.calendar.monthNumber, day: result.calendar.dayNumber, time: result.calendar.timeNumber,
          upperTotal: result.arithmetic.upper.total, lowerTotal: result.arithmetic.lower.total, movingTotal: result.arithmetic.moving.total,
          hexagram: result.hexagram.fullName, nuclear: result.nuclear.fullName, changed: result.changed.fullName, line: result.movingLine,
          body: result.body?.name, use: result.use?.name, relation: interpret.relationName(result) }, expected, `${example.name} 与独立古籍取数/卦象预期不符。`)
        validateArithmetic(result.arithmetic.upper, [expected.year, expected.month, expected.day], 8, '上卦')
        validateArithmetic(result.arithmetic.lower, [expected.year, expected.month, expected.day, expected.time], 8, '下卦')
        validateArithmetic(result.arithmetic.moving, [expected.year, expected.month, expected.day, expected.time], 6, '动爻')
        requireCondition(result.changingLines.length === 1 && result.changingLines[0] === expected.line && result.bodyUseMode === 'normal', `${example.name} 动爻或体用模式不符。`)
        requireCondition(result.conventions.join('').includes('UTC+8'), `${example.name} 缺少公开时间约定。`)
      }
      return '观梅占、牡丹占的取数、完整算式、本互变、动爻、体用与独立预期一致；不是预测准确证明。'
    })
    await check('independent-384-cast-combinations', 'classical', () => {
      requireCondition(classicalModules, '古法核心尚未加载。')
      let count = 0
      for (let upper = 1; upper <= 8; upper++) for (let lower = 1; lower <= 8; lower++) for (let movingLine = 1; movingLine <= 6; movingLine++) {
        const timeNumber = Array.from({ length: 12 }, (_, index) => index + 1).find((time) => (upper + lower + time) % 6 === movingLine % 6)
        requireCondition(timeNumber, '测试输入未能构造指定动爻。')
        const hour = timeNumber === 1 ? 0 : timeNumber * 2 - 2
        const datetime = `2025-01-16T${String(hour).padStart(2, '0')}:00`
        const result = modules.meihua.computeCast({ method: 'number', datetime, upperNumber: upper, lowerNumber: lower, options: { ...MIDNIGHT_RULES } })
        const bits = expectedBits(upper, lower)
        const changedBits = bits.map((bit, index) => index === movingLine - 1 ? 1 - bit : bit)
        const nuclearBits = [bits[1], bits[2], bits[3], bits[2], bits[3], bits[4]]
        const expectedUpperName = EXPECTED_TRIGRAMS[upper - 1].name
        const expectedLowerName = EXPECTED_TRIGRAMS[lower - 1].name
        requireCondition(result.hexagram.fullName === expectedHexagramName(bits), '起卦本卦与独立组合预期不符。')
        requireCondition(result.nuclear.fullName === expectedHexagramName(nuclearBits) && result.changed.fullName === expectedHexagramName(changedBits), '起卦互卦或变卦不符。')
        requireCondition(result.movingLine === movingLine && result.changingLines.join(',') === String(movingLine), '先天起卦不是唯一指定动爻。')
        requireCondition(result.movingSide === (movingLine <= 3 ? 'lower' : 'upper'), '体用动爻侧不符。')
        requireCondition(result.body?.name === (movingLine <= 3 ? expectedUpperName : expectedLowerName), '体卦不符。')
        requireCondition(result.use?.name === (movingLine <= 3 ? expectedLowerName : expectedUpperName), '用卦未从本卦取。')
        requireCondition(result.bodyUseMode === 'normal', '正常单动被误标六爻皆动。')
        validateArithmetic(result.arithmetic.upper, [upper], 8, '上卦')
        validateArithmetic(result.arithmetic.lower, [lower], 8, '下卦')
        validateArithmetic(result.arithmetic.moving, [upper, lower, timeNumber], 6, '动爻')
        requireCondition(result.conventions.join('').includes('非唯一古法'), '两数约定未明确非唯一古法。')
        count++
      }
      requireCondition(count === 384, '起卦组合未覆盖 64×6。')
      const six = modules.meihua.computeCast({ method: 'number', datetime: '2025-01-16T04:00', upperNumber: 1, lowerNumber: 8, options: { ...MIDNIGHT_RULES } })
      requireCondition(six.hexagram.fullName === '天地否' && six.movingLine === 6 && six.changingLines.join(',') === '6' && six.changed.fullName === '泽地萃' && six.body?.name === '坤' && six.use?.name === '乾', '余六不是上爻单独变化，或用卦错误。')
      const object = modules.meihua.computeCast({ method: 'object', datetime: '2025-01-16T16:00', objectNumber: 3, options: { ...MIDNIGHT_RULES } })
      requireCondition(object.hexagram.fullName === '火天大有' && object.movingLine === 6 && object.body?.name === '乾' && object.use?.name === '离' && object.changed.fullName === '雷天大壮', '物数约定的独立算式不符。')
      return '实际验证 384 种正常起卦组合、逐项算式、本互变、体用及余六上爻单独变化。'
    })
    await check('independent-calendar-boundaries', 'classical', () => {
      const calendar = getModule(modules, moduleErrors, 'calendar')
      const ziRules = { ...MIDNIGHT_RULES, dayBoundary: 'zi' }
      const midnight = calendar.getCastCalendar('2024-02-09T23:30', MIDNIGHT_RULES)
      const zi = calendar.getCastCalendar('2024-02-09T23:30', ziRules)
      same([midnight.yearNumber, midnight.monthNumber, midnight.dayNumber, midnight.timeNumber, midnight.yearBranch], [4, 12, 30, 1, '卯'], '自然日应保留除夕与卯年。')
      same([zi.yearNumber, zi.monthNumber, zi.dayNumber, zi.timeNumber, zi.yearBranch], [5, 1, 1, 1, '辰'], '23:00 换日应取正月初一与辰年。')
      requireCondition(zi.dateAssigned.startsWith('2024-02-10'), '子时未进入次日。')
      const beforeNewYear = calendar.getCastCalendar('2024-02-04T10:00', MIDNIGHT_RULES)
      const newYear = calendar.getCastCalendar('2024-02-10T00:00', MIDNIGHT_RULES)
      requireCondition(beforeNewYear.yearBranch === '卯' && newYear.yearBranch === '辰' && newYear.lunarYear === 2024 && newYear.lunarMonth === 1 && newYear.lunarDay === 1, '农历年支未以正月初一换年。')
      const leapSame = calendar.getCastCalendar('2023-03-22T10:00', MIDNIGHT_RULES)
      const leapNext = calendar.getCastCalendar('2023-03-22T10:00', { ...MIDNIGHT_RULES, leapMonth: 'next' })
      requireCondition(leapSame.isLeapMonth === true && leapSame.lunarMonth === -2 && leapSame.dayNumber === 1 && leapSame.monthNumber === 2 && leapNext.monthNumber === 3 && leapNext.warnings.join('').includes('自定义'), '闰月约定或自定义提示不符。')
      const solar = calendar.getCastCalendar('2025-01-29T12:00', { ...MIDNIGHT_RULES, monthBasis: 'solar' })
      requireCondition(solar.monthBranch === '丑' && solar.monthElement === '土', '农历月令与节气月令未正确区分。')
      const corrected = calendar.getCastCalendar('2024-02-09T23:00', { ...ziRules, solarTime: 'trueSolar', longitude: 0 })
      requireCondition(corrected.dateAssigned.startsWith('2024-02-09') && corrected.yearBranch === '卯' && corrected.timeNumber === 8 && corrected.solarCorrectionMinutes < -480 && corrected.warnings.join('').includes('近似'), '真太阳时未先校正后判断日界/时辰。')
      for (const invalid of ['', '2025-02-29T12:00', '2025-02-30T12:00', '1899-01-01T00:00', '2100-01-01T00:00', '2025-01-16T24:00', '2025-01-16']) expectThrows(() => calendar.parseCivilTime(invalid), `非法时间未被拒绝：${invalid}`)
      for (const longitude of [NaN, 181, -181]) expectThrows(() => calendar.getCastCalendar(SYNTHETIC_TIME, { ...MIDNIGHT_RULES, solarTime: 'trueSolar', longitude }), '非法经度未被拒绝。')
      expectThrows(() => calendar.getCastCalendar('1901-01-01T00:00', { ...MIDNIGHT_RULES, solarTime: 'trueSolar', longitude: 0 }), '换算到范围外未拒绝。')
      expectThrows(() => calendar.getCastCalendar('2099-12-31T23:59', { ...MIDNIGHT_RULES, solarTime: 'trueSolar', longitude: 180 }), '换算到 2100 年未拒绝。')
      return '独立验证农历新年、两种日界、闰月、月令、真太阳时先校正、非法输入与换算范围。'
    })

    await check('memory-roundtrip-and-isolation', 'integrity', () => {
      const storage = getModule(modules, moduleErrors, 'storage')
      const memory = memoryStorage()
      const record = syntheticRecord(modules)
      const noted = { ...record, note: '先核实信息，再复盘观察。🙂', reflection: '有帮助', bookmarked: true }
      const raw = storage.exportRecords([noted])
      same(storage.parseImportedRecords(raw), [noted], '导出再导入未保留中文、emoji、笔记、收藏与复盘。')
      storage.saveHistory(memory.storage, [noted])
      same(storage.loadHistory(memory.storage), { records: [noted], warning: null }, '当前完整记录未正确读回。')
      storage.saveDraft(memory.storage, syntheticDraft())
      memory.values.set(SETTINGS_KEY, JSON.stringify({ ...MIDNIGHT_RULES, longitude: 116.4 }))
      requireCondition(storage.loadDraft(memory.storage)?.question === SYNTHETIC_QUESTION && storage.loadRules(memory.storage)?.longitude === 116.4, '草稿或规则未恢复。')
      const historyRaw = memory.values.get(HISTORY_KEY)
      const settingsRaw = memory.values.get(SETTINGS_KEY)
      storage.saveDraft(memory.storage, { ...syntheticDraft(), question: '审计草稿变更' })
      requireCondition(memory.values.get(HISTORY_KEY) === historyRaw && memory.values.get(SETTINGS_KEY) === settingsRaw, '草稿写入覆盖了历史或设置。')
      requireCondition(storage.exportRecords([noted]).includes(JSON.stringify(SYNTHETIC_QUESTION)), '导出未包含指定记录。')
      requireCondition(memory.values.get(HISTORY_KEY)?.includes('先核实信息'), '合成记录未进入内存存储。')
      checkMemoryBoundary(memory)
      return '合成记录在内存保存、读回、导出、再导入一致；草稿/设置/历史隔离，只访问约定的三个键。'
    })
    await check('memory-corrupt-and-tampered-import', 'privacy', () => {
      const storage = getModule(modules, moduleErrors, 'storage')
      const record = syntheticRecord(modules)
      const invalids: any[] = [
        { ...record, hexagram: { ...record.hexagram, fullName: '不存在的卦' } },
        { ...record, arithmetic: { ...record.arithmetic, upper: { ...record.arithmetic.upper, total: 99 } } },
        { ...record, movingLine: 7 }, { ...record, changingLines: [1, 2, 3, 4, 5, 6] },
        { ...record, body: null }, { ...record, note: '长'.repeat(1001) },
        { ...record, note: { unsafe: true } }, { ...record, reflection: '保证录取' },
        { ...record, bookmarked: 'true' }, { ...record, createdAt: 'not-a-date' },
        { ...record, createdAt: '2025-02-30T08:00:00.000Z' },
        { ...record, input: { ...record.input, options: { ...record.input.options, longitude: 181 } } },
      ]
      for (const invalid of invalids) expectThrows(() => storage.parseImportedRecords(JSON.stringify({ records: [invalid] })), '篡改、非法字段或非法日期被导入。')
      for (const text of ['{bad-json', 'null', '{}', '{"records":[]}', ' '.repeat(5_000_001)]) expectThrows(() => storage.parseImportedRecords(text), '损坏、空或超大导入未被拒绝。')
      const malformed = memoryStorage({ [HISTORY_KEY]: '{原样保留' })
      const original = malformed.values.get(HISTORY_KEY)
      const loaded = storage.loadHistory(malformed.storage)
      requireCondition(loaded.records.length === 0 && typeof loaded.warning === 'string' && malformed.values.get(HISTORY_KEY) === original && malformed.writes.length === 0, '损坏原存储被覆盖或未提示。')
      const prototypeBefore = Object.prototype.hasOwnProperty('guanmeiAuditPollution')
      const polluted: any = { ...record }
      Object.defineProperty(polluted, '__proto__', { value: { guanmeiAuditPollution: true }, enumerable: true })
      const pollutedJson = JSON.stringify({ records: [polluted] })
      requireCondition(pollutedJson.includes('"__proto__"'), '原型字段夹具未实际序列化。')
      expectThrows(() => storage.parseImportedRecords(pollutedJson), '篡改/原型字段夹具被意外接受，须人工审查。')
      requireCondition(!Object.prototype.hasOwnProperty('guanmeiAuditPollution') && prototypeBefore === false, '导入造成原型污染。')
      checkMemoryBoundary(malformed)
      return '内存夹具覆盖损坏 JSON、空/超限、卦象/算式/体用篡改、非法日期、字段类型和原型字段；原存储不变。'
    })
    await check('memory-limits-and-failures', 'integrity', () => {
      const storage = getModule(modules, moduleErrors, 'storage')
      const record = syntheticRecord(modules)
      const records = Array.from({ length: 200 }, (_, index) => ({ ...record, id: `audit-limit-${index}` }))
      const memory = memoryStorage()
      storage.saveHistory(memory.storage, records)
      requireCondition(storage.loadHistory(memory.storage).records.length === 200, '200 条有效记录未读回。')
      requireCondition(storage.parseImportedRecords(storage.exportRecords(records)).length === 200, '200 条记录导出/导入失败。')
      const raw = memory.values.get(HISTORY_KEY)
      expectThrows(() => storage.saveHistory(memory.storage, [...records, { ...record, id: 'audit-limit-201' }]), '历史上限未保护。')
      requireCondition(memory.values.get(HISTORY_KEY) === raw, '超限写入改变了原记录。')
      expectThrows(() => storage.parseImportedRecords(storage.exportRecords([...records, { ...record, id: 'audit-limit-201' }])), '超限导入未拒绝。')
      const denied = storage.loadHistory({ getItem: () => { throw new Error('SecurityError') } })
      requireCondition(denied.records.length === 0 && denied.warning, '存储读失败无提示。')
      requireCondition(storage.loadDraft({ getItem: () => { throw new Error('denied') } }) === null, '草稿读失败不安全。')
      requireCondition(storage.loadRules({ getItem: () => { throw new Error('denied') } }) === null, '设置读失败不安全。')
      expectThrows(() => storage.saveHistory({ setItem: () => { throw new Error('QuotaExceededError') } }, [record]), '历史保存失败被吞掉。')
      expectThrows(() => storage.saveDraft({ setItem: () => { throw new Error('quota') } }, syntheticDraft()), '草稿保存失败被吞掉。')
      checkMemoryBoundary(memory)
      return '200 条上限、超限导入/保存、禁用读取和配额失败路径在内存中可复核；不会写真实用户数据。'
    })
    await check('legacy-normalization', 'integrity', () => {
      const record = syntheticRecord(modules)
      const oldOptional = { ...record }
      delete oldOptional.readingVersion
      delete oldOptional.inquiry
      const compat = getModule(modules, moduleErrors, 'compat')
      requireCondition(typeof compat.normalizeLegacyRecord === 'function', '兼容模块没有 normalizeLegacyRecord。')
      const original = JSON.stringify(record)
      const current = compat.normalizeLegacyRecord(record)
      same({ status: current?.status, record: current?.record }, { status: 'current', record }, '当前完整记录未原样直接兼容。')
      same(compat.normalizeLegacyRecord(oldOptional).record, oldOptional, '缺可选版本/代问上下文的完整记录不能直接兼容。')
      const oldWording: any = {
        ...record,
        readingVersion: 'guanmei-reading-1.0',
        reading: { ...record.reading, title: '合成旧版合法本地解读', overview: `${record.reading.overview}（旧版释义）` },
      }
      delete oldWording.reading.basis
      delete oldWording.inquiry
      const legacyOriginal = JSON.stringify(oldWording)
      const legacy = compat.normalizeLegacyRecord(oldWording)
      requireCondition(legacy?.status === 'migrated' && legacy.record && legacy.record !== oldWording && legacy.record.reading !== oldWording.reading, '受支持旧格式没有生成独立迁移候选。')
      requireCondition(legacy.record.question === record.question && legacy.record.note === record.note && legacy.record.bookmarked === record.bookmarked && legacy.record.reflection === record.reflection && legacy.record.createdAt === record.createdAt, '兼容迁移丢失原问题或复盘字段。')
      requireCondition(legacy.record.readingVersion === record.readingVersion && legacy.migration?.source === 'legacy' && legacy.migration.reasons.length > 0 && legacy.migration.notice.includes('原存储'), '旧记录迁移没有明确版本、原因与原存储保护说明。')
      const corrupt = { ...record, changed: { ...record.changed, fullName: '篡改卦象' } }
      const corruptLegacy = { ...oldWording, changed: { ...oldWording.changed, fullName: '篡改旧卦象' } }
      requireCondition(compat.normalizeLegacyRecord(corrupt)?.status === 'rejected' && compat.normalizeLegacyRecord(corruptLegacy)?.status === 'rejected', '篡改卦象被兼容函数接受。')
      requireCondition(JSON.stringify(record) === original && JSON.stringify(oldWording) === legacyOriginal, '兼容校验修改了传入的原记录。')
      return '当前完整记录、缺可选字段、明确版本且缺旧结构依据的合成旧格式迁移、篡改拒绝和输入不可变断言通过；不是历史来源认证。'
    })
    await check('legacy-public-load-and-import', 'integration', () => {
      const storage = getModule(modules, moduleErrors, 'storage')
      const record = syntheticRecord(modules)
      const oldRecord: any = {
        ...record, readingVersion: 'guanmei-reading-1.0',
        reading: { ...record.reading, title: '合成旧版合法本地解读', overview: `${record.reading.overview}（旧版释义）` },
      }
      delete oldRecord.reading.basis
      delete oldRecord.inquiry
      const memory = memoryStorage({ [HISTORY_KEY]: JSON.stringify([oldRecord]) })
      const raw = memory.values.get(HISTORY_KEY)
      const loaded = storage.loadHistory(memory.storage)
      const imported = storage.parseImportedRecords(storage.exportRecords([oldRecord]))
      requireCondition(loaded.records.length === 1 && imported.length === 1, '合法旧记录尚未通过公开载入与导入入口；兼容模块存在不代表已接入。')
      for (const candidate of [loaded.records[0], imported[0]]) {
        requireCondition(candidate.question === record.question && candidate.note === record.note && candidate.bookmarked === record.bookmarked && candidate.reflection === record.reflection, '公开旧记录路径丢失原问题或复盘字段。')
        requireCondition(candidate.migration?.source === 'legacy' && candidate.migration.reasons.length > 0, '公开旧记录路径没有明确迁移标记。')
      }
      requireCondition(memory.values.get(HISTORY_KEY) === raw && memory.writes.length === 0, '载入旧记录改写了原存储。')
      const tampered = { ...oldRecord, changed: { ...oldRecord.changed, fullName: '篡改卦象' } }
      expectThrows(() => storage.parseImportedRecords(storage.exportRecords([tampered])), '公开导入把篡改旧记录当作兼容。')
      return '实际公开载入/导入在内存中保留合法旧记录与复盘、标明迁移且不改写原存储，并拒绝篡改；真实界面路径仍须浏览器验收。'
    })
    await check('legacy-entry-integration', 'integration', () => {
      if (!closure.files.has('src/lib/record-compat.ts')) pending('兼容文件尚未从应用入口静态可达。')
      if (!importedCallUses(reachableAnalyses, /(?:^|\/)record-compat$/, 'normalizeLegacyRecord')) pending('兼容层存在，但应用入口可达代码未调用 normalizeLegacyRecord。')
      return '兼容校验调用从应用入口静态可达；实际旧记录载入/导入仍须验证。'
    })
    await check('independent-academic-example', 'academic', () => {
      const meihua = getModule(modules, moduleErrors, 'meihua')
      const exam = getModule(modules, moduleErrors, 'exam')
      requireCondition(typeof exam.createExamReading === 'function' && typeof exam.isAcademicQuestion === 'function', '学业工厂未实现约定 API。')
      const computation = meihua.computeCast({ method: 'number', datetime: '2025-01-16T06:00', upperNumber: 6, lowerNumber: 7, options: { ...MIDNIGHT_RULES } })
      requireCondition(computation.hexagram.fullName === '水山蹇' && computation.nuclear.fullName === '火水未济' && computation.changed.fullName === '地山谦' && computation.movingLine === 5 && computation.body?.name === '艮' && computation.use?.name === '坎', '学业合成算例本身不符合独立卦理预期。')
      const question = '替外甥女问中考成绩，我可以怎样准备下一步？'
      requireCondition(exam.isAcademicQuestion(question) === true, '明确代问中考未被识别。')
      const result = exam.createExamReading(computation, question)
      validateExamResult(result)
      const allText = normalizedText(stringValues(result).join(' '))
      requireCondition(allText.includes(normalizedText('大蹇朋来')), '水山蹇九五原文“大蹇朋来”未真实出现。')
      requireCondition(result.sources.some((source: any) => {
        try { return decodeURIComponent(source.url).includes('周易') && decodeURIComponent(source.url).includes('蹇') } catch { return false }
      }), '学业解读未给出已核验的《周易·蹇》来源。')
      requireCondition(allText.includes('九五') && allText.includes('艮') && allText.includes('坎') && allText.includes('未济') && allText.includes('谦'), '学业结果未反映实际动爻、体用与互变。')
      requireCondition(normalizedText(result.scripture.interpretation).includes(normalizedText(computation.hexagram.text.lines[4].text)), '未准确引用现有离线白话动爻辞。')
      requireCondition(result.factors.some((factor: any) => factor.basis === 'classical') && result.factors.some((factor: any) => factor.basis === 'convention'), '古籍依据与本版约定未分别标注。')
      const proxyText = [result.summary, ...result.factors.flatMap((factor: any) => [factor.label, factor.value, factor.explanation]), ...result.cautions].join(' ')
      requireCondition(/代问家人或亲友|代问.*外甥女|外甥女/.test(proxyText) && /中考/.test(proxyText) && !/按本人学业视角/.test(result.summary), '代问对象或考试阶段未明确，或误把代问当作本人问事。')
      return '独立水山蹇五爻合成算例的原文、白话、体用互变、代问说明、行动与边界符合预期；不涉及真实考生。'
    })
    await check('academic-scope-and-384-coverage', 'academic', () => {
      const meihua = getModule(modules, moduleErrors, 'meihua')
      const exam = getModule(modules, moduleErrors, 'exam')
      for (const question of ['换工作前要注意什么？', '今天天气如何？', '怎样和朋友沟通？', '我想种花，需要留意什么？']) {
        requireCondition(exam.isAcademicQuestion(question) === false && exam.createExamReading(syntheticComputation(meihua), question) === null, `明确非学业输入被误识别：${question}`)
      }
      for (const question of ['替家人问考试后怎样安排学习？', '高考前怎样复习？', '日常学习如何安排？']) requireCondition(exam.isAcademicQuestion(question) === true, `明确学业输入未被识别：${question}`)
      let count = 0
      for (let upper = 1; upper <= 8; upper++) for (let lower = 1; lower <= 8; lower++) for (let movingLine = 1; movingLine <= 6; movingLine++) {
        const timeNumber = Array.from({ length: 12 }, (_, index) => index + 1).find((time) => (upper + lower + time) % 6 === movingLine % 6)!
        const hour = timeNumber === 1 ? 0 : timeNumber * 2 - 2
        const computation = meihua.computeCast({ method: 'number', datetime: `2025-01-16T${String(hour).padStart(2, '0')}:00`, upperNumber: upper, lowerNumber: lower, options: { ...MIDNIGHT_RULES } })
        const result = exam.createExamReading(computation, '替家人问考试后怎样安排学习？')
        validateExamResult(result)
        requireCondition(normalizedText(result.scripture.interpretation).includes(normalizedText(computation.hexagram.text.lines[movingLine - 1].text)), `第 ${upper}/${lower} 卦第 ${movingLine} 动未引用相应白话爻辞。`)
        requireCondition(normalizedText(stringValues(result).join(' ')).includes(computation.hexagram.fullName), '学业象意没有对应当前本卦。')
        requireCondition(result.scripture.label.includes(independentLabel(computation.hexagram.lines[movingLine - 1], movingLine - 1)), '经文标签与当前动爻不符。')
        count++
      }
      return `非学业返回 null，实际生成并验证 ${count} 种学业结果；无具体成绩、录取保证、准确率或伪精确概率断言。`
    })
    await check('academic-local-record-roundtrip', 'integration', () => {
      const storage = getModule(modules, moduleErrors, 'storage')
      const record = syntheticRecord(modules, true)
      requireCondition(record.category === '学业' && record.question.includes('外甥女') && record.inquiry?.subject === '家人或亲友' && record.inquiry?.academicStage === '中考', '学业记录未保留类别、代问问题、对象或考试阶段。')
      const noted = { ...record, note: '只用于合成验收，没有真实考生。', reflection: '待观察', bookmarked: true }
      const memory = memoryStorage()
      storage.saveHistory(memory.storage, [noted])
      same(storage.loadHistory(memory.storage), { records: [noted], warning: null }, '学业历史读回丢失类别、问题或复盘。')
      same(storage.parseImportedRecords(storage.exportRecords([noted])), [noted], '学业导出再导入未完整保留。')
      checkMemoryBoundary(memory)
      return '合成学业记录在内存可保存、读回、导出和再导入；不证明应用已展示学业解读。'
    })
    if (!modules.insights) add('insights-honesty-if-present', 'integration', 'info', '未提供洞察模块；若产品不展示统计，不强行新增。展示统计时须以有效记录逐项对账，禁止伪造准确率。')
    else await check('insights-honesty-if-present', 'integration', () => {
      requireCondition(typeof modules.insights.summarizeRecords === 'function', '洞察模块未提供 summarizeRecords。')
      const summarize = modules.insights.summarizeRecords
      const empty = summarize([])
      same({ totalRecords: empty.totalRecords, bookmarkedCount: empty.bookmarkedCount, validDateCount: empty.validDateCount, invalidDateCount: empty.invalidDateCount, earliestCreatedAt: empty.earliestCreatedAt, latestCreatedAt: empty.latestCreatedAt },
        { totalRecords: 0, bookmarkedCount: 0, validDateCount: 0, invalidDateCount: 0, earliestCreatedAt: null, latestCreatedAt: null }, '空记录摘要不是真实零值。')
      const base = syntheticRecord(modules)
      const academic = syntheticRecord(modules, true)
      const fixtures = [
        { ...base, createdAt: '2025-01-16T08:00:00.000Z', bookmarked: true, note: '合成笔记', reflection: '有帮助' },
        { ...academic, createdAt: '2025-01-15T09:00:00.000Z', bookmarked: true, note: '   ', reflection: '待观察' },
        { ...base, category: '关系', createdAt: '2025-02-30T08:00:00.000Z', bookmarked: false, note: '', reflection: '不适用' },
        { ...base, category: '未识别验收类别', createdAt: '不是日期', bookmarked: true, note: '', reflection: undefined },
      ]
      const original = JSON.stringify(fixtures)
      const summary = summarize(fixtures)
      same({ totalRecords: summary.totalRecords, bookmarkedCount: summary.bookmarkedCount, reviewedCount: summary.reviewedCount, noteCount: summary.noteCount,
        unreviewedCount: summary.unreviewedCount, bookmarkedUnreviewedCount: summary.bookmarkedUnreviewedCount, validDateCount: summary.validDateCount,
        invalidDateCount: summary.invalidDateCount, earliestCreatedAt: summary.earliestCreatedAt, latestCreatedAt: summary.latestCreatedAt,
        categories: summary.categories, reflectionCounts: summary.reflectionCounts }, {
        totalRecords: 4, bookmarkedCount: 3, reviewedCount: 3, noteCount: 1, unreviewedCount: 1, bookmarkedUnreviewedCount: 1,
        validDateCount: 2, invalidDateCount: 2, earliestCreatedAt: '2025-01-15T09:00:00.000Z', latestCreatedAt: '2025-01-16T08:00:00.000Z',
        categories: [{ category: '日常', count: 0 }, { category: '工作', count: 1 }, { category: '关系', count: 1 }, { category: '选择', count: 0 }, { category: '学业', count: 1 }, { category: '未分类', count: 1 }],
        reflectionCounts: { helpful: 1, observing: 1, notApplicable: 1, noReflection: 1 },
      }, '记录摘要计数、分类、复盘去重或有效日期范围与独立夹具不符。')
      requireCondition(!stringValues(summary).some((text) => text.includes(SYNTHETIC_QUESTION) || text.includes('合成笔记')) && !hasUnsafePredictionClaim(stringValues(summary)), '摘要泄露问题/笔记或含预测断言。')
      requireCondition(JSON.stringify(fixtures) === original, '摘要修改传入记录。')
      return '空值及四条独立合成记录的总数、收藏、复盘、分类和坏日期计数逐项一致；输入不变，摘要未泄露问题/笔记。'
    })
    await check('license-and-source-integrity', 'integrity', async () => {
      for (const file of ['public/licenses/zhouyi-MIT.txt', 'public/licenses/lunar-MIT.txt']) {
        const text = await readText(root, file)
        requireCondition(/MIT/i.test(text) && /Copyright/i.test(text) && text.length > 100, `许可文本不完整：${file}`)
      }
      const candidates = await walkFiles(root, 'public/licenses', () => true)
      let licenseText = ''
      for (const file of candidates) if (/(?:lucide|third[-_ ]?party|notice)/i.test(file)) licenseText += await readText(root, file)
      const distIndex = resolve(root, 'dist/index.html')
      if (await fileExists(distIndex)) {
        const jsFiles = await walkFiles(root, 'dist', (file) => /\.(?:js|txt)$/.test(file))
        for (const file of jsFiles) licenseText += await readText(root, file, 20_000_000)
      }
      const iconEvidence = /ISC License/i.test(licenseText) && /Lucide/i.test(licenseText) && /Permission to use, copy, modify, and\/or distribute this software for any/.test(licenseText) && /copyright notice and this permission notice appear in all copies/.test(licenseText)
      if (!iconEvidence) pending('经文/历法 MIT 文本存在；图标 ISC 的完整许可与署名尚未在公开文件或现有产物中核验。README 只列许可名不足以代替分发条款。')
      return '经文与历法许可全文存在，Lucide ISC 条款与署名在公开文件或现有产物中可定位；须对应最终分发版本复核。'
    })
    await check('production-artifact-structure', 'entry', async () => {
      const index = resolve(root, 'dist/index.html')
      if (!await fileExists(index)) pending('没有现成 dist/index.html；本审计不构建。最终构建与真实产物页面仍须独立执行。')
      const html = await readText(root, index)
      requireCondition(!/src=["']\/src\/main\.tsx["']/.test(html), 'dist 中仍是开发入口，不是生产构建。')
      const paths = [...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map((match) => match[1])
      requireCondition(paths.length > 0, '生产入口没有可核对的 assets 引用。')
      for (const path of paths) {
        const asset = resolve(root, 'dist', `.${path}`)
        requireCondition(insideRoot(root, asset) && await fileExists(asset), `生产引用文件缺失：${path}`)
      }
      return `现有生产产物 ${paths.length} 个直接资源引用存在。未证明产物来自当前源码，也未在浏览器打开。`
    })
    add('dev-preview-scope', 'entry', 'info', '服务绑定方式已按现有配置观察；脚本不重启用户 5173，也不绑定任何端口。', '本机验收使用独立浏览器上下文与专用本机端口，局域网/公网暴露需明确授权。')

    const after = await snapshotSources(root)
    same(after, before, '审计期间源码或配置发生变化，本次快照不可用于验收；集成冻结后重跑。')
    add('source-snapshot-stability', 'integrity', 'pass', `审计前后 ${before.files.length} 个关键源码/配置文件的清单摘要一致。`, `manifestSha256=${before.manifestSha256}；摘要只证明实际读到的内容，不是质量或来源认证。`)
  } catch (error) {
    add('audit-runtime', 'integrity', 'fail', `审计执行未完成：${messageOf(error)}`)
  } finally { guard.restore() }

  const manual = [
    ['M01', 'build-and-test-execution', '未由本脚本执行类型检查、单元、算例、端到端及构建。必须留存最终快照的实际命令、退出码与失败重跑证据。'],
    ['M02', 'real-browser-and-accessibility', '未启动浏览器。必须独立走完普通/学业/历史/复盘/说明，覆盖键盘、Escape、焦点返回、减少动画、错误、320—768 与桌面视口，不关闭 WCAG 规则。'],
    ['M03', 'runtime-privacy-and-data-protection', '源码初筛不是隐私安全证明。须独立记录全流程网络、导入脚本字符串/原型字段、重复编号、配额/禁用、取消破坏性操作与原数据备份。'],
    ['M04', 'independent-source-review', '脚本不联网认证古籍。须人工核对观梅/牡丹原文坐标、原句与白话标签、学业古法依据和本版约定。'],
    ['M05', 'actual-compatibility-integration', '纯函数兼容不证明载入/导入路径已使用兼容层。必须实际验证旧记录迁移、问题/笔记/收藏保留、篡改拒绝与原存储保护。'],
    ['M06', 'academic-real-flow-and-boundaries', '纯函数与静态可达不证明真实界面。须验证代问中考闭环、非学业边界、原文/白话区分、无成绩/录取保证、医疗/法律/投资及自我伤害提示。'],
    ['M07', 'visual-performance-and-license-evidence', '未认证视觉或性能。须以同源真实截图、同环境测量和最终分发许可复核，不编造性能数字或准确率。'],
  ] as const
  for (const [id, slug, summary] of manual) add(id, 'manual-evidence', 'pending', summary, `验收计划第 4—7 节；证据项 ${slug}。`)

  const counts = { pass: 0, fail: 0, pending: 0, info: 0 }
  for (const item of checks) counts[item.status]++
  const outcome = counts.fail ? 'FAIL' : counts.pending ? 'INCOMPLETE' : 'AUTOMATED_CHECKS_PASS'
  const exitCode = counts.fail ? 1 : counts.pending && !options.allowIncomplete ? 2 : 0
  return {
    auditVersion: AUDIT_VERSION,
    generatedAt: new Date().toISOString(),
    root,
    mode: 'local-read-only',
    outcome,
    releaseVerdict: 'NOT_EVALUATED',
    exitCode,
    policy: {
      predictionAccuracy: '不是可验证的验收指标',
      coordinatorReports: '仅作线索，不作独立通过证据',
      testAndBuildExecution: '未执行；见 docs/quality/integration-acceptance-plan.md',
      externalNetwork: '未使用',
      userData: '未访问真实浏览器存储；仅内存替身与合成夹具',
      allowIncompleteForInventoryOnly: options.allowIncomplete,
    },
    counts,
    sourceSnapshot: before,
    buildArtifacts: { freshness: 'NOT_VERIFIED_BY_THIS_AUDIT', note: '产物结构与摘要不证明其对应当前源码。' },
    checks,
  }
}
function syntheticComputation(meihua: any): any {
  return meihua.computeCast({ method: 'time', datetime: SYNTHETIC_TIME, options: { ...MIDNIGHT_RULES } })
}
function humanReport(report: any): string {
  const names: Record<Status, string> = { pass: 'PASS', fail: 'FAIL', pending: 'PENDING', info: 'INFO' }
  const lines = [
    `观梅 · 独立本地集成审计 ${report.auditVersion}`,
    `项目：${report.root}`,
    `快照：${report.sourceSnapshot?.manifestSha256 || '未取得'}（${report.sourceSnapshot?.files?.length || 0} 个文件）`,
    `结果：${report.outcome}；自动检查 ${report.counts.pass} PASS / ${report.counts.fail} FAIL / ${report.counts.pending} PENDING / ${report.counts.info} INFO`,
    '最终发布判定：NOT_EVALUATED。未执行构建、测试或真实浏览器验收；预测准确率不是验收指标。',
    '模式：本地只读，仅内存夹具，不安装依赖、不联网、不发布、不写用户数据。',
    '',
  ]
  for (const item of report.checks as Check[]) lines.push(`[${names[item.status]}] ${item.id}：${item.summary}`)
  lines.push('', `退出码 ${report.exitCode}。验收步骤与证据规则见 docs/quality/integration-acceptance-plan.md。`)
  return lines.join('\n')
}

async function main(): Promise<number> {
  let options: Options
  try { options = parseOptions(process.argv.slice(2)) }
  catch (error) { console.error(`参数错误：${messageOf(error)}\n\n${HELP}`); return 3 }
  if (options.help) { process.stdout.write(HELP); return 0 }
  try {
    requireCondition(await fileExistsOrDirectory(options.root), `项目目录不存在或不是目录：${options.root}`)
    const report = await runAudit(options)
    process.stdout.write(options.json ? `${JSON.stringify(report, null, 2)}\n` : `${humanReport(report)}\n`)
    return report.exitCode
  } catch (error) {
    if (options.json) process.stdout.write(`${JSON.stringify({ auditVersion: AUDIT_VERSION, outcome: 'FAIL', releaseVerdict: 'NOT_EVALUATED', exitCode: 1, error: messageOf(error) }, null, 2)}\n`)
    else console.error(`审计失败：${messageOf(error)}`)
    return 1
  }
}

export { expectedBits, expectedHexagramName, normalizedText, checkMemoryBoundary }

const invokedDirectly = Boolean(process.argv[1]) && (process.platform === 'win32'
  ? resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()
  : resolve(process.argv[1]) === fileURLToPath(import.meta.url))
if (invokedDirectly) {
  main().then((code) => { process.exitCode = code }).catch((error) => { console.error(messageOf(error)); process.exitCode = 1 })
}
