import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
  @ApiProperty({ enum: ['ok', 'degraded'], example: 'ok' })
  status!: 'ok' | 'degraded';

  @ApiProperty({ enum: ['up', 'down'], example: 'up' })
  database!: 'up' | 'down';

  @ApiProperty({
    description: 'Server timestamp in UTC ISO-8601 format',
    example: '2026-04-01T12:00:00.000Z',
  })
  serverTime!: string;

  @ApiProperty({ example: '0.1.0' })
  version!: string;
}
