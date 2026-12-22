export interface ViewableMaterial {
  id: string
  title: string
  hasFile: boolean
  fileName: string
  externalUrl: string | null
}

// The YouTube video id in a watch, short, embed or youtu.be link.
export function youtubeId(url: string | null): string | null {
  if (!url) return null
  try {
    const link = new URL(url)
    const host = link.hostname.replace(/^www\.|^m\./, '')
    if (host === 'youtu.be') return link.pathname.slice(1).split('/')[0] || null
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (link.pathname === '/watch') return link.searchParams.get('v')
      const match = link.pathname.match(/^\/(embed|shorts|live)\/([^/]+)/)
      return match ? match[2] : null
    }
  } catch {
    return null
  }
  return null
}

export function isPdf(material: ViewableMaterial): boolean {
  return material.hasFile && material.fileName.toLowerCase().endsWith('.pdf')
}

// True when the material opens in the in-page window: any uploaded file
// (PDFs are shown; other files get a download) or a YouTube video.
export function canViewInPage(material: ViewableMaterial): boolean {
  return material.hasFile || youtubeId(material.externalUrl) !== null
}

// The kind of file for messages, e.g. "PowerPoint".
export function fileKind(fileName: string): string {
  const extension = fileName.toLowerCase().split('.').pop() ?? ''
  if (['ppt', 'pptx', 'pptm'].includes(extension)) return 'PowerPoint'
  if (['doc', 'docx'].includes(extension)) return 'Word'
  return 'This'
}
