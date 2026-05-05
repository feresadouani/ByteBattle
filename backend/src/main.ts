import { config as loadDotenv } from 'dotenv';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { resolve } from 'path';
import { AppModule } from './app.module';
import type { NextFunction, Request, Response } from 'express';
import { recordHttpRequest } from './metrics/metrics.registry';

// Load .env only in development
if (process.env.NODE_ENV !== 'production') {
  loadDotenv({ path: resolve(__dirname, '../.env') });
}

function collectCorsOrigins(): string[] {
  const origins = new Set<string>([
    'https://leagueofcode.vercel.app',
    'http://localhost:5173',
    'http://192.168.1.194:30008',
    'http://192.168.1.195:30008',
  ]);

  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }

  const single = process.env.FRONTEND_URL?.trim();
  if (single) origins.add(single);
  for (const part of process.env.CORS_ORIGINS?.split(',') ?? []) {
    const o = part.trim();
    if (o) origins.add(o);
  }
  return [...origins];
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const expressApp = app.getHttpAdapter().getInstance() as {
    use: (fn: (req: Request, res: Response, next: NextFunction) => void) => void;
  };
  expressApp.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/metrics' || req.path.startsWith('/socket.io')) {
      next();
      return;
    }
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      recordHttpRequest(req.method, req.path, res.statusCode, start);
    });
    next();
  });

  app.use(cookieParser());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.enableCors({
    origin: collectCorsOrigins(),
    credentials: true,
  });

  // Logging only in dev
  if (process.env.NODE_ENV !== 'production') {
    app.use((req, res, next) => {
      console.log(`[REQUEST] ${req.method} ${req.url}`);
      next();
    });
  }

  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');

  console.log(`Application is running on: ${await app.getUrl()}`);
}

bootstrap().catch(err => {
  console.error('Bootstrap failed:', err);
});