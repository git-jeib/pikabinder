import { memo } from 'react'

export const KEY = /Mac/.test(navigator.userAgent) ? '⌘' : 'Ctrl'
const Keys = ({ keys, onClick }: { keys: string[]; onClick: () => void }) => <button onClick={onClick}>{keys.map(k => <kbd key={k}>{k}</kbd>)}</button>

// how everything works: small text, pressed into the inside of the cover
export const Controls = memo(function Controls({ onSearch, onFilter }: { onSearch: () => void; onFilter: () => void }) {
  return (
    <div className="controls">
      <div className="patch">
        <dl>
          <dt>Take out a card</dt><dd>Click it</dd>
          <dt>Flip the card</dt><dd>Click it again</dd>
          <dt>Zoom the card</dt><dd>Scroll</dd>
          <dt>Next page</dt><dd>Click the right side or scroll down</dd>
          <dt>Go back</dt><dd>Click the left side or scroll up</dd>
          <dt>Search</dt><dd><Keys keys={[KEY, 'F']} onClick={onSearch} /></dd>
          <dt>Filter</dt><dd><Keys keys={[KEY, 'Shift', 'F']} onClick={onFilter} /></dd>
          <dt>Close</dt><dd>Click the logo</dd>
        </dl>
      </div>
    </div>
  )
})
