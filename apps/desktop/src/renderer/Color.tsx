import { useState } from 'react'
import { Check, Pause, Play } from 'lucide-react'
export const schemes = ['Iris', 'Glacier', 'Ember', 'Graphite']
export function Color() {
  const [scheme, set] = useState(localStorage.scheme || 'Iris')
  const [pause, stop] = useState(localStorage.pause === 'true')
  return (
    <div className="palette">
      <div className="tints">
        {schemes.map((name) => (
          <button
            type="button"
            aria-label={name + ' palette'}
            aria-pressed={scheme === name}
            title={name}
            key={name}
            data-scheme={name}
            onClick={() => {
              document.documentElement.dataset.scheme = localStorage.scheme = name
              set(name)
            }}
          >
            {name === scheme && <Check />}
          </button>
        ))}
        <button
          type="button"
          className="motion"
          title={pause ? 'Resume motion' : 'Pause interface motion'}
          onClick={() => {
            document.documentElement.dataset.pause = localStorage.pause = String(!pause)
            stop(!pause)
          }}
        >
          {pause ? <Play /> : <Pause />}
        </button>
      </div>
    </div>
  )
}
document.documentElement.dataset.scheme = localStorage.scheme || 'Iris'
document.documentElement.dataset.pause = localStorage.pause || 'false'
