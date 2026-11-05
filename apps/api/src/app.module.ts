import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './modules/health/health.module';
import { DatabaseModule } from './database/database.module';

function validateEnvironment(values: Record<string, unknown>): Record<string, unknown> {
  const port = Number(values.API_PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('API_PORT must be an integer between 1 and 65535');
  }
  if (typeof values.DATABASE_URL !== 'string' || values.DATABASE_URL.length === 0) {
    throw new Error('DATABASE_URL is required');
  }
  return { ...values, API_PORT: port };
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    DatabaseModule,
    HealthModule,
  ],
})
export class AppModule {}
