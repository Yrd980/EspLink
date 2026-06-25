import cron from 'node-cron';
import { lt } from 'drizzle-orm';
import { db } from '../config/database';
import { usageLogs } from '../db/schema';

function start() {
  cron.schedule('0 2 * * *', async () => {
    try {
      const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const result = await db.delete(usageLogs).where(lt(usageLogs.timestamp, cutoff)).returning({ id: usageLogs.id });
      console.log(`[Cleanup] 删除了 ${result.length} 条7天前的用量明细`);
    } catch (err) {
      console.error('[Cleanup] 错误:', (err as Error).message);
    }
  });
}

export default { start };
