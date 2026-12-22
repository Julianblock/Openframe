import { contextBridge, ipcRenderer, webUtils } from 'electron'
contextBridge.exposeInMainWorld('studio', {
  invoke: (action: string, data: unknown) => {
    if (typeof action !== 'string' || action.startsWith('native-')) throw Error('Use a dropped media file')
    return ipcRenderer.invoke('studio', action, data)
  },
  songFile: (file: File) => ipcRenderer.invoke('studio', 'native-song', webUtils.getPathForFile(file)),
  onProduction: (fn: (value: unknown) => void) => {
    const on = (_event: Electron.IpcRendererEvent, value: unknown) => fn(value)
    ipcRenderer.on('production', on)
    return () => ipcRenderer.removeListener('production', on)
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
