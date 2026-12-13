CREATE TABLE "instagram_counts" (
	"version" integer NOT NULL,
	"metric" text NOT NULL,
	"total" integer NOT NULL,
	CONSTRAINT "instagram_counts_version_metric_pk" PRIMARY KEY("version","metric")
);
