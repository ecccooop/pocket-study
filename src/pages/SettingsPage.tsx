import React, { useState } from 'react'
import {
  Cloud,
  Download,
  GitBranch,
  Moon,
  RefreshCw,
  Settings,
  Smartphone,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react'
import { createExportBundle, mergeImportBundle, syncWithGitHub, triggerDownloadJson } from '../lib/sync'
import type { AppSettings, ExportBundle, ThemeMode } from '../types'

interface SettingsPageProps {
  settings: AppSettings
  canInstallPWA: boolean
  onTriggerInstallPWA: () => Promise<void>
  onSaveSettings: (partial: Partial<AppSettings>) => Promise<void>
  onDataChanged: () => Promise<void>
  onResetDemoData: () => Promise<void>
  onClearAllData: () => Promise<void>
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  canInstallPWA,
  onTriggerInstallPWA,
  onSaveSettings,
  onDataChanged,
  onResetDemoData,
  onClearAllData,
}) => {
  const [ghOwner, setGhOwner] = useState(settings.githubSync.owner)
  const [ghRepo, setGhRepo] = useState(settings.githubSync.repo)
  const [ghBranch, setGhBranch] = useState(settings.githubSync.branch || 'main')
  const [ghPath, setGhPath] = useState(settings.githubSync.filePath || 'pocket-study-backup.json')
  const [ghToken, setGhToken] = useState(settings.githubSync.token)
  const [grokDirective, setGrokDirective] = useState(settings.grokCustomDirective)

  const [syncing, setSyncing] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const showStatus = (ok: boolean, text: string) => {
    setStatusMsg({ ok, text })
  }

  const handleExportJson = async () => {
    const bundle = await createExportBundle()
    triggerDownloadJson(bundle)
    showStatus(
      true,
      `已导出整包备份（${bundle.subjects.length} 科目 / ${bundle.blocks.length} 知识块 / ${bundle.cards.length} 张背诵卡）`
    )
  }

  const handleImportJsonFile = async (files: FileList | null, mode: 'merge' | 'replace') => {
    if (!files || !files[0]) return
    try {
      const text = await files[0].text()
      const bundle = JSON.parse(text) as ExportBundle
      const res = await mergeImportBundle(bundle, mode)
      await onDataChanged()
      showStatus(
        true,
        `${mode === 'merge' ? '智能合并' : '覆盖恢复'}成功：${res.subjects} 科目、${res.blocks} 知识块、${res.cards} 张背诵卡`
      )
    } catch (err) {
      showStatus(false, (err as Error).message || '导入失败')
    }
  }

  const handleSaveGitHub = async () => {
    await onSaveSettings({
      githubSync: {
        owner: ghOwner.trim(),
        repo: ghRepo.trim(),
        branch: ghBranch.trim() || 'main',
        filePath: ghPath.trim() || 'pocket-study-backup.json',
        token: ghToken.trim(),
        lastSyncAt: settings.githubSync.lastSyncAt,
      },
    })
    showStatus(true, 'GitHub 同步配置已保存到本机')
  }

  const handleGitHubSync = async (direction: 'both' | 'push' | 'pull') => {
    setSyncing(true)
    try {
      await onSaveSettings({
        githubSync: {
          owner: ghOwner.trim(),
          repo: ghRepo.trim(),
          branch: ghBranch.trim() || 'main',
          filePath: ghPath.trim() || 'pocket-study-backup.json',
          token: ghToken.trim(),
          lastSyncAt: settings.githubSync.lastSyncAt,
        },
      })
      const res = await syncWithGitHub(direction)
      await onDataChanged()
      showStatus(true, res.message)
    } catch (err) {
      showStatus(false, (err as Error).message || '同步失败，请检查仓库名和 Token 权限')
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div className="pb-24">
      <div
        className="sticky top-0 z-20 border-b px-4 py-3 backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-card) 90%, transparent)',
          borderColor: 'var(--border-color)',
        }}
      >
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-700 text-white shadow-sm">
            <Settings className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-extrabold leading-tight">免费同步与阅读设置</h1>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              全本地离线优先 · JSON 备份 + GitHub 私有库免费同步
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 px-4 pt-4">
        {statusMsg && (
          <div
            className={`rounded-2xl border p-3 text-xs font-semibold ${
              statusMsg.ok
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Android PWA install card */}
        <div
          className="rounded-2xl border p-4"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-blue-600" />
              <div>
                <h2 className="text-sm font-bold">安装到安卓桌面（全屏离线 App）</h2>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  安卓 Chrome / Edge 菜单点「添加到主屏幕 / 安装应用」即可离线使用
                </p>
              </div>
            </div>
            {canInstallPWA && (
              <button
                type="button"
                onClick={onTriggerInstallPWA}
                className="shrink-0 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white"
              >
                立即安装
              </button>
            )}
          </div>
        </div>

        {/* Local JSON Backup */}
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
        >
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold">零配置同步：整包备份导出 / 导入</h2>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            包含全部科目、知识块、Gemini 配图和 FSRS 背诵进度。电脑上写完资料导出一个 JSON 文件发微信给自己，手机上点「合并导入」秒同步。
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white active:scale-95"
            >
              <Download className="h-4 w-4" />
              <span>导出备份 JSON</span>
            </button>

            <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold active:scale-95"
              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <Upload className="h-4 w-4 text-blue-600" />
              <span>智能合并导入</span>
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => handleImportJsonFile(e.target.files, 'merge')}
              />
            </label>
          </div>
        </div>

        {/* Free GitHub Private Repo Sync */}
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4" />
              <h2 className="text-sm font-bold">免费云同步：GitHub 私有仓库</h2>
            </div>
            {settings.githubSync.lastSyncAt && (
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                上次：{new Date(settings.githubSync.lastSyncAt).toLocaleString('zh-CN')}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={ghOwner}
              onChange={(e) => setGhOwner(e.target.value)}
              placeholder="GitHub 用户名"
              className="rounded-xl border px-3 py-2 text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            />
            <input
              type="text"
              value={ghRepo}
              onChange={(e) => setGhRepo(e.target.value)}
              placeholder="私有仓库名（如 study-db）"
              className="rounded-xl border px-3 py-2 text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            />
            <input
              type="text"
              value={ghBranch}
              onChange={(e) => setGhBranch(e.target.value)}
              placeholder="分支名（默认 main）"
              className="rounded-xl border px-3 py-2 text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            />
            <input
              type="text"
              value={ghPath}
              onChange={(e) => setGhPath(e.target.value)}
              placeholder="文件路径（pocket-study-backup.json）"
              className="rounded-xl border px-3 py-2 text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            />
          </div>

          <input
            type="password"
            value={ghToken}
            onChange={(e) => setGhToken(e.target.value)}
            placeholder="GitHub Personal Access Token（仅存本机浏览器，不经第三方）"
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          />

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={() => handleGitHubSync('both')}
              className="flex items-center justify-center gap-1 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white disabled:opacity-45"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>双向同步</span>
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={() => handleGitHubSync('pull')}
              className="flex items-center justify-center gap-1 rounded-xl border py-2.5 text-xs font-semibold"
              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <Cloud className="h-3.5 w-3.5 text-blue-600" />
              <span>仅拉取</span>
            </button>
            <button
              type="button"
              onClick={handleSaveGitHub}
              className="rounded-xl border py-2.5 text-xs font-semibold"
              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
            >
              保存配置
            </button>
          </div>

          <details className="text-xs" style={{ color: 'var(--text-muted)' }}>
            <summary className="cursor-pointer select-none text-blue-600">
              3 步免费配好 GitHub 私有云同步
            </summary>
            <ol className="mt-2 list-decimal space-y-1 pl-4 leading-relaxed">
              <li>在 GitHub 新建一个 <strong>Private（私有）</strong> 空仓库（勾选 Add a README）。</li>
              <li>进入 GitHub Settings → Developer settings → Fine-grained tokens → 生成仅授权该仓库 <code>Contents: Read and write</code> 的 Token。</li>
              <li>在电脑和手机的这个页面填入同样信息，之后每次点「双向同步」即可免费自动合并。</li>
            </ol>
          </details>
        </div>

        {/* Reading appearance */}
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
        >
          <h2 className="text-sm font-bold">阅读外观与字体</h2>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'light', label: '浅色清爽', icon: Sun },
                { id: 'sepia', label: '暖纸护眼', icon: Sun },
                { id: 'dark', label: '深色夜间', icon: Moon },
              ] as { id: ThemeMode; label: string; icon: typeof Sun }[]
            ).map((t) => {
              const Icon = t.icon
              const active = settings.theme === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSaveSettings({ theme: t.id })}
                  className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-semibold ${
                    active ? 'bg-blue-600 text-white border-blue-600' : ''
                  }`}
                  style={
                    !active
                      ? { backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }
                      : undefined
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              正文阅读字号
            </span>
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'sm', label: '紧凑' },
                  { id: 'md', label: '标准' },
                  { id: 'lg', label: '大字' },
                ] as const
              ).map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => onSaveSettings({ fontSize: sz.id })}
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                    settings.fontSize === sz.id ? 'bg-blue-600 text-white border-blue-600' : ''
                  }`}
                  style={
                    settings.fontSize !== sz.id
                      ? { backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }
                      : undefined
                  }
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Grok default directive */}
        <div
          className="rounded-2xl border p-4 space-y-2"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
        >
          <h2 className="text-sm font-bold">发给 Grok 时的默认附加约定</h2>
          <textarea
            rows={3}
            value={grokDirective}
            onChange={(e) => setGrokDirective(e.target.value)}
            className="w-full rounded-xl border p-2.5 text-xs leading-relaxed outline-none"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={async () => {
                await onSaveSettings({ grokCustomDirective: grokDirective })
                showStatus(true, '已更新默认 Grok 协作约定')
              }}
              className="rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-bold text-white"
            >
              保存约定
            </button>
          </div>
        </div>

        {/* Data reset / Demo controls */}
        <div
          className="rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
        >
          <button
            type="button"
            onClick={async () => {
              await onResetDemoData()
              showStatus(true, '已恢复内置示例科目资料（数学/算法/学习科学）')
            }}
            className="rounded-xl border px-3 py-2 text-xs font-semibold"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
          >
            恢复示例科目资料
          </button>

          <button
            type="button"
            onClick={async () => {
              if (confirm('确定清空本机全部科目、知识块和背诵记录吗？建议先导出 JSON 备份！')) {
                await onClearAllData()
                showStatus(true, '已清空本地数据')
              }
            }}
            className="flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>清空全部数据</span>
          </button>
        </div>
      </div>
    </div>
  )
}
