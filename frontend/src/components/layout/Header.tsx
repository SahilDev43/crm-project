import { Bell, CalendarDays, ChevronRight, Menu } from "lucide-react"
import { useLocation } from "react-router-dom"
import { useAuth } from "../../auth/AuthContext"
import { getAssetUrl } from "../../api/client"

// Where each page sits in the navigation: [section, page].
const pageTrail: Record<string, [string, string]> = {
    dashboard: ["Workspace", "Dashboard"],
    companies: ["Sales", "Companies"],
    leads: ["Sales", "Leads"],
    deals: ["Sales", "Deals"],
    forms: ["Sales", "Forms"],
    leaves: ["People", "Leaves"],
    "lead-assignment": ["Sales", "Lead Assignment"],
    invoices: ["Sales", "Invoices"],
    reports: ["Sales", "Reports"],
    attendance: ["People", "Attendance"],
    payroll: ["People", "Payroll Runs"],
    "salary-components": ["People", "Salary Components"],
    "salary-structures": ["People", "Salary Structures"],
    "employee-salaries": ["People", "Employee Salaries"],
    users: ["People", "Users"],
    roles: ["Administration", "Roles & Permissions"],
    permissions: ["Administration", "Permissions"],
}

function Header({ onMenu }: { onMenu?: () => void }) {
    const { user } = useAuth()
    const { pathname } = useLocation()

    const fullName = `${user?.first_name ?? ''} ${user?.last_name ?? ''
        }`.trim()

    const [section, page] = pageTrail[pathname.split("/")[1]] ?? ["Workspace", "Leads CRM"]

    const today = new Date().toLocaleDateString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
    })

    return (
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/80 px-4 backdrop-blur-md sm:px-6 lg:px-8">

            <button
                type="button"
                onClick={onMenu}
                aria-label="Open menu"
                className="-ml-1 rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
                <Menu size={20} />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                <span className="hidden text-slate-400 sm:inline">
                    {section}
                </span>

                <ChevronRight size={14} className="hidden text-slate-300 sm:inline" />

                <span className="truncate font-semibold text-slate-900">
                    {page}
                </span>
            </nav>

            <div className="flex items-center gap-3">

                <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 md:flex">
                    <CalendarDays size={14} className="text-slate-400" />
                    {today}
                </div>

                <button
                    type="button"
                    aria-label="Notifications"
                    className="relative rounded-full border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                >
                    <Bell size={17} />

                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
                </button>

                {user?.profile_image ? (
                    <img
                        src={getAssetUrl(user.profile_image)}
                        alt={fullName}
                        title={fullName}
                        className="h-9 w-9 rounded-full object-cover ring-2 ring-white"
                    />
                ) : (
                    <div
                        title={fullName}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-red-500 to-red-600 text-xs font-semibold text-white shadow-sm"
                    >
                        {user?.first_name?.charAt(0)}
                        {user?.last_name?.charAt(0)}
                    </div>
                )}

            </div>

        </header>
    )

}

export default Header
