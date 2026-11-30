import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { configureNestvexa } from 'nestvexa';
import { AppModule } from './app.module.js';

const port = Number(process.env['PORT'] ?? 3127);
const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
await configureNestvexa(app);
app.enableShutdownHooks();
await app.listen(port, '127.0.0.1');
console.log(`Extension example: ${await app.getUrl()}`);
