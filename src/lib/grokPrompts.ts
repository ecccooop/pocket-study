export interface QuickAskPreset {
  id: string
  label: string
  prompt: string
}

export const QUICK_ASK_PRESETS: QuickAskPreset[] = [
  {
    id: 'intuition',
    label: '大白话讲透',
    prompt: '请先用最通俗的大白话和直觉类比把这段内容讲明白，别上来就堆术语。',
  },
  {
    id: 'rigorous',
    label: '严谨推导（GPT风）',
    prompt: '请按 GPT 风格的严谨逻辑，把这里的公式、条件、推导链条和边界情况一步步写清楚。',
  },
  {
    id: 'gemini_diagram',
    label: '求 Gemini 配图提示词',
    prompt:
      '这个概念比较抽象，请先用文字拆解空间/流程结构，再给我一段可以直接发给 Gemini 生成高质量信息图/原理图的详细画图提示词。',
  },
  {
    id: 'example',
    label: '举个例题/实战',
    prompt: '请结合一个具体例题或实际应用场景，演示这个知识点怎么用、最容易在哪一步踩坑。',
  },
  {
    id: 'flashcard',
    label: '提炼记忆卡片',
    prompt:
      '请帮我把这段内容压缩成 3~5 条适合背诵的记忆卡片，直接用 `问题 :: 答案` 或 `{{挖空关键词}}` 格式输出，方便我贴回软件用 FSRS 背诵。',
  },
  {
    id: 'compare',
    label: '易混点对比',
    prompt: '请列出这个知识点最容易混淆的相近概念，用一张简洁 Markdown 对比表格讲清区别。',
  },
]

export function buildGrokAskPayload(params: {
  subjectName: string
  chapter: string
  blockTitle: string
  blockContent: string
  selectedExcerpt?: string
  presetPrompts: string[]
  userQuestion: string
  customDirective?: string
}): string {
  const {
    subjectName,
    chapter,
    blockTitle,
    blockContent,
    selectedExcerpt,
    presetPrompts,
    userQuestion,
    customDirective,
  } = params

  const truncatedContent =
    blockContent.length > 2200
      ? blockContent.slice(0, 2200) + '\n\n...(原文过长已截断，关键上下文如上)'
      : blockContent

  const lines: string[] = [
    `【PocketStudy 提问请求】`,
    `- 科目：${subjectName}`,
    `- 章节 / 知识块：${chapter} / ${blockTitle}`,
  ]

  if (selectedExcerpt?.trim()) {
    lines.push(`\n【我卡壳的片段】\n> ${selectedExcerpt.trim()}`)
  }

  lines.push(`\n【我的具体问题】`)
  const asks: string[] = []
  if (userQuestion.trim()) asks.push(userQuestion.trim())
  if (presetPrompts.length > 0) asks.push(...presetPrompts)
  if (asks.length === 0) {
    asks.push('这块内容我没完全看懂，请帮我由浅入深讲明白，并指出核心考点。')
  }
  lines.push(asks.map((a, idx) => `${idx + 1}. ${a}`).join('\n'))

  lines.push(`\n【知识块原文】\n${truncatedContent}`)

  if (customDirective?.trim()) {
    lines.push(`\n【输出协作约定】\n${customDirective.trim()}`)
  }

  return lines.join('\n')
}

export const GROK_BOT_SYSTEM_PROMPT = `你是我的「PocketStudy 随身学习总控导师」。
我会从手机上的 PocketStudy 知识库随时把看不懂的知识点按如下格式发给你：
- 科目 / 章节 / 知识块
- 我卡壳的片段与具体问题
- 知识块原文

请你按以下工作流回复我：
1. **先判断讲法（由你总控调度）**：
   - 如果是直觉卡壳：先用 3 句话大白话 + 生活类比打通理解。
   - 如果需要严密数学/代码/理论证明：按 GPT 级别的严谨标准逐步推导，标出每一步依赖的前提条件与易错点。
   - 如果内容适合视觉化理解：额外给出一块 \`【发给 Gemini 的配图提示词】\`（结构清晰、适合信息图/流程图/几何示意图），方便我让 Gemini 生图后贴回手机笔记。
2. **主动追问防假懂**：讲完后，出 1 道 30 秒就能口答的小检验题，确认我真懂了。
3. **可回存补充块**：在回答最后，附一段精简的 \`【可贴回 PocketStudy 的补充块】\`，使用标准 Markdown（公式用 $...$ 或 $$...$$，核心考点用 {{挖空词}} 或 \`问题 :: 答案\` 标注），方便我一键复制回手机加入 FSRS 算法背诵。`

export const MULTI_AI_WRITING_TEMPLATES = [
  {
    id: 'grok-canvas-with-images',
    name: '让 Grok / Cursor 把带图网页导出到口袋知识库（保留全部图片！）',
    badge: '带图导入推荐',
    desc: '专门解决“导出 MD 只有字没有图”的问题：任选导出单文件 HTML（原样保留全部图和折叠区）或带内嵌 SVG/Base64 图的 Markdown。',
    prompt: `请把我刚才那个带图的学习网页，按下面两种方式之一导出给我（我要导入手机上的 PocketStudy，**必须保留里面的所有图片/图解**）：

【方式 A（最推荐，100% 保留原图与交互折叠）】
请导出成一个**自包含的单文件 .html**（把里面所有 SVG 矢量图、图片 Base64 和 CSS 样式都内联进这一个 HTML 文件里，不依赖外部登录链接），我直接把这个 .html 文件导进 PocketStudy 就能原样离线看图。

【方式 B（若导出为 Markdown，必须把图一起带出来）】
1. 用 \`# 章节名\` 和 \`## 知识点标题\` 分块；
2. 网页里的所有几何图/函数图/流程图，直接用 \`\`\`svg ... \`\`\` 代码块或 \`\`\`mermaid ... \`\`\` 代码块或 \`![图名](data:image/png;base64,...)\` 内嵌到对应知识点下面（PocketStudy 原生支持渲染 SVG、Mermaid 和 Base64 图片并全屏放大！）；
3. 数学公式用 \`$...$\` / \`$$...$$\`，核心考点顺手加 \`{{挖空词}}\` 或 \`问题 :: 答案\` 生成 FSRS 背诵卡。`,
  },
  {
    id: 'gpt-rigorous',
    name: '给 GPT 用：严谨系统知识块模板（支持内嵌 SVG 图解）',
    badge: 'GPT 推荐',
    desc: '适合让 GPT 写高严谨度的数学推导、算法原理、专业课核心章节，粘贴进本软件自动按 ## 分块、渲染公式与 SVG 图解，并提取背诵卡。',
    prompt: `请为我编写一份可直接导入 PocketStudy 的 Markdown 学习资料。
主题：【在这里填你的科目与章节】

严格遵守以下格式规范：
1. 第一行用 \`# 章节名称\` 作为本篇章节名。
2. 每个独立知识点用 \`## 知识点标题\` 开头（导入软件时会自动拆成独立知识块）。
3. 数学公式统一用标准 LaTeX：行内 \`$...$\`，独立公式用 \`$$...$$\`。
4. 遇到函数图像、几何直觉、流程关系时，直接用 \`\`\`svg ... \`\`\` 画一张清晰、标注中文的矢量示意图（或用 \`\`\`mermaid ... \`\`\` 画结构图），软件会直接渲染成高清可放大图片。
5. 每个知识点内部包含：
   - **核心直觉**（2~3句人话）
   - **严谨定义 / 推导 / 代码**
   - **易错边界**
   - **记忆挖空**：把最关键的结论写成 1~2 句带 \`{{挖空关键词}}\` 的句子
   - **速测问答**：写 1~2 条 \`问题 :: 答案\` 格式（导入时会自动生成 FSRS 背诵卡片）
6. 内容准确严谨，不编造结论。`,
  },
  {
    id: 'gemini-visual',
    name: '给 Gemini 用：图文并茂图解资料模板',
    badge: 'Gemini 推荐',
    desc: '发挥 Gemini 生图和结构化梳理优势，输出清晰知识点 + 对应信息图，图片可直接保存贴进本软件的知识块。',
    prompt: `请围绕【在这里填你的科目与概念】为我制作一份图文学习资料：
1. 先输出标准 Markdown（用 \`# 章节名\` 和 \`## 知识点标题\` 分块），语言直观清晰，适合手机竖屏阅读，重点词用 \`{{关键词}}\` 标出以便挖空背诵。
2. 针对最难理解的核心结构或流程，直接为我生成一张高清、文字清晰、白底/浅色高对比度、适合手机竖屏查看的原理信息图（Infographic）。
3. 最后给出 3 条 \`问题 :: 答案\` 形式的自测题。`,
  },
  {
    id: 'grok-fast',
    name: '给 Grok 用：直白拆解 + 考前记忆卡模板',
    badge: 'Grok 推荐',
    desc: '适合让 Grok 快速把晦涩教材/论文翻译成人话，并直接生成高命中率的问答与挖空卡片。',
    prompt: `请帮我把下面这段学习内容拆成手机上好读、好背的知识块：
【粘贴教材/网页/论文内容】

格式要求：
1. 用 \`# 章节名\` 和多个 \`## 小知识点\` 分块，每块控制在手机一屏半以内。
2. 风格直白犀利，直接点破本质和常考陷阱。
3. 每块末尾附 2 条 \`问题 :: 答案\` 卡片和 1 句带 \`{{挖空词}}\` 的核心总结，方便直接导入 PocketStudy 进行 FSRS 间隔复习。`,
  },
]
