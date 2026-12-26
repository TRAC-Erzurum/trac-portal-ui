import { MAX_UPLOAD_BYTES } from '@/constants/upload'
import { API_BASE } from '@/lib/api'

/** Uploads a background image and returns its path. Throws with an i18n error key as the message. */
export async function uploadCertificateImage(branchId: string, file: File): Promise<string> {
  if (!['image/png', 'image/jpeg'].includes(file.type)) throw new Error('error.invalidCertificateImageType')
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('error.fileTooLarge')

  const formData = new FormData()
  formData.append('file', file)
  const response = await fetch(`${API_BASE}/branches/${branchId}/certificate-templates/upload`, {
    method: 'POST',
    body: formData,
    credentials: 'include',
  })
  const data = (await response.json().catch(() => ({}))) as { imagePath?: string; message?: string }
  if (!response.ok || !data.imagePath) throw new Error(data.message || 'error.somethingWentWrong')
  return data.imagePath
}
