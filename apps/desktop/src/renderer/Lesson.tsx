import { X, Check, Download } from 'lucide-react'
import type { Session } from './shared.js'
const steps = [
  ['Move the camera', 'The first photo is selected. Click Make free clip on the right to slowly zoom in.'],
  [
    'Use the moving picture',
    'Play the small video on the right. Click Replace shot to put it in your movie. The photo stays in Project media.',
  ],
  [
    'Blend the two shots',
    'Click Dissolve on the right. Watch the first picture gradually turn into the second.',
  ],
  ['Save your movie', 'Click Save movie, then Save MP4. Choose a folder and a new file name.'],
  [
    'Your movie is saved',
    'You can play the MP4 outside OpenFrame. To make another shot, drop your own photo on the preview.',
  ],
]
export function Lesson({ s }: { s: Session }) {
  const [title, text] = steps[s.lesson]
  const first = s.p.clips[0]
  const away = s.lesson < 2 && (s.tool !== 'Shot' || s.selected[0] !== first?.id)
  return (
    <div className="coach">
      <div role="status">
        <b>
          {s.lesson < 4 ? s.lesson + 1 + ' / 4　' : ''}
          {title}
        </b>
        <p>{text}</p>
      </div>
      {s.lesson === 4 ? (
        <button type="button" className="primary" onClick={() => s.step(-1)}>
          <Check />
          Finish lesson
        </button>
      ) : s.lesson === 3 ? (
        <button type="button" className="primary" onClick={s.openExport}>
          <Download />
          Save movie
        </button>
      ) : away ? (
        <button type="button" className="outline" onClick={() => s.tools('Shot', first)}>
          Show shot
        </button>
      ) : s.lesson === 2 && s.tool !== 'Transition' ? (
        <button type="button" className="outline" onClick={() => s.tools('Transition', first)}>
          Show transitions
        </button>
      ) : null}
      <button type="button" aria-label="Leave lesson" onClick={() => s.step(-1)}>
        <X />
      </button>
    </div>
  )
}
