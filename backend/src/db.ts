import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function initDatabase(dbPath: string): DatabaseSync {
  const dir = path.dirname(dbPath);
  if (dbPath !== ':memory:') {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS wardrobe_items (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      sub_category TEXT,
      color TEXT NOT NULL,
      color_hex TEXT,
      seasons TEXT NOT NULL,
      occasions TEXT NOT NULL,
      brand TEXT,
      price REAL NOT NULL DEFAULT 0,
      purchased_at TEXT,
      original_image_url TEXT NOT NULL,
      cutout_image_url TEXT,
      wear_count INTEGER NOT NULL DEFAULT 0,
      last_worn_at TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS outfits (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      occasion TEXT NOT NULL,
      seasons TEXT NOT NULL,
      background_color TEXT NOT NULL DEFAULT '#FAF8F5',
      show_grid INTEGER NOT NULL DEFAULT 0,
      canvas_items TEXT NOT NULL,
      preview_image_url TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ootd_logs (
      id TEXT PRIMARY KEY NOT NULL,
      date TEXT NOT NULL,
      outfit_id TEXT REFERENCES outfits(id) ON DELETE SET NULL,
      item_ids TEXT NOT NULL,
      weather_condition TEXT,
      temperature_c REAL,
      occasion TEXT NOT NULL,
      mood TEXT,
      photo_url TEXT,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_profile (
      id TEXT PRIMARY KEY NOT NULL,
      nickname TEXT NOT NULL DEFAULT '我的衣橱',
      height_cm REAL,
      weight_kg REAL,
      body_type TEXT NOT NULL DEFAULT 'unspecified',
      skin_tone TEXT NOT NULL DEFAULT 'unspecified',
      preferred_styles TEXT NOT NULL DEFAULT '[]',
      city TEXT NOT NULL DEFAULT 'Shanghai',
      default_model_photo_url TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_settings (
      id TEXT PRIMARY KEY NOT NULL,
      llm_base_url TEXT NOT NULL DEFAULT '',
      llm_api_key TEXT NOT NULL DEFAULT '',
      llm_model TEXT NOT NULL DEFAULT '',
      cutout_provider TEXT NOT NULL DEFAULT 'none',
      cutout_base_url TEXT NOT NULL DEFAULT '',
      cutout_api_key TEXT NOT NULL DEFAULT '',
      vton_provider TEXT NOT NULL DEFAULT 'none',
      vton_base_url TEXT NOT NULL DEFAULT '',
      vton_api_key TEXT NOT NULL DEFAULT '',
      vton_model TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tryon_records (
      id TEXT PRIMARY KEY NOT NULL,
      person_image_url TEXT NOT NULL,
      item_ids TEXT NOT NULL,
      outfit_id TEXT,
      result_image_url TEXT,
      mode TEXT NOT NULL,
      provider TEXT NOT NULL,
      status TEXT NOT NULL,
      error_message TEXT,
      created_at TEXT NOT NULL
    );
  `);

  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO user_profile (id, nickname, body_type, skin_tone, preferred_styles, city, updated_at)
     VALUES ('default', '我的衣橱', 'unspecified', 'unspecified', '[]', 'Shanghai', ?)`
  ).run(nowIso);

  db.prepare(
    `INSERT OR IGNORE INTO ai_settings (id, updated_at) VALUES ('default', ?)`
  ).run(nowIso);

  return db;
}
