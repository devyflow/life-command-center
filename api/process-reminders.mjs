import { QueueClient } from '@vercel/queue';
import { dispatchReminder } from './_push.mjs';

const { handleNodeCallback } = new QueueClient();
export default handleNodeCallback(dispatchReminder);
