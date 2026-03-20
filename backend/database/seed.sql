INSERT INTO products (name, sku, stock_qty, price, created_at)
VALUES
  ('Shipping Box Small', 'SKU001', 25, 199.00, NOW()),
  ('Shipping Box Medium', 'SKU002', 15, 299.00, NOW()),
  ('Packing Tape', 'SKU003', 40, 99.00, NOW()),
  ('Bubble Wrap Roll', 'SKU004', 20, 149.00, NOW()),
  ('Courier Pouch Large', 'SKU005', 50, 59.00, NOW()),
  ('Fragile Sticker Pack', 'SKU006', 80, 39.00, NOW()),
  ('Wooden Crate', 'SKU007', 8, 799.00, NOW()),
  ('Label Printer Paper', 'SKU008', 30, 129.00, NOW()),
  ('Heavy Duty Carton', 'SKU009', 5, 499.00, NOW()),
  ('Tamper Seal Tape', 'SKU010', 18, 89.00, NOW())
ON CONFLICT (sku) DO NOTHING;
