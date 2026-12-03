import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { dataSourceOptions, entities } from './database/data-source';
import { AuthGuard } from './auth/auth.guard';
import { MongoIdInterceptor } from './common/id.interceptor';
import { AllExceptionsFilter } from './common/http-exception.filter';
import { AdminsController } from './admins/admins.controller';
import { AdminBootstrapService } from './admins/admin-bootstrap.service';
import { LanguagesController } from './languages/languages.controller';
import { CategoriesController } from './categories/categories.controller';
import { AuthorsController } from './authors/authors.controller';
import { CoursesController } from './courses/courses.controller';
import { LessonsController } from './courses/lessons.controller';
import { FilesController } from './files/files.controller';
import { HealthController } from './health.controller';
import { CurriculumsController } from './curriculums/curriculums.controller';
import { SubjectsController } from './subjects/subjects.controller';
import { LevelsController } from './levels/levels.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...dataSourceOptions(),
        // Creates/updates the schema on an empty database at startup.
        migrationsRun: true,
      }),
    }),
    TypeOrmModule.forFeature(entities),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET');
        if (!secret) throw new Error('JWT_SECRET is not set');
        return { secret, signOptions: { expiresIn: (config.get<string>('JWT_EXPIRES_IN') || '15d') as any } };
      },
    }),
  ],
  controllers: [
    HealthController,
    AdminsController,
    LanguagesController,
    CategoriesController,
    AuthorsController,
    CoursesController,
    LessonsController,
    FilesController,
    CurriculumsController,
    SubjectsController,
    LevelsController,
  ],
  providers: [
    AdminBootstrapService,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_INTERCEPTOR, useClass: MongoIdInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
