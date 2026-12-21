import { useState } from 'react'
import { X, Play, Scissors, Type, Volume2, Download, Clapperboard } from 'lucide-react'
import { type Session, placement, field, split, end } from './shared.js'

const steps = [
  [
    'Watch the story',
    'This is a practice copy. The three strips of pictures at the bottom play from left to right. The green strip underneath is music. Press Play and watch the red line move.',
  ],
  [
    'Cut a shot in two',
    'A shot is one stretch of footage. Split the opening mountain shot at two seconds. Watch the first strip turn into two pieces. Nothing is erased.',
  ],
  [
    'Give it a name',
    'A title sits on top of the pictures. Type a few words below. Add the title, then check its spelling in the big preview.',
  ],
  [
    'Mix the music',
    'The music is on its own row, so changing its volume leaves the pictures alone. Try half volume, then press Play to hear the change.',
  ],
  [
    'Save a movie',
    'Your edits are saved automatically. Export makes a separate video you can share. Keep MP4 selected, click “Choose file and render”, then choose a new filename.',
  ],
  [
    'Make your own shot',
    'Import brings in footage you already have. For a new AI shot, choose Video in Generate, pick a model and describe what should happen. You can check the price before you pay.',
  ],
]
export function Lesson({
  s,
  stage,
  next,
  exit,
  play,
  playing,
  stop,
}: {
  s: Session
  stage: number
  next: (step: number) => void
  exit: () => void
  play: () => void
  playing: boolean
  stop: () => void
}) {
  const [title, Title] = useState('Beyond the Ridge')
  const [volume, Volume] = useState('50')
  const [heading, detail] = steps[stage]
  const track = (kind: string) => s.p.tracks.find((t) => t.kind === kind && !t.lock)
  const shot = s.p.clips.find(
    (c) => c.track === track('video')?.id && c.start + 40 <= 2000 && end(c) - 40 >= 2000,
  )
  const score = s.p.clips.find((c) => c.track === track('audio')?.id)
  const titles = track('text')
  const restart = () => {
    stop()
    s.seek(0)
  }
  return (
    <aside className="inspect lesson">
      <header>
        <Clapperboard />
        <b>First movie</b>
        <div className="grow" />
        <button type="button" title="Leave lesson" onClick={exit}>
          <X />
        </button>
      </header>
      <div className="forms" key={stage}>
        <div className="overline">
          Lesson {stage + 1} of {steps.length} · Free
        </div>
        <progress value={stage + 1} max={steps.length} />
        <h3>{heading}</h3>
        <p>{detail}</p>
        {stage === 0 && (
          <>
            <button type="button" className="outline" onClick={play}>
              <Play />
              {playing ? 'Pause' : 'Play the movie'}
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                stop()
                s.seek(2000)
                if (shot) s.select([shot.id])
                next(1)
              }}
            >
              Find my first cut
            </button>
          </>
        )}
        {stage === 1 && (
          <>
            <button
              type="button"
              className="primary"
              onClick={() => {
                if (shot) {
                  s.edit((p) => {
                    p.clips = p.clips.flatMap((c) => (c.id === shot.id ? split(c, 2000) : [c]))
                  })
                  s.select([])
                }
                restart()
                next(2)
              }}
            >
              <Scissors />
              {shot ? 'Split at 2 seconds' : 'Continue without splitting'}
            </button>
            <small>On your own footage, right-click where you want the cut and choose Split here.</small>
          </>
        )}
        {stage === 2 && (
          <>
            <label>
              Opening title
              <input maxLength={36} {...field(title, Title)} />
            </label>
            <button
              type="button"
              className="primary"
              disabled={!titles || !title.trim()}
              onClick={() => {
                if (!titles) return
                s.edit((p) => p.clips.push(placement(titles.id, 0, 2000, undefined, title.trim())))
                restart()
                next(3)
              }}
            >
              <Type />
              Add opening title
            </button>
          </>
        )}
        {stage === 3 && (
          <>
            <label>
              Music volume · {volume}%<input type="range" min={0} max={100} {...field(volume, Volume)} />
            </label>
            <button
              type="button"
              disabled={!score}
              className="primary"
              onClick={() => {
                s.edit((p) => {
                  p.clips.find((c) => c.id === score!.id)!.volume = Number(volume) / 100
                })
                restart()
                next(4)
              }}
            >
              <Volume2 />
              Apply volume
            </button>
          </>
        )}
        {stage === 4 && (
          <>
            <button type="button" className="outline" onClick={play}>
              <Play />
              {playing ? 'Pause' : 'Play my edit'}
            </button>
            <button type="button" className="primary" onClick={s.openExport}>
              <Download />
              Export my movie
            </button>
          </>
        )}
        {stage === 5 && (
          <>
            <p>
              Try “A red canoe glides across a misty lake at sunrise.” Veo needs a fal.ai or Runway key.
              Gemini uses Google AI Studio. Your key tells the company which account to charge.
            </p>
            <button type="button" className="primary" onClick={exit}>
              Finish lesson
            </button>
          </>
        )}
        {stage < 5 && (
          <button
            type="button"
            onClick={() => {
              stop()
              next(stage + 1)
            }}
          >
            Skip this step
          </button>
        )}
      </div>
    </aside>
  )
}
