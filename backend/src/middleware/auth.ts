import type { NextFunction, Request, Response } from 'express'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { config } from '../config.js'
import type { AuthUser } from '../types.js'

const JWKS = createRemoteJWKSet(new URL(config.keycloak.jwksUri))

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing bearer token' })
    return
  }

  try {
    const token = header.slice('Bearer '.length)
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: config.keycloak.issuer,
    })

    const clientId = typeof payload.azp === 'string' ? payload.azp : undefined
    if (clientId && clientId !== config.keycloak.clientId) {
      res.status(401).json({ error: 'Token was not issued for this application' })
      return
    }

    const subject = [payload.sub, payload.preferred_username, payload.email].find(
      (value): value is string => typeof value === 'string' && value.length > 0,
    )

    if (!subject) {
      res.status(401).json({ error: 'Token is missing subject' })
      return
    }

    const user: AuthUser = {
      sub: subject,
      preferred_username:
        typeof payload.preferred_username === 'string' ? payload.preferred_username : undefined,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      name: typeof payload.name === 'string' ? payload.name : undefined,
      azp: clientId,
    }

    req.user = user
    next()
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' })
  }
}
