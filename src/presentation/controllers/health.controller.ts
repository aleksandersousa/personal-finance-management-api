import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { HealthResponseDto } from '@presentation/dtos';
import type { Response } from 'express';
import { DataSource } from 'typeorm';

@ApiTags('monitoring')
@Controller('health')
export class HealthController {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  @Get()
  @ApiOperation({
    summary: 'Health check endpoint',
    description:
      'Returns application health status including database connectivity, memory usage, and service availability',
  })
  @ApiResponse({
    status: 200,
    description: 'Application is healthy',
    type: HealthResponseDto,
  })
  @ApiResponse({
    status: 503,
    description: 'Application is unhealthy',
    type: HealthResponseDto,
  })
  async health(
    @Res({ passthrough: true }) res?: Response,
  ): Promise<HealthResponseDto> {
    let database = 'disconnected';
    let status = 'error';

    try {
      await this.dataSource.query('SELECT 1');
      database = 'connected';
      status = 'ok';
    } catch {
      database = 'disconnected';
      status = 'error';
    }

    if (status !== 'ok') {
      res?.status(HttpStatus.SERVICE_UNAVAILABLE);
    }

    return {
      status,
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      database,
      version: process.env.APP_VERSION || '1.0.0',
    };
  }
}
