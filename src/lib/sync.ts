import { db, getSettings, saveSettings } from '../db'
import type { ExportBundle, GitHubSyncConfig } from '../types'

export async function createExportBundle(): Promise<ExportBundle> {
  const [subjects, blocks, cards, reviews] = await Promise.all([
    db.subjects.toArray(),
    db.blocks.toArray(),
    db.cards.toArray(),
    db.reviews.toArray(),
  ])
  return {
    version: 1,
    exportedAt: Date.now(),
    subjects,
    blocks,
    cards,
    reviews,
  }
}

export async function mergeImportBundle(
  bundle: ExportBundle,
  mode: 'merge' | 'replace' = 'merge'
): Promise<{ subjects: number; blocks: number; cards: number }> {
  if (!bundle || !Array.isArray(bundle.subjects) || !Array.isArray(bundle.blocks)) {
    throw new Error('备份文件格式不正确，请确认是 PocketStudy 导出的 JSON 文件。')
  }

  if (mode === 'replace') {
    await db.transaction('rw', db.subjects, db.blocks, db.cards, db.reviews, async () => {
      await db.subjects.clear()
      await db.blocks.clear()
      await db.cards.clear()
      await db.reviews.clear()
      await db.subjects.bulkPut(bundle.subjects)
      await db.blocks.bulkPut(bundle.blocks)
      await db.cards.bulkPut(bundle.cards || [])
      await db.reviews.bulkPut(bundle.reviews || [])
    })
    return {
      subjects: bundle.subjects.length,
      blocks: bundle.blocks.length,
      cards: (bundle.cards || []).length,
    }
  }

  // Last-Write-Wins smart merge by updatedAt
  await db.transaction('rw', db.subjects, db.blocks, db.cards, db.reviews, async () => {
    const localSubjects = new Map((await db.subjects.toArray()).map((s) => [s.id, s]))
    for (const incoming of bundle.subjects) {
      const existing = localSubjects.get(incoming.id)
      if (!existing || incoming.updatedAt >= existing.updatedAt) {
        await db.subjects.put(incoming)
      }
    }

    const localBlocks = new Map((await db.blocks.toArray()).map((b) => [b.id, b]))
    for (const incoming of bundle.blocks) {
      const existing = localBlocks.get(incoming.id)
      if (!existing || incoming.updatedAt >= existing.updatedAt) {
        await db.blocks.put(incoming)
      }
    }

    const localCards = new Map((await db.cards.toArray()).map((c) => [c.id, c]))
    for (const incoming of bundle.cards || []) {
      const existing = localCards.get(incoming.id)
      if (!existing || incoming.updatedAt >= existing.updatedAt) {
        await db.cards.put(incoming)
      }
    }

    if (bundle.reviews && bundle.reviews.length > 0) {
      await db.reviews.bulkPut(bundle.reviews)
    }
  })

  return {
    subjects: bundle.subjects.length,
    blocks: bundle.blocks.length,
    cards: (bundle.cards || []).length,
  }
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

function base64ToUtf8(base64: string): string {
  const binary = atob(base64.replace(/\n/g, ''))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder().decode(bytes)
}

function validateGitHubConfig(cfg: GitHubSyncConfig) {
  if (!cfg.owner.trim() || !cfg.repo.trim() || !cfg.token.trim()) {
    throw new Error('请先填写 GitHub 用户名、仓库名和 Personal Access Token。')
  }
}

async function fetchGitHubFile(cfg: GitHubSyncConfig): Promise<{ sha?: string; content?: string }> {
  const path = cfg.filePath.replace(/^\/+/, '') || 'pocket-study-backup.json'
  const branch = cfg.branch.trim() || 'main'
  const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner.trim())}/${encodeURIComponent(
    cfg.repo.trim()
  )}/contents/${path}?ref=${encodeURIComponent(branch)}`

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${cfg.token.trim()}`,
      Accept: 'application/vnd.github+json',
    },
  })

  if (res.status === 404) {
    return {}
  }

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`GitHub 读取失败 (${res.status})：${errText.slice(0, 140)}`)
  }

  const data = (await res.json()) as { sha?: string; content?: string }
  return {
    sha: data.sha,
    content: data.content ? base64ToUtf8(data.content) : undefined,
  }
}

/**
 * Bidirectional GitHub private repo sync:
 * 1. Pull remote file if present and smart-merge into local IndexedDB
 * 2. Push merged bundle back to GitHub
 */
export async function syncWithGitHub(
  direction: 'both' | 'push' | 'pull' = 'both'
): Promise<{ message: string; syncedAt: number }> {
  const settings = await getSettings()
  const cfg = settings.githubSync
  validateGitHubConfig(cfg)

  const remote = await fetchGitHubFile(cfg)

  if ((direction === 'pull' || direction === 'both') && remote.content) {
    const remoteBundle = JSON.parse(remote.content) as ExportBundle
    await mergeImportBundle(remoteBundle, 'merge')
  }

  if (direction === 'pull') {
    if (!remote.content) {
      throw new Error('远程仓库里还没有备份文件，请先在有数据的设备上执行一次“双向同步”或“推送”。')
    }
    const now = Date.now()
    await saveSettings({ githubSync: { ...cfg, lastSyncAt: now } })
    return { message: '已从 GitHub 拉取并智能合并到本地', syncedAt: now }
  }

  const mergedBundle = await createExportBundle()
  const path = cfg.filePath.replace(/^\/+/, '') || 'pocket-study-backup.json'
  const branch = cfg.branch.trim() || 'main'
  const putUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner.trim())}/${encodeURIComponent(
    cfg.repo.trim()
  )}/contents/${path}`

  const putRes = await fetch(putUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${cfg.token.trim()}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: `PocketStudy sync ${new Date().toISOString()}`,
      content: utf8ToBase64(JSON.stringify(mergedBundle)),
      branch,
      ...(remote.sha ? { sha: remote.sha } : {}),
    }),
  })

  if (!putRes.ok) {
    const errText = await putRes.text()
    throw new Error(`GitHub 推送失败 (${putRes.status})：${errText.slice(0, 140)}`)
  }

  const now = Date.now()
  await saveSettings({ githubSync: { ...cfg, lastSyncAt: now } })
  return {
    message:
      direction === 'both'
        ? '双向同步完成：已合并云端最新数据并推送备份'
        : '已推送最新知识库到 GitHub 私有仓库',
    syncedAt: now,
  }
}

export function triggerDownloadJson(bundle: ExportBundle) {
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const dateStr = new Date().toISOString().slice(0, 10)
  a.href = url
  a.download = `pocket-study-backup-${dateStr}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
