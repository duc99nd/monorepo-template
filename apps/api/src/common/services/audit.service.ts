import { Injectable, Logger } from '@nestjs/common';

interface AuditLog {
  method: string;
  path: string;
  statusCode: number;
  duration: number;
  ip?: string;
  userAgent?: string;
  userId?: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);
  private readonly enabled: boolean;
  private readonly logSensitive: boolean;

  constructor() {
    this.enabled = process.env.AUDIT_LOG_ENABLED === 'true';
    this.logSensitive = process.env.AUDIT_LOG_SENSITIVE_OPERATIONS === 'true';
  }

  logOperation(log: AuditLog): void {
    if (!this.enabled) {
      return;
    }

    this.logger.log(
      JSON.stringify({
        type: 'REQUEST',
        method: log.method,
        path: log.path,
        statusCode: log.statusCode,
        duration: log.duration,
        ip: log.ip,
        userId: log.userId,
        timestamp: new Date().toISOString(),
      })
    );
  }

  logSensitiveOperation(log: AuditLog): void {
    if (!this.enabled || !this.logSensitive) {
      return;
    }

    this.logger.warn(
      JSON.stringify({
        type: 'SENSITIVE_REQUEST',
        method: log.method,
        path: log.path,
        statusCode: log.statusCode,
        duration: log.duration,
        ip: log.ip,
        userId: log.userId,
        timestamp: new Date().toISOString(),
      })
    );
  }

  logSecurityEvent(event: {
    type: string;
    userId?: string;
    ip: string;
    details: Record<string, unknown>;
  }): void {
    if (!this.enabled) {
      return;
    }

    this.logger.error(
      JSON.stringify({
        type: 'SECURITY_EVENT',
        event: event.type,
        userId: event.userId,
        ip: event.ip,
        details: event.details,
        timestamp: new Date().toISOString(),
      })
    );
  }
}
