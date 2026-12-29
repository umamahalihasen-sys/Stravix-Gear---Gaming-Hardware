# Product images needed

123 products · 123 real product photos wanted (one main photo each).

## How to send them

**Option A — image files.** Put one file per product in the `ai-staging/` folder, named `<SKU>.jpg` (or `.png` / `.webp`) — e.g. `CPU-009.jpg`. Then run `npm run images:attach-local`. The script validates each file (real image type, size cap), stores it permanently, sets it as the product's primary image and keeps the old placeholder as a gallery image.

**Option B — a list of image URLs.** Fill the `Main image URL` column in `product-images-import-template.csv` (one row per SKU, `|`-separated gallery URLs in the next column) and import it in **Admin → Catalogue → Product images → CSV import** (preview → select rows → import). Nothing is published until you approve it there.

**Guidelines for each photo:**
- Must be the **exact** model in the row (check the model number, not just the brand).
- Clear product shot, product fills most of the frame, JPG/PNG/WebP, at least 800 px, under 10 MB.
- No watermarks, no collages, no ads, no screenshots of listings.
- Prefer transparent/white/neutral backgrounds; use official manufacturer press images or your own photos.

Files: `product-images-needed.csv` (the full checklist) · `product-images-import-template.csv` (URL import template).

## 1000W and above (1)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `PSU-004` | `PSU-004.jpg` | Corsair RM1000x 1000W 80+ Gold PSU (ATX 3.0) | Corsair | Corsair RM1000x 1000W 80+ Gold PSU (ATX 3.0) official product image |

## 550W (1)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `PSU-003` | `PSU-003.jpg` | Cooler Master MWE 550W 80+ Bronze PSU | Cooler Master | Cooler Master MWE 550W 80+ Bronze PSU official product image |

## 650W (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `PSU-005` | `PSU-005.jpg` | Deepcool PK650D 650W 80+ Bronze PSU | Deepcool | Deepcool PK650D 650W 80+ Bronze PSU official product image |
| 2 | `PSU-006` | `PSU-006.jpg` | Seasonic CORE GX-650 650W 80+ Gold Fully Modular PSU | Seasonic | Seasonic CORE GX-650 650W 80+ Gold Fully Modular PSU official product image |

## 750W (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `PSU-001` | `PSU-001.jpg` | Corsair RM750e 750W 80+ Gold Fully Modular PSU | Corsair | Corsair RM750e 750W 80+ Gold Fully Modular PSU official product image |
| 2 | `PSU-008` | `PSU-008.jpg` | Corsair SF750 750W 80+ Platinum SFX PSU | Corsair | Corsair SF750 750W 80+ Platinum SFX PSU official product image |

## 850W (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `PSU-002` | `PSU-002.jpg` | Seasonic FOCUS GX-850 850W 80+ Gold PSU | Seasonic | Seasonic FOCUS GX-850 850W 80+ Gold PSU official product image |
| 2 | `PSU-007` | `PSU-007.jpg` | Cooler Master MWE Gold 850W V2 Fully Modular PSU | Cooler Master | Cooler Master MWE Gold 850W V2 Fully Modular PSU official product image |

## Access Points (1)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `NET-003` | `NET-003.jpg` | TP-Link EAP225 AC1350 Ceiling Mount Access Point | TP-Link | TP-Link EAP225 AC1350 Ceiling Mount Access Point official product image |

## Air Coolers (3)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `COOL-001` | `COOL-001.jpg` | Noctua NH-D15 Dual-Tower CPU Air Cooler | Noctua | Noctua NH-D15 Dual-Tower CPU Air Cooler official product image |
| 2 | `COOL-002` | `COOL-002.jpg` | Deepcool AK400 CPU Air Cooler | Deepcool | Deepcool AK400 CPU Air Cooler official product image |
| 3 | `COOL-004` | `COOL-004.jpg` | Noctua NH-U12S redux CPU Air Cooler | Noctua | Noctua NH-U12S redux CPU Air Cooler official product image |

## AMD Radeon (6)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `GPU-005` | `GPU-005.jpg` | MSI Radeon RX 7800 XT GAMING 16GB | MSI | MSI Radeon RX 7800 XT GAMING 16GB official product image |
| 2 | `GPU-006` | `GPU-006.jpg` | Gigabyte Radeon RX 7600 GAMING OC 8GB | Gigabyte | Gigabyte Radeon RX 7600 GAMING OC 8GB official product image |
| 3 | `GPU-009` | `GPU-009.jpg` | ASUS TUF Gaming Radeon RX 7900 XTX OC 24GB | ASUS | ASUS TUF Gaming Radeon RX 7900 XTX OC 24GB official product image |
| 4 | `GPU-010` | `GPU-010.jpg` | Sapphire Pulse Radeon RX 7600 XT 16GB | Sapphire | Sapphire Pulse Radeon RX 7600 XT 16GB official product image |
| 5 | `GPU-90-9070` | `GPU-90-9070.jpg` | AMD Radeon RX 9070 | AMD | AMD Radeon RX 9070 official product image |
| 6 | `GPU-90-9070XT` | `GPU-90-9070XT.jpg` | AMD Radeon RX 9070 XT | AMD | AMD Radeon RX 9070 XT official product image |

## AMD Ryzen (11)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `CPU-003` | `CPU-003.jpg` | AMD Ryzen 5 7600X 6-Core Processor | AMD | AMD Ryzen 5 7600X 6-Core Processor official product image |
| 2 | `CPU-004` | `CPU-004.jpg` | AMD Ryzen 7 7800X3D 8-Core Gaming Processor | AMD | AMD Ryzen 7 7800X3D 8-Core Gaming Processor official product image |
| 3 | `CPU-005` | `CPU-005.jpg` | AMD Ryzen 5 5600 6-Core Processor | AMD | AMD Ryzen 5 5600 6-Core Processor official product image |
| 4 | `CPU-006` | `CPU-006.jpg` | AMD Ryzen 9 7950X 16-Core Processor | AMD | AMD Ryzen 9 7950X 16-Core Processor official product image |
| 5 | `CPU-009` | `CPU-009.jpg` | AMD Ryzen 5 5500 6-Core Processor | AMD | AMD Ryzen 5 5500 6-Core Processor official product image |
| 6 | `CPU-010` | `CPU-010.jpg` | AMD Ryzen 7 5700X3D 8-Core Gaming Processor | AMD | AMD Ryzen 7 5700X3D 8-Core Gaming Processor official product image |
| 7 | `CPU-011` | `CPU-011.jpg` | AMD Ryzen 5 8600G Desktop Processor with Radeon Graphics | AMD | AMD Ryzen 5 8600G Desktop Processor with Radeon Graphics official product image |
| 8 | `CPU-R5-9600X` | `CPU-R5-9600X.jpg` | AMD Ryzen 5 9600X | AMD | AMD Ryzen 5 9600X official product image |
| 9 | `CPU-R7-9800X3D` | `CPU-R7-9800X3D.jpg` | AMD Ryzen 7 9800X3D | AMD | AMD Ryzen 7 9800X3D official product image |
| 10 | `CPU-R9-9900X3D` | `CPU-R9-9900X3D.jpg` | AMD Ryzen 9 9900X3D | AMD | AMD Ryzen 9 9900X3D official product image |
| 11 | `CPU-R9-9950X3D` | `CPU-R9-9950X3D.jpg` | AMD Ryzen 9 9950X3D | AMD | AMD Ryzen 9 9950X3D official product image |

## ATX (4)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `MB-002` | `MB-002.jpg` | MSI MAG B650 TOMAHAWK WIFI ATX Motherboard | MSI | MSI MAG B650 TOMAHAWK WIFI ATX Motherboard official product image |
| 2 | `MB-004` | `MB-004.jpg` | ASUS ROG STRIX Z790-E GAMING WIFI ATX Motherboard | ASUS | ASUS ROG STRIX Z790-E GAMING WIFI ATX Motherboard official product image |
| 3 | `MB-008` | `MB-008.jpg` | ASUS TUF GAMING B650-PLUS WIFI ATX Motherboard | ASUS | ASUS TUF GAMING B650-PLUS WIFI ATX Motherboard official product image |
| 4 | `MB-009` | `MB-009.jpg` | MSI MPG Z790 EDGE WIFI ATX Motherboard | MSI | MSI MPG Z790 EDGE WIFI ATX Motherboard official product image |

## ATX Cases (5)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `CASE-001` | `CASE-001.jpg` | NZXT H510 Flow ATX Mid Tower Case | NZXT | NZXT H510 Flow ATX Mid Tower Case official product image |
| 2 | `CASE-002` | `CASE-002.jpg` | Lian Li LANCOOL 216 ATX Case with 2x 160mm Fans | Lian Li | Lian Li LANCOOL 216 ATX Case with 2x 160mm Fans official product image |
| 3 | `CASE-005` | `CASE-005.jpg` | Corsair 4000D AIRFLOW ATX Mid-Tower Case | Corsair | Corsair 4000D AIRFLOW ATX Mid-Tower Case official product image |
| 4 | `CASE-006` | `CASE-006.jpg` | NZXT H7 Flow ATX Mid-Tower Case | NZXT | NZXT H7 Flow ATX Mid-Tower Case official product image |
| 5 | `CASE-007` | `CASE-007.jpg` | Lian Li O11 Dynamic EVO ATX Case | Lian Li | Lian Li O11 Dynamic EVO ATX Case official product image |

## Case Fans (3)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `FAN-001` | `FAN-001.jpg` | Corsair iCUE AF120 ELITE 120mm Fan (3-Pack) | Corsair | Corsair iCUE AF120 ELITE 120mm Fan (3-Pack) official product image |
| 2 | `FAN-002` | `FAN-002.jpg` | Cooler Master SickleFlow 120 ARGB (3-in-1) | Cooler Master | Cooler Master SickleFlow 120 ARGB (3-in-1) official product image |
| 3 | `FAN-003` | `FAN-003.jpg` | Noctua NF-A12x25 120mm Premium Fan | Noctua | Noctua NF-A12x25 120mm Premium Fan official product image |

## DDR4 (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `RAM-002` | `RAM-002.jpg` | Kingston FURY Beast 16GB (2x8GB) DDR4-3200 | Kingston | Kingston FURY Beast 16GB (2x8GB) DDR4-3200 official product image |
| 2 | `RAM-009` | `RAM-009.jpg` | Crucial 16GB (2x8GB) DDR4-3200 Desktop Memory | Crucial | Crucial 16GB (2x8GB) DDR4-3200 Desktop Memory official product image |

## DDR5 (4)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `RAM-001` | `RAM-001.jpg` | Corsair Vengeance 32GB (2x16GB) DDR5-6000 CL36 | Corsair | Corsair Vengeance 32GB (2x16GB) DDR5-6000 CL36 official product image |
| 2 | `RAM-004` | `RAM-004.jpg` | Corsair Vengeance 64GB (2x32GB) DDR5-6000 CL30 | Corsair | Corsair Vengeance 64GB (2x32GB) DDR5-6000 CL30 official product image |
| 3 | `RAM-006` | `RAM-006.jpg` | Corsair Vengeance 16GB (2x8GB) DDR5-5600 CL36 | Corsair | Corsair Vengeance 16GB (2x8GB) DDR5-5600 CL36 official product image |
| 4 | `RAM-007` | `RAM-007.jpg` | G.Skill Trident Z5 RGB 32GB (2x16GB) DDR5-6400 CL32 | G.Skill | G.Skill Trident Z5 RGB 32GB (2x16GB) DDR5-6400 CL32 official product image |

## Desktop RAM (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `RAM-003` | `RAM-003.jpg` | Crucial 32GB (2x16GB) DDR4-3600 Desktop Memory | Crucial | Crucial 32GB (2x16GB) DDR4-3600 Desktop Memory official product image |
| 2 | `RAM-008` | `RAM-008.jpg` | Kingston FURY Beast 8GB DDR4-3200 Desktop Memory | Kingston | Kingston FURY Beast 8GB DDR4-3200 Desktop Memory official product image |

## External Storage (1)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `EXT-001` | `EXT-001.jpg` | WD My Passport 2TB Portable External Drive | Western Digital | WD My Passport 2TB Portable External Drive official product image |

## Gaming Monitors (4)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `MON-001` | `MON-001.jpg` | LG UltraGear 27GP850-B 27" QHD 165Hz Nano IPS | LG | LG UltraGear 27GP850-B 27" QHD 165Hz Nano IPS official product image |
| 2 | `MON-002` | `MON-002.jpg` | ASUS TUF Gaming VG249Q 24" FHD 144Hz IPS | ASUS | ASUS TUF Gaming VG249Q 24" FHD 144Hz IPS official product image |
| 3 | `MON-005` | `MON-005.jpg` | ASUS ROG Strix XG27AQMR 27" QHD 360Hz Gaming Monitor | ASUS | ASUS ROG Strix XG27AQMR 27" QHD 360Hz Gaming Monitor official product image |
| 4 | `MON-007` | `MON-007.jpg` | BenQ MOBIUZ EX2710U 27" UHD 144Hz Gaming Monitor | BenQ | BenQ MOBIUZ EX2710U 27" UHD 144Hz Gaming Monitor official product image |

## Gaming PCs (3)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `SYS-001` | `SYS-001.jpg` | Stravix PHANTOM Gaming PC — Ryzen 5 7600X / RTX 4060 / 16GB / 1TB | Stravix | Stravix PHANTOM Gaming PC — Ryzen 5 7600X / RTX 4060 / 16GB / 1TB official product image |
| 2 | `SYS-005` | `SYS-005.jpg` | Stravix APEX Gaming PC — Core i7-14700K / RTX 4070 SUPER / 32GB / 2TB | Stravix | Stravix APEX Gaming PC — Core i7-14700K / RTX 4070 SUPER / 32GB / 2TB official product image |
| 3 | `SYS-006` | `SYS-006.jpg` | Stravix ARENA Esports PC — Core i5-13400F / RTX 4060 Ti / 32GB / 1TB | Stravix | Stravix ARENA Esports PC — Core i5-13400F / RTX 4060 Ti / 32GB / 1TB official product image |

## HDD (3)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `HDD-001` | `HDD-001.jpg` | Seagate Barracuda 2TB 7200RPM SATA HDD | Seagate | Seagate Barracuda 2TB 7200RPM SATA HDD official product image |
| 2 | `HDD-002` | `HDD-002.jpg` | Seagate IronWolf 4TB NAS HDD | Seagate | Seagate IronWolf 4TB NAS HDD official product image |
| 3 | `HDD-003` | `HDD-003.jpg` | WD Blue 1TB 7200RPM Desktop HDD | Western Digital | WD Blue 1TB 7200RPM Desktop HDD official product image |

## Headsets (3)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `PER-003` | `PER-003.jpg` | HyperX Cloud II Gaming Headset 7.1 | HyperX | HyperX Cloud II Gaming Headset 7.1 official product image |
| 2 | `PER-008` | `PER-008.jpg` | HyperX Cloud Alpha Gaming Headset | HyperX | HyperX Cloud Alpha Gaming Headset official product image |
| 3 | `PER-009` | `PER-009.jpg` | Razer Kraken V3 X Gaming Headset | Razer | Razer Kraken V3 X Gaming Headset official product image |

## Intel Core (6)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `CPU-001` | `CPU-001.jpg` | Intel Core i5-13400F 10-Core Desktop Processor | Intel | Intel Core i5-13400F 10-Core Desktop Processor official product image |
| 2 | `CPU-002` | `CPU-002.jpg` | Intel Core i7-14700K 20-Core Unlocked Processor | Intel | Intel Core i7-14700K 20-Core Unlocked Processor official product image |
| 3 | `CPU-007` | `CPU-007.jpg` | Intel Core i3-12100F 4-Core Desktop Processor | Intel | Intel Core i3-12100F 4-Core Desktop Processor official product image |
| 4 | `CPU-008` | `CPU-008.jpg` | Intel Core i9-14900K 24-Core Unlocked Processor | Intel | Intel Core i9-14900K 24-Core Unlocked Processor official product image |
| 5 | `CPU-U7-265K` | `CPU-U7-265K.jpg` | Intel Core Ultra 7 265K Desktop Processor | Intel | Intel Core Ultra 7 265K Desktop Processor official product image |
| 6 | `CPU-U9-285K` | `CPU-U9-285K.jpg` | Intel Core Ultra 9 285K Desktop Processor | Intel | Intel Core Ultra 9 285K Desktop Processor official product image |

## Keyboards (3)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `PER-002` | `PER-002.jpg` | Razer BlackWidow V4 Mechanical Gaming Keyboard | Razer | Razer BlackWidow V4 Mechanical Gaming Keyboard official product image |
| 2 | `PER-007` | `PER-007.jpg` | Logitech G413 SE Mechanical Gaming Keyboard | Logitech | Logitech G413 SE Mechanical Gaming Keyboard official product image |
| 3 | `PER-012` | `PER-012.jpg` | Corsair K55 RGB PRO Keyboard | Corsair | Corsair K55 RGB PRO Keyboard official product image |

## Laptop RAM (1)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `RAM-005` | `RAM-005.jpg` | Kingston FURY Impact 16GB DDR4-3200 SODIMM | Kingston | Kingston FURY Impact 16GB DDR4-3200 SODIMM official product image |

## Liquid Cooling (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `COOL-003` | `COOL-003.jpg` | Corsair iCUE H150i ELITE 360mm Liquid CPU Cooler | Corsair | Corsair iCUE H150i ELITE 360mm Liquid CPU Cooler official product image |
| 2 | `COOL-005` | `COOL-005.jpg` | Deepcool LS520 SE 360mm Liquid CPU Cooler | Deepcool | Deepcool LS520 SE 360mm Liquid CPU Cooler official product image |

## Mice (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `PER-001` | `PER-001.jpg` | Logitech G PRO X SUPERLIGHT 2 Wireless Gaming Mouse | Logitech | Logitech G PRO X SUPERLIGHT 2 Wireless Gaming Mouse official product image |
| 2 | `PER-006` | `PER-006.jpg` | Razer DeathAdder V3 HyperSpeed Wireless Gaming Mouse | Razer | Razer DeathAdder V3 HyperSpeed Wireless Gaming Mouse official product image |

## Micro-ATX (4)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `MB-001` | `MB-001.jpg` | ASUS PRIME B760M-A WIFI D4 Micro-ATX Motherboard | ASUS | ASUS PRIME B760M-A WIFI D4 Micro-ATX Motherboard official product image |
| 2 | `MB-003` | `MB-003.jpg` | Gigabyte B550M DS3H Micro-ATX Motherboard | Gigabyte | Gigabyte B550M DS3H Micro-ATX Motherboard official product image |
| 3 | `MB-006` | `MB-006.jpg` | MSI PRO B760M-P DDR4 Micro-ATX Motherboard | MSI | MSI PRO B760M-P DDR4 Micro-ATX Motherboard official product image |
| 4 | `MB-007` | `MB-007.jpg` | ASRock B550M PRO4 Micro-ATX Motherboard | ASRock | ASRock B550M PRO4 Micro-ATX Motherboard official product image |

## Micro-ATX Cases (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `CASE-004` | `CASE-004.jpg` | Deepcool MATREXX 40 Micro-ATX Case | Deepcool | Deepcool MATREXX 40 Micro-ATX Case official product image |
| 2 | `CASE-008` | `CASE-008.jpg` | Cooler Master MasterBox Q300L Micro-ATX Case | Cooler Master | Cooler Master MasterBox Q300L Micro-ATX Case official product image |

## Mini-ITX (1)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `MB-005` | `MB-005.jpg` | Gigabyte B650I AORUS ULTRA Mini-ITX Motherboard | Gigabyte | Gigabyte B650I AORUS ULTRA Mini-ITX Motherboard official product image |

## Mini-ITX Cases (1)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `CASE-003` | `CASE-003.jpg` | Cooler Master NR200P Mini-ITX Case | Cooler Master | Cooler Master NR200P Mini-ITX Case official product image |

## Mini PCs (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `SYS-004` | `SYS-004.jpg` | Beelink SER5 Mini PC — Ryzen 5 5560U / 16GB / 500GB | Beelink | Beelink SER5 Mini PC — Ryzen 5 5560U / 16GB / 500GB official product image |
| 2 | `SYS-007` | `SYS-007.jpg` | Beelink S12 Pro Mini PC — Intel N100 / 16GB / 500GB | Beelink | Beelink S12 Pro Mini PC — Intel N100 / 16GB / 500GB official product image |

## Mouse Pads (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `PER-005` | `PER-005.jpg` | Razer Gigantus V2 XXL Gaming Mouse Mat | Razer | Razer Gigantus V2 XXL Gaming Mouse Mat official product image |
| 2 | `PER-011` | `PER-011.jpg` | SteelSeries QcK Heavy XXL Gaming Mouse Pad | SteelSeries | SteelSeries QcK Heavy XXL Gaming Mouse Pad official product image |

## Network Cables (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `NET-004` | `NET-004.jpg` | UGREEN Cat6 Ethernet Patch Cable 5m | UGREEN | UGREEN Cat6 Ethernet Patch Cable 5m official product image |
| 2 | `NET-007` | `NET-007.jpg` | UGREEN Cat6 Ethernet Patch Cable 10m | UGREEN | UGREEN Cat6 Ethernet Patch Cable 10m official product image |

## NVIDIA GeForce (11)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `GPU-001` | `GPU-001.jpg` | ASUS Dual GeForce RTX 4060 8GB GDDR6 | ASUS | ASUS Dual GeForce RTX 4060 8GB GDDR6 official product image |
| 2 | `GPU-002` | `GPU-002.jpg` | MSI GeForce RTX 4070 SUPER 12G VENTUS 2X | MSI | MSI GeForce RTX 4070 SUPER 12G VENTUS 2X official product image |
| 3 | `GPU-003` | `GPU-003.jpg` | Gigabyte GeForce RTX 4080 SUPER GAMING OC 16G | Gigabyte | Gigabyte GeForce RTX 4080 SUPER GAMING OC 16G official product image |
| 4 | `GPU-004` | `GPU-004.jpg` | ASUS TUF Gaming GeForce RTX 4090 OC 24GB | ASUS | ASUS TUF Gaming GeForce RTX 4090 OC 24GB official product image |
| 5 | `GPU-007` | `GPU-007.jpg` | MSI GeForce RTX 4060 Ti VENTUS 2X 16G | MSI | MSI GeForce RTX 4060 Ti VENTUS 2X 16G official product image |
| 6 | `GPU-008` | `GPU-008.jpg` | Gigabyte GeForce RTX 4070 Ti SUPER GAMING OC 16G | Gigabyte | Gigabyte GeForce RTX 4070 Ti SUPER GAMING OC 16G official product image |
| 7 | `GPU-011` | `GPU-011.jpg` | Gigabyte GeForce RTX 3060 WINDFORCE OC 12G | Gigabyte | Gigabyte GeForce RTX 3060 WINDFORCE OC 12G official product image |
| 8 | `GPU-50-5060TI` | `GPU-50-5060TI.jpg` | NVIDIA GeForce RTX 5060 Ti | NVIDIA | NVIDIA GeForce RTX 5060 Ti official product image |
| 9 | `GPU-50-5070TI` | `GPU-50-5070TI.jpg` | NVIDIA GeForce RTX 5070 Ti | NVIDIA | NVIDIA GeForce RTX 5070 Ti official product image |
| 10 | `GPU-50-5080` | `GPU-50-5080.jpg` | NVIDIA GeForce RTX 5080 | NVIDIA | NVIDIA GeForce RTX 5080 official product image |
| 11 | `GPU-50-5090` | `GPU-50-5090.jpg` | NVIDIA GeForce RTX 5090 | NVIDIA | NVIDIA GeForce RTX 5090 official product image |

## NVMe SSD (5)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `SSD-001` | `SSD-001.jpg` | Samsung 980 PRO 1TB PCIe 4.0 NVMe SSD | Samsung | Samsung 980 PRO 1TB PCIe 4.0 NVMe SSD official product image |
| 2 | `SSD-002` | `SSD-002.jpg` | WD Black SN850X 2TB PCIe 4.0 NVMe SSD | Western Digital | WD Black SN850X 2TB PCIe 4.0 NVMe SSD official product image |
| 3 | `SSD-004` | `SSD-004.jpg` | Kingston NV2 500GB NVMe SSD | Kingston | Kingston NV2 500GB NVMe SSD official product image |
| 4 | `SSD-005` | `SSD-005.jpg` | WD Black SN770 1TB PCIe 4.0 NVMe SSD | Western Digital | WD Black SN770 1TB PCIe 4.0 NVMe SSD official product image |
| 5 | `SSD-006` | `SSD-006.jpg` | Crucial P3 Plus 500GB PCIe 4.0 NVMe SSD | Crucial | Crucial P3 Plus 500GB PCIe 4.0 NVMe SSD official product image |

## Office Monitors (3)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `MON-004` | `MON-004.jpg` | Dell P2422H 24" FHD Office Monitor | Dell | Dell P2422H 24" FHD Office Monitor official product image |
| 2 | `MON-006` | `MON-006.jpg` | LG 24MP400 24" FHD 100Hz VA Monitor | LG | LG 24MP400 24" FHD 100Hz VA Monitor official product image |
| 3 | `MON-008` | `MON-008.jpg` | Dell SE2422H 24" FHD 75Hz VA Monitor | Dell | Dell SE2422H 24" FHD 75Hz VA Monitor official product image |

## Office PCs (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `SYS-002` | `SYS-002.jpg` | Stravix OFFICE Pro PC — Core i5-13400 / 16GB / 512GB | Stravix | Stravix OFFICE Pro PC — Core i5-13400 / 16GB / 512GB official product image |
| 2 | `SYS-008` | `SYS-008.jpg` | Stravix OFFICE Basic PC — Core i3-12100 / 8GB / 256GB | Stravix | Stravix OFFICE Basic PC — Core i3-12100 / 8GB / 256GB official product image |

## Professional Monitors (1)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `MON-003` | `MON-003.jpg` | BenQ PD2705Q 27" QHD Designer Monitor | BenQ | BenQ PD2705Q 27" QHD Designer Monitor official product image |

## Routers (3)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `NET-001` | `NET-001.jpg` | TP-Link Archer AX73 AX5400 Wi-Fi 6 Router | TP-Link | TP-Link Archer AX73 AX5400 Wi-Fi 6 Router official product image |
| 2 | `NET-005` | `NET-005.jpg` | TP-Link Archer AX55 AX3000 Wi-Fi 6 Router | TP-Link | TP-Link Archer AX55 AX3000 Wi-Fi 6 Router official product image |
| 3 | `NET-008` | `NET-008.jpg` | TP-Link Deco M5 Mesh Wi-Fi System (3-Pack) | TP-Link | TP-Link Deco M5 Mesh Wi-Fi System (3-Pack) official product image |

## SATA SSD (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `SSD-003` | `SSD-003.jpg` | Samsung 870 EVO 500GB SATA SSD | Samsung | Samsung 870 EVO 500GB SATA SSD official product image |
| 2 | `SSD-007` | `SSD-007.jpg` | Samsung 870 EVO 1TB SATA SSD | Samsung | Samsung 870 EVO 1TB SATA SSD official product image |

## Speakers (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `PER-004` | `PER-004.jpg` | Logitech Z313 2.1 Multimedia Speaker System | Logitech | Logitech Z313 2.1 Multimedia Speaker System official product image |
| 2 | `PER-010` | `PER-010.jpg` | Logitech Z906 5.1 Surround Sound Speaker System | Logitech | Logitech Z906 5.1 Surround Sound Speaker System official product image |

## Switches (2)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `NET-002` | `NET-002.jpg` | TP-Link TL-SG108 8-Port Gigabit Desktop Switch | TP-Link | TP-Link TL-SG108 8-Port Gigabit Desktop Switch official product image |
| 2 | `NET-006` | `NET-006.jpg` | TP-Link TL-SG2428 24-Port Gigabit Smart Switch | TP-Link | TP-Link TL-SG2428 24-Port Gigabit Smart Switch official product image |

## Workstations (1)

| # | SKU | File to send | Product name | Brand | Search query |
|---|---|---|---|---|---|
| 1 | `SYS-003` | `SYS-003.jpg` | Stravix CREATOR Workstation — Ryzen 9 7950X / RTX 4070 SUPER / 64GB | Stravix | Stravix CREATOR Workstation — Ryzen 9 7950X / RTX 4070 SUPER / 64GB official product image |
