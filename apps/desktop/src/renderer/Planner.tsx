import { useState } from 'react'
import { ArrowRight, ChevronDown, Check, KeyRound, Info } from 'lucide-react'
import {
  planners,
  textModels,
  checklist,
  needs,
  type Advice,
  type Planner,
} from '../../../../packages/core/director.js'
import { Mark, KeyEditor } from './Connections.js'
import { type Init, type Provider, Dialog } from './shared.js'
import type { Brief } from '../../../../packages/core/brief.js'
import './planner.css'

export type Mode = Planner | 'Offline'
export function PlannerSetup({
  init,
  refresh,
  mode,
  choose,
}: {
  init: Init
  refresh: () => Promise<void>
  mode?: Mode
  choose: (m: Mode) => void
}) {
  const [selected, pick] = useState<Planner>(
    mode && mode !== 'Offline' ? mode : planners.find((x) => init.configured.includes(x)) || 'OpenAI',
  )
  const saved = init.configured.includes(selected)
  const text = textModels[selected]
  return (
    <div className="plannerSetup">
      <h1>Choose your AI guide</h1>
      <p>
        Connect one account to turn an idea into questions, a shot list and a setup checklist. You’ll approve
        costs before anything is sent.
      </p>
      <div className="planningCard">
        <div className="plannerTabs">
          {planners.map((p) => (
            <button type="button" key={p} aria-pressed={selected === p} onClick={() => pick(p)}>
              <Mark name={p} />
              {p}
              {init.configured.includes(p) && <Check />}
            </button>
          ))}
        </div>
        <p>
          {selected === 'OpenAI'
            ? 'Get an OpenAI API key. ChatGPT subscriptions have separate billing.'
            : 'Get a Gemini API key in Google AI Studio. A Google Cloud login alone won’t work.'}{' '}
          Copy the key, paste it below and save.
        </p>
        <KeyEditor key={selected} provider={selected} init={init} refresh={refresh} />
        <div className="composerTools">
          <button type="button" onClick={() => choose('Offline')}>
            Work offline
          </button>
          <div className="flexSpace" />
          <button type="button" disabled={!saved} className="goGuide" onClick={() => choose(selected)}>
            Continue with {selected} <ArrowRight />
          </button>
        </div>
        <small>
          {text.name} plans with text. Custom footage can require a separate video account. Offline uses
          templates and local tools.
        </small>
      </div>
    </div>
  )
}

export function Requirements({
  init,
  refresh,
  brief,
  advice,
  ready,
  update,
  compact = false,
}: {
  init: Init
  refresh: () => Promise<void>
  brief: Brief
  advice: Advice
  ready: boolean
  update?: (values: Advice['extras']) => void
  compact?: boolean
}) {
  const [show, expand] = useState(false),
    [account, key] = useState<Provider>()
  const rows = checklist(brief, advice.extras, ready)
  const required = rows.find((r) => !r.later && r.provider)?.provider
  const suggested = required
    ? init.configured.includes(required)
      ? required + ' key saved'
      : required + ' key needed'
    : 'No visual key needed'
  const limitation = rows.some(
    (x) => x.task === 'Separate step needed' || x.task === 'Check unsupported requests',
  )
  const summary = !ready ? 'Install video tools' : limitation ? 'Review limitations' : suggested
  const content = (
    <div className="needList">
      <p>
        Planning with {advice.planner} · {textModels[advice.planner].name}. Saved keys don’t guarantee model
        access or credits.
      </p>
      {rows.map(({ task, detail, provider, later }) => (
        <div className="needRow" key={task}>
          {provider ? <Mark name={provider} /> : <Info />}
          <div>
            <b>{task}</b>
            {later && <small>Finish in Studio</small>}
            <p>{detail}</p>
          </div>
          {provider &&
            (provider === 'OmniVoice' ? (
              <small>{init.configured.includes(provider) ? 'Installed' : 'Install separately'}</small>
            ) : (
              <button type="button" className="outline" onClick={() => key(provider)}>
                {init.configured.includes(provider) ? provider + ' · Key saved' : 'Set up ' + provider}
              </button>
            ))}
        </div>
      ))}
      {update && (
        <details>
          <summary>
            Adjust the suggested tasks <ChevronDown />
          </summary>
          <div className="taskOptions">
            {needs
              .filter((x) => x !== 'unsupported')
              .map((x) => (
                <label key={x}>
                  <input
                    type="checkbox"
                    checked={advice.extras.includes(x)}
                    onChange={(e) =>
                      update(e.target.checked ? [...advice.extras, x] : advice.extras.filter((n) => n !== x))
                    }
                  />
                  {x}
                </label>
              ))}
          </div>
        </details>
      )}
      <small>
        AI planning history · ${init.planEstimate.toFixed(5)} estimated across all projects
        {init.planUnknown ? ' · ' + init.planUnknown + ' calls with unknown cost' : ''}. Media estimates are
        separate.
      </small>
    </div>
  )
  return (
    <>
      {compact ? (
        <>
          <button type="button" className="needSummary" onClick={() => expand(true)}>
            <KeyRound />
            What you’ll need · {summary}
            <ChevronDown />
          </button>
          {show && (
            <Dialog title="What you’ll need" close={() => expand(false)}>
              {content}
            </Dialog>
          )}
        </>
      ) : (
        <details className="requirements" open={show} onToggle={(e) => expand(e.currentTarget.open)}>
          <summary>
            <KeyRound />
            What you’ll need · {summary}
            <ChevronDown />
          </summary>
          {content}
        </details>
      )}
      {account && (
        <Dialog title={'Set up ' + account} close={() => key(undefined)}>
          <KeyEditor provider={account} init={init} refresh={refresh} />
          <button type="button" onClick={() => key(undefined)}>
            Back to my plan
          </button>
        </Dialog>
      )}
    </>
  )
}
