import { Module } from '@nestjs/common';
import { ActivityLogModule } from '@/modules/activity-log/activity-log.module';
import { AppraisalsController } from './appraisals.controller';
import { AppraisalsService } from './appraisals.service';
import { NotificationsModule } from '@/modules/notifications/notifications.module';

@Module({
  imports: [NotificationsModule, ActivityLogModule],
  controllers: [AppraisalsController],
  providers: [AppraisalsService],
  exports: [AppraisalsService],
})
export class AppraisalsModule {}
