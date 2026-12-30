import { Outlet } from "react-router-dom"

import Sidebar from "./Sidebar"
import Header from "./Header"
import ChatWidget from "../ChatWidget"
import { useAuth } from "../../auth/AuthContext"

function DashboardLayout() {
    const { hasPermission } = useAuth()

    // The assistant answers from every company's data, so it is offered
    // only to users who are allowed to see all companies.
    const showAssistant = hasPermission("companies.view_all")

    return (
        <div className="app-shell flex h-screen overflow-hidden">

            <Sidebar />

            <div className="flex min-w-0 flex-1 flex-col">

                <Header />

                <main className="min-h-0 flex-1 overflow-y-auto px-8 py-7">
                    <div className="app-page mx-auto w-full max-w-[1400px]">
                        <Outlet />
                    </div>
                </main>

            </div>

            {showAssistant && <ChatWidget />}

        </div>
    )
}

export default DashboardLayout