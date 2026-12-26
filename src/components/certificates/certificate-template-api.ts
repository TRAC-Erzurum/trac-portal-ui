// Stub: owned by UI-1.
import type { CertificateTemplateElementPayload } from '@/components/certificates/certificate-template-defaults'
import type { CertificateTemplate } from '@/types/certificate'

export function listCertificateTemplates(_branchId: string): Promise<CertificateTemplate[]> {
  throw new Error('stub')
}

export function copyCertificateTemplate(
  _branchId: string,
  _id: string,
  _body?: { name?: string; elements?: CertificateTemplateElementPayload[]; imagePath?: string },
): Promise<CertificateTemplate> {
  throw new Error('stub')
}
