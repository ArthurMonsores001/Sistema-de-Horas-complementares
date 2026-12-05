// Segundo agendador do keepalive (Vercel Cron). O primeiro e o GitHub Actions.
// Funcao fora do Next porque o app usa output: 'export' (sem rotas de API).

const ROUNDS = 5

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET
  // A Vercel envia este header nas chamadas de cron. Sem segredo configurado, nega tudo.
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).end()
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  const request = async (path, init) => {
    const response = await fetch(`${url}/rest/v1/${path}`, { ...init, headers, signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`)
  }

  try {
    for (let i = 0; i < ROUNDS; i++) {
      await request('rpc/keepalive_ping', { method: 'POST', body: '{}' })
      await request('certificates?select=id&limit=1', {})
    }
  } catch (error) {
    console.error('keepalive:', error.message)
    return res.status(502).end()
  }
  return res.status(204).end()
}
