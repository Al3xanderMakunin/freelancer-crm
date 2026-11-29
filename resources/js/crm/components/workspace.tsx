import { ArrowDownToLine, ArrowLeft, ArrowRight, CircleAlert, ExternalLink, Play, Plus, Search } from "lucide-react"
import { useEffect, useState } from "react"
import { Dialog, Editor } from "@/components/editor"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { api, message, useApi } from "@/lib/api"
import { locale, money, t } from "@/lib/i18n"
import { humanize, resources, type RecordData, type ResourceKey } from "@/lib/resources"

export function ErrorNotice({ error, retry }: { error: string; retry?: () => void }) {
    return <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-destructive">
        <CircleAlert className="size-4 shrink-0" /><p className="flex-1 whitespace-pre-line">{error}</p>
        {retry && <Button variant="outline" size="sm" onClick={retry}>{t("Retry")}</Button>}
    </div>
}

type Action = { label: string; path: string; body?: object; method?: "DELETE"; confirm?: boolean }

function recordActions(section: ResourceKey, row: RecordData): Action[] {
    const path = `${section}/${row.id}`
    const actions: Action[] = []
    if (section === "projects") {
        for (const status of row.allowed_transitions ?? []) {
            actions.push({ label: t("Set status to {status}", { status: humanize(status).toLowerCase() }), path: `${path}/transition`, body: { status }, confirm: true })
        }
        if (row.can_be_invoiced) {
            actions.push({ label: t("Create invoice"), path: "invoices/from-project", body: { project_id: row.id }, confirm: true })
        }
    }
    if (section === "invoices") {
        if (["sent", "overdue"].includes(String(row.status))) {
            actions.push({ label: t("Mark paid today"), path: `${path}/mark-paid`, confirm: true })
        }
        if (row.allowed_transitions?.includes("sent")) {
            actions.push({ label: t("Mark sent"), path: `${path}/transition`, body: { status: "sent" }, confirm: true })
        }
        if (row.allowed_transitions?.includes("cancelled")) {
            actions.push({ label: t("Cancel invoice"), path: `${path}/transition`, body: { status: "cancelled" }, confirm: true })
        }
    }
    if (section === "time-entries" && row.is_running) {
        actions.push({ label: t("Stop timer"), path: `${path}/stop` })
    }
    if (section === "reminders" && !row.completed_at) {
        actions.push(
            { label: t("Complete"), path: `${path}/complete` },
            { label: t("Snooze 24 hours"), path: `${path}/snooze`, body: { hours: 24 } },
        )
    }
    if (section === "recurring-tasks") {
        actions.push(row.active
            ? { label: t("Pause"), path: `${path}/pause` }
            : { label: t("Resume"), path: `${path}/resume` })
        if (row.active) {
            actions.push(
                { label: t("Skip occurrence"), path: `${path}/skip`, confirm: true },
                { label: t("Advance due date"), path: `${path}/advance`, confirm: true },
            )
        }
    }
    if (canEdit(section, row)) actions.push({ label: t("Delete"), path, method: "DELETE", confirm: true })
    return actions
}

function canEdit(section: ResourceKey, row: RecordData) {
    return !(section === "invoices" && row.status !== "draft"
        || section === "reminders" && row.is_system
        || section === "time-entries" && row.is_invoiced)
}

function RecordDialog({ section, id, timezone, close, saved }: {
    section: ResourceKey; id: number; timezone: string; close: () => void; saved: (feedback: string) => void
}) {
    const resource = resources[section]
    const state = useApi<RecordData>(`${section}/${id}`)
    const row = state?.result?.data
    const [editing, setEditing] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const [confirmation, setConfirmation] = useState<Action>()

    async function run(action: Action) {
        setBusy(true)
        setError("")
        try {
            await api(action.path, { method: action.method ?? "POST", body: action.body })
            saved(t(action.method === "DELETE" ? "Record deleted." : "Action completed."))
        } catch (failure) {
            setError(message(failure))
        } finally {
            setBusy(false)
            setConfirmation(undefined)
        }
    }

    if (row && editing) return <Editor section={section} row={row} timer={false} timezone={timezone}
        onClose={() => setEditing(false)} onSaved={saved} />

    return <Dialog title={row ? String(row[resource.name] || t("Record #{id}", { id })) : t("View {record}", { record: t(resource.singular) })} onClose={close} busy={busy}>
        {!state && <p role="status">{t("Loading record…")}</p>}
        {state?.error && <ErrorNotice error={state.error} />}
        {row && <div className="space-y-5">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {resource.columns.map((column) => <div key={t(column.label)}>
                    <dt className="text-xs font-medium text-muted-foreground">{t(column.label)}</dt>
                    <dd className="mt-1 break-words text-sm">{String(column.value(row) ?? "—")}</dd>
                </div>)}
            </dl>
            {typeof row.notes === "string" && row.notes && <p className="whitespace-pre-wrap text-sm">{row.notes}</p>}
            {row.items && row.items.length > 0 && <div>
                <h3 className="mb-2 text-sm font-semibold">{t("Line items")}</h3>
                <ul className="divide-y rounded-lg border px-3">
                    {row.items.map((item) => <li key={item.id} className="flex justify-between gap-3 py-2 text-sm">
                        <span>{item.description}</span><span className="shrink-0">{item.quantity} × {money.format(Number(item.unit_price))}</span>
                    </li>)}
                </ul>
            </div>}
            {error && <ErrorNotice error={error} />}
            {confirmation ? <div className="space-y-3 rounded-lg border bg-background p-3">
                <p className="text-sm">{confirmation.label}?</p>
                <div className="flex gap-2">
                    <Button variant="outline" disabled={busy} onClick={() => setConfirmation(undefined)}>{t("Cancel")}</Button>
                    <Button variant={confirmation.method ? "destructive" : "default"} disabled={busy} onClick={() => void run(confirmation)}>
                        {t(busy ? "Working…" : "Confirm")}
                    </Button>
                </div>
            </div> : <div className="flex flex-wrap gap-2 border-t pt-4">
                {canEdit(section, row) && <Button disabled={busy} onClick={() => setEditing(true)}>{t("Edit")}</Button>}
                {section === "projects" || section === "invoices" ? <Button variant="outline" asChild>
                    <a href={`/pdf/${section === "projects" ? "offer" : "invoice"}/${id}/download`}><ArrowDownToLine /> {t("Download PDF")}</a>
                </Button> : null}
                {recordActions(section, row).map((action) => <Button key={action.label} variant={action.method ? "destructive" : "outline"}
                    disabled={busy} onClick={() => action.confirm ? setConfirmation(action) : void run(action)}>{action.label}</Button>)}
                <Button variant="ghost" asChild><a href={`/admin/${section}/${id}/edit`}><ExternalLink /> {t("Open in Filament")}</a></Button>
                {busy && <p role="status" className="self-center text-sm text-muted-foreground">{t("Working…")}</p>}
            </div>}
        </div>}
    </Dialog>
}

export function Workspace({ section, timezone }: { section: ResourceKey; timezone: string }) {
    const resource = resources[section]
    const [search, setSearch] = useState("")
    const [query, setQuery] = useState("")
    const [filter, setFilter] = useState("")
    const [page, setPage] = useState(1)
    const [revision, setRevision] = useState(0)
    const [feedback, setFeedback] = useState("")
    const [dialog, setDialog] = useState<"create" | "timer" | number>()
    const params = new URLSearchParams({ page: String(page), per_page: "15" })
    if (query) params.set("search", query)
    if (filter && resource.filters) params.set(resource.filters.name, filter)
    const state = useApi<RecordData[]>(`${section}?${params}`, revision)
    const rows = state?.result?.data ?? []
    const meta = state?.result?.meta
    const searchLabel = t("Search {records}", { records: locale === "ru" ? t(resource.title) : resource.title.toLowerCase() })
    const Icon = resource.icon
    const close = () => setDialog(undefined)

    useEffect(() => {
        if (meta && page > meta.last_page) setPage(meta.last_page)
    }, [meta, page])

    function saved(text: string) {
        close()
        setFeedback(text)
        setRevision((current) => current + 1)
    }

    return <>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-3xl font-semibold tracking-tight">{t(resource.title)}</h1>
            <div className="flex flex-wrap gap-2">
                {section === "time-entries" && <Button variant="outline" onClick={() => setDialog("timer")}><Play /> {t("Start timer")}</Button>}
                <Button onClick={() => setDialog("create")}><Plus /> {t("New {record}", { record: t(resource.singular) })}</Button>
            </div>
        </div>
        {feedback && <p role="status" className="mb-4 rounded-md bg-accent p-3 text-sm text-primary">{feedback}</p>}
        <Card>
            <div className="flex flex-wrap gap-3 border-b p-4">
                <form className="flex min-w-0 flex-1 gap-2" onSubmit={(event) => {
                    event.preventDefault()
                    setPage(1)
                    setQuery(search.trim())
                }}>
                    <Input type="search" value={search} aria-label={searchLabel}
                        placeholder={searchLabel} onChange={(event) => {
                            setSearch(event.target.value)
                            if (!event.target.value) { setPage(1); setQuery("") }
                        }} className="min-w-36 max-w-80" />
                    <Button variant="outline" type="submit" size="icon" aria-label={t("Search")}><Search /></Button>
                </form>
                {resource.filters && <select aria-label={t(`Filter by ${resource.filters.name}`)} className="field w-auto"
                    value={filter} onChange={(event) => { setPage(1); setFilter(event.target.value) }}>
                    <option value="">{t(resource.filters.name === "status" ? "All statuses" : resource.filters.name === "type" ? "All types" : "All frequencies")}</option>
                    {resource.filters.options.map((option) => <option key={option} value={option}>{humanize(option)}</option>)}
                </select>}
            </div>
            {!state ? <p className="p-6 text-sm text-muted-foreground" role="status">{t("Loading {records}…", { records: resource.title.toLowerCase() })}</p>
                : state.error ? <div className="p-4"><ErrorNotice error={state.error} retry={() => setRevision((current) => current + 1)} /></div>
                : rows.length === 0 ? <div className="grid justify-items-center gap-2 px-4 py-14 text-center">
                    <Icon className="size-7 text-primary" />
                    <p className="text-sm font-medium">{t(query || filter ? "No matching records" : "No records yet")}</p>
                </div> : <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-background text-xs text-muted-foreground">
                            <tr><th scope="col" className="px-4 py-3">{t(section === "invoices" ? "Invoice number" : "Name")}</th>
                                {resource.columns.map((column) => <th key={t(column.label)} scope="col" className="px-4 py-3">{t(column.label)}</th>)}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {rows.map((row) => <tr key={row.id} className="hover:bg-background">
                                <th scope="row" className="min-w-36 px-4 py-3 font-medium">
                                    <button className="text-left text-primary hover:underline" onClick={() => setDialog(row.id)}>
                                        {String(row[resource.name] || t("Record #{id}", { id: row.id }))}
                                    </button>
                                </th>
                                {resource.columns.map((column) => <td key={t(column.label)} className="px-4 py-3">
                                    <span className={column.badge ? "inline-flex whitespace-nowrap rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-primary" : undefined}>
                                        {String(column.value(row) ?? "—")}
                                    </span>
                                </td>)}
                            </tr>)}
                        </tbody>
                    </table>
                </div>}
            {meta && meta.total > 0 && <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm text-muted-foreground">
                <p>{t(meta.total === 1 ? "{total} record" : "{total} records", { total: meta.total })} · {t("Page {page} of {last}", { page: meta.current_page, last: meta.last_page })}</p>
                <div className="flex gap-2">
                    <Button variant="outline" size="icon" aria-label={t("Previous page")} disabled={page <= 1} onClick={() => setPage(page - 1)}><ArrowLeft /></Button>
                    <Button variant="outline" size="icon" aria-label={t("Next page")} disabled={page >= meta.last_page} onClick={() => setPage(page + 1)}><ArrowRight /></Button>
                </div>
            </div>}
        </Card>
        {typeof dialog === "number" && <RecordDialog section={section} id={dialog} timezone={timezone} close={close} saved={saved} />}
        {(dialog === "create" || dialog === "timer") && <Editor section={section} timer={dialog === "timer"} timezone={timezone} onClose={close} onSaved={saved} />}
    </>
}
