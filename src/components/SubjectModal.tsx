import React, { useEffect, useState } from 'react'
import { Trash2, X } from 'lucide-react'
import type { Subject } from '../types'

const COLOR_PRESETS = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#dc2626',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#475569',
]

const ICON_PRESETS = ['∑', '</>', 'Aa', '⚡', '🧪', '⚖️', '🧠', '📐', '🌍', '📊']

interface SubjectModalProps {
  open: boolean
  initial?: Subject | null
  onClose: () => void
  onSave: (data: {
    id?: string
    name: string
    description: string
    color: string
    icon: string
    desiredRetention: number
    dailyNewLimit: number
  }) => Promise<void>
  onDelete?: (subjectId: string) => Promise<void>
}

export const SubjectModal: React.FC<SubjectModalProps> = ({
  open,
  initial,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(COLOR_PRESETS[0])
  const [icon, setIcon] = useState(ICON_PRESETS[0])
  const [desiredRetention, setDesiredRetention] = useState(0.9)
  const [dailyNewLimit, setDailyNewLimit] = useState(20)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setName(initial?.name ?? '')
      setDescription(initial?.description ?? '')
      setColor(initial?.color ?? COLOR_PRESETS[0])
      setIcon(initial?.icon ?? ICON_PRESETS[0])
      setDesiredRetention(initial?.desiredRetention ?? 0.9)
      setDailyNewLimit(initial?.dailyNewLimit ?? 20)
    }
  }, [open, initial])

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    try {
      await onSave({
        id: initial?.id,
        name: name.trim(),
        description: description.trim(),
        color,
        icon,
        desiredRetention,
        dailyNewLimit,
      })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 pb-safe shadow-2xl border"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-color)',
          color: 'var(--text-main)',
        }}
      >
        <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
          <h3 className="text-base font-bold">{initial ? '编辑科目与背诵算法' : '新建科目'}</h3>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-slate-500/10">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
              科目名称 *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：线性代数、操作系统、雅思阅读"
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
              一句话备注
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="例如：考研核心科目，以 GPT 推导 + Gemini 配图为主"
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                科目色标
              </label>
              <div className="flex flex-wrap gap-2">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-7 w-7 rounded-full transition ${
                      color === c ? 'ring-2 ring-offset-2 ring-blue-500 scale-110' : ''
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                科目图标
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ICON_PRESETS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcon(ic)}
                    className={`h-7 w-8 rounded-lg text-xs font-bold border transition ${
                      icon === ic ? 'border-blue-500 bg-blue-500/15 text-blue-600' : ''
                    }`}
                    style={icon !== ic ? { borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' } : undefined}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Per-subject FSRS retention setting */}
          <div
            className="rounded-2xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">FSRS 目标记忆保留率</span>
              <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-xs font-bold text-white">
                {Math.round(desiredRetention * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.78}
              max={0.96}
              step={0.01}
              value={desiredRetention}
              onChange={(e) => setDesiredRetention(Number(e.target.value))}
              className="mt-2.5 w-full accent-blue-600"
            />
            <div className="mt-1 flex justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <span>80% 轻松了解</span>
              <span>90% 推荐平衡</span>
              <span>95% 考前高强</span>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              不同科目可设不同背诵强度：数值越高，算法安排的复习越密集、记得越牢。
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          {initial && onDelete ? (
            <button
              type="button"
              onClick={async () => {
                if (confirm(`确定删除科目「${initial.name}」及其下全部知识块和背诵卡片吗？`)) {
                  await onDelete(initial.id)
                  onClose()
                }
              }}
              className="flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs font-semibold text-rose-600"
            >
              <Trash2 className="h-4 w-4" />
              <span>删除</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border px-4 py-2.5 text-sm font-medium"
              style={{ borderColor: 'var(--border-color)' }}
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
            >
              {saving ? '保存中...' : '保存'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
