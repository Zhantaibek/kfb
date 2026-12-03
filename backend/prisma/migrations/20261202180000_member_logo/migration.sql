-- Логотип участника торгов (business_catalog, group = Members).
ALTER TABLE "business_catalog" ADD COLUMN "logo" TEXT NOT NULL DEFAULT '';
