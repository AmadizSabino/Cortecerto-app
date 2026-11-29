import Icon from './Icon'
import { levelLabel } from '../lib/access'
import { chooseSalon, lastSalonId, salonPicked, salonWindowLink, type SalonChoice } from '../lib/mySalon'

/**
 * Right after signing in, for someone with two or more salons: which one to open. One login for
 * all of them; another salon can be opened in a new window at the same time, and the choice can
 * be changed later in Mais > Os seus salões.
 */
export default function SalonPicker({ all }: { all: SalonChoice[] }) {
  const last = lastSalonId()
  const open = (id: string) => { chooseSalon(id); salonPicked(); location.assign('/painel') }
  return (
    <main className="page salon-picker">
      <h1>Em que salão vai trabalhar?</h1>
      <p className="muted">Tem acesso a {all.length} salões com esta conta. Pode mudar quando quiser.</p>
      <div className="card menu">
        {all.map(x => (
          <div key={x.id} className="menu-row picker-row">
            <button onClick={() => open(x.id)}>
              <Icon name="home" size={22} />
              <span>{x.name}<small>Acesso {levelLabel(x.role)}{x.id === last ? ' · o último que abriu' : ''}</small></span>
              <span className="chev"><Icon name="chevronRight" size={18} /></span>
            </button>
            <a className="small" href={salonWindowLink(x.id)} target="_blank" rel="noreferrer" onClick={() => salonPicked()}>Abrir noutra janela</a>
          </div>
        ))}
      </div>
      <p className="muted small">Para trabalhar em dois salões ao mesmo tempo, abra cada um na sua janela ou separador do navegador. Cada janela fica no seu salão.</p>
    </main>
  )
}
