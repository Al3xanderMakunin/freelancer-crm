import { useEffect, useState } from "react"
import { t } from "@/lib/i18n"

export type Pagination = { current_page: number; last_page: number; total: number }
type Result<T> = { success: true; data: T; meta?: Pagination }
type Failure = {
    success: false
    error: { code?: string; message: string; errors?: { field: string; messages: string[] }[] }
}

export async function api<T>(path: string, options: {
    method?: "POST" | "PATCH" | "DELETE"
    body?: object
    signal?: AbortSignal
} = {}): Promise<Result<T>> {
    const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content
    const response = await fetch(`/api/v1/${path}`, {
        method: options.method ?? "GET",
        credentials: "same-origin",
        signal: options.signal,
        headers: {
            Accept: "application/json",
            ...(options.method && csrf ? { "X-CSRF-TOKEN": csrf } : {}),
            ...(options.body ? { "Content-Type": "application/json" } : {}),
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
    })

    if (response.status === 401 || response.status === 419) {
        throw new Error(t("Your session has expired. Reload the page to sign in again."))
    }

    const result = await response.json().catch(() => null) as Result<T> | Failure | null
    if (result?.success === false) {
        const { code, message: errorMessage, errors } = result.error
        const details = errors?.flatMap((error) => error.messages.map((detail) => t(detail)))
        if (details?.length) throw new Error(details.join("\n"))

        const localizedCode = code && t(code)
        throw new Error(localizedCode && localizedCode !== code ? localizedCode : t(errorMessage))
    }

    if (!response.ok || !result?.success) {
        throw new Error(t("The request failed (HTTP {status}).", { status: response.status }))
    }

    return result
}

export function message(error: unknown) {
    return error instanceof Error ? error.message : t("Something went wrong. Try again.")
}

export function useApi<T>(path: string, revision = 0) {
    const key = `${revision}:${path}`
    const [state, setState] = useState<{ key: string; result?: Result<T>; error?: string }>()
    useEffect(() => {
        const controller = new AbortController()
        api<T>(path, { signal: controller.signal })
            .then((result) => {
                if (!controller.signal.aborted) setState({ key, result })
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) setState({ key, error: message(error) })
            })
        return () => controller.abort()
    }, [key, path])

    return state?.key === key ? state : undefined
}
