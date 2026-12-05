import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/keepalive.mjs'

let calls

beforeEach(() => {
  calls = []
  process.env.CRON_SECRET = 'segredo-de-teste'
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://exemplo.supabase.co'
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-de-teste'
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), method: init.method ?? 'GET' })
    return { ok: true, status: 200 }
  }
})

async function run(authorization) {
  const res = { status(code) { this.code = code; return this }, end() {} }
  await handler({ headers: { authorization } }, res)
  return res.code
}

test('recusa chamada sem o segredo', async () => {
  assert.equal(await run(undefined), 401)
  assert.equal(await run('Bearer errado'), 401)
  assert.equal(calls.length, 0)
})

test('recusa tudo se CRON_SECRET nao estiver configurado', async () => {
  delete process.env.CRON_SECRET
  assert.equal(await run('Bearer undefined'), 401)
  assert.equal(calls.length, 0)
})

test('com o segredo, grava o heartbeat e le varias vezes', async () => {
  assert.equal(await run('Bearer segredo-de-teste'), 204)
  assert.equal(calls.filter((c) => c.method === 'POST' && c.url.endsWith('/rpc/keepalive_ping')).length, 5)
  assert.equal(calls.filter((c) => c.method === 'GET').length, 5)
})

test('responde 502 quando o Supabase falha', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 503 })
  assert.equal(await run('Bearer segredo-de-teste'), 502)
})
