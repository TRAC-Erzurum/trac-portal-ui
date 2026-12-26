import type { CertificateTemplateElementPayload } from '@/components/certificates/certificate-template-defaults'
import { api } from '@/lib/api'
import type { CertificateTemplate } from '@/types/certificate'

const base = (branchId: string) => `/branches/${branchId}/certificate-templates`

export function listCertificateTemplates(branchId: string): Promise<CertificateTemplate[]> {
  return api.get<CertificateTemplate[]>(base(branchId))
}

/** How many çevrims, çevrim plans and contests use the template. */
export function getCertificateTemplateUsage(
  branchId: string,
  id: string,
): Promise<{ nets: number; schedulers: number; contests: number }> {
  return api.get(`${base(branchId)}/${id}/usage`)
}

/** The copy gets its own background file unless `imagePath` names a newly uploaded one. */
export function copyCertificateTemplate(
  branchId: string,
  id: string,
  body?: { name?: string; elements?: CertificateTemplateElementPayload[]; imagePath?: string },
): Promise<CertificateTemplate> {
  return api.post<CertificateTemplate>(`${base(branchId)}/${id}/copy`, body ?? {})
}
