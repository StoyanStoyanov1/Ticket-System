import { Module } from '@nestjs/common';
import { DatabaseModule } from '@app/database';
import { CategoriesModule } from './categories/categories.module.js';
import { LocationsModule } from './locations/locations.module.js';
import { CreateCategoriesAndLocations1798035000000 } from './migrations/1798035000000-create-categories-and-locations.js';

@Module({
  imports: [
    DatabaseModule.forService('EVENT_DB_URL', [
      CreateCategoriesAndLocations1798035000000,
    ]),
    CategoriesModule,
    LocationsModule,
  ],
})
export class EventServiceModule {}
