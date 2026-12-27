import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

/** Gives framework and unexpected errors the same body as the ones in api-errors.ts. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const body = exception.getResponse();
      const hasCode = typeof body === 'object' && 'code' in body;
      response
        .status(statusCode)
        .json(hasCode ? body : { statusCode, code: HttpStatus[statusCode], message: exception.message });
      return;
    }

    // The cause stays in the log: it may contain SQL or connection details.
    this.logger.error(exception);
    response
      .status(500)
      .json({ statusCode: 500, code: 'INTERNAL_ERROR', message: 'Something went wrong on the server' });
  }
}
