import dotenv from 'dotenv'
import path from 'node:path'

const nodeEnv = process.env.NODE_ENV === 'production' ? 'production' : 'development'

dotenv.config({ path: path.resolve(process.cwd(), `.env.${nodeEnv}`) })

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

export const config = {
  nodeEnv,
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: required('DATABASE_URL', 'postgres://app:app@localhost:5432/app'),
  corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  keycloak: {
    issuer: required('KEYCLOAK_ISSUER', 'http://localhost:8080/realms/app'),
    jwksUri: required(
      'KEYCLOAK_JWKS_URI',
      'http://localhost:8080/realms/app/protocol/openid-connect/certs',
    ),
    clientId: required('KEYCLOAK_CLIENT_ID', 'frontend'),
  },
}
