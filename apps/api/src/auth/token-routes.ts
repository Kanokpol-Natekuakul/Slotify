import { loginRequest, refreshRequest } from '@slotify/shared'
import type { FastifyInstance } from 'fastify'
import type { AppDeps } from '../deps'
import { checkCredentials } from './credentials'
import { issueTokens, revokeTokens, rotateTokens } from './tokens'

export function registerTokenRoutes(app: FastifyInstance, deps: AppDeps) {
  app.post('/api/token', async (request) => {
    const { email, password } = loginRequest.parse(request.body)
    const user = await checkCredentials(deps.db, email, password)
    return issueTokens(deps, user.id)
  })

  app.post('/api/token/refresh', (request) => rotateTokens(deps, refreshRequest.parse(request.body).refreshToken))

  app.post('/api/token/revoke', async (request, reply) => {
    await revokeTokens(deps, refreshRequest.parse(request.body).refreshToken)
    return reply.status(204).send()
  })
}
