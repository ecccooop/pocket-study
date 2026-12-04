import { db, getSettings, saveSettings, uid } from '../db'
import { createNewFSRSCard } from './fsrs'
import { extractCardsFromMarkdown } from './markdownParser'
import type { Flashcard, KnowledgeBlock, Subject } from '../types'

export async function seedDemoDataIfNeeded(force = false): Promise<boolean> {
  const settings = await getSettings()
  const existingCount = await db.subjects.count()
  if (!force && (settings.hasSeededDemo || existingCount > 0)) {
    return false
  }

  const now = Date.now()

  const subjects: Subject[] = [
    {
      id: 'sub_math_demo',
      name: '高等数学 · 概率',
      description: '公式推导与核心定理（高强度记忆）',
      color: '#2563eb',
      icon: '∑',
      desiredRetention: 0.92,
      dailyNewLimit: 20,
      order: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'sub_algo_demo',
      name: '数据结构与算法',
      description: '模板代码、复杂度分析与高频题型',
      color: '#059669',
      icon: '</>',
      desiredRetention: 0.9,
      dailyNewLimit: 15,
      order: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'sub_eng_demo',
      name: '核心概念与英语精读',
      description: '长难句拆解、专业术语与思维模型',
      color: '#d97706',
      icon: 'Aa',
      desiredRetention: 0.88,
      dailyNewLimit: 25,
      order: 2,
      createdAt: now,
      updatedAt: now,
    },
  ]

  const blocks: KnowledgeBlock[] = [
    {
      id: 'blk_bayes_demo',
      subjectId: 'sub_math_demo',
      chapter: '第一章 · 概率论核心',
      title: '贝叶斯定理（Bayes Theorem）直觉与公式',
      sourceAI: 'GPT',
      tags: ['概率论', '核心公式'],
      images: [],
      grokNotes: [],
      order: 0,
      isPinned: true,
      createdAt: now,
      updatedAt: now,
      content: String.raw`**一句话直觉**：看到新证据 $B$ 之后，把原来的猜测（先验概率）更新为更靠谱的新判断（后验概率）。

$$
P(A \mid B) = \frac{P(B \mid A)\,P(A)}{P(B)}
$$

其中分母通常由全概率公式展开：

$$
P(B) = \sum_{i} P(B \mid A_i)\,P(A_i)
$$

- **关键记忆**：后验概率正比于 {{似然度}} 与 {{先验概率}} 的乘积。
- 贝叶斯定理中，先验概率指的是什么？ :: 在观察到新证据 $B$ 之前，对事件 $A$ 发生概率的初始估计 $P(A)$。
- 为什么医疗检测“准确率 99%”在罕见病中仍可能大量误报？ :: 因为罕见病的先验概率极低，导致健康人群产生的假阳性总数远大于真正患病者。`,
    },
    {
      id: 'blk_taylor_demo',
      subjectId: 'sub_math_demo',
      chapter: '第二章 · 微分中值与展开',
      title: '泰勒公式与麦克劳林常用展开',
      sourceAI: 'Gemini',
      tags: ['微积分', '必背展开'],
      images: [],
      grokNotes: [],
      order: 1,
      createdAt: now,
      updatedAt: now,
      content: String.raw`用多项式在某一点 $x_0$ 附近“贴合”复杂函数：

$$
f(x) = \sum_{n=0}^{k} \frac{f^{(n)}(x_0)}{n!}(x - x_0)^n + R_k(x)
$$

高频必背麦克劳林展开（$x \to 0$）：
- $e^x = 1 + x + \frac{x^2}{2!} + \frac{x^3}{3!} + o(x^3)$
- $\sin x = x - \frac{x^3}{3!} + o(x^3)$
- $\ln(1+x) = x - \frac{x^2}{2} + \frac{x^3}{3} + o(x^3)$

> 求极限时使用带 {{佩亚诺余项}}，证明不等式或估计误差时使用带 {{拉格朗日余项}}。`,
    },
    {
      id: 'blk_binary_search_demo',
      subjectId: 'sub_algo_demo',
      chapter: '基础模板 · 二分与双指针',
      title: '红蓝二分边界万能模板（不写死循环）',
      sourceAI: 'Grok',
      tags: ['二分查找', '代码模板'],
      images: [],
      grokNotes: [],
      order: 0,
      isPinned: true,
      createdAt: now,
      updatedAt: now,
      content:
        String.raw`把区间划成左侧不满足（红）和右侧满足（蓝）两段，开区间 ` +
        '`(l, r)`' +
        String.raw` 永远不会死循环：

` +
        '```typescript\n' +
        `function lowerBound(nums: number[], target: number): number {
  let l = -1, r = nums.length
  while (l + 1 < r) {
    const mid = l + ((r - l) >> 1)
    if (nums[mid] >= target) {
      r = mid // mid 属于蓝色区域（满足条件）
    } else {
      l = mid // mid 属于红色区域
    }
  }
  return r
}` +
        '\n```\n\n' +
        String.raw`| 指标 | 数值 |
| --- | --- |
| 时间复杂度 | $O(\log n)$ |
| 空间复杂度 | $O(1)$ |

- 开区间二分模板的循环终止条件是什么？ :: ` +
        '`l + 1 < r`' +
        String.raw`，结束时 ` +
        '`l`' +
        String.raw` 指向最后一个红色位置，` +
        '`r`' +
        String.raw` 指向第一个蓝色位置。
- 计算 ` +
        '`mid`' +
        String.raw` 时写成 ` +
        '`l + ((r - l) >> 1)`' +
        String.raw` 是为了防止 {{整数相加溢出}}。`,
    },
    {
      id: 'blk_spaced_rep_demo',
      subjectId: 'sub_eng_demo',
      chapter: '学习科学 · 认知策略',
      title: '主动回忆（Active Recall）与 FSRS 间隔重复',
      sourceAI: '混合AI',
      tags: ['记忆方法', 'FSRS'],
      images: [],
      grokNotes: [],
      order: 0,
      createdAt: now,
      updatedAt: now,
      content: String.raw`反复划线重读会产生“**流畅度错觉**”（Fluency Illusion），大脑误以为眼熟就是会了。

高效记忆依赖两个机制：
1. {{主动回忆（Active Recall）}}：不看答案，强迫大脑自己检索线索。
2. {{FSRS 间隔重复算法}}：基于每张卡片的稳定性（Stability）与难度（Difficulty），在你即将遗忘前的临界点安排复习。

- 为什么不同科目要设置不同的目标保留率（Desired Retention）？ :: 考试高频核心科目设高一点（如 92%）复习更密；拓展了解类设 85% 能大幅减少每天背诵负担。`,
    },
  ]

  const cards: Flashcard[] = []
  for (const block of blocks) {
    const subject = subjects.find((s) => s.id === block.subjectId)!
    const extracted = extractCardsFromMarkdown(block.title, block.content)
    for (const draft of extracted) {
      cards.push({
        id: uid('card'),
        subjectId: block.subjectId,
        blockId: block.id,
        type: draft.type,
        front: draft.front,
        back: draft.back,
        hint: draft.hint,
        fsrs: await createNewFSRSCard(subject.desiredRetention),
        createdAt: now,
        updatedAt: now,
      })
    }
  }

  await db.transaction('rw', db.subjects, db.blocks, db.cards, async () => {
    await db.subjects.bulkPut(subjects)
    await db.blocks.bulkPut(blocks)
    await db.cards.bulkPut(cards)
  })

  await saveSettings({ hasSeededDemo: true })
  return true
}
