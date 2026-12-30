import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
    ArrowLeft,
    CalendarDays,
    Clock,
    FileText,
    Hash,
    Layers,
    Loader2,
    Pencil,
    Plus,
    Puzzle,
    Trash2,
} from 'lucide-react'

import { getSalaryComponents } from '../../api/salaryComponents'
import {
    getSalaryStructure,
    getSalaryStructureComponents,
} from '../../api/salaryStructures'
import { getApiErrorMessage } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import {
    CALCULATION_TYPE,
    calculationBaseLabel,
    calculationTypeLabel,
    componentTypeLabel,
    formatCurrency,
    formatDate,
} from '../../lib/payroll'
import type { SalaryComponent } from '../../types/salaryComponent'
import type {
    SalaryStructure,
    SalaryStructureComponent,
} from '../../types/salaryStructure'
import {
    DetailChip,
    DetailIcon,
    DetailSection,
    DetailText,
    DetailTile,
} from '../../components/ui/DetailModal'
import EmptyState from '../../components/ui/EmptyState'
import StatusPill from '../../components/ui/StatusPill'
import { formatDateTime } from '../../lib/format'
import { activeTone, componentTypeTone } from '../Payroll/payrollDisplay'
import ComponentTypeIcon from '../SalaryComponents/ComponentTypeIcon'
import SalaryStructureEdit from './SalaryStructureEdit'
import StructureComponentForm from './StructureComponentForm'
import StructureComponentDelete from './StructureComponentDelete'

function SalaryStructureDetail() {
    const { structureId } = useParams<{ structureId: string }>()
    const navigate = useNavigate()
    const { hasPermission } = useAuth()

    const canUpdate = hasPermission('salary_structures.update')

    const id = Number(structureId)

    const [structure, setStructure] = useState<SalaryStructure | null>(null)
    const [components, setComponents] = useState<SalaryStructureComponent[]>([])
    const [salaryComponents, setSalaryComponents] = useState<SalaryComponent[]>(
        [],
    )

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const [showEdit, setShowEdit] = useState(false)
    const [showAddComponent, setShowAddComponent] = useState(false)
    const [removeTarget, setRemoveTarget] =
        useState<SalaryStructureComponent | null>(null)

    const componentsById = useMemo(() => {
        const map = new Map<number, SalaryComponent>()

        for (const component of salaryComponents) {
            map.set(component.id, component)
        }

        return map
    }, [salaryComponents])

    const resolveComponent = useCallback(
        (componentId: number) => componentsById.get(componentId),
        [componentsById],
    )

    const load = useCallback(async () => {
        if (!Number.isFinite(id)) {
            setError('Invalid salary structure.')
            setLoading(false)
            return
        }

        try {
            setLoading(true)
            setError('')

            // The component catalogue needs its own permission and only
            // supplies names, so it must not fail the whole page.
            const [structureData, componentData, salaryComponentData] =
                await Promise.all([
                    getSalaryStructure(id),
                    getSalaryStructureComponents(id),
                    getSalaryComponents({ page: 1, page_size: 100 }).catch(
                        () => null,
                    ),
                ])

            setStructure(structureData)
            setComponents(componentData)
            setSalaryComponents(salaryComponentData?.items ?? [])
        } catch (err: unknown) {
            setError(
                getApiErrorMessage(
                    err,
                    'Unable to load salary structure.',
                ),
            )
        } finally {
            setLoading(false)
        }
    }, [id])

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load()
    }, [load])

    const usedComponentIds = useMemo(
        () => new Set(components.map((entry) => entry.salary_component_id)),
        [components],
    )

    const availableComponents = useMemo(
        () =>
            salaryComponents.filter(
                (component) =>
                    component.is_active &&
                    !usedComponentIds.has(component.id),
            ),
        [salaryComponents, usedComponentIds],
    )

    if (loading) {
        return (
            <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
                <Loader2 size={16} className="animate-spin" />
                Loading salary structure...
            </div>
        )
    }

    if (error || !structure) {
        return (
            <div className="p-6">
                <button
                    type="button"
                    onClick={() => navigate('/salary-structures')}
                    className="mb-4 flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                    <ArrowLeft size={16} />
                    Back to Salary Structures
                </button>

                <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
                    {error || 'Salary structure not found.'}
                </div>
            </div>
        )
    }

    return (
        <div className="p-6">

            <button
                type="button"
                onClick={() => navigate('/salary-structures')}
                className="mb-4 flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
                <ArrowLeft size={16} />
                Back to Salary Structures
            </button>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-start justify-between gap-4 bg-gradient-to-b from-slate-50 to-white px-6 py-6">

                    <div className="flex min-w-0 items-start gap-4">
                        <DetailIcon icon={Layers} />

                        <div className="min-w-0">
                            <h1 className="truncate text-xl font-semibold tracking-tight text-slate-900">
                                {structure.name}
                            </h1>

                            <p
                                className="mt-0.5 text-sm text-slate-500"
                                title={formatDateTime(structure.updated_at)}
                            >
                                Salary structure · Updated{' '}
                                {formatDate(structure.updated_at)}
                            </p>

                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                <StatusPill
                                    label={
                                        structure.is_active
                                            ? 'Active'
                                            : 'Inactive'
                                    }
                                    tone={activeTone(structure.is_active)}
                                />
                                <DetailChip icon={Hash}>
                                    {structure.code}
                                </DetailChip>
                            </div>
                        </div>
                    </div>

                    {canUpdate && (
                        <button
                            type="button"
                            onClick={() => setShowEdit(true)}
                            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                        >
                            <Pencil size={16} />
                            Edit Structure
                        </button>
                    )}

                </div>
            </div>

            <div className="mt-6 space-y-6">

                {structure.description && (
                    <DetailSection title="Description">
                        <DetailText icon={FileText}>
                            {structure.description}
                        </DetailText>
                    </DetailSection>
                )}

                <DetailSection title="Details">
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                        <DetailTile
                            icon={Hash}
                            label="Code"
                            value={structure.code}
                        />
                        <DetailTile
                            icon={Puzzle}
                            label="Components"
                            value={components.length}
                        />
                        <DetailTile
                            icon={CalendarDays}
                            label="Created"
                            value={formatDate(structure.created_at)}
                        />
                        <DetailTile
                            icon={Clock}
                            label="Last updated"
                            value={formatDate(structure.updated_at)}
                        />
                    </div>
                </DetailSection>

            </div>

            <div className="mt-8 flex items-center justify-between">

                <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                        Salary Components
                    </h2>

                    <p className="mt-0.5 text-sm text-slate-500">
                        Calculation rules only — payroll processing computes the
                        actual amounts.
                    </p>
                </div>

                {canUpdate && (
                    <button
                        type="button"
                        onClick={() => setShowAddComponent(true)}
                        className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700"
                    >
                        <Plus size={17} />
                        Add Component
                    </button>
                )}

            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">

                {components.length === 0 ? (
                    <EmptyState
                        icon={Puzzle}
                        title="No components in this structure yet"
                        hint="Add a component to define how pay is calculated for this structure."
                    />
                ) : (
                    <div className="overflow-x-auto">

                        <table className="w-full text-left">

                            <thead>
                                <tr>
                                    <th>Component</th>
                                    <th>Type</th>
                                    <th>Calculation Type</th>
                                    <th>Calculation Base</th>
                                    <th className="text-right">Value</th>
                                    <th>Status</th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>

                            <tbody>

                                {components.map((entry) => {
                                    const component = resolveComponent(
                                        entry.salary_component_id,
                                    )

                                    const baseComponent =
                                        entry.calculation_base_component_id !==
                                        null
                                            ? resolveComponent(
                                                  entry.calculation_base_component_id,
                                              )
                                            : undefined

                                    const isPercentage =
                                        entry.calculation_type ===
                                        CALCULATION_TYPE.PERCENTAGE

                                    return (
                                        <tr key={entry.id}>

                                            <td>
                                                <div className="flex items-center gap-3">
                                                    <ComponentTypeIcon
                                                        type={
                                                            component?.component_type
                                                        }
                                                    />

                                                    <div className="min-w-0">
                                                        <p className="truncate font-semibold text-slate-900">
                                                            {component?.name ??
                                                                `Component #${entry.salary_component_id}`}
                                                        </p>

                                                        {component && (
                                                            <p className="truncate text-xs text-slate-500">
                                                                {component.code}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            <td>
                                                {component ? (
                                                    <StatusPill
                                                        label={componentTypeLabel(
                                                            component.component_type,
                                                        )}
                                                        tone={componentTypeTone(
                                                            component.component_type,
                                                        )}
                                                    />
                                                ) : (
                                                    <span className="text-slate-400">
                                                        —
                                                    </span>
                                                )}
                                            </td>

                                            <td>
                                                {calculationTypeLabel(
                                                    entry.calculation_type,
                                                )}
                                            </td>

                                            <td>
                                                {calculationBaseLabel(
                                                    entry.calculation_base,
                                                )}
                                                {baseComponent && (
                                                    <span className="text-slate-400">
                                                        {' · '}
                                                        {baseComponent.code}
                                                    </span>
                                                )}
                                            </td>

                                            <td className="whitespace-nowrap text-right tabular-nums">
                                                <span className="font-semibold text-slate-900">
                                                    {isPercentage
                                                        ? `${entry.value}%`
                                                        : formatCurrency(
                                                              entry.value,
                                                          )}
                                                </span>
                                            </td>

                                            <td>
                                                <StatusPill
                                                    label={
                                                        entry.is_active
                                                            ? 'Active'
                                                            : 'Inactive'
                                                    }
                                                    tone={activeTone(
                                                        entry.is_active,
                                                    )}
                                                />
                                            </td>

                                            <td>
                                                <div className="flex justify-end">
                                                    {canUpdate ? (
                                                        <button
                                                            type="button"
                                                            title="Remove component"
                                                            onClick={() =>
                                                                setRemoveTarget(
                                                                    entry,
                                                                )
                                                            }
                                                            className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    ) : (
                                                        <span className="px-2 text-xs text-slate-400">
                                                            —
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                        </tr>
                                    )
                                })}

                            </tbody>

                        </table>

                    </div>
                )}

            </div>

            {showEdit && (
                <SalaryStructureEdit
                    structureId={id}
                    onClose={() => setShowEdit(false)}
                    onSuccess={() => {
                        setShowEdit(false)
                        void load()
                    }}
                />
            )}

            {showAddComponent && (
                <StructureComponentForm
                    structureId={id}
                    availableComponents={availableComponents}
                    existingComponents={components}
                    resolveComponent={resolveComponent}
                    onClose={() => setShowAddComponent(false)}
                    onSuccess={() => {
                        setShowAddComponent(false)
                        void load()
                    }}
                />
            )}

            {removeTarget && (
                <StructureComponentDelete
                    structureId={id}
                    componentId={removeTarget.id}
                    componentName={
                        resolveComponent(removeTarget.salary_component_id)
                            ?.name ??
                        `Component #${removeTarget.salary_component_id}`
                    }
                    onClose={() => setRemoveTarget(null)}
                    onSuccess={() => {
                        setRemoveTarget(null)
                        void load()
                    }}
                />
            )}

        </div>
    )
}

export default SalaryStructureDetail
