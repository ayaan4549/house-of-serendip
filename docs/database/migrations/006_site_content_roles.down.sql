DROP TABLE site_content_history;
DROP TABLE site_content;
DELETE FROM roles WHERE code IN ('owner','staff','warehouse','finance','supplier','retail','wholesale');
