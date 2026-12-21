import { ref, onMounted } from 'vue'
import { API_BASE } from '@/lib/api'

const buildTimeUiVersion =
  typeof import.meta.env.VITE_APP_VERSION === 'string' && import.meta.env.VITE_APP_VERSION.trim()
    ? import.meta.env.VITE_APP_VERSION.trim()
    : ''

const uiVersion = ref<string>(buildTimeUiVersion)
const apiVersion = ref<string>('0.0.0')
const githubRepoUrl = ref<string | null>(null)
const githubIssuesUrl = ref<string | null>(null)
let versionsFetched = false
/** Version written into the image (`/version.json`); empty when unavailable. */
let releaseVersion = ''

async function fetchReleaseVersion() {
  try {
    const res = await fetch('/version.json', { cache: 'no-store' })
    if (!res.ok) return
    // Where the file is missing, the SPA fallback returns index.html, which fails to parse.
    const data = await res.json()
    if (typeof data?.version !== 'string' || !data.version.trim()) return
    releaseVersion = data.version.trim()
    uiVersion.value = releaseVersion
  } catch {
    // Keep the version from health or the build.
  }
}

async function fetchHealth() {
  try {
    const healthUrl = `${API_BASE}/health`
    const res = await fetch(healthUrl, { credentials: 'include' })
    if (res.ok) {
      const data = await res.json()
      const fromApi = typeof data?.uiVersion === 'string' ? data.uiVersion.trim() : ''
      uiVersion.value = releaseVersion || fromApi || buildTimeUiVersion || '0.0.0'
      if (typeof data?.version === 'string') apiVersion.value = data.version
      if (typeof data?.githubRepoUrl === 'string' && data.githubRepoUrl.trim()) {
        githubRepoUrl.value = data.githubRepoUrl.trim()
      }
      if (typeof data?.githubIssuesUrl === 'string' && data.githubIssuesUrl.trim()) {
        githubIssuesUrl.value = data.githubIssuesUrl.trim()
      }
    }
  } catch {
    uiVersion.value = releaseVersion || buildTimeUiVersion || '0.0.0'
    apiVersion.value = '0.0.0'
  }
}

function fetchVersions() {
  if (versionsFetched) return
  versionsFetched = true
  void fetchReleaseVersion()
  void fetchHealth()
}

export function useAppVersion() {
  onMounted(fetchVersions)

  return {
    uiVersion,
    apiVersion,
    githubRepoUrl,
    githubIssuesUrl,
  }
}
