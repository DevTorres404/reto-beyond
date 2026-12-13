import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601 } from 'class-validator';

export class SyncChangesQueryDto {
  @ApiProperty({
    description:
      'UTC ISO-8601 timestamp used as an exclusive lower bound for incremental delta synchronization.',
    example: '2026-03-10T12:00:00.000Z',
  })
  @IsISO8601({ strict: true })
  since!: string;
}
