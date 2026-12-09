import 'reflect-metadata';
import { createServer } from 'node:http';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { PayrollService } from './payroll.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule);
  const payroll = app.get(PayrollService);

  // Minimal health endpoint so the worker can be previewed and probed.
  const host = process.env.HOST ?? '127.0.0.1';
  const port = Number(process.env.PORT ?? 3000);
  const server = createServer((_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(payroll.status()));
  });
  server.listen(port, host);

  app.enableShutdownHooks();
  process.on('SIGTERM', () => server.close());
}

void bootstrap();
