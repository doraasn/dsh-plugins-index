/**
 * 自动重建插件市场索引（format 1）。
 *
 * 数据来源全部走 GitHub API：每个插件仓库取「最新的 vX.Y.Z tag」，
 * 版本号与该 tag 的 commit 直接写进索引，不再手工维护 commit。
 *
 * 用法: GH_TOKEN=xxx node scripts/build-index.mjs [--dry-run]
 */

import fs from 'node:fs'
import path from 'node:path'

const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || ''
const API = 'https://api.github.com'
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', 'market-index.json')
const DRY = process.argv.includes('--dry-run')

/**
 * 索引里的作者署名。索引格式 1 的 author 是单个字符串，
 * 所以多作者用「、」拼接；某个插件单独有别的作者时，
 * 在该插件配置里加 authors 数组覆盖即可。
 */
const AUTHORS = ['Y77H']

/** 是否允许把条目切到 npm 源。默认关：npm 同名包可能被别人占用（如 dsh-sidebar-compact），
 *  一旦对方发了同名同版本，索引会自动切到 npm 源，用户就装到别人的代码。 */
const ALLOW_NPM_SOURCE = false

/** 每个插件的展示信息（仓库名 -> 索引条目元数据）。新增插件在这里加一项即可。 */
const PLUGINS = [
  {
    repo: 'doraasn/dsh-task-ping',
    title: { zh: '任务结束通知', en: 'Task End Notifications' },
    description: {
      zh: '会话在后台结束时发送系统通知，支持提示音开关、权限引导与测试通知。',
      en: 'Send a system notification when a session finishes in the background, with a chime toggle, permission guidance and a test notification.',
    },
    category: 'settings',
    labels: ['no-deps', 'notify'],
    keywords: ['notify', 'notification', 'task', 'turn-end', 'desktop'],
    added: 1797891200,
  },

  {
    repo: 'doraasn/dsh-mcp-lazy',
    title: { zh: '懒加载 MCP 网关', en: 'MCP Lazy Gateway' },
    description: {
      zh: '一个稳定的代理工具代替 N 个 tool schema：MCP 服务器首次用到才连接、空闲自动退出，元数据缓存到磁盘。宿主插件，无界面。',
      en: 'One stable proxy tool instead of N tool schemas: MCP servers connect on first use and idle out, metadata cached to disk. Host-only, no UI.',
    },
    category: 'mcp',
    labels: ['mcp', 'gateway', 'host-only'],
    keywords: ['mcp', 'gateway', 'lazy', 'tokens', 'context'],
    added: 1797200000,
  },


  {
    repo: 'doraasn/dsh-quota-board',
    title: { zh: '额度看板', en: 'Quota Board' },
    description: {
      zh: '侧栏卡片显示 Codex 的 5 小时 / 周额度与重置次数（账户无周额度时自动只显示 5 小时，不出现空数据），以及任意 OpenAI 兼容中转站、DeepSeek、智谱 Z.AI 的余额。支持多供应商、多账号、拖动排序、显示开关与字段映射。另有「今日预估用量 / 花费」与点击卡片打开的每日消费面板（按本机会话日志 × DeepSeek 官方价目表估算）。',
      en: 'Sidebar cards for Codex 5-hour and weekly limits (the 5-hour window alone when the plan reports no weekly quota, no empty placeholders) plus balances of any OpenAI-compatible relay, DeepSeek and Zhipu Z.AI. Plus an estimated today’s tokens/spend and a per-day cost panel (estimated from local session logs × DeepSeek list prices).',
    },
    category: 'quota',
    labels: ['codex', 'sidebar', 'no-deps'],
    keywords: ['quota', 'balance', 'codex', 'sidebar', 'deepseek', 'zai'],
    added: 1792659600,
  },
  {
    repo: 'doraasn/dsh-cloud-sync',
    title: { zh: '云同步', en: 'Cloud Sync' },
    description: {
      zh: '把 DSH 的技能、插件、MCP 配置、全局指令与可选凭据备份到任意 WebDAV，并可按快照恢复。',
      en: 'Back up DSH skills, plugins, MCP config, AGENTS.md and optional credentials to any WebDAV, and restore from snapshots.',
    },
    category: 'backup',
    labels: ['webdav', 'no-deps'],
    keywords: ['webdav', 'backup', 'sync', 'cloud'],
    added: 1792648064,
  },
  {
    repo: 'doraasn/dsh-web-chat',
    title: { zh: '聊天', en: 'Chat' },
    description: {
      zh: '侧栏嵌入 chat.deepseek.com，切换面板不重载，记住上次会话并恢复登录状态。',
      en: 'Embed chat.deepseek.com in a sidebar panel, keep it alive across switches, remember the last conversation and restore the login snapshot.',
    },
    category: 'chat',
    labels: ['sidebar'],
    keywords: ['chat', 'deepseek', 'webview', 'sidebar'],
    added: 1792659600,
  },
  {
    repo: 'doraasn/dsh-sidebar-function-manager',
    title: { zh: '侧边功能管理', en: 'Sidebar Function Manager' },
    description: {
      zh: '侧栏只保留勾选的入口（默认只有聊天），插件、跨会话消息、自动化任务等全局面板收进「更多」菜单；留哪个、收哪个在 设置 → 侧边功能管理 里逐个勾选，并支持拖动排序。',
      en: 'Keep only Chat in the sidebar and fold every other global panel (plugins, session messaging, automations) into the More menu; choose and drag-reorder panels in Settings.',
    },
    category: 'ui',
    labels: ['sidebar', 'no-deps'],
    keywords: ['sidebar', 'layout', 'more-menu', 'compact', 'panels', 'order'],
  },
  {
    repo: 'doraasn/dsh-mobile-control',
    title: { zh: '移动控制', en: 'Mobile Control' },
    description: {
      zh: '手机/平板访问桌面 DSH：轻量反向代理 + 设备配对 + 移动页模块裁剪，隧道交给外部 cloudflared/cpolar。',
      en: 'Access desktop DSH from phone or tablet: lightweight reverse proxy, device pairing and trimmed mobile pages; tunneling is delegated to cloudflared/cpolar.',
    },
    category: 'settings',
    keywords: ['mobile', 'pairing', 'proxy', 'remote', 'lan'],
    added: 1793938800,
  },
  {
    repo: 'doraasn/dsh-session-meta',
    title: { zh: '会话概览', en: 'Session Overview' },
    description: {
      zh: '鼠标悬停侧栏会话时，在悬浮卡里显示该会话的创建时间、结束时间、涉及几个模型与累计消耗的 token（含输入 / 输出 / 缓存命中明细）。',
      en: 'On hovering a session in the sidebar, show when it was created, when it ended, which models it used and the total tokens, with input / output / cache-hit details.',
    },
    category: 'chat',
    labels: ['sidebar', 'no-deps'],
    keywords: ['session', 'tokens', 'models', 'usage', 'hover', 'sidebar'],
    added: 1793697568,
  },
  {
    repo: 'doraasn/dsh-speed-monitor',
    title: { zh: '速度监控', en: 'Speed Monitor' },
    description: {
      zh: '侧栏入口点开右侧面板，用 DSH 的模型清单测中转流式速度：上方 KPI 概览与配置栏（采样间隔、每轮次数、提示词、模型），下方全宽平滑曲线可切首字节 / 总耗时 / 吞吐，默认每分钟一轮；历史记录全量保留，图表按像素宽度降采样，几万点也不卡。',
      en: 'A sidebar entry opens a right-hand panel that benchmarks an OpenAI-compatible relay using the DSH model list: KPI overview and settings on top (interval, runs per round, prompt, models), a full-width smooth chart below with switchable first-byte / total-time / throughput metrics, once a minute by default. History is kept in full and the chart downsamples by pixel width, so tens of thousands of points stay smooth.',
    },
    category: 'monitor',
    labels: ['sidebar', 'no-deps'],
    keywords: ['speed', 'latency', 'stream', 'monitor', 'sidebar', 'panel', 'model', 'chart'],
    added: 1793760255,
  },
  {
    repo: 'doraasn/dsh-side-chat',
    title: { zh: '侧边会话', en: 'Side Chat' },
    description: {
      zh: 'Ctrl+Alt+S 把当前会话分叉到右栏，继承已完成的上下文，边聊边看主线；关掉标签即归档，可随时恢复。',
      en: 'Ctrl+Alt+S forks the current session into a right-hand chat that inherits the completed context and runs beside the main thread; closing the tab archives it, restorable at any time.',
    },
    category: 'chat',
    labels: ['sidebar', 'no-deps'],
    keywords: ['side', 'chat', 'fork', 'branch', 'sidebar', 'context', 'shortcut', 'archive'],
    added: 1793778000,
  },
  {
    repo: 'doraasn/dsh-session-hub',
    title: { zh: '会话管理', en: 'Session Hub' },
    description: {
      zh: '给 DSH 会话里的 Agent 提供跨项目会话能力：跨项目列会话、发消息（冷会话唤醒、按会话免打扰、写作用域提醒）、新建/更名/归档/置顶、读取/新建/启动目标、预览最近对话；设置页逐项开关，无侧栏入口。',
      en: 'Session tools for DSH agents: list sessions across projects, message peers (cold-session wake, per-session opt-out, write-scope warnings), create/rename/archive/pin sessions, read/create/start goals, preview recent messages; per-capability switches in Settings, no sidebar entry.',
    },
    category: 'chat',
    labels: ['no-deps'],
    keywords: ['session', 'messaging', 'goal', 'tools', 'cross-project', 'settings'],
    added: 1795155889,
  },
]

const CATEGORIES = {
  quota: { title: { zh: '额度与用量', en: 'Quota & usage' } },
  ui: { title: { zh: '界面与侧栏', en: 'Layout & sidebar' } },
  backup: { title: { zh: '备份与同步', en: 'Backup & sync' } },
  chat: { title: { zh: '会话与对话', en: 'Chat' } },
  monitor: { title: { zh: '监控与观测', en: 'Monitoring' } },
  settings: { title: { zh: '设置增强', en: 'Settings' } },
  remote: { title: { zh: '远程与分身', en: 'Remote & twin' } },
  mcp: { title: { zh: 'MCP 与工具', en: 'MCP & tools' } },
}

const LABELS = {
  codex: { title: { zh: 'Codex', en: 'Codex' } },
  sidebar: { title: { zh: '侧栏', en: 'Sidebar' } },
  webdav: { title: { zh: 'WebDAV', en: 'WebDAV' } },
  'no-deps': { title: { zh: '零依赖', en: 'Zero dependency' } },
  'full-page': { title: { zh: '整页 UI', en: 'Full page' } },
  pairing: { title: { zh: '配对', en: 'Pairing' } },
  mcp: { title: { zh: 'MCP', en: 'MCP' } },
  gateway: { title: { zh: '网关', en: 'Gateway' } },
  'host-only': { title: { zh: '仅宿主', en: 'Host only' } },
  notify: { title: { zh: '通知', en: 'Notifications' } },
}

async function api(path_) {
  const response = await fetch(`${API}${path_}`, {
    headers: {
      accept: 'application/vnd.github+json',
      authorization: TOKEN ? `token ${TOKEN}` : undefined,
      'user-agent': 'dsh-plugins-index-builder',
    },
  })
  if (!response.ok) throw new Error(`${path_} -> HTTP ${response.status}`)
  return response.json()
}

/** 该插件是否已把这一版发布到 npm（发布后索引改用 npm 源，国内用户可直达）。 */
async function npmHas(name, version) {
  try {
    const response = await fetch(`https://registry.npmjs.org/${name}`, {
      headers: { accept: 'application/vnd.npm.install-v1+json' },
    })
    if (!response.ok) return false
    const doc = await response.json()
    return Boolean(doc.versions && doc.versions[version])
  } catch {
    return false
  }
}

/** 读某个提交里的文本文件；不存在返回 null。 */
async function fileAt(repo, path_, ref) {
  try {
    const file = await api(`/repos/${repo}/contents/${path_}?ref=${ref}`)
    return Buffer.from(file.content, 'base64').toString('utf8')
  } catch {
    return null
  }
}

/**
 * 校验发布身份三处一致：package name、cordis.patch.yml 的 name、client bundle 注册的 id。
 * 任何一处不一致都会让 DSH 启动时报 duplicate factory registration，因此宁可不收录。
 */
async function identityOf(repo, ref) {
  const pkgText = await fileAt(repo, 'package.json', ref)
  if (!pkgText) return { ok: false, reason: '没有 package.json' }
  const pkgName = JSON.parse(pkgText).name
  const patchText = (await fileAt(repo, 'cordis.patch.yml', ref)) || ''
  const clientText = (await fileAt(repo, 'lib/client.js', ref)) || (await fileAt(repo, 'client.js', ref)) || ''
  const patchName = (patchText.match(/name:\s*['"]?([^'"\s]+)['"]?/) || [])[1] || ''
  const clientId = (clientText.match(/id:\s*['"]([^'"]+)['"]/) || [])[1] || ''
  if (pkgName !== patchName || pkgName !== clientId) {
    return { ok: false, reason: `身份不一致 package=${pkgName} patch=${patchName} client=${clientId}` }
  }
  return { ok: true }
}

/** 版本比较（只处理 x.y.z）。 */
function compareVersion(a, b) {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i]
  }
  return 0
}

/** 默认分支 HEAD 及其 package.json 里的版本号。 */
async function headVersion(repo) {
  const repoInfo = await api(`/repos/${repo}`)
  const branch = repoInfo.default_branch || 'main'
  const head = await api(`/repos/${repo}/commits/${branch}`)
  const pkgFile = await api(`/repos/${repo}/contents/package.json?ref=${head.sha}`)
  const pkg = JSON.parse(Buffer.from(pkgFile.content, 'base64').toString('utf8'))
  return { version: pkg.version, sha: head.sha, publishedAt: head.commit?.committer?.date, fromTag: false }
}

/**
 * 取最新版本：优先 vX.Y.Z tag；没有 tag 的仓库退回默认分支 HEAD。
 * 默认分支的 package.json 版本比最新 tag 还新时也用 HEAD —— 否则发了版忘了打 tag
 * 的仓库会一直停在旧版本（v0.1.0 tag 盖住 main 上的 0.2.0）。
 */
async function latestVersion(repo) {
  const tags = await api(`/repos/${repo}/tags?per_page=100`)
  const versions = tags
    .map((tag) => tag.name)
    .filter((name) => /^v\d+\.\d+\.\d+$/.test(name))
    .map((name) => name.slice(1))
    .sort(compareVersion)

  let head = null
  try {
    head = await headVersion(repo)
  } catch (error) {
    console.log(`  ${repo} 读默认分支失败，退回 tag：${error.message}`)
  }

  if (!versions.length) {
    return head
  }

  const tagVersion = versions[versions.length - 1]
  if (head && compareVersion(head.version, tagVersion) > 0) {
    return head
  }

  const tagName = `v${tagVersion}`
  const commit = await api(`/repos/${repo}/commits/${tagName}`)
  return { version: tagVersion, sha: commit.sha, publishedAt: commit.commit?.committer?.date, fromTag: true }
}

async function buildEntry(config) {
  const latest = await latestVersion(config.repo)
  if (!latest) {
    console.log(`  跳过 ${config.repo}（没有 vX.Y.Z tag）`)
    return null
  }
  const identity = await identityOf(config.repo, latest.sha)
  if (!identity.ok) {
    console.log(`  跳过 ${config.repo}（${identity.reason}）`)
    return null
  }
  const pkgFile = await api(`/repos/${config.repo}/contents/package.json?ref=${latest.sha}`)
  const pkg = JSON.parse(Buffer.from(pkgFile.content, 'base64').toString('utf8'))
  /* npm 同名被占用时会装到别人的包（dsh-sidebar-compact 已被第三方占用，同名版本一旦撞上就切源），
     所以默认只走 git + 固定 commit；确实要启用 npm 源时把 ALLOW_NPM_SOURCE 改成 true 并逐条评估 */
  const useNpm = ALLOW_NPM_SOURCE ? await npmHas(pkg.name, latest.version) : false
  console.log(`  ${config.repo}  v${latest.version}${latest.fromTag ? ' (tag)' : ' (head)'} -> ${latest.sha.slice(0, 8)}  name=${pkg.name}  source=${useNpm ? 'npm' : 'git'}`)
  return {
    name: pkg.name,
    title: config.title,
    description: config.description,
    icon: `https://raw.githubusercontent.com/${config.repo}/main/icon.svg`,
    author: (config.authors ?? AUTHORS).join('、'),
    homepage: `https://github.com/${config.repo}`,
    repository: { url: `https://github.com/${config.repo}` },
    metadata: {
      category: config.category,
      keywords: config.keywords,
      labels: config.labels,
      sortKeys: { added: config.added },
    },
    versions: [{
      version: latest.version,
      publishTimestamp: Math.floor(new Date(latest.publishedAt || Date.now()).getTime() / 1000),
      source: useNpm
        ? { type: 'npm' }
        : {
            type: 'git',
            url: `https://github.com/${config.repo}.git`,
            commit: latest.sha,
          },
      engines: pkg.engines?.dsh ? { dsh: pkg.engines.dsh } : undefined,
    }],
  }
}

const entries = []
const failed = []
for (const config of PLUGINS) {
  /* 每个条目重试 3 次：tag 刚推上去时 GitHub 可能还取不到文件 */
  let entry = null
  let lastError = null
  for (let attempt = 0; attempt < 3 && !entry; attempt++) {
    try {
      entry = await buildEntry(config)
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)))
    }
  }
  if (entry) entries.push(entry)
  else {
    failed.push(`${config.repo}: ${lastError ? lastError.message : '未产出条目（缺 tag 或身份不一致）'}`)
    console.log(`  跳过 ${config.repo}${lastError ? `（${lastError.message}）` : ''}`)
  }
}
entries.sort((left, right) => left.name.localeCompare(right.name))

/* 护栏：抓取失败或条目变少时宁可不写，也不要把残缺索引推上去 */
if (failed.length) {
  console.error(`\n${failed.length} 个条目抓取失败，本次不写文件：`)
  for (const line of failed) console.error(`  - ${line}`)
  process.exit(1)
}
const previousDoc = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null
const previousCount = previousDoc?.plugins?.length ?? 0
const allowShrink = process.argv.includes('--allow-shrink')
if (!allowShrink && previousCount > entries.length) {
  console.error(`条目数从 ${previousCount} 降到 ${entries.length}，疑似抓取不完整；确认要删插件时加 --allow-shrink 重跑`)
  process.exit(1)
}

const doc = {
  format: 1,
  title: { zh: '插件盒子', en: 'Plugin Box' },
  description: {
    zh: '小插件盒子',
    en: 'A small plugin box.',
  },
  metadata: {
    categories: CATEGORIES,
    labels: LABELS,
    sortKeys: { added: { title: { zh: '收录时间', en: 'Added' }, order: 'desc' } },
  },
  plugins: entries,
}

const text = JSON.stringify(doc, null, 2) + '\n'
const previous = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : ''
if (previous === text) {
  console.log('索引无变化')
  process.exit(0)
}

if (DRY) {
  console.log('--dry-run：不写文件')
  process.exit(0)
}

fs.writeFileSync(OUT, text)
console.log(`已写入 ${OUT}，${entries.length} 个插件`)
