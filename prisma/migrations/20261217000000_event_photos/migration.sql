-- AlterTable
ALTER TABLE "Event" ADD COLUMN "photoRequired" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Registration" ADD COLUMN "photoKey" TEXT NOT NULL DEFAULT '';
