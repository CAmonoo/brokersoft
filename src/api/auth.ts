import type { NextFunction, Request, Response } from 'express';

export type FirebaseIdentity = { uid: string; email?: string };
export type VerifyFirebaseIdToken = (token: string) => Promise<FirebaseIdentity>;

export interface AuthenticatedRequest extends Request {
  firebaseUser?: FirebaseIdentity;
}

export function createFirebaseAuthMiddleware(verifyIdToken: VerifyFirebaseIdToken) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const authorization = req.header('Authorization');
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Authentication is required.' });
      return;
    }

    try {
      (req as AuthenticatedRequest).firebaseUser = await verifyIdToken(token);
      next();
    } catch (error) {
      const errorCode = error && typeof error === 'object' && 'code' in error
        ? String(error.code)
        : '';
      if (['auth/argument-error', 'auth/invalid-id-token', 'auth/id-token-expired'].includes(errorCode)) {
        res.status(401).json({ error: 'The authentication token is invalid or expired.' });
        return;
      }

      console.error('Firebase authentication verification failed:', error);
      res.status(503).json({ error: 'Authentication service is temporarily unavailable.' });
    }
  };
}
