import type { ReactElement } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

import { ShieldAlert } from 'lucide-react'

import { useAuth } from './auth/AuthContext'
import EmptyState from './components/ui/EmptyState'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
import DashboardLayout from './components/layout/DashboardLayout'
import Dashboard from './pages/Dashboard/Dashboard'
import Companies from './pages/Companies/Companies'
import User from './pages/Users/User'
import Roles from './pages/Roles/Roles'
import Permissions from './pages/Permissions/Permissions'
import Leads from './pages/Leads/Leads'
import Forms from './pages/Forms/Forms'
import Leaves from './pages/Leaves/Leaves'
import LeadAssignments from './pages/LeadAssignments/LeadAssignments'
import Deals from './pages/Deals/Deals'
import Invoices from './pages/Invoices/Invoices'
import Attendance from './pages/Attendance/Attendance'
import SalaryComponents from './pages/SalaryComponents/SalaryComponents'
import SalaryStructures from './pages/SalaryStructures/SalaryStructures'
import SalaryStructureDetail from './pages/SalaryStructures/SalaryStructureDetail'
import EmployeeSalaries from './pages/EmployeeSalaries/EmployeeSalaries'
import Payroll from './pages/Payroll/Payroll'
import PayrollDetail from './pages/Payroll/PayrollDetail'
import Reports from './pages/Reports/Reports'

function RequirePermission({
  permission,
  children,
}: {
  permission: string
  children: ReactElement
}) {
  const { hasPermission } = useAuth()

  if (hasPermission(permission)) {
    return children
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <EmptyState
        icon={ShieldAlert}
        title="You don't have access to this page"
        hint="Ask an administrator if you need this permission."
      />
    </div>
  )
}

// "/" and unknown URLs: the dashboard when signed in, otherwise the login page.
function HomeRedirect() {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return null
  }

  return (
    <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />
  )
}

function App() {
  return (
    <BrowserRouter>

      <Routes>

        <Route
          path="/login"
          element={<Login />}
        />

        <Route element={<ProtectedRoute />}>

          <Route element={<DashboardLayout />}>

            <Route
              path="/dashboard"
              element={<Dashboard />}
            />

            <Route
              path="/companies"
              element={
                <RequirePermission permission="companies.view">
                  <Companies />
                </RequirePermission>
              }
            />

            <Route
              path="/leads"
              element={
                <RequirePermission permission="leads.view">
                  <Leads />
                </RequirePermission>
              }
            />

            <Route path="/leaves" element={<Leaves />} />

            <Route
              path="/forms"
              element={
                <RequirePermission permission="forms.view">
                  <Forms />
                </RequirePermission>
              }
            />

            <Route
              path="/lead-assignment"
              element={
                <RequirePermission permission="lead_assignments.view">
                  <LeadAssignments />
                </RequirePermission>
              }
            />

            <Route
              path="/deals"
              element={
                <RequirePermission permission="deals.view">
                  <Deals />
                </RequirePermission>
              }
            />

            <Route
              path="/invoices"
              element={
                <RequirePermission permission="invoices.view">
                  <Invoices />
                </RequirePermission>
              }
            />

            <Route
              path="/attendance"
              element={
                <RequirePermission permission="attendance.manage">
                  <Attendance />
                </RequirePermission>
              }
            />

            <Route
              path="/payroll"
              element={
                <RequirePermission permission="payroll.view">
                  <Payroll />
                </RequirePermission>
              }
            />

            <Route
              path="/payroll/:payrollId"
              element={
                <RequirePermission permission="payroll.view">
                  <PayrollDetail />
                </RequirePermission>
              }
            />

            <Route
              path="/salary-components"
              element={
                <RequirePermission permission="salary_components.view">
                  <SalaryComponents />
                </RequirePermission>
              }
            />

            <Route
              path="/salary-structures"
              element={
                <RequirePermission permission="salary_structures.view">
                  <SalaryStructures />
                </RequirePermission>
              }
            />

            <Route
              path="/salary-structures/:structureId"
              element={
                <RequirePermission permission="salary_structures.view">
                  <SalaryStructureDetail />
                </RequirePermission>
              }
            />

            <Route
              path="/employee-salaries"
              element={
                <RequirePermission permission="employee_salaries.view">
                  <EmployeeSalaries />
                </RequirePermission>
              }
            />

            <Route
              path="/users"
              element={
                <RequirePermission permission="users.view">
                  <User />
                </RequirePermission>
              }
            />

            <Route
              path="/permissions"
              element={
                <RequirePermission permission="permissions.view">
                  <Permissions />
                </RequirePermission>
              }
            />

            <Route
              path="/roles"
              element={
                <RequirePermission permission="roles.view">
                  <Roles />
                </RequirePermission>
              }
            />

            <Route
              path="/reports"
              element={
                <RequirePermission permission="reports.view">
                  <Reports />
                </RequirePermission>
              }
            />

          </Route>

        </Route>

        <Route
          path="*"
          element={<HomeRedirect />}
        />

      </Routes>

    </BrowserRouter>
  )
}

export default App
