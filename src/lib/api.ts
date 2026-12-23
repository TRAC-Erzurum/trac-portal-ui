export const API_BASE = import.meta.env.VITE_API_URL

if (!API_BASE) {
  throw new Error('VITE_API_URL environment variable is not set')
}

interface ApiError {
  message: string
  statusCode: number
}

class ApiClient {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`
    
    const headers: Record<string, string> = {
      ...((options.headers as Record<string, string>) || {}),
    }

    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json'
    }

    const config: RequestInit = {
      ...options,
      headers,
      credentials: 'include',
    }

    const response = await fetch(url, config)

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Bir hata oluştu' }))
      throw { message: error.message || 'Bir hata oluştu', statusCode: response.status } as ApiError
    }

    const contentLength = response.headers.get('content-length')
    if (response.status === 204 || contentLength === '0') {
      return {} as T
    }

    const text = await response.text()
    if (!text) {
      return {} as T
    }

    return JSON.parse(text)
  }

  get<T>(endpoint: string) {
    return this.request<T>(endpoint, { method: 'GET' })
  }

  post<T>(endpoint: string, data?: unknown) {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data instanceof FormData ? data : (data ? JSON.stringify(data) : undefined),
    })
  }

  patch<T>(endpoint: string, data?: unknown) {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  put<T>(endpoint: string, data?: unknown) {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  delete<T>(endpoint: string, data?: unknown) {
    return this.request<T>(endpoint, {
      method: 'DELETE',
      body: data ? JSON.stringify(data) : undefined,
    })
  }
}

export const api = new ApiClient(API_BASE)
export type { ApiError }

/** Load state of a detail page: still loading, loaded, record missing (404, or 400 for a malformed id), or failed. */
export type LoadState = 'loading' | 'ready' | 'notFound' | 'error'

/** Maps a failed detail load to `notFound` (404, or 400 for a malformed id) or `error`. */
export function loadFailureState(error: unknown): 'notFound' | 'error' {
  const status = (error as Partial<ApiError> | null)?.statusCode
  return status === 404 || status === 400 ? 'notFound' : 'error'
}
