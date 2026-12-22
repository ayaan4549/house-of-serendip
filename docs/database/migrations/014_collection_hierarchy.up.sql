-- 014: subcollections, and eight additional collections as structure only (no products, prices or suppliers).
-- Additive: one nullable column and index; new rows are inserted only where the slug does not exist yet.

ALTER TABLE collections ADD COLUMN parent_id CHAR(36) NULL AFTER slug, ADD INDEX collections_parent (parent_id);
ALTER TABLE collections ADD CONSTRAINT collections_parent_fk FOREIGN KEY (parent_id) REFERENCES collections(id);

INSERT INTO collections (id, slug, sort_order, status)
SELECT UUID(), v.slug, v.sort_order, 'upcoming' FROM (
  SELECT 'coconut-shell-crafts' AS slug, 80 AS sort_order UNION ALL
  SELECT 'coir-natural-fibre', 90 UNION ALL
  SELECT 'traditional-masks', 100 UNION ALL
  SELECT 'brass-metalwork', 110 UNION ALL
  SELECT 'lace-embroidery', 120 UNION ALL
  SELECT 'paper-stationery', 130 UNION ALL
  SELECT 'bags-accessories', 140 UNION ALL
  SELECT 'gifts-gift-sets', 150
) v WHERE NOT EXISTS (SELECT 1 FROM collections c WHERE c.slug = v.slug);

INSERT INTO collection_translations (collection_id, locale, title, introduction, description, image_alt)
SELECT c.id, 'en', v.title, v.intro, v.descr, NULL FROM (
  SELECT 'coconut-shell-crafts' AS slug, 'Coconut Shell Crafts' AS title, 'Shaped from the coconut palm' AS intro,
         'Bowls, spoons and decorative pieces shaped and polished by hand from coconut shell, a traditional Sri Lankan craft that turns a by-product into something useful and lasting.' AS descr UNION ALL
  SELECT 'coir-natural-fibre', 'Coir & Natural Fibre', 'Twisted, plaited and woven',
         'Coir from coconut husk and other natural plant fibres, twisted, plaited and woven by hand for the home using techniques long practised in Sri Lanka.' UNION ALL
  SELECT 'traditional-masks', 'Traditional Masks', 'Carved and painted by hand',
         'Masks carved from light wood and painted by hand, drawing on Sri Lanka''s long tradition of masked dance and folk performance.' UNION ALL
  SELECT 'brass-metalwork', 'Brass & Metalwork', 'Cast, beaten and engraved',
         'Lamps, vessels and decorative pieces made by Sri Lankan metalworkers using casting, beating and engraving methods practised for generations.' UNION ALL
  SELECT 'lace-embroidery', 'Lace & Embroidery', 'Worked thread by thread',
         'Hand-made lace and embroidery from Sri Lankan makers, worked thread by thread for table linen, textiles and gifts.' UNION ALL
  SELECT 'paper-stationery', 'Paper & Stationery', 'Handmade paper and printed goods',
         'Notebooks, cards and stationery made by small Sri Lankan workshops, including handmade and recycled papers.' UNION ALL
  SELECT 'bags-accessories', 'Bags & Accessories', 'Made to carry and to keep',
         'Bags, purses and accessories made by hand from cloth, natural fibre and other materials.' UNION ALL
  SELECT 'gifts-gift-sets', 'Gifts & Gift Sets', 'Chosen to give',
         'Handmade pieces from across our collections, brought together for gifting.'
) v JOIN collections c ON c.slug = v.slug
WHERE NOT EXISTS (SELECT 1 FROM collection_translations t WHERE t.collection_id = c.id AND t.locale = 'en');
