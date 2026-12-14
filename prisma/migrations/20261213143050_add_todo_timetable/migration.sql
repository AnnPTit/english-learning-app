-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Todo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "skipped" BOOLEAN NOT NULL DEFAULT false,
    "date" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "remindAt" DATETIME,
    "remindedAt" DATETIME,
    "repeatUntilCompleted" BOOLEAN NOT NULL DEFAULT false,
    "inTimetable" BOOLEAN NOT NULL DEFAULT false,
    "startTime" TEXT,
    "endTime" TEXT,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Todo_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Todo" ("completed", "createdAt", "date", "id", "remindAt", "remindedAt", "repeatUntilCompleted", "skipped", "sortOrder", "title", "userId") SELECT "completed", "createdAt", "date", "id", "remindAt", "remindedAt", "repeatUntilCompleted", "skipped", "sortOrder", "title", "userId" FROM "Todo";
DROP TABLE "Todo";
ALTER TABLE "new_Todo" RENAME TO "Todo";
CREATE INDEX "Todo_userId_date_sortOrder_idx" ON "Todo"("userId", "date", "sortOrder");
CREATE INDEX "Todo_completed_skipped_remindAt_remindedAt_idx" ON "Todo"("completed", "skipped", "remindAt", "remindedAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
