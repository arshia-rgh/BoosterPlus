-- +goose NO TRANSACTION
-- +goose Up
-- Seller pictures bind to a submission slot instead of a review message.
ALTER TABLE media_files ADD COLUMN submission_id VARCHAR(36) NULL;
ALTER TABLE media_files ADD COLUMN slot VARCHAR(16) NULL;
ALTER TABLE media_files ADD COLUMN current_slot VARCHAR(16) NULL;
ALTER TABLE media_files ADD COLUMN bound_at DATETIME(6) NULL;
CREATE UNIQUE INDEX media_submission_slot ON media_files(submission_id, current_slot);

-- Every video (seller slot, listing, news) is a chunked object set that the
-- image paths can never resolve.
CREATE TABLE media_videos (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 user_id VARCHAR(36) NOT NULL,
 purpose ENUM('seller','listing','news') NOT NULL,
 submission_id VARCHAR(36) NULL,
 current_slot VARCHAR(16) NULL,
 request_key VARCHAR(36) NOT NULL,
 request_hash VARCHAR(64) NOT NULL,
 declared_type VARCHAR(32) NOT NULL,
 size BIGINT NOT NULL,
 chunk_count INT NOT NULL,
 chunk_checksums JSON NOT NULL,
 received VARCHAR(64) NOT NULL,
 state ENUM('pending','queued','ready','rejected','deleted') NOT NULL DEFAULT 'pending',
 stage ENUM('validate','scan','clean','finish') NOT NULL DEFAULT 'validate',
 scan_offset BIGINT NOT NULL DEFAULT 0,
 cleaned_chunks INT NOT NULL DEFAULT 0,
 clean_checksums JSON NOT NULL,
 clean_manifest VARCHAR(64) NOT NULL DEFAULT '',
 edits JSON NULL,
 job_key VARCHAR(160) NOT NULL DEFAULT '',
 reject_code VARCHAR(32) NOT NULL DEFAULT '',
 container VARCHAR(8) NOT NULL DEFAULT '',
 duration_ms BIGINT NOT NULL DEFAULT 0,
 width INT NOT NULL DEFAULT 0,
 height INT NOT NULL DEFAULT 0,
 video_codec VARCHAR(8) NOT NULL DEFAULT '',
 audio_codec VARCHAR(8) NOT NULL DEFAULT '',
 expires_at DATETIME(6) NOT NULL,
 bound_at DATETIME(6) NULL,
 created_at DATETIME(6) NOT NULL,
 updated_at DATETIME(6) NOT NULL,
 purged_at DATETIME(6) NULL,
 UNIQUE KEY media_video_request (user_id, request_key),
 UNIQUE KEY media_video_slot (submission_id, current_slot),
 KEY media_video_owner (user_id, state),
 KEY media_video_unbound (bound_at, expires_at),
 KEY media_video_purge (state, purged_at, updated_at)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'submission media slots and video files are forward-only';
