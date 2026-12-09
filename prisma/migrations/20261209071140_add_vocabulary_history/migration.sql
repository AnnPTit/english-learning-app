-- DropIndex
DROP INDEX "Todo_userId_date_idx";

-- CreateTable
CREATE TABLE "VocabSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "lessonJson" TEXT NOT NULL,
    "answersJson" TEXT,
    "gradeJson" TEXT,
    "score" INTEGER,
    "lessonSource" TEXT NOT NULL,
    "gradeSource" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gradedAt" DATETIME,
    CONSTRAINT "VocabSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VocabLearnedWord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "termKey" TEXT NOT NULL,
    "cardId" TEXT,
    "sessionId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL,
    CONSTRAINT "VocabLearnedWord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "VocabSession_userId_createdAt_idx" ON "VocabSession"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "VocabLearnedWord_userId_createdAt_idx" ON "VocabLearnedWord"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "VocabLearnedWord_userId_termKey_key" ON "VocabLearnedWord"("userId", "termKey");
