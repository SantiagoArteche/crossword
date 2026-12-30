import { HttpException, type HttpStatus } from '@nestjs/common';
import type { ApiError, ErrorCode } from '@tintas/contracts';

export class ApiException extends HttpException {
  constructor(status: HttpStatus, code: ErrorCode) {
    super({ code } satisfies ApiError, status);
  }
}
