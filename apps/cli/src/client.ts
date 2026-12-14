import { errorResponse, tokenPair, type TokenPair } from '@slotify/shared'

export interface TokenStore {
  load(): Promise<TokenPair | undefined>
  save(tokens: TokenPair | undefined): Promise<void>
}

async function readError(res: Response) {
  const parsed = errorResponse.safeParse(await res.json().catch(() => null))
  return new Error(parsed.success ? parsed.data.error.message : `request failed (${res.status})`)
}

export function createClient(baseUrl: string, store: TokenStore) {
  const post = (path: string, body: unknown) =>
    fetch(`${baseUrl}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

  async function saveTokens(res: Response) {
    if (!res.ok) throw await readError(res)
    const tokens = tokenPair.parse(await res.json())
    await store.save(tokens)
    return tokens
  }

  /** เรียก API ด้วย access token ถ้าหมดอายุจะแลกใบใหม่แล้วลองอีกครั้งเดียว */
  async function request(path: string, body?: unknown): Promise<unknown> {
    let tokens = await store.load()
    if (!tokens) throw new Error('not signed in, run: login <email>')
    const send = (accessToken: string) =>
      fetch(`${baseUrl}${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { authorization: `Bearer ${accessToken}`, ...(body !== undefined && { 'content-type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      })

    let res = await send(tokens.accessToken)
    if (res.status === 401) {
      tokens = await saveTokens(await post('/api/token/refresh', { refreshToken: tokens.refreshToken }))
      res = await send(tokens.accessToken)
    }
    if (!res.ok) throw await readError(res)
    return res.json()
  }

  return {
    request,
    async login(email: string, password: string) {
      await saveTokens(await post('/api/token', { email, password }))
    },
    async logout() {
      const tokens = await store.load()
      if (tokens) await post('/api/token/revoke', { refreshToken: tokens.refreshToken })
      await store.save(undefined)
    },
  }
}
