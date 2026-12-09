import { DepartmentsPage } from './departments/DepartmentsPage'
import { setAccessTokenProvider } from './departments/api'

// Okta sign-in is not part of this story; the token is supplied from the environment until it lands.
setAccessTokenProvider(async () => import.meta.env.VITE_ACCESS_TOKEN ?? '')

export default function App() {
  return <DepartmentsPage />
}
