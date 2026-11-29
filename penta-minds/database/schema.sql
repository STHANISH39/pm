-- Penta Minds Student Research Community — MySQL schema
-- Run:  mysql -u root -p < database/schema.sql     (or: python init_db.py)
-- No fake data is seeded: the website shows honest empty states until real,
-- verified records are inserted (see README.md).

CREATE DATABASE IF NOT EXISTS pentaminds
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE pentaminds;


CREATE DATABASE login_db;

USE login_db;

CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

select * from users;

-- Verified headline numbers. A row is public only if is_verified = 1 AND stat_value IS NOT NULL.
CREATE TABLE IF NOT EXISTS site_stats (
  stat_key     VARCHAR(40)  NOT NULL PRIMARY KEY,
  label        VARCHAR(80)  NOT NULL,
  stat_value   INT UNSIGNED NULL,
  is_verified  TINYINT(1)   NOT NULL DEFAULT 0,
  updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT IGNORE INTO site_stats (stat_key, label) VALUES
  ('community_members',   'Community Members'),
  ('institution_chapters','Institution Chapters'),
  ('research_initiatives','Research Initiatives'),
  ('events_workshops',    'Events & Workshops');

CREATE TABLE IF NOT EXISTS achievements (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(160) NOT NULL,
  description  TEXT NULL,
  year         SMALLINT UNSIGNED NULL,
  is_verified  TINYINT(1) NOT NULL DEFAULT 0,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ach_public (is_verified, year)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chapters (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  institution_name VARCHAR(180) NOT NULL,
  logo_url         VARCHAR(300) NULL,
  city             VARCHAR(100) NULL,
  location         VARCHAR(160) NULL,
  status           ENUM('pending','active','inactive') NOT NULL DEFAULT 'pending',
  introduction     TEXT NULL,
  activities       TEXT NULL,
  leadership       VARCHAR(300) NULL,
  show_leadership  TINYINT(1) NOT NULL DEFAULT 0,   -- only shown if approved for public display
  is_approved      TINYINT(1) NOT NULL DEFAULT 0,   -- only approved + established chapters are public
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_chapter_public (is_approved, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS events (
  id                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title                 VARCHAR(180) NOT NULL,
  category              VARCHAR(80)  NOT NULL,
  description           TEXT NULL,
  poster_url            VARCHAR(300) NULL,
  event_date            DATE NULL,
  event_time            TIME NULL,
  location              VARCHAR(200) NULL,          -- venue or online meeting format
  organizer             VARCHAR(160) NULL,
  registration_deadline DATE NULL,
  is_published          TINYINT(1) NOT NULL DEFAULT 0,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_event_public (is_published, event_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS event_registrations (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event_id    INT UNSIGNED NOT NULL,
  full_name   VARCHAR(120) NOT NULL,
  email       VARCHAR(160) NOT NULL,
  institution VARCHAR(160) NULL,
  attended    TINYINT(1) NOT NULL DEFAULT 0,        -- for authorized leaders to mark attendance
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_event_email (event_id, email),
  CONSTRAINT fk_reg_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS testimonials (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_name  VARCHAR(120) NOT NULL,
  institution   VARCHAR(160) NULL,
  division      VARCHAR(80)  NULL,
  role          VARCHAR(80)  NULL,
  quote         TEXT NOT NULL,
  photo_url     VARCHAR(300) NULL,
  highlight     VARCHAR(200) NULL,
  consent_given TINYINT(1) NOT NULL DEFAULT 0,       -- student consent
  is_approved   TINYINT(1) NOT NULL DEFAULT 0,       -- editorial approval
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_testi_public (is_approved, consent_given)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS join_applications (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name   VARCHAR(120) NOT NULL,
  email       VARCHAR(160) NOT NULL,
  institution VARCHAR(160) NOT NULL,
  division    VARCHAR(80)  NULL,
  motivation  TEXT NULL,
  status      ENUM('new','reviewing','approved','declined') NOT NULL DEFAULT 'new',
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_app_email (email)
) ENGINE=InnoDB;
