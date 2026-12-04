import React, { useMemo, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { Share } from '@capacitor/share'
import { Check, Copy, ExternalLink, MessageSquarePlus, Share2, Sparkles, X } from 'lucide-react'
import { QUICK_ASK_PRESETS, buildGrokAskPayload } from '../lib/grokPrompts'
import type { AppSettings, KnowledgeBlock, Subject } from '../types'

interface GrokAskSheetProps {
  open: boolean
  onClose: () => void
  subject: Subject
  block: KnowledgeBlock
  initialExcerpt?: string
  settings: AppSettings
  onSaveReplyToBlock?: (question: string, answer: string) => Promise<void>
}

export const GrokAskSheet: React.FC<GrokAskSheetProps> = ({
  open,
  onClose,
  subject,
  block,
  initialExcerpt = '',
  settings,
  onSaveReplyToBlock,
}) => {
  const [selectedPresetIds, setSelectedPresetIds] = useState<string[]>(['intuition'])
  const [userQuestion, setUserQuestion] = useState('')
  const [excerpt, setExcerpt] = useState(initialExcerpt)
  const [copied, setCopied] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [showSaveReply, setShowSaveReply] = useState(false)
  const [grokReplyDraft, setGrokReplyDraft] = useState('')
  const [savingReply, setSavingReply] = useState(false)

  // Sync excerpt when reopened with a different selected text
  React.useEffect(() => {
    if (open) {
      setExcerpt(initialExcerpt)
      setStatusMsg('')
      setCopied(false)
    }
  }, [open, initialExcerpt, block.id])

  const payload = useMemo(() => {
    const presetPrompts = QUICK_ASK_PRESETS.filter((p) => selectedPresetIds.includes(p.id)).map(
      (p) => p.prompt
    )
    return buildGrokAskPayload({
      subjectName: subject.name,
      chapter: block.chapter,
      blockTitle: block.title,
      blockContent: block.content,
      selectedExcerpt: excerpt,
      presetPrompts,
      userQuestion,
      customDirective: settings.grokCustomDirective,
    })
  }, [subject.name, block, excerpt, selectedPresetIds, userQuestion, settings.grokCustomDirective])

  if (!open) return null

  const togglePreset = (id: string) => {
    setSelectedPresetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const copyText = async (text: string) => {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
    } else {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
  }

  const handleCopyAndOpenGrok = async () => {
    try {
      await copyText(payload)
      setCopied(true)
      setStatusMsg('已复制完整提问上下文，正在打开 Grok，直接粘贴发送即可！')
      const targetUrl = settings.grokUrl?.trim() || 'https://grok.com/'
      window.open(targetUrl, '_blank', 'noopener,noreferrer')
    } catch {
      setStatusMsg('自动复制受限，请长按下方预览框手动全选复制。')
    }
  }

  const handleCopyOnly = async () => {
    try {
      await copyText(payload)
      setCopied(true)
      setStatusMsg('已复制到剪贴板，切到 Grok / 微信粘贴发送即可！')
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setStatusMsg('复制失败，请手动复制预览内容。')
    }
  }

  const handleNativeShare = async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({
          title: `【${subject.name}】${block.title}`,
          text: payload,
          dialogTitle: '发给 Grok 或其他 App 讲解',
        })
        setStatusMsg('已调起安卓原生分享面板！')
        return
      }
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: `【${subject.name}】${block.title}`,
          text: payload,
        })
        setStatusMsg('已调起系统分享面板！')
        return
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return
    }
    await handleCopyOnly()
  }

  const handleSaveReply = async () => {
    if (!onSaveReplyToBlock || !grokReplyDraft.trim()) return
    setSavingReply(true)
    try {
      const qLabel =
        userQuestion.trim() ||
        QUICK_ASK_PRESETS.filter((p) => selectedPresetIds.includes(p.id))
          .map((p) => p.label)
          .join(' + ') ||
        'Grok 追问讲解'
      await onSaveReplyToBlock(qLabel, grokReplyDraft.trim())
      setGrokReplyDraft('')
      setShowSaveReply(false)
      setStatusMsg('已把 Grok 的讲解保存到这个知识块的补充笔记里！')
    } finally {
      setSavingReply(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px]">
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl p-4 pb-safe shadow-2xl border-t"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-color)',
          color: 'var(--text-main)',
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
          <div>
            <div className="flex items-center gap-1.5 text-base font-bold">
              <Sparkles className="h-4 w-4 text-blue-600" />
              <span>发给 Grok 讲透</span>
            </div>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              {subject.name} · {block.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 hover:bg-slate-500/10"
            aria-label="关闭"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Optional excerpt */}
        {excerpt && (
          <div
            className="mt-3 rounded-xl p-2.5 text-xs border"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          >
            <div className="flex items-center justify-between font-medium mb-1">
              <span>已带入你选中的卡壳片段：</span>
              <button
                type="button"
                onClick={() => setExcerpt('')}
                className="text-[11px] text-rose-500"
              >
                清除
              </button>
            </div>
            <p className="line-clamp-3 opacity-90">{excerpt}</p>
          </div>
        )}

        {/* Quick ask chips */}
        <div className="mt-3">
          <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>
            想让 Grok 怎么帮你？（可多选）
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_ASK_PRESETS.map((preset) => {
              const active = selectedPresetIds.includes(preset.id)
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => togglePreset(preset.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium border transition active:scale-95 ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'border-slate-300/60 hover:border-blue-400'
                  }`}
                  style={!active ? { backgroundColor: 'var(--bg-subtle)' } : undefined}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Specific question input */}
        <div className="mt-3">
          <textarea
            value={userQuestion}
            onChange={(e) => setUserQuestion(e.target.value)}
            rows={2}
            placeholder="补充你具体哪里没懂（可不填，比如：为什么这一步分母能消掉？）"
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-main)',
            }}
          />
        </div>

        {/* Action buttons */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyAndOpenGrok}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm active:scale-[0.98]"
          >
            <ExternalLink className="h-4 w-4" />
            <span>复制并打开 Grok</span>
          </button>
          <button
            type="button"
            onClick={handleNativeShare}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm active:scale-[0.98]"
          >
            <Share2 className="h-4 w-4" />
            <span>安卓分享给 App</span>
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCopyOnly}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium border"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? '已复制指令' : '仅复制提问词'}</span>
          </button>

          {onSaveReplyToBlock && (
            <button
              type="button"
              onClick={() => setShowSaveReply((v) => !v)}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-600 bg-blue-500/10"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>{showSaveReply ? '收起回存框' : '把 Grok 讲的贴回本块'}</span>
            </button>
          )}
        </div>

        {statusMsg && (
          <div className="mt-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            {statusMsg}
          </div>
        )}

        {/* Paste Grok answer back into block */}
        {showSaveReply && onSaveReplyToBlock && (
          <div
            className="mt-3 rounded-2xl border p-3"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <div className="text-xs font-semibold mb-1.5">
              把 Grok / GPT 讲明白的补充块贴在这里（支持 Markdown 和公式）：
            </div>
            <textarea
              value={grokReplyDraft}
              onChange={(e) => setGrokReplyDraft(e.target.value)}
              rows={4}
              placeholder="粘贴 Grok 返回的【可贴回笔记的补充块】..."
              className="w-full rounded-xl border p-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
            />
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                disabled={savingReply || !grokReplyDraft.trim()}
                onClick={handleSaveReply}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {savingReply ? '保存中...' : '存为本块补充笔记'}
              </button>
            </div>
          </div>
        )}

        {/* Payload preview */}
        <details className="mt-3">
          <summary className="cursor-pointer text-xs select-none" style={{ color: 'var(--text-muted)' }}>
            预览将要发给 Grok 的完整上下文（点击展开）
          </summary>
          <pre
            className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-xl border p-2.5 text-[11px] leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-main)',
            }}
          >
            {payload}
          </pre>
        </details>
      </div>
    </div>
  )
}
