import {
    LayoutDashboard,
    Building2,
    Handshake,
    ReceiptText,
    CalendarCheck,
    WalletCards,
    Coins,
    Layers,
    Users,
    LogOut,
    User,
    UserPlus,
    ShieldCheck,
    KeyRound,
    ChevronDown,
    BarChart3,
    Zap,
    CalendarClock,
    ClipboardList,
    CalendarOff,
    type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { getAssetUrl } from '../../api/client'

interface NavChild {
    name: string
    path: string
    icon: LucideIcon
    permission?: string
}

interface NavItem {
    name: string
    icon: LucideIcon
    path?: string
    permission?: string
    children?: NavChild[]
}

interface NavSection {
    label?: string
    items: NavItem[]
}

const sections: NavSection[] = [
    {
        items: [
            {
                name: 'Dashboard',
                path: '/dashboard',
                icon: LayoutDashboard,
            },
        ],
    },
    {
        label: 'Sales',
        items: [
            {
                name: 'Companies',
                path: '/companies',
                icon: Building2,
                permission: 'companies.view',
            },
            {
                name: 'Leads',
                path: '/leads',
                icon: UserPlus,
                permission: 'leads.view',
            },
            {
                name: 'Deals',
                path: '/deals',
                icon: Handshake,
                permission: 'deals.view',
            },
            {
                name: 'Forms',
                path: '/forms',
                icon: ClipboardList,
                permission: 'forms.view',
            },
            {
                name: 'Lead Assignment',
                path: '/lead-assignment',
                icon: CalendarClock,
                permission: 'lead_assignments.view',
            },
            {
                name: 'Invoices',
                path: '/invoices',
                icon: ReceiptText,
                permission: 'invoices.view',
            },
            {
                name: 'Reports',
                path: '/reports',
                icon: BarChart3,
                permission: 'reports.view',
            },
        ],
    },
    {
        label: 'People',
        items: [
            {
                name: 'Attendance',
                path: '/attendance',
                icon: CalendarCheck,
                permission: 'attendance.manage',
            },
            {
                name: 'Leaves',
                path: '/leaves',
                icon: CalendarOff,
            },
            {
                name: 'Payroll',
                icon: WalletCards,
                children: [
                    {
                        name: 'Payroll Runs',
                        path: '/payroll',
                        icon: WalletCards,
                        permission: 'payroll.view',
                    },
                    {
                        name: 'Salary Components',
                        path: '/salary-components',
                        icon: Coins,
                        permission: 'salary_components.view',
                    },
                    {
                        name: 'Salary Structures',
                        path: '/salary-structures',
                        icon: Layers,
                        permission: 'salary_structures.view',
                    },
                    {
                        name: 'Employee Salaries',
                        path: '/employee-salaries',
                        icon: Users,
                        permission: 'employee_salaries.view',
                    },
                ],
            },
            {
                name: 'Users',
                path: '/users',
                icon: User,
                permission: 'users.view',
            },
        ],
    },
    {
        label: 'Administration',
        items: [
            {
                name: 'Access Control',
                icon: ShieldCheck,
                children: [
                    {
                        name: 'Roles',
                        path: '/roles',
                        icon: ShieldCheck,
                        permission: 'roles.view',
                    },
                    {
                        name: 'Permissions',
                        path: '/permissions',
                        icon: KeyRound,
                        permission: 'permissions.view',
                    },
                ],
            },
        ],
    },
]

const itemBase =
    'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[14.5px] font-medium transition-colors'
const itemIdle = 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
const itemActive = 'bg-red-50 text-red-700'

interface SidebarProps {
    /** Drawer state on small screens; ignored on desktop. */
    open?: boolean
    onClose?: () => void
}

function Sidebar({ open = false, onClose }: SidebarProps) {
    const { user, logout, hasPermission } = useAuth()
    const { pathname } = useLocation()
    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})

    const toggleGroup = (name: string, currentlyOpen: boolean) =>
        setOpenGroups((current) => ({
            ...current,
            [name]: !currentlyOpen,
        }))

    const isVisible = (permission?: string) =>
        !permission || hasPermission(permission)

    const visibleSections = sections
        .map((section) => ({
            ...section,
            items: section.items
                .map((item) => {
                    if (!item.children) {
                        return item
                    }

                    return {
                        ...item,
                        children: item.children.filter((child) =>
                            isVisible(child.permission),
                        ),
                    }
                })
                .filter((item) => {
                    if (item.children) {
                        return item.children.length > 0
                    }

                    return isVisible(item.permission)
                }),
        }))
        .filter((section) => section.items.length > 0)

    const fullName = `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim()

    // Picking a page closes the drawer on small screens.
    useEffect(() => {
        onClose?.()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pathname])

    return (
        <>
        {open && (
            <div
                className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
                onClick={onClose}
                aria-hidden="true"
            />
        )}

        <aside
            className={`app-sidebar fixed inset-y-0 left-0 z-50 flex h-screen w-64 max-w-[85vw] shrink-0 flex-col border-r border-slate-200 bg-white text-slate-600 transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:translate-x-0 ${
                open ? 'translate-x-0 shadow-2xl lg:shadow-none' : '-translate-x-full'
            }`}
        >

            <div className="flex h-16 items-center gap-3 px-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-red-500 to-red-600 text-white shadow-md shadow-red-500/25">
                    <Zap size={18} strokeWidth={2.4} />
                </div>

                <div className="leading-tight">
                    <p className="text-[16px] font-semibold tracking-tight text-slate-900">
                        Leads CRM
                    </p>

                    <p className="text-[12px] text-slate-400">
                        Sales workspace
                    </p>
                </div>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 pb-4 pt-2">
                {visibleSections.map((section, index) => (
                    <div key={section.label ?? index} className={index > 0 ? 'mt-6' : ''}>

                        {section.label && (
                            <p className="mb-2 px-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                                {section.label}
                            </p>
                        )}

                        <div className="space-y-0.5">
                            {section.items.map((item) => {
                                const Icon = item.icon

                                if (item.children) {
                                    const hasActiveChild = item.children.some((child) =>
                                        pathname.startsWith(child.path),
                                    )
                                    const isOpen = openGroups[item.name] ?? hasActiveChild

                                    return (
                                        <div key={item.name}>
                                            <button
                                                type="button"
                                                onClick={() => toggleGroup(item.name, isOpen)}
                                                aria-expanded={isOpen}
                                                className={`${itemBase} w-full text-left ${hasActiveChild ? 'text-slate-900' : itemIdle}`}
                                            >
                                                <Icon size={17} className={hasActiveChild ? 'text-red-600' : 'text-slate-400 group-hover:text-slate-600'} />

                                                <span className="flex-1">
                                                    {item.name}
                                                </span>

                                                <ChevronDown
                                                    size={15}
                                                    className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                                                />
                                            </button>

                                            {isOpen && (
                                                <div className="ml-[21px] mt-0.5 space-y-0.5 border-l border-slate-200 pl-3">
                                                    {item.children.map((child) => (
                                                        <NavLink
                                                            key={child.path}
                                                            to={child.path}
                                                            className={({ isActive }) =>
                                                                `${itemBase} py-1.5 ${isActive ? itemActive : itemIdle}`
                                                            }
                                                        >
                                                            <span>
                                                                {child.name}
                                                            </span>
                                                        </NavLink>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )
                                }

                                return (
                                    <NavLink
                                        key={item.path}
                                        to={item.path ?? '#'}
                                        className={({ isActive }) =>
                                            `${itemBase} ${isActive ? itemActive : itemIdle}`
                                        }
                                    >
                                        {({ isActive }) => (
                                            <>
                                                {isActive && (
                                                    <span className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-red-500" />
                                                )}

                                                <Icon size={17} className={isActive ? 'text-red-600' : 'text-slate-400 group-hover:text-slate-600'} />

                                                <span>
                                                    {item.name}
                                                </span>
                                            </>
                                        )}
                                    </NavLink>
                                )
                            })}
                        </div>
                    </div>
                ))}
            </nav>

            <div className="border-t border-slate-200 p-3">
                <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-2.5 ring-1 ring-slate-200/70">

                    {user?.profile_image ? (
                        <img
                            src={getAssetUrl(user.profile_image)}
                            alt={fullName}
                            className="h-9 w-9 rounded-lg object-cover"
                        />
                    ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-red-500 to-red-600 text-xs font-semibold text-white">
                            {user?.first_name?.charAt(0)}
                            {user?.last_name?.charAt(0)}
                        </div>
                    )}

                    <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium text-slate-900">
                            {fullName || 'Account'}
                        </p>

                        <p className="truncate text-[12px] text-slate-500">
                            {user?.email}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={logout}
                        title="Log out"
                        aria-label="Log out"
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900"
                    >
                        <LogOut size={16} />
                    </button>
                </div>
            </div>

        </aside>
        </>
    )
}

export default Sidebar
