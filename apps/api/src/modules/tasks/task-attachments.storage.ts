import { join } from 'path';

export const TASK_ATTACHMENTS_SUBDIR = 'task-attachments';

export function taskAttachmentDiskPath(uploadRoot: string, attachmentId: string): string {
  return join(uploadRoot, attachmentId);
}
