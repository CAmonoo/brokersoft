import type { NextFunction, Request, Response } from 'express';

export type AuthIdentity = { uid: string; email?: string };
export type VerifyAccessToken = (token: string) => Promise<AuthIdentity>;

export interface AuthenticatedRequest extends Request {
  authUser?: AuthIdentity;
}

export function createSupabaseAuthMiddleware(verifyAccessToken: VerifyAccessToken) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const authorization = req.header('Authorization');
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Authentication is required.' });
      return;
    }

    try {
      (req as AuthenticatedRequest).authUser = await verifyAccessToken(token);
      next();
    } catch (error) {
      const errorCode = error && typeof error === 'object' && 'code' in error
        ? String(error.code)
        : '';
      if (['401', '403', 'auth/invalid-jwt', 'auth/token-expired'].includes(errorCode)) {
        res.status(401).json({ error: 'The authentication token is invalid or expired.' });
        return;
      }

      console.error('Supabase authentication verification failed:', error);
      res.status(503).json({ error: 'Authentication service is temporarily unavailable.' });
    }
  };
}
