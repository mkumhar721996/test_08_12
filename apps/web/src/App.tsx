import { useEffect, useState } from 'react'
import DefectDetail from './defects/DefectDetail'
import DefectForm from './defects/DefectForm'
import { defectKey } from './defects/format'
import { IconSprite } from './defects/Icon'
import { navigate } from './navigate'

function usePathname(): string {
  const [pathname, setPathname] = useState(window.location.pathname)
  useEffect(() => {
    const update = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  }, [])
  return pathname
}

export default function App() {
  const pathname = usePathname()
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(timer)
  }, [toast])

  let screen
  const detail = /^\/defects\/([^/]+)$/.exec(pathname)
  if (pathname === '/defects/new') {
    screen = (
      <DefectForm
        onCreated={(defect) => {
          setToast(`Defect ${defectKey(defect.number)} created`)
          navigate(`/defects/${defect.id}`)
        }}
      />
    )
  } else if (detail) {
    screen = <DefectDetail id={decodeURIComponent(detail[1])} />
  } else {
    screen = (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <h1 className="text-3xl font-bold text-slate-900">Web App</h1>
      </main>
    )
  }

  return (
    <>
      <IconSprite />
      {screen}
      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
        </div>
      )}
    </>
  )
}
