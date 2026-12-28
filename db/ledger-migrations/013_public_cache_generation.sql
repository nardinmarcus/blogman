-- migration-number: 013
-- Rotate in the SAME transaction as every public fact change, including
-- management-only versions, lifecycle flips and historical slug changes.
-- A random generation also avoids collisions after restoring a database.
CREATE TABLE public_cache_generation (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  generation TEXT NOT NULL
) STRICT;

INSERT INTO public_cache_generation VALUES (1, lower(hex(randomblob(16))));

CREATE TRIGGER public_cache_article_versions_insert AFTER INSERT ON article_versions
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_article_versions_update AFTER UPDATE ON article_versions
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_article_versions_delete AFTER DELETE ON article_versions
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_formal_publications_insert AFTER INSERT ON formal_publications
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_formal_publications_update AFTER UPDATE ON formal_publications
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_formal_publications_delete AFTER DELETE ON formal_publications
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_article_slug_addresses_insert AFTER INSERT ON article_slug_addresses
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_article_slug_addresses_update AFTER UPDATE ON article_slug_addresses
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_article_slug_addresses_delete AFTER DELETE ON article_slug_addresses
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_categories_insert AFTER INSERT ON categories
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_categories_update AFTER UPDATE ON categories
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_categories_delete AFTER DELETE ON categories
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_site_settings_insert AFTER INSERT ON site_settings
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_site_settings_update AFTER UPDATE ON site_settings
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;

CREATE TRIGGER public_cache_site_settings_delete AFTER DELETE ON site_settings
BEGIN
  UPDATE public_cache_generation SET generation = lower(hex(randomblob(16))) WHERE id = 1;
END;
