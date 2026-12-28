// Reads a module's slides PDF in the browser and suggests a module from it:
// a title, a duration, section titles (each slide's title) and video links.
// Nothing is saved here; the Program Lead checks everything first.

export interface ImportedSlide {
  number: number
  title: string
}

export interface ImportedVideo {
  url: string
  title: string
  slideNumber: number
}

export interface ImportedPresentation {
  fileName: string
  title: string
  moduleLabel: string
  durationMinutes: number | null
  slides: ImportedSlide[]
  videos: ImportedVideo[]
}

// What is read from one PDF page.
export interface PdfPageContent {
  number: number
  // Text lines from top to bottom.
  lines: string[]
  // The largest text on the page, usually the slide title.
  title: string
  links: { url: string; label: string }[]
}

const VIDEO_HOSTS = /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|vimeo\.com)$/i
const URL_IN_TEXT = /https?:\/\/[^\s<>"')]+/g

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

// Lowers shouting titles ("MANAGEMENT OF CORD PROLAPSE") to sentence case.
export function tidyTitle(text: string): string {
  const value = clean(text).replace(/^[~*•\-–\s]+|[*\s]+$/g, '')
  const letters = value.replace(/[^A-Za-z]/g, '')
  if (letters.length > 3 && letters === letters.toUpperCase()) {
    const lower = value.toLowerCase()
    return lower.replace(/(^|[.!?]\s+)([a-z])/g, (_m, start: string, letter: string) => start + letter.toUpperCase())
  }
  return value
}

// The longest section or video title the backend accepts.
export const TITLE_MAX_LENGTH = 200

// Cuts a long title at a word, since a slide's largest text can be a paragraph.
export function shortenTitle(text: string, maxLength = TITLE_MAX_LENGTH): string {
  if (text.length <= maxLength) return text
  const cut = text.slice(0, maxLength - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`
}

export function isVideoLink(url: string): boolean {
  try {
    return VIDEO_HOSTS.test(new URL(url).hostname)
  } catch {
    return false
  }
}

// The words next to a link, without the web address itself.
export function labelFor(text: string): string {
  const label = clean(
    text
      .replace(URL_IN_TEXT, ' ')
      .replace(/^\s*videos?\b\s*[:=\-–]?/i, '')
      .replace(/^[\s=:\-–|•]+|[\s=:\-–|•]+$/g, ''),
  )
  // A bare number or the word "video" says nothing about the video.
  return /^(\d+\.?|videos?)$/i.test(label) || label.replace(/[^A-Za-z]/g, '').length < 4 ? '' : label
}

// The first slide usually reads "MODULE 4 / MANAGEMENT OF CORD PROLAPSE / (10 minutes)".
function readCover(lines: string[]) {
  let moduleLabel = ''
  let durationMinutes: number | null = null
  const titleParts: string[] = []

  for (const line of lines) {
    const label = line.match(/^module\s+(\d+)\b/i)
    const minutes = line.match(/\(?\s*(\d{1,3})\s*min(ute)?s?\s*\)?/i)
    if (label && !moduleLabel) {
      moduleLabel = `Module ${label[1]}`
      const rest = clean(line.slice(label[0].length).replace(/^[\s:\-–]+/, ''))
      if (rest) titleParts.push(rest)
      continue
    }
    if (minutes && durationMinutes === null && line.replace(minutes[0], '').trim().length < 3) {
      durationMinutes = Number(minutes[1])
      continue
    }
    titleParts.push(line)
  }
  return { moduleLabel, durationMinutes, title: tidyTitle(titleParts.slice(0, 2).join(' ')) }
}

// Turns the pages read from a PDF into a suggested module.
export function presentationFromPages(fileName: string, pages: PdfPageContent[]): ImportedPresentation {
  if (pages.length === 0) throw new Error('No pages were found in this PDF.')

  const slides = pages.map((page) => ({ number: page.number, title: shortenTitle(tidyTitle(page.title)) }))
  const videos: ImportedVideo[] = []
  const seen = new Set<string>()

  for (const page of pages) {
    const links = [...page.links]
    for (const line of page.lines) {
      for (const match of line.match(URL_IN_TEXT) ?? []) links.push({ url: match.replace(/[.,;]+$/, ''), label: line })
    }
    for (const link of links) {
      if (!isVideoLink(link.url) || seen.has(link.url)) continue
      seen.add(link.url)
      const title = tidyTitle(labelFor(link.label)) || tidyTitle(labelFor(page.title)) || `Video on slide ${page.number}`
      // Leaves room for the number added to repeated names.
      videos.push({ url: link.url, title: shortenTitle(title, TITLE_MAX_LENGTH - 10), slideNumber: page.number })
    }
  }

  // Give repeated video names a number so each one can be told apart.
  const counts = new Map<string, number>()
  for (const video of videos) counts.set(video.title, (counts.get(video.title) ?? 0) + 1)
  const positions = new Map<string, number>()
  for (const video of videos) {
    if ((counts.get(video.title) ?? 0) < 2) continue
    const position = (positions.get(video.title) ?? 0) + 1
    positions.set(video.title, position)
    video.title = `${video.title} (${position})`
  }

  const cover = readCover(pages[0].lines)
  return {
    fileName,
    title: cover.title || fileName.replace(/\.[^.]+$/, ''),
    moduleLabel: cover.moduleLabel,
    durationMinutes: cover.durationMinutes,
    slides,
    videos,
  }
}

// Slide titles that could be sections: after the cover, each title once.
export function sectionCandidates(presentation: ImportedPresentation): ImportedSlide[] {
  const seen = new Set<string>()
  return presentation.slides.filter((slide) => {
    const key = slide.title.toLowerCase()
    if (slide.number === 1 || !slide.title || seen.has(key)) return false
    seen.add(key)
    return true
  })
}
