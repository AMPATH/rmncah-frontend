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

// True when the material can be shown inside the page: a PDF file or a YouTube video.
export function canViewInPage(material: ViewableMaterial): boolean {
  return isPdf(material) || (!material.hasFile && youtubeId(material.externalUrl) !== null)
}
