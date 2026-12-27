import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { config } from 'dotenv';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const envPaths = [
  resolve(process.cwd(), 'apps/backend/.env'),
  resolve(process.cwd(), '.env'),
  resolve(process.cwd(), '../.env'),
];

const envPath = envPaths.find((path) => existsSync(path));

if (!envPath) {
  throw new Error('Backend .env file not found');
}

config({ path: envPath });

console.log('Supabase environment check:', {
  url: !!process.env.SUPABASE_URL,
  anonKey: !!process.env.SUPABASE_ANON_KEY,
  serviceRoleKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
});

console.log('GitHub environment check:', {
  clientId: !!process.env.GITHUB_CLIENT_ID,
  clientSecret: !!process.env.GITHUB_CLIENT_SECRET,
  appId: !!process.env.GITHUB_APP_ID,
});

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.enableCors({
    origin: process.env.FRONTEND_ORIGIN || 'http://localhost:4200',
    credentials: true,
  });

  const port = Number(process.env.PORT) || 3000;

  await app.listen(port);

  console.log(
    `TestPilot AI backend running at http://localhost:${port}`,
  );
}

bootstrap();
