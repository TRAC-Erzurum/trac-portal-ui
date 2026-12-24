import { onScopeDispose, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import QRCode from 'qrcode'
import { api, API_BASE } from '@/lib/api'
import { translateError } from '@/i18n'

/**
 * Share link of a net report: QR sheet on wide screens (closed when the link is opened),
 * navigation to the report on narrow ones. Bind the returned state to `ShareReportSheet`.
 */
export function useReportShare(netId: () => string | undefined, isBusy: () => boolean = () => false) {
  const { t } = useI18n()
  const isSharing = ref(false)
  const shareDialogOpen = ref(false)
  const shareToken = ref('')
  const shareUrl = ref('')
  const shareQrDataUrl = ref('')
  let eventSource: EventSource | null = null

  function disconnect() {
    eventSource?.close()
    eventSource = null
  }

  function connect() {
    if (eventSource) return
    const es = new EventSource(`${API_BASE}/net/report/share/sse`)
    es.onmessage = (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as { token?: string }
        if (data?.token && shareDialogOpen.value && shareToken.value === data.token) {
          toast.success(t('netDetail.shareLinkOpened'))
          shareDialogOpen.value = false
        }
      } catch {
        // ignore parse errors
      }
    }
    es.onerror = disconnect
    eventSource = es
  }

  watch(shareDialogOpen, (open) => {
    if (open) connect()
    else disconnect()
  })
  onScopeDispose(disconnect)

  async function openShareFlow() {
    const id = netId()
    if (!id || isSharing.value || isBusy()) return
    isSharing.value = true
    try {
      const data = await api.post<{ token: string }>(`/net/${id}/report/share`)
      const url = `${window.location.origin}/share-report/${data.token}`
      shareToken.value = data.token
      shareUrl.value = url
      if (window.innerWidth >= 1024) {
        shareQrDataUrl.value = await QRCode.toDataURL(url, { width: 256, margin: 1 })
        shareDialogOpen.value = true
      } else {
        window.location.href = url
      }
    } catch (e: unknown) {
      if ((e as Error)?.name === 'AbortError') return
      toast.error(translateError((e as { message?: string })?.message ?? 'error.serverError'))
    } finally {
      isSharing.value = false
    }
  }

  return { isSharing, shareDialogOpen, shareUrl, shareQrDataUrl, openShareFlow }
}
