
insert into suppliers(name, phone, address) values
 ('Getz Pharma', '0300-1111111', 'Lahore'),
 ('Searle Pakistan', '0300-2222222', 'Karachi');

insert into medicines(name, generic_name, unit_price, min_stock) values
 ('Panadol 500mg', 'Paracetamol', 10, 50),
 ('Brufen 400mg',  'Ibuprofen',   15, 30),
 ('Augmentin 625mg','Amoxicillin', 60, 20);

-- Panadol: 3 batches (one expired, one near expiry, one far)
insert into batches(medicine_id, supplier_id, batch_no, expiry_date, quantity, cost_price) values
 (1, 1, 'PAN-OLD',  current_date - 10,  40, 6),
 (1, 1, 'PAN-NEAR', current_date + 20,  30, 6),
 (1, 1, 'PAN-FAR',  current_date + 300, 100, 7),
 (2, 2, 'BRU-01',   current_date + 200, 25, 9),    -- below min_stock 30 => low-stock alert
 (3, 2, 'AUG-01',   current_date + 400, 80, 40); 