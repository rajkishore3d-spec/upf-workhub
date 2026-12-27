import fs from 'fs';
import path from 'path';
import { prisma } from '../lib/prisma';

/**
 * Screenshot Retention & Cleanup Service (PRD §17)
 * Automatically purges expired screenshots older than configured retention period
 * (7, 30, 60 days) and deletes physical files from storage.
 */
export async function runScreenshotCleanup(): Promise<{ deletedCount: number }> {
  console.log('[Cleanup Service] Running screenshot retention check...');
  const now = new Date();

  try {
    // Find all expired screenshots where retainUntil <= now
    const expiredScreenshots = await prisma.screenshot.findMany({
      where: {
        retainUntil: { lte: now },
      },
    });

    if (expiredScreenshots.length === 0) {
      console.log('[Cleanup Service] No expired screenshots to delete.');
      return { deletedCount: 0 };
    }

    console.log(`[Cleanup Service] Found ${expiredScreenshots.length} expired screenshots to purge.`);

    let deletedFiles = 0;

    for (const s of expiredScreenshots) {
      // If local file path, delete physical file from disk
      if (s.fileUrl && s.fileUrl.startsWith('/uploads/')) {
        const relativePath = s.fileUrl.replace(/^\//, '');
        const absolutePath = path.join(process.cwd(), relativePath);
        if (fs.existsSync(absolutePath)) {
          try {
            fs.unlinkSync(absolutePath);
            deletedFiles++;
          } catch (err) {
            console.error(`[Cleanup Service] Failed to delete file: ${absolutePath}`, err);
          }
        }
      }
    }

    // Delete records from DB
    const ids = expiredScreenshots.map(s => s.id);
    const deleteResult = await prisma.screenshot.deleteMany({
      where: { id: { in: ids } },
    });

    // Create Audit Log
    await prisma.auditLog.create({
      data: {
        action: 'screenshot_retention_cleanup',
        details: {
          expiredCount: expiredScreenshots.length,
          deletedDbRecords: deleteResult.count,
          deletedPhysicalFiles: deletedFiles,
          timestamp: now.toISOString(),
        },
      },
    });

    console.log(`[Cleanup Service] Successfully purged ${deleteResult.count} screenshot records and ${deletedFiles} physical files.`);
    return { deletedCount: deleteResult.count };
  } catch (err) {
    console.error('[Cleanup Service] Retention cleanup error:', err);
    throw err;
  }
}
