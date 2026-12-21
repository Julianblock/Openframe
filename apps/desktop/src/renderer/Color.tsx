import { useState } from 'react'
import { Check, Pause, Play, Palette } from 'lucide-react'
import { Dialog } from './shared.js'
export const swatches = [
  ['Daylight', 'ba3b10', 'ff672c', 'f6d697', 'fbfaf6', 'e6a575'],
  ['Evergreen', '106149', '288768', 'cfe1b9', 'f7faf4', '77a982'],
  ['Atlantic', '10538d', '1f7fba', 'b6ddeb', 'f5f8fb', '6eabc1'],
  ['Graphite', '343936', '646a69', 'c6cbc5', 'f6f7f6', '838d8c'],
  ['Glacier', '07686e', '009893', 'a2e2df', 'f2faf9', '6bb6b2'],
  ['Ember', '99372b', 'df5a40', 'ffc4a6', 'fffbf6', 'cc816c'],
  ['Oxblood', '821c39', 'b83348', 'f3a9b5', 'fff8f9', 'bf6775'],
  ['Saffron', '87530d', 'e8a224', 'ffdd88', 'fffaf0', 'dfa64c'],
  ['Olive', '4d612a', '798a3f', 'c6d99d', 'fafbf4', '8a9c68'],
  ['Pacific', '1e41a1', '4268da', 'b5d4fc', 'f6faff', '8293ca'],
  ['Terra', '894a32', 'bc6851', 'e7bd93', 'faf6f1', 'b78972'],
  ['Iris', '5641ad', '8762db', 'd5c6ff', 'faf8ff', '9b86d7'],
]
function apply(name: string) {
  const root = document.documentElement
  const [key, ...c] = swatches.find((x) => x[0] === name) || swatches[0]
  root.dataset.scheme = key
  ;['blue', 'accent', 'wash', 'paper', 'track'].forEach((v, i) => {
    root.style.setProperty('--' + v, '#' + c[i])
  })
}
apply(localStorage.openframePalette || swatches[0][0])
document.documentElement.dataset.pause = localStorage.pause || 'false'
export function Color() {
  const [active, A] = useState(document.documentElement.dataset.scheme),
    [open, O] = useState(false),
    [paused, P] = useState(localStorage.pause === 'true')
  return (
    <>
      <button type="button" title="Appearance" aria-label="Appearance" onClick={() => O(true)}>
        <Palette />
        <span>Color</span>
      </button>
      {open && (
        <Dialog title="Appearance" close={() => O(false)}>
          <p>Choose an interface palette. Footage and exports keep their original colors.</p>
          <div className="palettes">
            {swatches.map(([n, ...values]) => (
              <button
                type="button"
                aria-pressed={active === n}
                title={n}
                key={n}
                onClick={() => {
                  apply(n)
                  A(n)
                  localStorage.openframePalette = n
                }}
              >
                <span>
                  {values.map((c) => (
                    <i key={c} style={{ background: '#' + c }} />
                  ))}
                </span>
                <b>{n}</b>
                {active === n && <Check />}
              </button>
            ))}
          </div>
          <div className="row spread">
            <button
              type="button"
              onClick={() => {
                document.documentElement.dataset.pause = localStorage.pause = String(!paused)
                P(!paused)
              }}
            >
              {paused ? <Play /> : <Pause />}
              {paused ? 'Resume motion' : 'Pause motion'}
            </button>
            <button type="button" className="primary" onClick={() => O(false)}>
              Done
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
