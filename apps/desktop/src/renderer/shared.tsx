import type { DirectionRequest, Advice } from '../../../../packages/core/director.js'
import type { Progress, Brief, Song } from '../../../../packages/core/brief.js'
import { useEffect, useRef, type ReactNode, type ChangeEvent } from 'react'
import type { Project, Asset, Job, Input, Track, Clip } from '../../../../packages/core/schema.js'
import type { Options } from '../../../../packages/media/render.js'
import type { Provider } from '../../../../packages/providers/catalog.js'
export * from '../../../../packages/core/schema.js'
export * from '../../../../packages/core/edit.js'
export * from '../../../../packages/providers/catalog.js'
export interface Init {
  resumeCast?: boolean
  planEstimate: number
  planUnknown: number
  list: {
    performance?: boolean
    repairable?: boolean
    name: string
    id: string
    updated: number
    archived: number
    type: string
  }[]
  current?: string
  library: string
  binaries: (string | null)[]
  encoders: string[]
  parallel: number
  configured: Provider[]
  version: string
  platform: string
  health: string
}
export interface Snapshot {
  jobs: Job[]
  assets: Asset[]
  history: { time: number; event: string }[]
}
export type Data = {
  direction?: DirectionRequest
  brief?: Brief
  key?: string
  asset?: string
  job?: string
  name?: string
  type?: string
  project?: Project
  provider?: Provider
  input?: Input
  count?: number
  options?: Options
  text?: string
  from?: number
  length?: number
}
interface Actions {
  castStart: Project
  recoverSong: Project
  castRun: Project
  direct: Advice | undefined
  chooseSong: Song | undefined
  stopMovie: void
  produce: { key: string; asset: string } | undefined
  saveMovie: string | undefined
  relink: void
  detach: void
  suggest: string | undefined
  init: Init
  open: Project
  save: number
  new: Project
  duplicate: Project
  practice: Project
  demo: Project
  remove: boolean
  unpack: Project | undefined
  pack: void
  folder: void
  parallel: void
  credential: string
  import: string[]
  snapshot: Snapshot
  generate: Job[] | undefined
  job: void
  readText: string | undefined
  writeText: void
  reveal: void
  motion: Asset
  segment: Asset
  render: string | undefined
  cancelRender: void
}
declare global {
  interface Window {
    studio: {
      songFile: (file: File) => Promise<Song>
      onProduction: (fn: (p: Progress) => void) => () => void
      drop: (key: string, files: File[]) => Promise<string[]>
      invoke: <K extends keyof Actions>(action: K, data?: Data) => Promise<Actions[K]>
      onProgress: (fn: (n: number) => void) => () => void
    }
  }
}
export const api = window.studio.invoke
export const tc = (n: number) =>
  [
    Math.floor(n / 3600000),
    Math.floor(n / 60000) % 60,
    Math.floor(n / 1000) % 60,
    Math.floor(((n % 1000) * 24) / 1000),
  ]
    .map((x) => String(x).padStart(2, '0'))
    .join(':')
export const url = (
  p: Project,
  a: Asset,
  part = a.kind === 'image' ? 'thumb.jpg' : a.kind === 'audio' ? 'proxy.m4a' : 'proxy.mp4',
) => 'studio://' + p.id + '/' + a.id + '/' + part
export const field = (value: string, on: (s: string) => void) => ({
  value,
  onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    on(e.target.value),
})
export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button type="button" aria-label="Close dialog" onClick={close}>
          ×
        </button>
      </header>
      {children}
    </dialog>
  )
}
export type Edit = (fn: (p: Project) => void, extra?: Asset[]) => boolean
export type Tool = 'Shot' | 'Lip sync' | 'Transition' | 'Edit' | 'Generate'
export type Session = {
  lesson: number
  step: (n: number) => void
  tool: Tool
  tools: (name: Tool, clip?: Clip) => void
  append: (assets: Asset[], replace?: string) => void
  bring: (kind?: string, files?: File[]) => Promise<void>
  dub?: string
  playFrom: (at: number) => void
  stop: () => void

  p: Project
  edit: Edit
  snap: Snapshot
  init: Init
  refresh: () => Promise<void>
  go: (page: string) => void
  seek: (n: number) => void
  time: number
  preview: (a: Asset) => void
  add: (a: Asset) => void
  load: (r: Input) => void
  select: (ids: string[]) => void
  selected: string[]
  scene: number
  setScene: (n: number) => void
  openProviders: (provider?: Provider) => void
  openExport: () => void
}
