import cron from 'node-cron';
import { storage } from './storage';

export function startCronJobs() {
  cron.schedule('0 0 * * *', async () => {
    try {
      const expired = await storage.expireLockedEntries();
      console.log(`[CRON] Daily expiry check: ${expired} locked entries expired`);
    } catch (e) {
      console.error('[CRON] Expiry check failed:', e);
    }
  });

  cron.schedule('0 0 1 * *', async () => {
    try {
      await storage.resetMonthlyKts();
      console.log('[CRON] Monthly KTS reset completed');
    } catch (e) {
      console.error('[CRON] Monthly KTS reset failed:', e);
    }
  });

  cron.schedule('0 0 */15 * *', async () => {
    try {
      const rotated = await storage.rotateAnonIds();
      console.log(`[CRON] Anonymous ID rotation: ${rotated} IDs rotated`);
    } catch (e) {
      console.error('[CRON] Anon ID rotation failed:', e);
    }
  });

  console.log('[CRON] Scheduled: daily expiry, monthly KTS reset, 15-day anon rotation');
}
