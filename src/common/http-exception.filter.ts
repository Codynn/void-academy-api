import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';

// Errors as { success: false, message, error } (the admin shows either field).
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: any, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Something went wrong';
    let extra: Record<string, any> = {};

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body: any = exception.getResponse();
      if (typeof body === 'string') message = body;
      else {
        const m = body?.message;
        message = Array.isArray(m) ? m.join(', ') : m || exception.message;
        const { message: _m, statusCode: _s, error: _e, ...rest } = body || {};
        extra = rest;
      }
    } else if (exception instanceof QueryFailedError && (exception as any).code === '23505') {
      status = HttpStatus.CONFLICT;
      message = 'A record with the same unique value already exists';
    } else if (exception instanceof QueryFailedError && (exception as any).code === '22P02') {
      status = HttpStatus.BAD_REQUEST;
      message = 'Invalid id';
    } else {
      this.logger.error(exception?.message, exception?.stack);
    }

    res.status(status).json({ success: false, message, error: message, ...extra });
  }
}
