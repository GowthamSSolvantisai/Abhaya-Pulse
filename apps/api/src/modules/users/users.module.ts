import { Module } from '@nestjs/common';
import { ActivityLogModule } from '@/modules/activity-log/activity-log.module';

import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [ActivityLogModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
