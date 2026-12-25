-- AlterTable
ALTER TABLE "AuditLogEntry" ADD COLUMN "changeId" TEXT;

-- AlterTable
ALTER TABLE "Feature" ADD COLUMN "href" TEXT;

-- AlterTable
ALTER TABLE "SiteSettings" ADD COLUMN "wikiHouseRules" TEXT;

-- CreateTable
CREATE TABLE "WikiKey" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,
    "lastUsedAt" DATETIME
);

-- CreateIndex
CREATE UNIQUE INDEX "WikiKey_name_key" ON "WikiKey"("name");

-- CreateIndex
CREATE UNIQUE INDEX "WikiKey_keyHash_key" ON "WikiKey"("keyHash");

-- CreateIndex
CREATE INDEX "AuditLogEntry_changeId_idx" ON "AuditLogEntry"("changeId");

-- CreateIndex
CREATE INDEX "AuditLogEntry_createdAt_idx" ON "AuditLogEntry"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLogEntry_actorEmail_createdAt_idx" ON "AuditLogEntry"("actorEmail", "createdAt");
