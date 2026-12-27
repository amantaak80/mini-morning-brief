import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  type ValidationError,
} from '@nestjs/common';

// Every error body has the same shape: { statusCode, code, message }.
// Clients branch on `code`; `message` is written for people.

export function validationError(errors: ValidationError[]): BadRequestException {
  const messages = errors.flatMap((error) => Object.values(error.constraints ?? {}));
  return new BadRequestException({
    statusCode: 400,
    code: 'VALIDATION_ERROR',
    message: [...new Set(messages)].join('; '),
  });
}

export function notFound(code: string, message: string): NotFoundException {
  return new NotFoundException({ statusCode: 404, code, message });
}

export function conflict(code: string, message: string): ConflictException {
  return new ConflictException({ statusCode: 409, code, message });
}
