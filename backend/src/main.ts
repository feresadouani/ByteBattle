import { config as loadDotenv } from 'dotenv';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as cookieParser from 'cookie-parser';
import { resolve } from 'path';
import { AppModule } from './app.module';

loadDotenv({ path: resolve(__dirname, '../.env'), quiet: true });

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  app.enableCors({
    origin: true,
    credentials: true,
  });
  app.use((req, res, next) => {
    // Skip logging static assets (e.g. default avatar) to avoid noise; they are cached
    if (!req.url.startsWith('/public/')) {
      console.log(`[REQUEST] ${req.method} ${req.url}`);
    }
    next();
  });
  console.log('Attempting to listen on port 3000...');
  await app.listen(process.env.PORT ?? 3000);
  console.log(`Application is running on: ${await app.getUrl()}`);
}
bootstrap().catch(err => {
  console.error('Bootstrap failed:', err);
});
