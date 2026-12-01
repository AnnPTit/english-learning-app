-- Add a separate state for Todo items the user chooses to skip.
ALTER TABLE "Todo" ADD COLUMN "skipped" BOOLEAN NOT NULL DEFAULT false;
