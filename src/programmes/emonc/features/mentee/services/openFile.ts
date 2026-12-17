import { saveFile } from './mentee.service.ts'

// Opens a downloaded file in a new tab. The tab is opened before the download
// starts, because browsers block tabs opened later; if it can't be opened,
// the file is saved instead.
export async function openFile(download: () => Promise<Blob>, fileName: string): Promise<void> {
  const tab = window.open('', '_blank')
  if (tab) tab.opener = null

  let blob: Blob
  try {
    blob = await download()
  } catch (err) {
    tab?.close()
    throw err
  }

  if (!tab) {
    saveFile(blob, fileName)
    return
  }
  const url = URL.createObjectURL(blob)
  tab.location.href = url
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
