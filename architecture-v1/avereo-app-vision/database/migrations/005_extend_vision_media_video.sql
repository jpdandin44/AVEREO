-- Accord 27/11/2026 : extension additive, ordinaux existants conserv?s.
ALTER TABLE vision_media MODIFY COLUMN kind ENUM('photo', 'video') NOT NULL;
ALTER TABLE vision_objects MODIFY COLUMN kind ENUM('batiment', 'niveau', 'piece', 'ouverture', 'photo', 'commentaire', 'video') NOT NULL;
ALTER TABLE vision_sync_log MODIFY COLUMN kind ENUM('batiment', 'niveau', 'piece', 'ouverture', 'photo', 'commentaire', 'video') NOT NULL;
CREATE TABLE IF NOT EXISTS vision_uploads (
 id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 project_id BIGINT UNSIGNED NOT NULL,
 media_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 `length` BIGINT UNSIGNED NOT NULL,
 `offset` BIGINT UNSIGNED NOT NULL DEFAULT 0,
 mime VARCHAR(32) NOT NULL,
 sha256 CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 created_by VARCHAR(64) NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 expires_at DATETIME(3) NOT NULL,
 completed_at DATETIME(3) NULL,
 PRIMARY KEY (id),
 UNIQUE KEY idx_vision_upload_media (project_id, media_id),
 KEY idx_vision_upload_expiration (expires_at),
 CONSTRAINT fk_vision_upload_project FOREIGN KEY (project_id) REFERENCES vision_projects(id),
 CONSTRAINT chk_vision_upload_length CHECK (`length` BETWEEN 1 AND 1073741824),
 CONSTRAINT chk_vision_upload_offset CHECK (`offset` <= `length`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
