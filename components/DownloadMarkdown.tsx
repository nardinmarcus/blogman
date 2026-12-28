'use client'

import { useToast } from '@/components/Toast'
import { Copy, Download, FileDown } from 'lucide-react'
import TurndownService from 'turndown'

const URL_ATTRIBUTES = [
  ['img', 'src'],
  ['a', 'href'],
  ['audio', 'src'],
  ['video', 'src'],
  ['source', 'src'],
] as const

function shouldRewriteUrl(value: string) {
  if (!value) return false
  const trimmed = value.trim()

  if (!trimmed || trimmed.startsWith('#')) return false
  if (/^(?:[a-z]+:|\/\/)/i.test(trimmed)) return false

  return true
}

function absolutizeHtmlUrls(html: string) {
  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')
  const baseUrl = window.location.origin

  for (const [selector, attribute] of URL_ATTRIBUTES) {
    for (const element of doc.querySelectorAll<HTMLElement>(selector)) {
      const value = element.getAttribute(attribute)
      if (!value || !shouldRewriteUrl(value)) continue
      element.setAttribute(attribute, new URL(value, baseUrl).toString())
    }
  }

  return doc.body.innerHTML
}

export function DownloadMarkdown({ title, html }: { title: string; html: string }) {
  const toast = useToast()

  const handleDownload = () => {
    const td = new TurndownService({
      headingStyle: 'atx',
      bulletListMarker: '-',
      codeBlockStyle: 'fenced',
    })
    const normalizedHtml = absolutizeHtmlUrls(html)
    // 保留图片标签（turndown 默认就支持 img → ![](src)）
    const markdown = td.turndown(normalizedHtml)
    const blob = new Blob([`# ${title}\n\n${markdown}`], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  // The export module pulls in a DOM/CSS inliner and a Node HTTP parser.
  // Keep it out of the Worker render and load it only on an export click.
  const handleCopyWechat = async () => {
    if (typeof window === 'undefined') return
    try {
      const { copyAsWechatArticleFormat } = await import('@/lib/wechat-copy')
      await copyAsWechatArticleFormat(title, html)
      toast.success('已复制公众号格式')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '复制公众号格式失败')
    }
  }

  const handleDownloadPdf = async () => {
    if (typeof window === 'undefined') return
    try {
      const { downloadArticleAsPdf } = await import('@/lib/wechat-copy')
      await downloadArticleAsPdf(title, html)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导出 PDF 失败')
    }
  }

  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={handleDownload}
        title="下载 Markdown"
        className="inline-flex items-center justify-center rounded p-1 text-[var(--stone-gray)] hover:text-[var(--editor-accent)] hover:bg-[var(--editor-accent)]/8 transition-colors"
      >
        <Download className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={handleCopyWechat}
        title="复制公众号格式"
        className="inline-flex items-center justify-center rounded p-1 text-[var(--stone-gray)] hover:text-[var(--editor-accent)] hover:bg-[var(--editor-accent)]/8 transition-colors"
      >
        <Copy className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={handleDownloadPdf}
        title="下载 PDF"
        className="inline-flex items-center justify-center rounded p-1 text-[var(--stone-gray)] hover:text-[var(--editor-accent)] hover:bg-[var(--editor-accent)]/8 transition-colors"
      >
        <FileDown className="h-3.5 w-3.5" />
      </button>
    </span>
  )
}
