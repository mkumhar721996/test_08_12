import { Navigate, Route, Routes } from 'react-router-dom'
import EmployeeFormPage from './employees/EmployeeFormPage'
import EmployeeListPage from './employees/EmployeeListPage'
import EmployeeRecordPage from './employees/EmployeeRecordPage'

export default function App() {
  return (
    <main className="app-content">
      <Routes>
        <Route path="/" element={<Navigate to="/employees" replace />} />
        <Route path="/employees" element={<EmployeeListPage />} />
        <Route path="/employees/new" element={<EmployeeFormPage />} />
        <Route path="/employees/:id" element={<EmployeeRecordPage />} />
        <Route path="/employees/:id/edit" element={<EmployeeFormPage />} />
        <Route path="/me" element={<EmployeeRecordPage />} />
      </Routes>
    </main>
  )
}
