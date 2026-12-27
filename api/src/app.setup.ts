import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { validationError } from './common/api-errors.js';
import { ApiExceptionFilter } from './common/api-exception.filter.js';

/** Shared by main.ts and the end-to-end tests, so both run the same app. */
export function configureApp(app: INestApplication): void {
  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      exceptionFactory: validationError,
    }),
  );
}
