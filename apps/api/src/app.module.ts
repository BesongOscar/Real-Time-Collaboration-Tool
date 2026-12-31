// import { Module } from '@nestjs/common';
// import { AppController } from './app.controller';
// import { AppService } from './app.service';
// import { PrismaModule } from './prisma/prisma.module';

// @Module({
//   imports: [PrismaModule],
//   controllers: [AppController],
//   providers: [AppService],
// })
// export class AppModule {}

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { validateEnv } from './config/env.validation';
import { PrismaModule } from './prisma/prisma.module';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { WorkspacesModule } from './workspaces/workspaces.module';
import {
  THROTTLE_TTL_MS,
  THROTTLE_DEFAULT_LIMIT,
} from './common/throttling.constants';

@Module({
  imports: [
    ConfigModule.forRoot({
      // Configure the ConfigModule to load environment variables and validate them using the validateEnv function.
      isGlobal: true, // Make the configuration module global so that it can be accessed throughout the application without needing to import it in every module.
      cache: true, // Enable caching of the configuration values to improve performance by avoiding repeated reads from the environment variables.
      // Specify the path to the environment files based on the current NODE_ENV. If the environment is 'test', it will load '.env.test' first, followed by '.env'. Otherwise, it will load '.env'.
      envFilePath:
        process.env.NODE_ENV === 'test' ? ['.env.test', '.env'] : ['.env'],
      validate: (config) => validateEnv(config),
    }),
    PrismaModule, // Import the PrismaModule to provide database access and ORM capabilities throughout the application.
    AuthModule, // Import the AuthModule to handle authentication-related functionality, such as user login, registration, and token management.
    ThrottlerModule.forRoot([
      {
        name: 'default', // Set the default name for the throttler module.
        ttl: THROTTLE_TTL_MS,
        limit: THROTTLE_DEFAULT_LIMIT,
      },
    ]),
    WorkspacesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
