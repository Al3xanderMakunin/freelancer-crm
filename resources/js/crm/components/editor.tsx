import { Plus, Trash2, X } from "lucide-react"
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api, message, useApi } from "@/lib/api"
import { locale, t } from "@/lib/i18n"
import { humanize, resources, type Field, type LineItem, type RecordData, type ResourceKey, type Value } from "@/lib/resources"

export function Dialog({ title, onClose, busy, children }: {
    title: string; onClose: () => void; busy?: boolean; children: ReactNode
}) {
    const dialog = useRef<HTMLDialogElement>(null)
    useEffect(() => {
        const element = dialog.current
        element?.showModal()
        return () => element?.close()
    }, [])

    return <dialog ref={dialog} aria-labelledby="dialog-title"
        onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[min(44rem,calc(100%-2rem))] overflow-auto rounded-xl border bg-card p-0 shadow-xl backdrop:bg-slate-950/40">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b bg-card px-5 py-3">
            <h2 id="dialog-title" className="text-lg font-semibold">{title}</h2>
            <Button type="button" variant="ghost" size="icon" aria-label={t("Close")} disabled={busy} onClick={onClose}><X /></Button>
        </header>
        <div className="p-5">{children}</div>
    </dialog>
}

function RelationInput({ field, value, change }: {
    field: Field & { relation: ResourceKey }; value: Value; change: (value: Value) => void
}) {
    const [search, setSearch] = useState("")
    const [query, setQuery] = useState("")
    useEffect(() => {
        const timer = window.setTimeout(() => setQuery(search.trim()), 350)
        return () => window.clearTimeout(timer)
    }, [search])
    const state = useApi<RecordData[]>(`${field.relation}?per_page=25&search=${encodeURIComponent(query)}`)
    const records = state?.result?.data ?? []
    const title = resources[field.relation].title
    const searchLabel = t("Search {records}", { records: locale === "ru" ? t(title) : title.toLowerCase() })
    const selectedOutsideResults = value !== null && !records.some((record) => record.id === value)

    return <div className="space-y-2">
        <Input type="search" aria-label={searchLabel}
            placeholder={searchLabel} value={search}
            onChange={(event) => setSearch(event.target.value)} />
        <label className="block space-y-1 text-sm font-medium">
            <span>{t(field.label)}</span>
            <select className="field" value={String(value ?? "")} required={field.required}
                onChange={(event) => change(event.target.value ? Number(event.target.value) : null)}>
                <option value="">{field.required ? t("Select…") : t("None")}</option>
                {selectedOutsideResults && <option value={String(value)}>{t("Current selection (#{id})", { id: String(value) })}</option>}
                {records.map((record) => <option key={record.id} value={record.id}>{String(record[resources[field.relation].name])}</option>)}
            </select>
        </label>
        {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
        {!state && <p role="status" className="text-xs text-muted-foreground">{t("Loading options…")}</p>}
        {(state?.result?.meta?.total ?? 0) > records.length &&
            <p className="text-xs text-muted-foreground">{t("Search to find more records.")}</p>}
    </div>
}

function FieldInput({ field, value, change }: { field: Field; value: Value; change: (value: Value) => void }) {
    if (field.relation) return <RelationInput field={{ ...field, relation: field.relation }} value={value} change={change} />
    if (field.kind === "checkbox") {
        return <label className="flex items-center gap-2 self-center text-sm font-medium">
            <input type="checkbox" checked={value === true} onChange={(event) => change(event.target.checked)} />{t(field.label)}
        </label>
    }
    const text = String(value ?? "")
    return <label className={`block space-y-1 text-sm font-medium ${field.kind === "textarea" ? "sm:col-span-2" : ""}`}>
        <span>{t(field.label)}</span>
        {field.options ? <select className="field" required={field.required} value={text}
            onChange={(event) => change(event.target.value || null)}>
            <option value="">{field.required ? t("Select…") : t("None")}</option>
            {field.options.map((option) => <option key={option} value={option}>{humanize(option)}</option>)}
        </select> : field.kind === "textarea" ? <textarea className="field" rows={3} value={text}
            onChange={(event) => change(event.target.value || null)} /> :
            <Input type={field.kind ?? "text"} required={field.required} value={text} min={field.min} max={field.max} maxLength={field.maxLength}
                step={field.kind === "datetime-local" ? 1 : field.step}
                onChange={(event) => change(event.target.value || null)} />}
    </label>
}

function initialValues(fields: Field[], row?: RecordData | LineItem): LineItem {
    const values: LineItem = {}
    for (const field of fields) {
        const raw = row ? row[field.name] : field.defaultValue
        values[field.name] = typeof raw === "number" || typeof raw === "boolean" || typeof raw === "string" ? raw : null
        if (field.kind === "datetime-local" && typeof raw === "string") {
            // The API serializes these timestamps in the application's timezone.
            values[field.name] = raw.slice(0, 19)
        }
    }
    return values
}

type ItemState = { key: number; values: LineItem }

export function Editor({ section, row, timer, timezone, onClose, onSaved }: {
    section: ResourceKey; row?: RecordData; timer: boolean; timezone: string
    onClose: () => void; onSaved: (feedback: string) => void
}) {
    const resource = resources[section]
    const itemFields = timer ? undefined : resource.lineItems
    const formFields = timer ? resource.fields.filter((field) => ["project_id", "description"].includes(field.name)) : resource.fields
    const [values, setValues] = useState(() => initialValues(formFields, row))
    const [items, setItems] = useState<ItemState[]>(() => {
        if (!itemFields) return []
        const initial: ItemState[] = row?.items?.map((item, key) => ({ key, values: { ...initialValues(itemFields, item), id: item.id } })) ?? []
        if (initial.length === 0 && section === "invoices") initial.push({ key: 0, values: initialValues(itemFields) })
        return initial
    })
    const nextItem = useRef(items.length)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const fields = formFields
        .filter((field) => !(field.createOnly && row)
            && (!field.visibleWhen || values[field.visibleWhen.field] === field.visibleWhen.value))
        .map((field) => ({
            ...field,
            required: section === "clients" && field.name === "email" && row && !row.email
                ? false
                : field.required || Boolean(row && field.requiredOnEdit),
        }))

    function change(field: string, value: Value) {
        setValues((previous) => ({
            ...previous,
            [field]: value,
            ...(field === "remindable_type" && previous[field] !== value ? { remindable_id: null } : {}),
        }))
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setBusy(true)
        setError("")
        const body: Record<string, unknown> = Object.fromEntries(fields.map((field) => [field.name, values[field.name] ?? null]))
        if (section === "clients" && row && !row.email && body.email === null) delete body.email
        if (itemFields) {
            body.items = items.map((item) => Object.fromEntries(Object.entries(item.values)
                .filter(([key, value]) => !(key === "vat_rate" && value === null))))
        }
        // The database uses server-local timestamps. Submit the same wall-clock time shown by the editor.
        try {
            const path = timer ? "time-entries/start" : row ? `${section}/${row.id}` : section
            await api(path, { method: row ? "PATCH" : "POST", body })
            onSaved(t(timer ? "Timer started." : row ? "Changes saved." : "Record created."))
        } catch (failure) {
            setError(message(failure))
        } finally {
            setBusy(false)
        }
    }

    return <Dialog title={timer ? t("Start timer") : t(row ? "Edit {record}" : "New {record}", { record: t(resource.singular) })} onClose={onClose} busy={busy}>
        <form onSubmit={submit} className="space-y-5">
            {fields.some((field) => field.kind === "datetime-local") && <p className="text-sm text-muted-foreground">{t("Time zone: {timezone}", { timezone })}</p>}
            <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
                {fields.map((field) => <FieldInput key={`${field.name}:${field.relation ?? ""}`} field={field}
                    value={values[field.name] ?? null} change={(value) => change(field.name, value)} />)}
            </fieldset>
            {itemFields && <fieldset disabled={busy} className="space-y-3 border-t pt-4">
                <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold">{t("Line items")}</h3>
                    <Button type="button" size="sm" variant="outline" onClick={() => {
                        const item = { key: nextItem.current++, values: initialValues(itemFields) }
                        setItems((previous) => [...previous, item])
                    }}><Plus /> {t("Add item")}</Button>
                </div>
                {items.map((item, index) => <div key={item.key} className="rounded-lg border bg-background p-3">
                    <div className="mb-2 flex items-center justify-between">
                        <h4 className="text-sm font-medium">{t("Item {number}", { number: index + 1 })}</h4>
                        <Button type="button" variant="ghost" size="icon" aria-label={t("Remove item {number}", { number: index + 1 })}
                            disabled={section === "invoices" && items.length === 1}
                            onClick={() => setItems((previous) => previous.filter((entry) => entry.key !== item.key))}><Trash2 /></Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {itemFields.map((field) => <FieldInput key={field.name} field={field} value={item.values[field.name] ?? null}
                            change={(value) => setItems((previous) => previous.map((entry) => entry.key === item.key
                                ? { ...entry, values: { ...entry.values, [field.name]: value } }
                                : entry))} />)}
                    </div>
                </div>)}
            </fieldset>}
            {error && <p role="alert" className="whitespace-pre-line rounded-md bg-red-50 p-3 text-sm text-destructive">{error}</p>}
            <div className="flex justify-end gap-2 border-t pt-4">
                <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t("Cancel")}</Button>
                <Button type="submit" disabled={busy}>{t(busy ? "Saving…" : timer ? "Start timer" : "Save")}</Button>
            </div>
        </form>
    </Dialog>
}
