CREATE TABLE "Service" (
 "id" TEXT NOT NULL, "name" TEXT NOT NULL, "url" TEXT NOT NULL,
 "lastStatus" TEXT NOT NULL DEFAULT 'unknown', "failureStreak" INTEGER NOT NULL DEFAULT 0,
 "successStreak" INTEGER NOT NULL DEFAULT 0, "checkedAt" TIMESTAMP(3),
 CONSTRAINT "Service_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Check" (
 "id" TEXT NOT NULL, "serviceId" TEXT NOT NULL, "status" TEXT NOT NULL,
 "statusCode" INTEGER, "latencyMs" INTEGER NOT NULL, "error" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "Check_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Incident" (
 "id" TEXT NOT NULL, "serviceId" TEXT NOT NULL, "title" TEXT NOT NULL,
 "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "resolvedAt" TIMESTAMP(3),
 CONSTRAINT "Incident_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Alert" (
 "id" TEXT NOT NULL, "incidentId" TEXT NOT NULL, "kind" TEXT NOT NULL,
 "state" TEXT NOT NULL DEFAULT 'pending', "attempts" INTEGER NOT NULL DEFAULT 0,
 "lastError" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "sentAt" TIMESTAMP(3),
 CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Check_serviceId_createdAt_idx" ON "Check"("serviceId", "createdAt");
CREATE INDEX "Check_createdAt_idx" ON "Check"("createdAt");
CREATE INDEX "Incident_serviceId_resolvedAt_idx" ON "Incident"("serviceId", "resolvedAt");
CREATE UNIQUE INDEX "Alert_incidentId_kind_key" ON "Alert"("incidentId", "kind");
ALTER TABLE "Check" ADD CONSTRAINT "Check_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
