from fastapi import status


class AppException(Exception):
    """Base application exception. Subclasses set status_code/detail."""

    status_code: int = status.HTTP_400_BAD_REQUEST
    detail: str = "Application error"

    def __init__(self, detail: str | None = None):
        if detail is not None:
            self.detail = detail
        super().__init__(self.detail)


class UserAlreadyExistsError(AppException):
    """Raised when creating a user with an existing email."""

    status_code = status.HTTP_409_CONFLICT
    detail = "Email already exists"


class UserNotFoundError(AppException):
    """Raised when a user cannot be found."""

    status_code = status.HTTP_404_NOT_FOUND
    detail = "User not found"

class InvalidCredentialsError(AppException):
    """Raised when a Invalid Credintials."""

    status_code = status.HTTP_401_UNAUTHORIZED
    detail = "Invalid email or password"

class InvalidTokenError(AppException):
    """ Raised when a invalid authentication token found. """

    status_code = status.HTTP_401_UNAUTHORIZED
    detail="Invalid authentication token"

class UserNotAuthenticatedError(AppException):
    status_code=status.HTTP_401_UNAUTHORIZED
    detail="Authentication required"

class PermissionDeniedError(AppException):
    """Raised when a user doesn't have the required permission."""

    status_code = status.HTTP_403_FORBIDDEN
    detail = "You don't have permission to perform this action"

class RoleAlreadyExistsError(AppException):
    """Raised when creating a role with an existing name."""

    status_code = status.HTTP_409_CONFLICT
    detail = "Role already exists"

class RoleNotFoundError(AppException):
    """Raised when a role cannot be found."""

    status_code = status.HTTP_404_NOT_FOUND
    detail = "Role not found"

class PermissionNotFoundError(AppException):
    """Raised when a permission cannot be found."""

    status_code = status.HTTP_404_NOT_FOUND
    detail = "Permission not found"


class RolePermissionAlreadyExistsError(AppException):
    """Raised when permission is already assigned to the role."""

    status_code = status.HTTP_409_CONFLICT
    detail = "Permission already assigned to this role"


class RolePermissionNotFoundError(AppException):
    """Raised when permission is not assigned to the role."""

    status_code = status.HTTP_404_NOT_FOUND
    detail = "Permission is not assigned to this role"

class PermissionAlreadyExistsError(AppException):
    """Raised when permission is already assigned to the role."""
    status_code = status.HTTP_409_CONFLICT
    detail = "Permission already exists"

class PermissionNotFoundError(AppException):
    """Raised when permission is Not Found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Permission not found"

class CompanyNotFoundError(AppException):
    """Raised when company is Not Found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Company not found"


class CompanyAlreadyExistsError(AppException):
    """Raised when compant already exists."""
    status_code = status.HTTP_409_CONFLICT
    detail = "Company already exists"

class CompanyInactiveError(AppException):
    """Raised when company is inactive."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Company is inactive"

class InvalidFileTypeError(AppException):
    """Raised when invalid file type."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Invalid file type"


class FileTooLargeError(AppException):
    """Raised when file is larger than 2mb."""
    status_code = status.HTTP_413_CONTENT_TOO_LARGE
    detail = "File size exceeds the maximum allowed size"

class LeadNotFoundError(AppException):
    """Raised when Lead is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Lead not found"


class LeadAlreadyExistsError(AppException):
    """Raised when Lead already exists."""
    status_code = status.HTTP_409_CONFLICT
    detail = "Lead already exists"


class LeadStatusNotFoundError(AppException):
    """Raised when Lead status is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Lead status not found"


class DefaultLeadStatusNotFoundError(AppException):
    """Raised when Lead status is not configured."""
    status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
    detail = "Default lead status not configured"

class CompanyApiKeyNotFoundError(AppException):
    """Raised when Lead status is not configured."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Company API key not found"

class ApiKeyCompanyMismatchError(AppException):
    """Raised when a lead names a company other than the API key's company."""
    status_code = status.HTTP_403_FORBIDDEN
    detail = "API key does not belong to this company"


class InvalidApiKeyError(AppException):
    """Raised when API Key shows Invalid"""
    status_code = status.HTTP_401_UNAUTHORIZED
    detail = "Invalid API Key"


class DealNotFoundError(AppException):
    """Raised when deal is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Deal not found"


class DealHasInvoicesError(AppException):
    """Raised when deleting a deal that still has invoices linked to it."""
    status_code = status.HTTP_409_CONFLICT
    detail = "Deal has invoices and cannot be deleted"


class ProjectTypeNotFoundError(AppException):
    """Raised when project type is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Project type not found"


class DealPlatformNotFoundError(AppException):
    """Raised when deal platform is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Deal platform not found"


class DealStatusNotFoundError(AppException):
    """Raised when deal status is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Deal status not found"


class TeamNotFoundError(AppException):
    """Raised when team is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Team not found"


class AttendanceNotFoundError(AppException):
    """Raised when attendance record is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Attendance not found"


class AttendanceSessionActiveError(AppException):
    """Raised when punching in while a session is already active."""
    status_code = status.HTTP_409_CONFLICT
    detail = "You already have an active attendance session"


class AttendanceSessionNotActiveError(AppException):
    """Raised when punching out with no active session."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "No active attendance session found"


class SalaryStructureNotFoundError(AppException):
    """Raised when salary structure is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Salary structure not found"


class SalaryStructureCodeExistsError(AppException):
    """Raised when salary structure code already exists."""
    status_code = status.HTTP_409_CONFLICT
    detail = "Salary structure code already exists"


class SalaryComponentCodeExistsError(AppException):
    """Raised when salary component code already exists."""
    status_code = status.HTTP_409_CONFLICT
    detail = "Salary component code already exists"


class SalaryStructureComponentExistsError(AppException):
    """Raised when salary component is already assigned to the structure."""
    status_code = status.HTTP_409_CONFLICT
    detail = "Salary component already exists in this structure"


class SalaryComponentNotFoundError(AppException):
    """Raised when salary component is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Salary component not found"


class InvalidCalculationTypeError(AppException):
    """Raised when calculation type is invalid."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Invalid calculation type"


class FixedComponentCalculationBaseError(AppException):
    """Raised when a fixed component has a calculation base."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Fixed components cannot have a calculation base"


class PercentageComponentCalculationBaseRequiredError(AppException):
    """Raised when a percentage component is missing a calculation base."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Percentage components require a calculation base"


class ComponentBaseRequiredError(AppException):
    """Raised when component-based calculation is missing a base component."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Component-based calculation requires a base component"


class ComponentBaseNotAllowedError(AppException):
    """Raised when a base component is set for a non component-based calculation."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Base component is only allowed for component-based calculations"


class NegativeComponentValueError(AppException):
    """Raised when a component value is negative."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Component value cannot be negative"


class SalaryStructureComponentNotFoundError(AppException):
    """Raised when salary structure component is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Salary structure component not found"


class EmployeeNotFoundError(AppException):
    """Raised when employee is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Employee not found"


class EmployeeInactiveError(AppException):
    """Raised when employee is inactive."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Employee is inactive"


class SalaryStructureInactiveError(AppException):
    """Raised when salary structure is inactive."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Salary structure is inactive"


class InvalidEffectiveDateRangeError(AppException):
    """Raised when effective_to is before effective_from."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "effective_to cannot be before effective_from"


class SalaryPeriodOverlapError(AppException):
    """Raised when a salary period overlaps an existing record."""
    status_code = status.HTTP_409_CONFLICT
    detail = "Salary period overlaps with an existing salary record"


class EmployeeSalaryNotFoundError(AppException):
    """Raised when employee salary record is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Employee salary not found"

class PayrollAlreadyExistsError(AppException):
    """Raised when Payroll already exists"""
    status_code = status.HTTP_409_CONFLICT
    detail ="Payroll Already exists"


class InvalidCalculationBaseError(AppException):
    """Raised when calculation base is invalid."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Invalid calculation base"


class BaseComponentNotCalculatedError(AppException):
    """Raised when a base component has not been calculated yet."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Base component has not been calculated yet"


class InvalidComponentTypeError(AppException):
    """Raised when a salary component type is invalid."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Invalid component type"


class CircularSalaryComponentDependencyError(AppException):
    """Raised when salary components reference each other in a cycle."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Circular salary component dependency detected"


class GrossBasedCalculationNotSupportedError(AppException):
    """Raised when a gross-based component is calculated before gross salary is known."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Gross-based calculation is not supported during component calculation"


class SalaryStructureNoActiveComponentsError(AppException):
    """Raised when a salary structure has no active components to calculate."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Salary structure has no active components"

class PayrollNotFoundError(AppException):
    """Raised when a Payroll not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Payroll not found"

class PayrollAlreadyPaidError(AppException):
    """Raised when marking a payroll as paid that is already paid."""
    status_code = status.HTTP_409_CONFLICT
    detail = "Payroll is already paid"

class CompanyBillingDetailsRequiredError(AppException):
    """Raised when company billing/state details are missing for an invoice."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = (
        "Your company's state and state code are missing. Add them in "
        "company settings before creating invoices."
    )

class InvoiceNotFoundError(AppException):
    """Raised when an invoice is not found."""
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Invoice not found"

class PaymentExceedsInvoiceBalanceError(AppException):
    """Raised when a payment amount exceeds the invoice's remaining balance."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Payment amount exceeds the invoice's remaining balance"

class InvalidInvoiceStatusTransitionError(AppException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Invalid invoice status transition"

class InvoiceCannotBeCancelledError(AppException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Paid or cancelled invoices cannot be cancelled"


class InvalidDateRangeError(AppException):
    """Raised when date_from is after date_to in a report filter."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "date_from must be on or before date_to"


class InvalidReportFilterError(AppException):
    """Raised when a report query parameter has an unsupported value."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Invalid report filter"

class PayrollNotProcessedError(AppException):
    """Raised when paying a payroll that is not in the processed state."""
    status_code = status.HTTP_409_CONFLICT
    detail = "Only a processed payroll can be marked as paid"


class NegativeNetSalaryError(AppException):
    """Raised when deductions exceed earnings for a payroll."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = (
        "Deductions exceed earnings for this employee, so the net salary "
        "would be negative. Review the salary structure before processing."
    )


class InvalidPercentageValueError(AppException):
    """Raised when a percentage rule value is outside 0-100."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Percentage must be between 0 and 100"


class BaseComponentSelfReferenceError(AppException):
    """Raised when a rule uses its own component as the base."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "A component cannot be calculated as a percentage of itself"


class BaseComponentNotInStructureError(AppException):
    """Raised when the base component is not an active rule of the structure."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Base component must first be added to this salary structure"


class GrossBasedBaseComponentError(AppException):
    """Raised when the base component is itself a percentage of gross."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = (
        "Base component is calculated from gross salary, so it cannot be "
        "used as the base for another component"
    )


class SalaryComponentInUseError(AppException):
    """Raised when deleting a component still used by a salary structure."""
    status_code = status.HTTP_409_CONFLICT
    detail = (
        "Salary component is used in a salary structure. Remove it from "
        "the structure before deleting it."
    )


class SalaryStructureInUseError(AppException):
    """Raised when deleting a structure assigned to employees."""
    status_code = status.HTTP_409_CONFLICT
    detail = (
        "Salary structure is assigned to employees. Reassign or remove "
        "their salary records before deleting it."
    )


class CustomerStateCodeRequiredError(AppException):
    """Raised when an invoice has no customer state code to work out GST."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Customer state code is required to calculate GST"


class InvoiceAmountTooLargeError(AppException):
    """Raised when an invoice amount does not fit the stored precision."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Invoice amount is too large"


class InvoiceNumberConflictError(AppException):
    """Raised when a unique invoice number could not be allocated."""
    status_code = status.HTTP_409_CONFLICT
    detail = "Could not allocate an invoice number. Please try again."


class DealCompanyChangeNotAllowedError(AppException):
    """Raised when changing the company of a deal that has invoices."""
    status_code = status.HTTP_409_CONFLICT
    detail = "The company cannot be changed because this deal has invoices"


class LeadCompanyMismatchError(AppException):
    """Raised when a deal is linked to a lead of another company."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "The selected lead belongs to a different company than the deal"


class UserInactiveError(AppException):
    """Raised when an inactive user is selected for a deal."""
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "The selected user is inactive"


class RoleInUseError(AppException):
    """Raised when deleting a role that is still assigned to users."""

    status_code = status.HTTP_409_CONFLICT
    detail = "This role is assigned to users. Move them to another role before deleting it."


class SelfActionNotAllowedError(AppException):
    """Raised when a user tries to delete or deactivate their own account."""

    status_code = status.HTTP_400_BAD_REQUEST
    detail = "You cannot delete or deactivate your own account"


class SalaryStructureComponentInUseError(AppException):
    """Raised when removing a rule another rule in the structure is based on."""
    status_code = status.HTTP_409_CONFLICT
    detail = (
        "Another component in this structure is calculated from this one. "
        "Remove that component first."
    )


class DealAssigneeNoAccessError(AppException):
    """Raised when a deal is assigned to a user who could not see it."""

    status_code = status.HTTP_400_BAD_REQUEST
    detail = "This user's role has no access to this company's deals. Give the role access first."


class DealAlreadyAssignedError(AppException):
    """Raised when accepting a deal that someone else already holds."""

    status_code = status.HTTP_409_CONFLICT
    detail = "This deal is already assigned to someone else"


class LeadAssignmentRuleNotFoundError(AppException):
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Lead assignment rule not found"


class LeadAssignmentTimeError(AppException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Start time and end time cannot be the same"


class FormNotFoundError(AppException):
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Form not found"


class FormSubmissionError(AppException):
    """A website visitor's submission did not pass the form's checks."""

    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Please check the form and try again"
