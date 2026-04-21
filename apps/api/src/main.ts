import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const apiPrefix = configService.get<string>('API_PREFIX', 'api/v1');
  app.setGlobalPrefix(apiPrefix);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    })
  );

  const corsOrigins = configService.get<string>('CORS_ORIGINS', 'http://localhost:3000');
  app.enableCors({
    origin: corsOrigins.split(','),
    credentials: true,
  });

  const config = new DocumentBuilder()
    .setTitle('Abhaya Pulse API')
    .setDescription('Enterprise Task & Performance Management API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  // Railway, Render, Cloud Run, etc. set PORT; local dev uses API_PORT (default 3001)
  const port = Number(process.env.PORT || configService.get<string>('API_PORT', '3001'));
  await app.listen(port, '0.0.0.0');

  console.log(`🚀 API running on port ${port} (prefix /${apiPrefix})`);
  console.log(`📚 Swagger docs at http://localhost:${port}/docs`);
}

bootstrap();
