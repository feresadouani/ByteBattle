import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  app.enableCors({
    origin: "http://localhost:5173",
    credentials: true
  });
  app.use((req, res, next) => {
    // Skip logging static assets (e.g. default avatar) to avoid noise; they are cached
    if (!req.url.startsWith('/public/')) {
      console.log(`[REQUEST] ${req.method} ${req.url}`);
    }
    next();
  });
  await app.listen(process.env.PORT ?? 3000);
  console.log(`Application is running on: ${await app.getUrl()}`);
}
bootstrap();
