import type { Certificate } from './types'

type CertificateHours = Pick<Certificate, 'activityId' | 'hours' | 'status'>

/**
 * Soma as horas declaradas dos certificados aprovados de uma atividade.
 * Sem status = dado anterior ao fluxo de avaliação, conta como aprovado (mesma regra do computeUsage).
 * Rascunho, em análise e reprovado não entram.
 */
export function getApprovedSubmittedHours(certificates: CertificateHours[], activityId: number): number {
  return certificates
    .filter(c => c.activityId === activityId && (!c.status || c.status === 'approved'))
    .reduce((sum, c) => sum + c.hours, 0)
}

/** O aviso "Limite atingido" aparece quando as horas aprovadas passam do limite da atividade. */
export function isActivityLimitReached(approvedHours: number, maxHours: number): boolean {
  return approvedHours > maxHours
}
