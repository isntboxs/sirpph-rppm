CREATE TABLE IF NOT EXISTS roles (
  id VARCHAR(20) NOT NULL PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS tahun_ajaran (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(20) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 0,
  semester TINYINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS data_sekolah (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  npsn VARCHAR(10) NOT NULL,
  no_telp VARCHAR(20) NULL,
  alamat VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS kelas (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  guru_id BIGINT UNSIGNED NULL,
  name VARCHAR(50) NOT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  CONSTRAINT kelas_guru_id_foreign FOREIGN KEY (guru_id) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS tema (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tahun_ajaran_id BIGINT UNSIGNED NULL,
  name VARCHAR(100) NOT NULL,
  semester TINYINT NOT NULL,
  status ENUM('draft','pending','disetujui','dikembalikan') NOT NULL DEFAULT 'draft',
  alasan_edit TEXT NULL,
  edited_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  CONSTRAINT tema_tahun_ajaran_id_foreign FOREIGN KEY (tahun_ajaran_id) REFERENCES tahun_ajaran(id) ON DELETE CASCADE,
  CONSTRAINT tema_edited_by_foreign FOREIGN KEY (edited_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS sub_tema (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tema_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  minggu_ke INT NOT NULL DEFAULT 1,
  status ENUM('draft','pending','disetujui','dikembalikan') NOT NULL DEFAULT 'draft',
  alasan_edit TEXT NULL,
  edited_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  CONSTRAINT sub_tema_tema_id_foreign FOREIGN KEY (tema_id) REFERENCES tema(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT sub_tema_edited_by_foreign FOREIGN KEY (edited_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS rppm (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  guru_id BIGINT UNSIGNED NOT NULL,
  tahun_ajaran_id BIGINT UNSIGNED NOT NULL,
  sub_tema_id BIGINT UNSIGNED NOT NULL,
  minggu_ke INT NOT NULL,
  tanggal_dibuat DATE NULL,
  tujuan TEXT NULL,
  capaian TEXT NULL,
  kegiatan_pembuka TEXT NULL,
  kegiatan_inti TEXT NULL,
  recalling TEXT NULL,
  kegiatan_penutup TEXT NULL,
  rencana_penilaian TEXT NULL,
  status ENUM('draft','pending','disetujui','dikembalikan') NOT NULL DEFAULT 'draft',
  catatan_kepala TEXT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  UNIQUE KEY uq_rppm_guru_subtema (guru_id, tahun_ajaran_id, sub_tema_id),
  CONSTRAINT rppm_guru_id_foreign FOREIGN KEY (guru_id) REFERENCES users(id) ON UPDATE CASCADE,
  CONSTRAINT rppm_tahun_ajaran_id_foreign FOREIGN KEY (tahun_ajaran_id) REFERENCES tahun_ajaran(id) ON UPDATE CASCADE,
  CONSTRAINT rppm_sub_tema_id_foreign FOREIGN KEY (sub_tema_id) REFERENCES sub_tema(id) ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS laporan_rpp (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  guru_id BIGINT UNSIGNED NULL,
  rppm_id BIGINT UNSIGNED NOT NULL,
  tanggal DATE NULL,
  keterangan_singkat TEXT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  catatan_kepala TEXT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  CONSTRAINT laporan_rpp_guru_id_foreign FOREIGN KEY (guru_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT laporan_rpp_rppm_id_foreign FOREIGN KEY (rppm_id) REFERENCES rppm(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS laporan_rpp_foto (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  laporan_rpp_id BIGINT UNSIGNED NOT NULL,
  jenis VARCHAR(50) NULL,
  path VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  CONSTRAINT laporan_rpp_foto_laporan_rpp_id_foreign FOREIGN KEY (laporan_rpp_id) REFERENCES laporan_rpp(id) ON DELETE CASCADE
);
