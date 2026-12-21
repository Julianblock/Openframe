import {contextBridge,ipcRenderer} from 'electron'
contextBridge.exposeInMainWorld('studio',{
 invoke:(action:string,data:unknown)=>ipcRenderer.invoke('studio',action,data),
 onProgress:(fn:(n:number)=>void)=>{ipcRenderer.on('progress',(_event,value:number)=>fn(value))}
})
