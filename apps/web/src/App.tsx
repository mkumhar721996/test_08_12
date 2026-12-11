import DefectDetailPage from './defects/DefectDetailPage'

const DEFECT_ROUTE = /^\/defects\/([^/]+)$/

export default function App() {
  const match = DEFECT_ROUTE.exec(window.location.pathname)
  if (match) {
    return (
      <main className="app-content">
        <DefectDetailPage id={decodeURIComponent(match[1])} />
      </main>
    )
  }
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50">
      <h1 className="text-3xl font-bold text-slate-900">Web App</h1>
    </main>
  )
}
