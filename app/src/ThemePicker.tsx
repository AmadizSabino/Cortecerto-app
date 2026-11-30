import { THEMES, themeFamily, themeStyle } from './lib/themes'

/** A grid of theme swatches. Shows the salon type's themes first, then the rest on demand. */
export default function ThemePicker({ value, type, onChange, showAll }: {
  value: string; type: string; onChange: (id: string) => void; showAll?: boolean
}) {
  const list = showAll ? THEMES : THEMES.filter(t => t.type === themeFamily(type))
  return (
    <div className="themes" role="group" aria-label="Estilo da página">
      {list.map(t => (
        <button type="button" key={t.id} style={themeStyle(t)} className={t.id === value ? 'theme-swatch on' : 'theme-swatch'} aria-pressed={t.id === value} aria-label={t.name} onClick={() => onChange(t.id)}>
          <span className="sw-name">{t.name}{t.id === value && ' ✓'}</span>
          {/* A sample of the page's booking button in this style, not an action. */}
          <span className="sw-btn" aria-hidden="true">Marcar</span>
        </button>
      ))}
    </div>
  )
}
