import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { loadMySalon } from './lib/mySalon'
import { themeById, themeStyle } from './lib/themes'
import Icon from './components/Icon'
import { TABS, UNDER_MORE } from './panelTabs'
import { can, type Role } from './lib/access'
import { pauseState, type BillingFields } from './lib/billing'
import { LockedStrip } from './BillingNotice'

const OPEN_WHEN_PAUSED = ['/assinatura', '/definicoes']

export default function TabBar() {
  const { pathname } = useLocation()
  // Same colours as the salon's panel.
  const [theme, setTheme] = useState<string>()
  const [role, setRole] = useState<Role>('dono')
  const [billing, setBilling] = useState<BillingFields | null>()
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) loadMySalon(data.session.user.id).then(m => { setTheme(m.salon?.theme); setRole(m.role); setBilling(m.salon as BillingFields | null) }) })
  }, [])
  // Paused (60 days after the trial without paying): only the subscription page and the data export open.
  const navigate = useNavigate()
  const paused = !!billing && pauseState(billing).paused
  useEffect(() => { if (paused && !OPEN_WHEN_PAUSED.includes(pathname)) navigate('/assinatura', { replace: true }) }, [paused, pathname, navigate])
  if (paused) return (
    <nav className="tabbar no-print" aria-label="Painel" style={theme ? themeStyle(themeById(theme)) : undefined}>
      <LockedStrip salon={billing} />
      <NavLink to="/assinatura" end className={({ isActive }) => isActive ? 'active' : ''}><Icon name="card" size={22} />Assinatura</NavLink>
      <NavLink to="/definicoes" end className={({ isActive }) => isActive ? 'active' : ''}><Icon name="download" size={22} />Exportar dados</NavLink>
    </nav>
  )
  return (
    <nav className="tabbar no-print" aria-label="Painel" style={theme ? themeStyle(themeById(theme)) : undefined}>
      <LockedStrip salon={billing} />
      {TABS.filter(t => t.to !== '/clientes' || can(role, 'clientes')).map(t => (
        <NavLink key={t.to} to={t.to} end className={({ isActive }) => isActive || (t.to === '/mais' && UNDER_MORE.includes(pathname)) ? 'active' : ''}>
          <Icon name={t.icon} size={22} />{t.label}
        </NavLink>
      ))}
    </nav>
  )
}
