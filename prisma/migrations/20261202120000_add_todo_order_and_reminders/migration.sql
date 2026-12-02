ALTER TABLE "Todo" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Todo" ADD COLUMN "remindAt" DATETIME;
ALTER TABLE "Todo" ADD COLUMN "remindedAt" DATETIME;

CREATE INDEX "Todo_userId_date_sortOrder_idx" ON "Todo"("userId", "date", "sortOrder");
CREATE INDEX "Todo_completed_skipped_remindAt_remindedAt_idx" ON "Todo"("completed", "skipped", "remindAt", "remindedAt");
