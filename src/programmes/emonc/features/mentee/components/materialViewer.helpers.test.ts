import { describe, expect, it } from 'vitest'

import { canViewInPage, fileKind, youtubeId } from './materialViewer.helpers.ts'

describe('youtubeId', () => {
  it('reads the id from each kind of YouTube link', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=tSGC7VHoN_E')).toBe('tSGC7VHoN_E')
    expect(youtubeId('https://www.youtube.com/watch?v=bYIPkNfPDUI&t=103s')).toBe('bYIPkNfPDUI')
    expect(youtubeId('https://youtu.be/N7pt6M78l3A')).toBe('N7pt6M78l3A')
    expect(youtubeId('https://m.youtube.com/shorts/abc123')).toBe('abc123')
    expect(youtubeId('https://www.youtube.com/embed/xyz')).toBe('xyz')
  })

  it('ignores other links', () => {
    expect(youtubeId('https://example.org/video')).toBeNull()
    expect(youtubeId('not a link')).toBeNull()
    expect(youtubeId(null)).toBeNull()
  })
})

describe('canViewInPage', () => {
  const base = { id: 'm-1', title: 'Material', hasFile: false, fileName: '', externalUrl: null }

  it('shows PDFs and YouTube videos in the page', () => {
    expect(canViewInPage({ ...base, hasFile: true, fileName: 'slides.PDF' })).toBe(true)
    expect(canViewInPage({ ...base, externalUrl: 'https://youtu.be/N7pt6M78l3A' })).toBe(true)
  })

  it('opens other uploaded files in the page too, but leaves other links outside', () => {
    expect(canViewInPage({ ...base, hasFile: true, fileName: 'slides.pptx' })).toBe(true)
    expect(canViewInPage({ ...base, externalUrl: 'https://example.org/video' })).toBe(false)
  })

  it('names the kind of file for messages', () => {
    expect(fileKind('Module 4.PPTX')).toBe('PowerPoint')
    expect(fileKind('guide.docx')).toBe('Word')
    expect(fileKind('notes.txt')).toBe('This')
  })
})
