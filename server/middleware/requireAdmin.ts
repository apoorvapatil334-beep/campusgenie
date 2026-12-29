import type { NextFunction, Request, Response } from 'express';

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.authUser) {
    return res.status(401).json({
      error: 'Authentication required. Please sign in to continue.',
    });
  }

  if (req.authUser.role !== 'admin' && !req.authUser.isBootstrappedAdmin) {
    return res.status(403).json({
      error: 'Administrator privileges are required to access database and AI service settings.',
      code: 'ADMIN_REQUIRED',
    });
  }

  next();
}
