export type AuthUser = {
  sub: string
  preferred_username?: string
  email?: string
  name?: string
  azp?: string
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

export {}
