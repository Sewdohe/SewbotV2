-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Plugin" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "configSchema" TEXT NOT NULL DEFAULT '{}',
    "dependencies" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Plugin" ("author", "configSchema", "createdAt", "description", "id", "name", "updatedAt", "version") SELECT "author", "configSchema", "createdAt", "description", "id", "name", "updatedAt", "version" FROM "Plugin";
DROP TABLE "Plugin";
ALTER TABLE "new_Plugin" RENAME TO "Plugin";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
