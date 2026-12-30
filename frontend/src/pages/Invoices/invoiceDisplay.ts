import type { PillTone } from '../../components/ui/StatusPill'

// Label and colour for each invoice status number used by the backend.

export function invoiceStatusLabel(status: number) {
    switch (status) {
        case 1:
            return 'Draft'
        case 2:
            return 'Issued'
        case 3:
            return 'Partially Paid'
        case 4:
            return 'Paid'
        case 5:
            return 'Overdue'
        case 6:
            return 'Cancelled'
        case 7:
            return 'Void'
        default:
            return 'Unknown'
    }
}

export function invoiceStatusTone(status: number): PillTone {
    switch (status) {
        case 2:
            return 'blue'
        case 3:
            return 'amber'
        case 4:
            return 'green'
        case 5:
        case 6:
            return 'red'
        default:
            return 'slate'
    }
}
