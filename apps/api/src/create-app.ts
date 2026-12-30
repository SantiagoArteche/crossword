import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';

export async function createApp(): Promise<NestExpressApplication> {
  return configureApp(
    await NestFactory.create<NestExpressApplication>(AppModule, { abortOnError: false }),
  );
}
