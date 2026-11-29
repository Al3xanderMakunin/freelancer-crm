import { ArrowRight, Bell, BriefcaseBusiness, Clock3, Wallet } from "lucide-react"
import { useState } from "react"
import { ErrorNotice } from "@/components/workspace"
import { Card } from "@/components/ui/card"
import { locale, money, t } from "@/lib/i18n"
import { useApi } from "@/lib/api"
import { formatDate, type RecordData } from "@/lib/resources"

type Stats = {
    year: number
    revenue: { total_year: number; outstanding: number; monthly: { month: number; total: number }[] }
    projects: { active: number }
    time_tracking: { total_hours_this_month: number }
    reminders: { total_pending: number }
}

const hours = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
const monthLabel = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" })

export function Dashboard() {
    const [revision, setRevision] = useState(0)
    const stats = useApi<Stats>("stats", revision)
    const reminders = useApi<RecordData[]>("reminders?status=pending&upcoming_days=7&per_page=5", revision)
    const data = stats?.result?.data
    const retry = () => setRevision((current) => current + 1)
    const metrics = data ? [
        { title: t("Paid this year"), value: money.format(data.revenue.total_year), icon: Wallet, href: "#invoices" },
        { title: t("Active projects"), value: data.projects.active, icon: BriefcaseBusiness, href: "#projects" },
        { title: t("Hours this month"), value: hours.format(data.time_tracking.total_hours_this_month), icon: Clock3, href: "#time-entries" },
        { title: t("Pending reminders"), value: data.reminders.total_pending, icon: Bell, href: "#reminders" },
    ] : []
    const highestTotal = Math.max(1, ...(data?.revenue.monthly.map((month) => month.total) ?? []))

    return <div className="space-y-6">
        <h1 className="text-3xl font-semibold tracking-tight">{t("Overview")}</h1>
        {!stats && <p role="status" className="text-sm text-muted-foreground">{t("Loading overview…")}</p>}
        {stats?.error && <ErrorNotice error={stats.error} retry={retry} />}
        {data && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map(({ title, value, icon: Icon, href }) => <a key={title} href={href} className="group rounded-xl">
                <Card className="flex h-full flex-col gap-2 p-4 group-hover:border-primary">
                    <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Icon className="size-4 text-primary" />{title}</div>
                    <p className="text-2xl font-semibold tabular-nums">{value}</p>
                </Card>
            </a>)}
        </div>}
        <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
            {data && <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h2 className="font-semibold">{t("Paid revenue in {year}", { year: data.year })}</h2>
                        <p className="text-sm text-muted-foreground">{t("{amount} outstanding", { amount: money.format(data.revenue.outstanding) })}</p>
                    </div>
                    <a href="#invoices" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">{t("Invoices")} <ArrowRight className="size-4" /></a>
                </div>
                <ul aria-label={t("Paid revenue by month")} className="mt-5 grid grid-cols-6 gap-2 sm:grid-cols-12">
                    {data.revenue.monthly.map(({ month, total }) => {
                        const label = monthLabel.format(Date.UTC(data.year, month - 1, 1))
                        const amount = money.format(total)
                        return <li key={month} title={`${label} · ${amount}`} className="space-y-2 text-center text-xs text-muted-foreground">
                            <div aria-hidden="true" className="flex h-24 items-end rounded bg-accent">
                                <div className="w-full rounded bg-primary" style={{ height: `${Math.max(0, total / highestTotal * 100)}%` }} />
                            </div>
                            <span>{label}<span className="sr-only"> {amount}</span></span>
                        </li>
                    })}
                </ul>
            </Card>}
            <Card className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-semibold">{t("Reminders this week")}</h2>
                    <a href="#reminders" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                        {t("View all")} <ArrowRight className="size-4" />
                    </a>
                </div>
                {!reminders && <p role="status" className="mt-4 text-sm text-muted-foreground">{t("Loading reminders…")}</p>}
                {reminders?.error && <div className="mt-4"><ErrorNotice error={reminders.error} retry={retry} /></div>}
                {reminders?.result && (reminders.result.data.length === 0
                    ? <p className="mt-4 text-sm text-muted-foreground">{t("No upcoming reminders.")}</p>
                    : <ul className="mt-2 divide-y text-sm">
                        {reminders.result.data.map((row) => <li key={row.id} className="flex flex-wrap justify-between gap-2 py-3">
                            <span className="break-all font-medium">{String(row.title)}</span>
                            <span className="text-muted-foreground">{formatDate(row.effective_due_at)}</span>
                        </li>)}
                    </ul>)}
            </Card>
        </div>
    </div>
}
