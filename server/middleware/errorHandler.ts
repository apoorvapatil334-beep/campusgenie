import type { NextFunction, Request, Response } from 'express';

export interface ApiError extends Error {
  status?: number;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const message = err instanceof Error ? err.message : 'An unexpected server error occurred.';
  const status = (err as ApiError)?.status || 500;

  console.error('[CampusGenie Server Error]:', message);
  return res.status(status).json({ error: message });
}
