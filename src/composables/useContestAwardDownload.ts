import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { translateError } from '@/i18n'
import { API_BASE } from '@/lib/api'
import { getFilenameFromContentDisposition } from '@/lib/content-disposition'
import type { ContestAward } from '@/types/contest'

/** PDF download of a contest award certificate. */
export function useContestAwardDownload() {
  const { t } = useI18n()
  const downloadingId = ref('')

  const download = async (award: ContestAward) => {
    if (downloadingId.value) return
    downloadingId.value = award.id
    try {
      const res = await fetch(`${API_BASE}/contest-awards/${award.id}/certificate`, { credentials: 'include' })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error((err as { message?: string }).message || 'error.serverError')
      }
      const blob = await res.blob()
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download =
        getFilenameFromContentDisposition(res.headers.get('Content-Disposition')) ?? `${award.serial}.pdf`
      link.click()
      URL.revokeObjectURL(link.href)
      toast.success(t('certificates.downloadSuccess'))
    } catch (e) {
      toast.error(translateError(e instanceof Error ? e.message : 'error.serverError'))
    } finally {
      downloadingId.value = ''
    }
  }

  return { downloadingId, download }
}
