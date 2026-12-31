import { memo } from 'react'

export const KEY = /Mac/.test(navigator.userAgent) ? '⌘' : 'Ctrl'
const Keys = ({ keys, onClick }: { keys: string[]; onClick: () => void }) => <button onClick={onClick}>{keys.map(k => <kbd key={k}>{k}</kbd>)}</button>

// how everything works: small text, pressed into the inside of the cover
export const Controls = memo(function Controls({ onSearch, onFilter }: { onSearch: () => void; onFilter: () => void }) {
  return (
    <div className="controls">
      <div className="patch">
        <dl>
          <dt>Open card</dt><dd>Click</dd>
          <dt>Flip</dt><dd>Click again</dd>
          <dt>Zoom</dt><dd>Scroll</dd>
          <dt>Turn page</dt><dd>Click a side or scroll</dd>
          <dt>Search</dt><dd><Keys keys={[KEY, 'F']} onClick={onSearch} /></dd>
          <dt>Filter</dt><dd><Keys keys={[KEY, 'Shift', 'F']} onClick={onFilter} /></dd>
          <dt>Close</dt><dd>Click logo</dd>
        </dl>
      </div>
    </div>
  )
})
