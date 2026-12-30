import { Outlet } from "react-router-dom"

import Sidebar from "./Sidebar"
import Header from "./Header"
import ChatWidget from "../ChatWidget"

function DashboardLayout() {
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

            <ChatWidget />

        </div>
    )
}

export default DashboardLayout