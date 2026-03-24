import type { ApiResponse } from '@monorepo/types';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errors: Record<string, string[]> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        const res = exceptionResponse as Record<string, unknown>;
        message = (res.message as string) || message;

        // Handle validation errors
        if (Array.isArray(res.message)) {
          errors = this.formatValidationErrors(res.message);
          message = 'Validation failed';
        }
      }
    }

    // Log with appropriate severity
    if (status >= 500) {
      this.logger.error(
        `${status} - ${message}`,
        exception instanceof Error ? exception.stack : ''
      );
    } else if (status >= 400) {
      // Don't warn on 404/401/403 to reduce noise in dev console
      if (
        status === HttpStatus.NOT_FOUND ||
        status === HttpStatus.UNAUTHORIZED ||
        status === HttpStatus.FORBIDDEN
      ) {
        this.logger.debug(`${status} - ${message}`);
      } else {
        this.logger.warn(`${status} - ${message}`);
      }
    }

    const errorResponse: ApiResponse<null> = {
      success: false,
      error: {
        code: `HTTP_${status}`,
        message,
        ...(errors && { details: errors }),
      },
    };

    response.status(status).json(errorResponse);
  }

  private formatValidationErrors(messages: string[]): Record<string, string[]> {
    const errors: Record<string, string[]> = {};
    for (const msg of messages) {
      const [field, ...rest] = msg.split(' ');
      const fieldName = field.toLowerCase();
      if (!errors[fieldName]) {
        errors[fieldName] = [];
      }
      errors[fieldName].push(rest.join(' ') || msg);
    }
    return errors;
  }
}
