import { Injectable, Logger, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

@Injectable()
export class AuditMiddleware implements NestMiddleware {
  private readonly logger = new Logger(AuditMiddleware.name);

  use(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      const auditLog = {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        duration,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        userId: (req as unknown as { user?: { id: string } }).user?.id,
      };

      const isSensitive = ['login', 'register', 'logout', 'password'].some((op) =>
        req.path.toLowerCase().includes(op)
      );

      if (process.env.AUDIT_LOG_ENABLED === 'true') {
        if (isSensitive) {
          this.logger.log({ ...auditLog, type: 'SENSITIVE' });
        } else {
          this.logger.debug({ ...auditLog, type: 'NORMAL' });
        }
      }
    });

    next();
  }
}
