from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.permissions.model import Permission
from app.seeders.base import BaseSeeder

class PermissionSeeder(BaseSeeder):
    """Seeder for default permissions."""

    DEFAULT_PERMISSIONS = [
        #Users
        {
            "name": "users.view",
            "description": "View users"
        },
        {
            "name": "users.create",
            "description": "Create users"
        },
        {
            "name": "users.update",
            "description": "Update users"
        },
        {
            "name": "users.delete",
            "description": "Delete users"
        },

        #Roles
        {
            "name": "roles.view",
            "description": "View Roles"
        },
        {
            "name": "roles.create",
            "description": "Create roles"
        },
        {
            "name": "roles.update",
            "description": "Update roles"
        },
        {
            "name": "roles.delete",
            "description": "Delete roles"
        },

        #Permissions
        {
            "name": "permissions.view",
            "description": "View permissions"
        },
        {
            "name": "permissions.assign",
            "description": "Assign permissions"
        },
        {
            "name": "permissions.create",
            "description": "Create permissions"
        },
        {
            "name": "permissions.update",
            "description": "Update permissions"
        },
        {
            "name": "permissions.delete",
            "description": "Delete permissions"
        },

        #Payroll
        {
            "name": "payroll.view",
            "description": "View payrolls"
        },
        {
            "name": "payroll.process",
            "description": "Process payroll"
        },
        {
            "name": "payroll.update",
            "description": "Update payroll"
        },
        {
            "name": "payroll.pay",
            "description": "Mark payroll as paid"
        },
        {
            "name": "payroll.delete",
            "description": "Delete payroll"
        },

        #Salary Components
        {
            "name": "salary_components.view",
            "description": "View salary components"
        },
        {
            "name": "salary_components.create",
            "description": "Create salary components"
        },
        {
            "name": "salary_components.update",
            "description": "Update salary components"
        },
        {
            "name": "salary_components.delete",
            "description": "Delete salary components"
        },

        #Salary Structures
        {
            "name": "salary_structures.view",
            "description": "View salary structures"
        },
        {
            "name": "salary_structures.create",
            "description": "Create salary structures"
        },
        {
            "name": "salary_structures.update",
            "description": "Update salary structures"
        },
        {
            "name": "salary_structures.delete",
            "description": "Delete salary structures"
        },

        #Employee Salaries
        {
            "name": "employee_salaries.view",
            "description": "View employee salaries"
        },
        {
            "name": "employee_salaries.create",
            "description": "Create employee salaries"
        },
        {
            "name": "employee_salaries.update",
            "description": "Update employee salaries"
        },
        {
            "name": "employee_salaries.delete",
            "description": "Delete employee salaries"
        },

        #Reports
        {
            "name": "reports.view",
            "description": "Open the Reports & Analytics module"
        },
        {
            "name": "reports.sales",
            "description": "View company-wide sales/lead/deal reports"
        },
        {
            "name": "reports.revenue",
            "description": "View revenue and invoice financial reports"
        },
        {
            "name": "reports.attendance",
            "description": "View company-wide attendance reports"
        },
        {
            "name": "reports.payroll",
            "description": "View payroll reports"
        },
        {
            "name": "reports.performance",
            "description": "View cross-employee performance reports"
        },
        {
            "name": "reports.export",
            "description": "Export report data as CSV"
        },

        #Companies
        {
            "name": "companies.view",
            "description": "View companies"
        },
        {
            "name": "companies.view_all",
            "description": "See every company's leads, deals and users (skips the role's company access)"
        },
        {
            "name": "companies.create",
            "description": "Create companies"
        },
        {
            "name": "companies.update",
            "description": "Update companies"
        },
        {
            "name": "companies.delete",
            "description": "Delete companies"
        },

        #Leads
        {
            "name": "leads.view",
            "description": "View leads"
        },
        {
            "name": "leads.delete",
            "description": "Delete leads"
        },

        #Deals
        {
            "name": "deals.view",
            "description": "View deals"
        },
        {
            "name": "deals.create",
            "description": "Create deals"
        },
        {
            "name": "deals.update",
            "description": "Update deals"
        },
        {
            "name": "deals.delete",
            "description": "Delete deals"
        },
        {
            "name": "deals.assign",
            "description": "Assign deals to users"
        },
        {
            "name": "deals.change_status",
            "description": "Change deal status"
        },

        #Leaves
        {
            "name": "leaves.view",
            "description": "See everyone's leave requests"
        },
        {
            "name": "leaves.approve",
            "description": "Approve or reject leave requests"
        },

        #Forms
        {
            "name": "forms.view",
            "description": "View lead capture forms"
        },
        {
            "name": "forms.manage",
            "description": "Create, change and delete lead capture forms"
        },

        #Lead assignment
        {
            "name": "lead_assignments.view",
            "description": "View who new website leads are assigned to"
        },
        {
            "name": "lead_assignments.manage",
            "description": "Set who new website leads are assigned to and when"
        },

        #Invoices
        {
            "name": "invoices.view",
            "description": "View invoices"
        },
        {
            "name": "invoices.create",
            "description": "Create invoices"
        },
        {
            "name": "invoices.update",
            "description": "Update draft invoices"
        },
        {
            "name": "invoices.delete",
            "description": "Delete draft invoices"
        },
        {
            "name": "invoices.issue",
            "description": "Issue invoices"
        },
        {
            "name": "invoices.cancel",
            "description": "Cancel invoices"
        },
        {
            "name": "invoices.payments",
            "description": "Record invoice payments"
        },

        #Teams
        {
            "name": "teams.view",
            "description": "View teams"
        },
        {
            "name": "teams.create",
            "description": "Create teams"
        },
        {
            "name": "teams.update",
            "description": "Update teams"
        },
        {
            "name": "teams.delete",
            "description": "Delete teams"
        },
        {
            "name": "teams.manage_members",
            "description": "Add and remove team members"
        },

        #Attendance
        {
            "name": "attendance.view",
            "description": "View attendance of other users"
        },
        {
            "name": "attendance.manage",
            "description": "Manage company-wide attendance"
        }
    ]

    async def run(self,db: AsyncSession) -> None:
        for permission_data in self.DEFAULT_PERMISSIONS:

            result = await db.execute(
                select(Permission).where(Permission.name == permission_data["name"])
            )

            permission = result.scalar_one_or_none()

            if permission:
                continue

            db.add(Permission(**permission_data))

        await db.commit()