import { saveFile } from './mentee.service.ts'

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
