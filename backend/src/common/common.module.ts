import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AllExceptionsFilter } from './filters/all-exceptions.filter';
import { SanitizedLoggerService } from './logger/sanitized-logger.service';

@Global()
@Module({
  providers: [
    SanitizedLoggerService,
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
  exports: [SanitizedLoggerService],
})
export class CommonModule {}
