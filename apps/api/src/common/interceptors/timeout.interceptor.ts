import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  RequestTimeoutException,
  SetMetadata,
} from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { type Observable, TimeoutError, throwError } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';

export const TIMEOUT_KEY = 'request-timeout';
export const SetTimeout = (ms: number) => SetMetadata(TIMEOUT_KEY, ms);

/**
 * Global request timeout interceptor
 *
 * Default: 30 seconds
 * Can be overridden per route using @SetTimeout(ms) decorator
 */
@Injectable()
export class TimeoutInterceptor {
  private readonly defaultTimeout = 30000; // 30 seconds

  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const timeoutValue =
      this.reflector.get<number>(TIMEOUT_KEY, context.getHandler()) || this.defaultTimeout;

    return next.handle().pipe(
      timeout(timeoutValue),
      catchError((err) => {
        if (err instanceof TimeoutError) {
          return throwError(() => new RequestTimeoutException('Request timeout'));
        }
        return throwError(() => err);
      })
    );
  }
}
