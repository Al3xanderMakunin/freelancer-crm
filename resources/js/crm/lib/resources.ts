import { Bell, BriefcaseBusiness, Clock3, Receipt, Repeat2, Users, type LucideIcon } from "lucide-react"
import { locale, money, t } from "@/lib/i18n"

export const resourceKeys = ["clients", "projects", "invoices", "time-entries", "reminders", "recurring-tasks"] as const
export type ResourceKey = typeof resourceKeys[number]
export type Value = string | number | boolean | null
export type LineItem = Record<string, Value | undefined> & { id?: number }
export type RecordData = {
    id: number
    items?: LineItem[]
    client?: { display_name: string }
    project?: { title: string }
    allowed_transitions?: string[]
} & Record<string, unknown>

export type Field = {
    name: string
    label: string
    kind?: "text" | "textarea" | "tel" | "email" | "date" | "datetime-local" | "number" | "checkbox"
    options?: string[]
    relation?: ResourceKey
    required?: boolean
    requiredOnEdit?: boolean
    createOnly?: boolean
    defaultValue?: Value
    visibleWhen?: { field: string; value: Value }
    min?: number
    max?: number
    step?: number
    maxLength?: number
}

type Resource = {
    title: string
    singular: string
    icon: LucideIcon
    name: string
    columns: { label: string; value: (row: RecordData) => unknown; badge?: boolean }[]
    fields: Field[]
    filters?: { name: string; options: string[] }
    lineItems?: Field[]
}

export function humanize(value: string) {
    return t(value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase()))
}

export function formatDate(value: unknown) {
    if (typeof value !== "string") return null
    if (value.length === 10) return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value))
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
}

function formatDuration(value: unknown) {
    if (typeof value !== "number") return null

    const hours = Math.floor(value / 60)
    const minutes = value % 60
    if (hours === 0) return t("{minutes} min", { minutes })
    if (minutes === 0) return t("{hours} h", { hours })

    return `${t("{hours} h", { hours })} ${t("{minutes} min", { minutes })}`
}

const client = { name: "client_id", label: "Client", relation: "clients", required: true } satisfies Field
const project = { name: "project_id", label: "Project", relation: "projects", required: true } satisfies Field
const notes = { name: "notes", label: "Notes", kind: "textarea" } satisfies Field
const description = { name: "description", label: "Description", kind: "textarea" } satisfies Field
const lineItems: Field[] = [
    { name: "description", label: "Description", required: true },
    { name: "quantity", label: "Quantity", kind: "number", min: 0, step: 0.01, defaultValue: 1, required: true },
    { name: "unit", label: "Unit", defaultValue: "Stück", required: true },
    { name: "unit_price", label: "Unit price (€)", kind: "number", min: 0, step: 0.01, required: true },
]
const frequencies = ["weekly", "monthly", "quarterly", "yearly"]
const projectStatuses = ["draft", "sent", "accepted", "in_progress", "completed", "declined", "cancelled"]
const invoiceStatuses = ["draft", "sent", "paid", "overdue", "cancelled"]

export const resources: Record<ResourceKey, Resource> = {
    clients: {
        title: "Clients", singular: "client", icon: Users, name: "display_name",
        columns: [
            { label: "Email", value: (row) => row.email },
            { label: "Type", value: (row) => humanize(String(row.type)), badge: true },
            { label: "City", value: (row) => row.city },
        ],
        filters: { name: "type", options: ["company", "individual"] },
        fields: [
            { name: "type", label: "Type", options: ["company", "individual"], defaultValue: "company", required: true },
            { name: "contact_name", label: "Contact name", required: true },
            { name: "company_name", label: "Company name" },
            { name: "vat_id", label: "VAT ID" },
            { name: "email", label: "Email", kind: "email", required: true },
            { name: "phone", label: "Phone", kind: "tel" },
            { name: "street", label: "Street" },
            { name: "postal_code", label: "Postal code" },
            { name: "city", label: "City" },
            { name: "country", label: "Country code (ISO 3166-1 alpha-2)", defaultValue: "DE", required: true, maxLength: 2 },
            notes,
        ],
    },
    projects: {
        title: "Projects", singular: "project", icon: BriefcaseBusiness, name: "title",
        columns: [
            { label: "Client", value: (row) => row.client?.display_name },
            { label: "Status", value: (row) => humanize(String(row.status)), badge: true },
            { label: "Start date", value: (row) => formatDate(row.start_date) },
        ],
        filters: { name: "status", options: projectStatuses },
        fields: [
            { name: "title", label: "Title", required: true }, client, description,
            { name: "reference", label: "Reference" },
            { name: "type", label: "Billing type", options: ["fixed", "hourly"], defaultValue: "fixed", required: true },
            { name: "fixed_price", label: "Fixed price (€)", kind: "number", min: 0, step: 0.01, required: true, visibleWhen: { field: "type", value: "fixed" } },
            { name: "hourly_rate", label: "Hourly rate (€)", kind: "number", min: 0, step: 0.01, required: true, visibleWhen: { field: "type", value: "hourly" } },
            { name: "offer_date", label: "Offer date", kind: "date" },
            { name: "offer_valid_until", label: "Offer valid through", kind: "date" },
            { name: "start_date", label: "Start date", kind: "date" },
            { name: "end_date", label: "End date", kind: "date" },
            notes,
        ],
        lineItems,
    },
    invoices: {
        title: "Invoices", singular: "invoice", icon: Receipt, name: "number",
        columns: [
            { label: "Client", value: (row) => row.client?.display_name },
            { label: "Status", value: (row) => humanize(String(row.status)), badge: true },
            { label: "Due date", value: (row) => formatDate(row.due_at) },
            { label: "Total", value: (row) => typeof row.total === "number" ? money.format(row.total) : row.formatted_total },
        ],
        filters: { name: "status", options: invoiceStatuses },
        fields: [
            { ...client, createOnly: true },
            { ...project, required: false, createOnly: true },
            { name: "issued_at", label: "Issue date", kind: "date", requiredOnEdit: true },
            { name: "due_at", label: "Due date", kind: "date", requiredOnEdit: true },
            { name: "vat_rate", label: "VAT (%)", kind: "number", min: 0, max: 100, step: 0.01, requiredOnEdit: true },
            { name: "service_period_start", label: "Service period start", kind: "date" },
            { name: "service_period_end", label: "Service period end", kind: "date" },
            notes,
            { name: "footer_text", label: "Invoice footer", kind: "textarea" },
        ],
        lineItems: [...lineItems, { name: "vat_rate", label: "VAT (%)", kind: "number", min: 0, max: 100, step: 0.01 }],
    },
    "time-entries": {
        title: "Time tracking", singular: "time entry", icon: Clock3, name: "description",
        columns: [
            { label: "Project", value: (row) => row.project?.title },
            { label: "Started", value: (row) => formatDate(row.started_at) },
            { label: "Duration", value: (row) => row.is_running ? t("Running") : formatDuration(row.duration_minutes) },
            { label: "Billing", value: (row) => row.is_invoiced ? t("Invoiced") : row.billable ? t("Billable") : t("Non-billable"), badge: true },
        ],
        fields: [
            project, description,
            { name: "started_at", label: "Start", kind: "datetime-local", required: true },
            { name: "ended_at", label: "End", kind: "datetime-local" },
            { name: "duration_minutes", label: "Duration (minutes)", kind: "number", min: 1, step: 1 },
            { name: "billable", label: "Billable", kind: "checkbox", defaultValue: true },
        ],
    },
    reminders: {
        title: "Reminders", singular: "reminder", icon: Bell, name: "title",
        columns: [
            { label: "Due", value: (row) => formatDate(row.effective_due_at) },
            { label: "Priority", value: (row) => humanize(String(row.priority)), badge: true },
            { label: "Status", value: (row) => row.completed_at ? t("Completed") : row.is_overdue ? t("Overdue") : t("Pending"), badge: true },
        ],
        filters: { name: "status", options: ["pending", "completed", "overdue", "due"] },
        fields: [
            { name: "title", label: "Title", required: true }, description,
            { name: "due_at", label: "Due", kind: "datetime-local", required: true },
            { name: "priority", label: "Priority", options: ["low", "normal", "high"], defaultValue: "normal", required: true },
            { name: "recurrence", label: "Repeat", options: ["daily", ...frequencies] },
            { name: "remindable_type", label: "Related record type", options: ["Client", "Project", "Invoice"] },
            { name: "remindable_id", label: "Client", relation: "clients", required: true, visibleWhen: { field: "remindable_type", value: "Client" } },
            { name: "remindable_id", label: "Project", relation: "projects", required: true, visibleWhen: { field: "remindable_type", value: "Project" } },
            { name: "remindable_id", label: "Invoice", relation: "invoices", required: true, visibleWhen: { field: "remindable_type", value: "Invoice" } },
        ],
    },
    "recurring-tasks": {
        title: "Recurring tasks", singular: "recurring task", icon: Repeat2, name: "title",
        columns: [
            { label: "Frequency", value: (row) => humanize(String(row.frequency)) },
            { label: "Next due", value: (row) => formatDate(row.next_due_at) },
            { label: "Status", value: (row) => row.active ? t("Active") : t("Paused"), badge: true },
        ],
        filters: { name: "frequency", options: frequencies },
        fields: [
            { name: "title", label: "Title", required: true }, description,
            { ...client, required: false },
            { name: "frequency", label: "Frequency", options: frequencies, defaultValue: "monthly", required: true },
            { name: "next_due_at", label: "Next due date", kind: "date", required: true },
            { name: "started_at", label: "Start date", kind: "date" },
            { name: "ends_at", label: "End date", kind: "date" },
            { name: "amount", label: "Amount (€)", kind: "number", min: 0, step: 0.01 },
            { name: "billing_notes", label: "Billing notes", kind: "textarea" },
            { name: "active", label: "Active", kind: "checkbox", defaultValue: true },
        ],
    },
}
