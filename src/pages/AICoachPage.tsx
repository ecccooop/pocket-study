import React, { useState } from 'react'
import { Bot, Check, Copy, ExternalLink, Sparkles } from 'lucide-react'
import { GROK_BOT_SYSTEM_PROMPT, MULTI_AI_WRITING_TEMPLATES } from '../lib/grokPrompts'
import type { AppSettings } from '../types'

interface AICoachPageProps {
  settings: AppSettings
  onSaveSettings: (partial: Partial<AppSettings>) => Promise<void>
}

export const AICoachPage: React.FC<AICoachPageProps> = ({ settings, onSaveSettings }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [grokUrlInput, setGrokUrlInput] = useState(settings.grokUrl)
  const [savedUrlHint, setSavedUrlHint] = useState(false)

  React.useEffect(() => {
    setGrokUrlInput(settings.grokUrl)
  }, [settings.grokUrl])

  const copyPrompt = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 1800)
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
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-600 text-white shadow-sm">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-extrabold leading-tight">Grok 总控 & 多 AI 协作中心</h1>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              零 API 费用 · 一键配置你的专属 Grok Bot 与多 AI 出稿规范
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 px-4 pt-4">
        {/* Workflow Banner */}
        <div className="rounded-3xl bg-gradient-to-br from-violet-600 to-blue-600 p-4 text-white shadow-md">
          <div className="text-xs font-bold opacity-90">推荐学习闭环（全免费、免接 API）</div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px]">
            <div className="rounded-xl bg-white/15 p-2">
              <div className="font-extrabold">1. 多 AI 写料</div>
              <div className="mt-0.5 opacity-85">GPT 严谨 + Gemini 配图</div>
            </div>
            <div className="rounded-xl bg-white/15 p-2">
              <div className="font-extrabold">2. 手机分块学</div>
              <div className="mt-0.5 opacity-85">查阅 + FSRS 背诵</div>
            </div>
            <div className="rounded-xl bg-white/15 p-2">
              <div className="font-extrabold">3. 问 Grok Bot</div>
              <div className="mt-0.5 opacity-85">一键发上下文讲透</div>
            </div>
          </div>
        </div>

        {/* Custom Grok Bot URL */}
        <div
          className="rounded-2xl border p-4 space-y-2.5"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">你的专属 Grok Bot 入口链接</h2>
            <a
              href={grokUrlInput || 'https://grok.com/'}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs font-semibold text-blue-600"
            >
              <span>打开测试</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            建好你的 Grok Bot / Project 后，把链接贴在这里。以后在知识库点「复制并打开 Grok」，就会直接跳到这个 Bot。
          </p>
          <div className="flex gap-2">
            <input
              type="url"
              value={grokUrlInput}
              onChange={(e) => setGrokUrlInput(e.target.value)}
              placeholder="https://grok.com/..."
              className="flex-1 rounded-xl border px-3 py-2 text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            />
            <button
              type="button"
              onClick={async () => {
                await onSaveSettings({ grokUrl: grokUrlInput.trim() || 'https://grok.com/' })
                setSavedUrlHint(true)
                setTimeout(() => setSavedUrlHint(false), 1800)
              }}
              className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white"
            >
              {savedUrlHint ? '已保存' : '保存'}
            </button>
          </div>
        </div>

        {/* Grok Bot System Instruction */}
        <div
          className="rounded-2xl border p-4 space-y-2.5"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-violet-600" />
                <h2 className="text-sm font-bold">新建 Grok Bot 专用系统指令</h2>
              </div>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                复制到 Grok Bot 的 Custom Instructions / System Prompt 中，即可无缝接住本软件发过去的提问。
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyPrompt('grok-sys', GROK_BOT_SYSTEM_PROMPT)}
              className="flex shrink-0 items-center gap-1 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-bold text-white active:scale-95"
            >
              {copiedId === 'grok-sys' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedId === 'grok-sys' ? '已复制' : '一键复制'}</span>
            </button>
          </div>
          <pre
            className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border p-3 text-xs leading-relaxed"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          >
            {GROK_BOT_SYSTEM_PROMPT}
          </pre>
        </div>

        {/* Multi-AI Writing Templates */}
        <div className="space-y-3">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
            给不同 AI 写资料用的统一提示词模板
          </h2>
          {MULTI_AI_WRITING_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-2xl border p-4 space-y-2"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-md bg-blue-500/12 px-2 py-0.5 text-[10px] font-bold text-blue-600 mb-1">
                    {tpl.badge}
                  </span>
                  <h3 className="text-sm font-bold">{tpl.name}</h3>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                    {tpl.desc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyPrompt(tpl.id, tpl.prompt)}
                  className="flex shrink-0 items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold active:scale-95"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  {copiedId === tpl.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedId === tpl.id ? '已复制' : '复制'}</span>
                </button>
              </div>
              <details>
                <summary className="cursor-pointer text-xs text-blue-600 select-none">
                  查看提示词正文
                </summary>
                <pre
                  className="mt-2 whitespace-pre-wrap rounded-xl border p-3 text-xs leading-relaxed"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                >
                  {tpl.prompt}
                </pre>
              </details>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
