import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getApprovedSubmittedHours, isActivityLimitReached } from '../src/lib/activityLimit.ts'

// Dados fictícios: atividade 10 com limite de 20h.
const LIMITE = 20

test('rascunho, em análise e reprovado não contam para o aviso', () => {
  const certs = [
    { activityId: 10, hours: 30, status: 'draft' },
    { activityId: 10, hours: 25, status: 'pending' },
    { activityId: 10, hours: 40, status: 'rejected' },
  ]
  const aprovadas = getApprovedSubmittedHours(certs, 10)
  assert.equal(aprovadas, 0)
  assert.equal(isActivityLimitReached(aprovadas, LIMITE), false)
})

test('aprovadas acima do limite mostram o aviso', () => {
  const certs = [
    { activityId: 10, hours: 15, status: 'approved' },
    { activityId: 10, hours: 15, status: 'approved' },
    { activityId: 10, hours: 50, status: 'pending' },
  ]
  const aprovadas = getApprovedSubmittedHours(certs, 10)
  assert.equal(aprovadas, 30)
  assert.equal(isActivityLimitReached(aprovadas, LIMITE), true)
})

test('aprovadas iguais ao limite não mostram o aviso', () => {
  const certs = [{ activityId: 10, hours: 20, status: 'approved' }]
  assert.equal(isActivityLimitReached(getApprovedSubmittedHours(certs, 10), LIMITE), false)
})

test('certificado sem status (dado antigo) conta como aprovado', () => {
  const certs = [{ activityId: 10, hours: 25 }]
  assert.equal(getApprovedSubmittedHours(certs, 10), 25)
})

test('certificados de outra atividade não entram na soma', () => {
  const certs = [
    { activityId: 11, hours: 99, status: 'approved' },
    { activityId: 10, hours: 5, status: 'approved' },
  ]
  assert.equal(getApprovedSubmittedHours(certs, 10), 5)
})
