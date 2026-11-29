import { KeyRound, LayoutDashboard, LogOut, Settings, SquareArrowOutUpRight } from "lucide-react"
import { useSyncExternalStore } from "react"
import { createRoot } from "react-dom/client"
import { Dashboard } from "@/components/dashboard"
import { Button } from "@/components/ui/button"
import { Workspace } from "@/components/workspace"
import { locale, t } from "@/lib/i18n"
import { resourceKeys, resources } from "@/lib/resources"
import "./app.css"

const sections = [
    { key: "overview", title: "Overview", icon: LayoutDashboard },
    ...resourceKeys.map((key) => ({ key, ...resources[key] })),
] as const

function subscribe(onChange: () => void) {
    window.addEventListener("hashchange", onChange)
    return () => window.removeEventListener("hashchange", onChange)
}

function getSection() {
    const hash = window.location.hash.slice(1)
    return sections.find((section) => section.key === hash)?.key ?? "overview"
}

function App({ user, timezone, logout, settings, tokens }: {
    user: string; timezone: string; logout: string; settings: string; tokens: string
}) {
    const section = useSyncExternalStore(subscribe, getSection)
    const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content
    return <div className="min-h-dvh md:grid md:grid-cols-[14rem_minmax(0,1fr)]">
        <a href="#main" onClick={(event) => { event.preventDefault(); document.getElementById("main")?.focus() }}
            className="sr-only focus:not-sr-only focus:fixed focus:z-10 focus:bg-card focus:p-3">{t("Skip to content")}</a>
        <aside className="border-b bg-card md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:overflow-y-auto md:border-r md:border-b-0">
            <div className="flex items-center justify-between gap-3 px-4 py-4">
                <a href="#overview" className="flex items-center gap-2.5 font-semibold">
                    <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"><BriefcaseLogo /></span>
                    Freelancer CRM
                </a>
                <form className="md:hidden" action={logout} method="post">
                    <input type="hidden" name="_token" value={csrf} />
                    <Button variant="ghost" size="icon" type="submit" aria-label={t("Sign out")}><LogOut /></Button>
                </form>
            </div>
            <nav aria-label={t("Workspace")} className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
                {sections.map(({ key, title, icon: Icon }) => <a key={key} className="nav-link"
                    href={`#${key}`} aria-current={section === key ? "page" : undefined}>
                    <Icon className="size-4" />{t(title)}
                </a>)}
            </nav>
            <div className="mt-auto flex flex-wrap items-center gap-1 border-t px-3 py-2 md:block md:py-3">
                <a href={settings} className="nav-link"><Settings className="size-4" />{t("Settings")}</a>
                <a href={tokens} className="nav-link"><KeyRound className="size-4" />{t("API tokens")}</a>
                <a href="/admin" className="nav-link"><SquareArrowOutUpRight className="size-4" />Filament</a>
                <select aria-label={t("Language")} className="field w-auto md:mt-2 md:w-full" value={locale}
                    onChange={(event) => {
                        const secure = window.location.protocol === "https:" ? "; Secure" : ""
                        document.cookie = `crm_locale=${event.target.value}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
                        window.location.reload()
                    }}>
                    <option value="ru" lang="ru">Русский</option>
                    <option value="en" lang="en">English</option>
                </select>
                <div className="mt-2 hidden items-center justify-between gap-1 border-t px-2 pt-3 md:flex">
                    <span className="truncate text-sm font-medium" title={user}>{user}</span>
                    <form action={logout} method="post">
                        <input type="hidden" name="_token" value={csrf} />
                        <Button variant="ghost" size="icon" type="submit" aria-label={t("Sign out")}><LogOut /></Button>
                    </form>
                </div>
            </div>
        </aside>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[90rem] px-4 py-7 sm:px-7 lg:px-9 lg:py-10">
            {section === "overview" ? <Dashboard /> : <Workspace key={section} section={section} timezone={timezone} />}
        </main>
    </div>
}

const BriefcaseLogo = resources.projects.icon
const root = document.getElementById("crm")
if (root) {
    createRoot(root).render(<App
        user={root.dataset.user ?? ""}
        timezone={root.dataset.timezone ?? ""}
        logout={root.dataset.logout ?? "/admin/logout"}
        settings={root.dataset.settings ?? "/admin/settings"}
        tokens={root.dataset.tokens ?? "/admin/api-tokens"}
    />)
}
