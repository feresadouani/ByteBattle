import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '../auth/public.decorator';
import { renderMetrics } from './metrics.registry';

@Controller()
export class MetricsController {
  @Public()
  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  metrics(): Promise<string> {
    return renderMetrics();
  }
}
