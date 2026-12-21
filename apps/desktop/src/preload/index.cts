import { contextBridge, ipcRenderer, webUtils } from 'electron'
contextBridge.exposeInMainWorld('studio', {
  invoke: (action: string, data: unknown) => {
    if (typeof action !== 'string' || action === 'native-media') throw Error('Use a dropped media file')
    return ipcRenderer.invoke('studio', action, data)
  },
  drop: (key: string, files: File[]) => {
    const paths = Array.from(files, (file) => webUtils.getPathForFile(file))
    return ipcRenderer.invoke('studio', 'native-media', { key, paths })
  },
  onProgress: (fn: (n: number) => void) => {
    const on = (_event: Electron.IpcRendererEvent, value: number) => fn(value)
    ipcRenderer.on('progress', on)
    return () => {
      ipcRenderer.removeListener('progress', on)
    }
  },
})
