import type { UserRole } from './types'

export type LoginArea = 'student' | 'supervisor'

// Cada conta so entra pela propria area. A regra e de apresentacao: quem protege os
// dados e o RLS do Supabase, que decide pelo papel real em user_roles, nao pela tela.
export function loginAreaError(area: LoginArea, role: UserRole): string | null {
  if (area === 'student' && role === 'supervisor') {
    return 'Esta conta é de supervisor. Use a opção Sou supervisor.'
  }
  if (area === 'supervisor' && role !== 'supervisor') {
    return 'Esta conta não tem permissão de supervisor.'
  }
  return null
}
