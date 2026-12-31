CREATE TYPE "AttendanceSheetTemplateStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "AttendanceImportBatchStatus" AS ENUM (
  'UPLOADED',
  'QUEUED',
  'PROCESSING',
  'REVIEW_REQUIRED',
  'SUBMITTED',
  'APPROVED',
  'IMPORTED',
  'FAILED',
  'REJECTED',
  'RETURNED_FOR_CORRECTION',
  'CANCELLED'
);

CREATE TABLE "AttendanceSheetTemplate" (
  "id" TEXT PRIMARY KEY,
  "institutionId" TEXT NOT NULL REFERENCES "Institution"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "category" TEXT NOT NULL,
  "scopeConfig" JSONB NOT NULL DEFAULT '{}',
  "status" "AttendanceSheetTemplateStatus" NOT NULL DEFAULT 'DRAFT',
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "AttendanceSheetTemplateVersion" (
  "id" TEXT PRIMARY KEY,
  "templateId" TEXT NOT NULL REFERENCES "AttendanceSheetTemplate"("id") ON DELETE CASCADE,
  "version" INTEGER NOT NULL,
  "titleConfig" JSONB NOT NULL DEFAULT '{}',
  "metadataFields" JSONB NOT NULL DEFAULT '[]',
  "columns" JSONB NOT NULL DEFAULT '[]',
  "pageConfig" JSONB NOT NULL DEFAULT '{}',
  "ocrLayout" JSONB NOT NULL DEFAULT '{}',
  "schemaVersion" TEXT NOT NULL DEFAULT '1.1',
  "previewConfirmed" BOOLEAN NOT NULL DEFAULT false,
  "publishedAt" TIMESTAMP(3),
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("templateId", "version")
);

CREATE TABLE "AttendanceSheetInstance" (
  "id" TEXT PRIMARY KEY,
  "institutionId" TEXT NOT NULL REFERENCES "Institution"("id") ON DELETE CASCADE,
  "templateId" TEXT NOT NULL REFERENCES "AttendanceSheetTemplate"("id") ON DELETE RESTRICT,
  "templateVersionId" TEXT NOT NULL,
  "attendanceSessionId" TEXT NOT NULL REFERENCES "AttendanceSession"("id") ON DELETE RESTRICT,
  "referenceCode" TEXT NOT NULL,
  "sheetTokenHash" TEXT NOT NULL,
  "rosterSnapshotHash" TEXT NOT NULL,
  "rosterSnapshot" JSONB NOT NULL,
  "academicContext" JSONB NOT NULL DEFAULT '{}',
  "pageCount" INTEGER NOT NULL DEFAULT 1,
  "artifactMetadata" JSONB NOT NULL DEFAULT '{}',
  "generatedById" TEXT NOT NULL,
  "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3),
  UNIQUE ("institutionId", "referenceCode"),
  UNIQUE ("institutionId", "sheetTokenHash")
);

CREATE TABLE "AttendanceImportBatch" (
  "id" TEXT PRIMARY KEY,
  "institutionId" TEXT NOT NULL REFERENCES "Institution"("id") ON DELETE CASCADE,
  "attendanceSessionId" TEXT NOT NULL REFERENCES "AttendanceSession"("id") ON DELETE RESTRICT,
  "sheetInstanceId" TEXT REFERENCES "AttendanceSheetInstance"("id") ON DELETE SET NULL,
  "uploadedById" TEXT NOT NULL,
  "status" "AttendanceImportBatchStatus" NOT NULL DEFAULT 'UPLOADED',
  "idempotencyKey" TEXT,
  "originalFileKey" TEXT,
  "originalFileName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileSize" INTEGER NOT NULL,
  "fileSha256" TEXT NOT NULL,
  "pageCount" INTEGER NOT NULL DEFAULT 1,
  "processorProvider" TEXT,
  "processorVersion" TEXT,
  "processingStartedAt" TIMESTAMP(3),
  "processingCompletedAt" TIMESTAMP(3),
  "submittedAt" TIMESTAMP(3),
  "approvedById" TEXT,
  "approvedAt" TIMESTAMP(3),
  "importedAt" TIMESTAMP(3),
  "rejectionReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  UNIQUE ("institutionId", "fileSha256", "sheetInstanceId"),
  UNIQUE ("institutionId", "idempotencyKey")
);

CREATE TABLE "AttendanceImportRow" (
  "id" TEXT PRIMARY KEY,
  "batchId" TEXT NOT NULL REFERENCES "AttendanceImportBatch"("id") ON DELETE CASCADE,
  "pageNumber" INTEGER NOT NULL,
  "rowNumber" INTEGER NOT NULL,
  "expectedMembershipId" TEXT,
  "matchedMembershipId" TEXT,
  "extractedStudentIdentifier" TEXT NOT NULL,
  "presentState" BOOLEAN NOT NULL DEFAULT false,
  "absentState" BOOLEAN NOT NULL DEFAULT false,
  "lateState" BOOLEAN NOT NULL DEFAULT false,
  "excusedState" BOOLEAN NOT NULL DEFAULT false,
  "presentConfidence" DOUBLE PRECISION,
  "absentConfidence" DOUBLE PRECISION,
  "lateConfidence" DOUBLE PRECISION,
  "excusedConfidence" DOUBLE PRECISION,
  "provisionalStatus" TEXT NOT NULL,
  "finalStatus" TEXT,
  "validationFlags" JSONB NOT NULL DEFAULT '[]',
  "isExcluded" BOOLEAN NOT NULL DEFAULT false,
  "reviewReason" TEXT,
  "originalStatus" TEXT,
  "conflictResolution" TEXT,
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  UNIQUE ("batchId", "pageNumber", "rowNumber")
);

CREATE INDEX "AttendanceSheetTemplate_institutionId_status_idx" ON "AttendanceSheetTemplate"("institutionId", "status");
CREATE INDEX "AttendanceSheetTemplateVersion_templateId_publishedAt_idx" ON "AttendanceSheetTemplateVersion"("templateId", "publishedAt");
CREATE INDEX "AttendanceSheetInstance_institutionId_attendanceSessionId_idx" ON "AttendanceSheetInstance"("institutionId", "attendanceSessionId");
CREATE INDEX "AttendanceSheetInstance_institutionId_generatedById_idx" ON "AttendanceSheetInstance"("institutionId", "generatedById");
CREATE INDEX "AttendanceImportBatch_institutionId_status_idx" ON "AttendanceImportBatch"("institutionId", "status");
CREATE INDEX "AttendanceImportBatch_institutionId_attendanceSessionId_idx" ON "AttendanceImportBatch"("institutionId", "attendanceSessionId");
CREATE INDEX "AttendanceImportBatch_institutionId_uploadedById_idx" ON "AttendanceImportBatch"("institutionId", "uploadedById");
CREATE INDEX "AttendanceImportRow_batchId_matchedMembershipId_idx" ON "AttendanceImportRow"("batchId", "matchedMembershipId");
