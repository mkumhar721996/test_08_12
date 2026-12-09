import { DepartmentsPage } from './departments/DepartmentsPage'
import { setAccessTokenProvider } from './departments/api'

// Okta sign-in is not part of this story. For local development only, the token comes from
// VITE_ACCESS_TOKEN; production builds never read it, so it can't ship in the public bundle.
setAccessTokenProvider(async () => (import.meta.env.DEV ? (import.meta.env.VITE_ACCESS_TOKEN ?? '') : ''))

export default function App() {
  return <DepartmentsPage />
}
