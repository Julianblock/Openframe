import { contextBridge, ipcRenderer } from 'electron'
contextBridge.exposeInMainWorld('studio', {
  invoke: (action: string, data: unknown) => ipcRenderer.invoke('studio', action, data),
  onProgress: (fn: (n: number) => void) => {
    const on = (_event: Electron.IpcRendererEvent, value: number) => fn(value)
    ipcRenderer.on('progress', on)
    return () => {
      ipcRenderer.removeListener('progress', on)
    }
  },
})
