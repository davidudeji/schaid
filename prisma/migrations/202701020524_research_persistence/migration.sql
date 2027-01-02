ALTER TABLE "ResearchReference"
  ADD COLUMN "sourceProvider" TEXT NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN "externalLibraryId" TEXT,
  ADD COLUMN "externalItemId" TEXT,
  ADD COLUMN "importedAt" TIMESTAMP(3),
  ADD COLUMN "lastSyncedAt" TIMESTAMP(3),
  ADD COLUMN "libraryVersion" INTEGER;

CREATE UNIQUE INDEX "ResearchReference_projectId_externalLibraryId_externalItemId_key"
  ON "ResearchReference"("projectId", "externalLibraryId", "externalItemId");

CREATE TABLE "ZoteroCredential" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "zoteroUserId" TEXT,
  "encryptedAccessToken" TEXT,
  "encryptedRefreshToken" TEXT,
  "accountName" TEXT,
  "tokenExpiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ZoteroCredential_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ZoteroCredential_institutionId_userId_key"
  ON "ZoteroCredential"("institutionId", "userId");
CREATE INDEX "ZoteroCredential_institutionId_zoteroUserId_idx"
  ON "ZoteroCredential"("institutionId", "zoteroUserId");

ALTER TABLE "ZoteroCredential"
  ADD CONSTRAINT "ZoteroCredential_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ZoteroLibrary" (
  "id" TEXT NOT NULL,
  "credentialId" TEXT NOT NULL,
  "externalId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "ZoteroLibrary_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ZoteroLibrary_credentialId_externalId_key"
  ON "ZoteroLibrary"("credentialId", "externalId");
ALTER TABLE "ZoteroLibrary"
  ADD CONSTRAINT "ZoteroLibrary_credentialId_fkey"
  FOREIGN KEY ("credentialId") REFERENCES "ZoteroCredential"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ZoteroCollection" (
  "id" TEXT NOT NOT NULL,
  "libraryId" TEXT NOT NOT NULL,
  "externalKey" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "parentKey" TEXT,
  CONSTRAINT "ZoteroCollection_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ZoteroCollection_libraryId_externalKey_key"
  ON "ZoteroCollection"("libraryId", "externalKey");
CREATE INDEX "ZoteroCollection_libraryId_parentKey_idx"
  ON "ZoteroCollection"("libraryId", "parentKey");
ALTER TABLE "ZoteroCollection"
  ADD CONSTRAINT "ZoteroCollection_libraryId_fkey"
  FOREIGN KEY ("libraryId") REFERENCES "ZoteroLibrary"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ZoteroSyncJob" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "credentialId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "cursor" TEXT,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ZoteroSyncJob_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ZoteroSyncJob_institutionId_credentialId_status_idx"
  ON "ZoteroSyncJob"("institutionId", "credentialId", "status");
ALTER TABLE "ZoteroSyncJob"
  ADD CONSTRAINT "ZoteroSyncJob_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ZoteroSyncJob_credentialId_fkey"
  FOREIGN KEY ("credentialId") REFERENCES "ZoteroCredential"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ResearchAnnotation" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "paperId" TEXT NOT NULL,
  "versionId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "page" INTEGER NOT NULL,
  "anchorText" TEXT,
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ResearchAnnotation_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ResearchAnnotation_projectId_paperId_versionId_page_idx"
  ON "ResearchAnnotation"("projectId", "paperId", "versionId", "page");
ALTER TABLE "ResearchAnnotation"
  ADD CONSTRAINT "ResearchAnnotation_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "ResearchProject"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ResearchAnnotation_paperId_fkey"
  FOREIGN KEY ("paperId") REFERENCES "ResearchPaper"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "LiteratureReview" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "columns" JSONB NOT NULL DEFAULT '[]',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LiteratureReview_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LiteratureReview_projectId_idx"
  ON "LiteratureReview"("projectId");
ALTER TABLE "LiteratureReview"
  ADD CONSTRAINT "LiteratureReview_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "ResearchProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
