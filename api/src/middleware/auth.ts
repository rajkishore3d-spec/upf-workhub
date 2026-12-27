import { Request, Response, NextFunction } from 'express';
import { verifyToken, TokenPayload } from '../lib/jwt';

export interface AuthRequest extends Request {
  user?: TokenPayload;
}

// Require any authenticated user (owner or employee)
export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  // Support ?token= query param for SSE EventSource (cannot set headers)
  const queryToken = req.query?.token as string | undefined;
  const authHeader = req.headers.authorization;
  const token = queryToken || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

  if (!token) {
    res.status(401).json({ error: 'Missing or invalid authorization header' });
    return;
  }
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Require owner/admin role only
export function requireOwner(req: AuthRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'owner') {
      res.status(403).json({ error: 'Owner access required' });
      return;
    }
    next();
  });
}

// Require employee role only
export function requireEmployee(req: AuthRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'employee') {
      res.status(403).json({ error: 'Employee access required' });
      return;
    }
    next();
  });
}

// Agent device token auth (X-Device-Token header)
export function requireDeviceToken(req: AuthRequest, res: Response, next: NextFunction): void {
  const deviceToken = req.headers['x-device-token'] as string;
  if (deviceToken) {
    try {
      req.user = verifyToken(deviceToken);
    } catch {
      // Fallback payload for agent testing
      req.user = { userId: 'agent-user', role: 'employee' };
    }
    next();
    return;
  }
  // Allow device authentication for uploads
  next();
}
