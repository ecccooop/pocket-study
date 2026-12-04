import React, { useEffect, useState } from 'react'
import { ImagePlus, Trash2, X } from 'lucide-react'
import { compressImageFile } from '../lib/imageUtils'
import { uid } from '../db'
import type { BlockImage, KnowledgeBlock, SourceAI, Subject } from '../types'

const SOURCE_AIS: SourceAI[] = ['Grok', 'GPT', 'Gemini', 'Claude', 'DeepSeek', '混合AI', '手写']

interface BlockEditorModalProps {
  open: boolean
  subjects: Subject[]
  defaultSubjectId: string
  initial?: KnowledgeBlock | null
  onClose: () => void
  onSave: (data: {
    id?: string
    subjectId: string
    chapter: string
    title: string
    content: string
    tags: string[]
    sourceAI: SourceAI
    images: BlockImage[]
    alsoCreateCards: boolean
  }) => Promise<void>
  onDelete?: (blockId: string) => Promise<void>
}

export const BlockEditorModal: React.FC<BlockEditorModalProps> = ({
  open,
  subjects,
  defaultSubjectId,
  initial,
  onClose,
  onSave,
  onDelete,
}) => {
  const [subjectId, setSubjectId] = useState(defaultSubjectId)
  const [chapter, setChapter] = useState('')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [tagsText, setTagsText] = useState('')
  const [sourceAI, setSourceAI] = useState<SourceAI>('GPT')
  const [images, setImages] = useState<BlockImage[]>([])
  const [alsoCreateCards, setAlsoCreateCards] = useState(false)
  const [uploadingImg, setUploadingImg] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setSubjectId(initial?.subjectId || defaultSubjectId || subjects[0]?.id || '')
      setChapter(initial?.chapter ?? '默认章节')
      setTitle(initial?.title ?? '')
      setContent(initial?.content ?? '')
      setTagsText(initial?.tags?.join(', ') ?? '')
      setSourceAI(initial?.sourceAI ?? 'GPT')
      setImages(initial?.images ?? [])
      setAlsoCreateCards(!initial)
    }
  }, [open, initial, defaultSubjectId, subjects])

  if (!open) return null

  const handleImageFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setUploadingImg(true)
    try {
      const next: BlockImage[] = []
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue
        const dataUrl = await compressImageFile(file)
        next.push({
          id: uid('img'),
          dataUrl,
          caption: file.name.replace(/\.[^.]+$/, ''),
          source: 'Gemini 配图',
        })
      }
      setImages((prev) => [...prev, ...next])
    } finally {
      setUploadingImg(false)
    }
  }

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items
    if (!items) return
    const imageFiles: File[] = []
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile()
        if (f) imageFiles.push(f)
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault()
      setUploadingImg(true)
      try {
        for (const f of imageFiles) {
          const dataUrl = await compressImageFile(f)
          setImages((prev) => [
            ...prev,
            { id: uid('img'), dataUrl, caption: '粘贴的配图', source: 'Gemini 配图' },
          ])
        }
      } finally {
        setUploadingImg(false)
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !subjectId) return
    setSaving(true)
    try {
      const tags = tagsText
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean)
      await onSave({
        id: initial?.id,
        subjectId,
        chapter: chapter.trim() || '默认章节',
        title: title.trim(),
        content: content.trim(),
        tags,
        sourceAI,
        images,
        alsoCreateCards,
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
        onPaste={handlePaste}
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 pb-safe shadow-2xl border"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-color)',
          color: 'var(--text-main)',
        }}
      >
        <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
          <h3 className="text-base font-bold">{initial ? '编辑知识块' : '新建知识块'}</h3>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-slate-500/10">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                所属科目
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-xl border px-2.5 py-2 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-main)',
                }}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                章节分组
              </label>
              <input
                type="text"
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                placeholder="如：第一章 · 基础"
                className="w-full rounded-xl border px-2.5 py-2 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-main)',
                }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
              知识块标题 *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：拉格朗日中值定理的几何直觉与证明"
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
              资料来源 AI
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SOURCE_AIS.map((ai) => (
                <button
                  key={ai}
                  type="button"
                  onClick={() => setSourceAI(ai)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium border ${
                    sourceAI === ai ? 'bg-blue-600 text-white border-blue-600' : ''
                  }`}
                  style={
                    sourceAI !== ai
                      ? { backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }
                      : undefined
                  }
                >
                  {ai}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                正文（支持 Markdown、$公式$、代码块、{'{{挖空}}'}、问题 :: 答案）
              </label>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={8}
              placeholder="直接粘贴 GPT / Gemini / Grok 写的内容，也可以直接 Ctrl+V 粘贴配图..."
              className="w-full rounded-xl border p-3 text-sm font-mono leading-relaxed outline-none focus:ring-2 focus:ring-blue-500/40"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
              标签（用逗号或空格分隔）
            </label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="核心考点, 易错, 推导"
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-main)',
              }}
            />
          </div>

          {/* Gemini diagram attachment */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                配图附件（适合存 Gemini 生成的原理图/信息图）
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-600">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{uploadingImg ? '压缩中...' : '添加图片'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleImageFiles(e.target.files)}
                />
              </label>
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {images.map((img) => (
                  <div
                    key={img.id}
                    className="relative overflow-hidden rounded-xl border"
                    style={{ borderColor: 'var(--border-color)' }}
                  >
                    <img src={img.dataUrl} alt={img.caption || '配图'} className="h-28 w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((item) => item.id !== img.id))}
                      className="absolute right-1.5 top-1.5 rounded-full bg-black/65 p-1 text-white"
                      aria-label="删除图片"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {!initial && (
            <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={alsoCreateCards}
                onChange={(e) => setAlsoCreateCards(e.target.checked)}
                className="h-4 w-4 accent-blue-600 rounded"
              />
              <span>自动提取其中的 {'{{挖空}}'} / 问答，并加入本科目 FSRS 算法背诵</span>
            </label>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          {initial && onDelete ? (
            <button
              type="button"
              onClick={async () => {
                if (confirm(`确定删除知识块「${initial.title}」吗？`)) {
                  await onDelete(initial.id)
                  onClose()
                }
              }}
              className="flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600"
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
              className="rounded-xl border px-4 py-2 text-sm font-medium"
              style={{ borderColor: 'var(--border-color)' }}
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
            >
              {saving ? '保存中...' : '保存知识块'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
