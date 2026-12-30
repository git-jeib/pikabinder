import { useState } from 'react'
import { Dialog } from 'radix-ui'
import { connect } from './saved'

const SAY = {
  ask: ['Connect this device?', 'Then you can add cards from here. The link works once, so open it in the browser you always use.'],
  ok: ['Connected!', 'You can now add cards from this device.'],
  used: ['This link doesn’t work anymore', 'It was used already, or it’s too old.'],
  blocked: ['This browser can’t remember you', 'Open the link in a normal window, not a private one.'],
  offline: ['Couldn’t connect', 'Check your internet and try again.'],
}
// opens with the secret link. The tap keeps a chat app that peeks at the link from using it up
export function Connect({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<keyof typeof SAY>('ask'), [busy, setBusy] = useState(false), [open, setOpen] = useState(true)
  const again = step === 'ask' || step === 'offline'
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content className="connect" onPointerDownOutside={e => { if (again) e.preventDefault() }}>
          <Dialog.Title>{SAY[step][0]}</Dialog.Title>
          <Dialog.Description aria-live="polite">{SAY[step][1]}</Dialog.Description>
          <button className="yes" disabled={busy} onClick={async () => { if (!again) return setOpen(false); setBusy(true); const r = await connect(); setBusy(false); setStep(r); if (r === 'ok') onDone() }}>{busy ? 'Connecting…' : step === 'ask' ? 'Connect' : step === 'offline' ? 'Try again' : 'Ok'}</button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
