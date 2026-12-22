-- Reverses 014. Run only after a backup. Removes the eight collections only if nothing uses them.
ALTER TABLE collections DROP FOREIGN KEY collections_parent_fk;
ALTER TABLE collections DROP INDEX collections_parent, DROP COLUMN parent_id;
DELETE t FROM collection_translations t JOIN collections c ON c.id = t.collection_id
 WHERE c.slug IN ('coconut-shell-crafts','coir-natural-fibre','traditional-masks','brass-metalwork','lace-embroidery','paper-stationery','bags-accessories','gifts-gift-sets')
   AND NOT EXISTS (SELECT 1 FROM products p WHERE p.collection_id = c.id);
DELETE c FROM collections c
 WHERE c.slug IN ('coconut-shell-crafts','coir-natural-fibre','traditional-masks','brass-metalwork','lace-embroidery','paper-stationery','bags-accessories','gifts-gift-sets')
   AND NOT EXISTS (SELECT 1 FROM products p WHERE p.collection_id = c.id);
