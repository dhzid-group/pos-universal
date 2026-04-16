# Universal POS - Point of Sale System

Sistem Point of Sale modern berbasis web dengan dukungan multi-perusahaan, multi-toko, dan manajemen fitur terpusat.

## Fitur Utama

### 🏢 Multi-Tenant & Perusahaan
- **Multi-tenant** (multi-company, multi-store)
- **Komponen Super Admin**: Dashboard overview, manajemen semua perusahaan, toggle fitur per perusahaan
- **Subscription Plans**: Free Trial, Starter, Professional, Enterprise
- **Company Feature Management**: Super admin dapat mengaktifkan/menonaktifkan fitur untuk setiap perusahaan secara individual
- Dukungan multi-cabang untuk satu perusahaan

### 💳 POS (Point of Sale)
- Kasir dengan UI responsif
- Manajemen keranjang belanja
- Support payment methods: Cash, Card, QRIS, E-Wallet
- Split payment support
- Transaction history dan cancel transaction

### 📦 Inventory & Warehouse
- Manajemen inventory multi-gudang
- Stock tracking dengan status (In Stock, Low Stock, Out of Stock)
- **Inventory Transfers**: Transfer stok antar gudang
- **Warehouse Management**: Kelola stok untuk setiap lokasi

### 👥 Manajemen Karyawan
- **User Management**: Admin, Store Manager, Cashier roles
- **Attendance**: QR-based check-in/check-out
- **Employee Schedule**: Jadwal kerja karyawan
- **Payroll Management**: Gaji, bonus, dan deduction
- Attendance dengan fraud detection (QR validation)

### 📊 Dashboard & Reports
- **Dashboard** dengan analytics
- **Financial Reports**: Profit/Loss, Balance Sheet, Cash Flow
- **Tax Reports**: Laporan perpajakan
- **Predictive Analytics**: Forecasts penjualan menggunakan AI
- Export ke PDF/Excel
- **Real-time notification** via WebSocket
- **System Logs**: Audit trail semua aktivitas

### 🛍️ Fitur Toko
- **Loyalty Members**: Program kesetiaan pelanggan dengan QR
- **Promotions**: Diskon, buy-one-get-one, seasonal promo
- **Returns Management**: Mengelola pengembalian barang
- **Tax Management**: Konfigurasi pajak (PPN 11%)
- **Multi-Store**: Manajemen toko/cabang
- **Receipt Templates**: Desain struk kustom

### 🖨️ Printer Support
- Bluetooth printer integration
- Raw command printing
- Alternative Bluetooth printer support

### 📱 Mobile & Offline Support
- **Progressive Web App (PWA)** ready
- **Offline Mode**: Tersimpan di IndexedDB saat offline
- **Push Notifications**: Notifikasi browser
- Responsive design (desktop & mobile)

### 🔔 Notifications
- Real-time notification via WebSocket
- Company-level notification settings
- User notification preferences
- Low stock, transfer, return, attendance, sales report notifications

## Tech Stack

### Backend
- **Node.js** + **Express.js**
- **TypeScript**
- **MySQL** (via mysql2)
- **Socket.IO** (WebSocket)
- **JWT** (Authentication)
- **bcryptjs** (Password hashing)
- **QR Code** generation

### Frontend
- **Next.js 15** (App Router)
- **React 19**
- **TypeScript**
- **Tailwind CSS 4**
- **Chart.js** + react-chartjs-2
- **Lucide React** (Icons)
- **Socket.IO Client**

## Prerequisites

- **Node.js** >= 18
- **MySQL** >= 5.7 (Laragon/XAMPP/WAMP)
- **npm** atau **yarn**

## Instalasi

### 1. Clone Repository

```bash
git clone <repository-url>
cd pos-universal
```

### 2. Setup Database

Buka MySQL (phpMyAdmin atau MySQL CLI), lalu jalankan file schema:

```bash
mysql -u root -p < pos-backend/src/database/schema.sql
```

### 3. Seed Database (Data Dummy)

Jalankan script seed untuk membuat data dummy termasuk akun superadmin, sample perusahaan, dan produk:

```bash
cd pos-backend
npm run seed
```

Ini akan membuat:
- **Akun Super Admin**: email `superadmin@universalpos.com`, password `superadmin123`
- **2 Sample Perusahaan**: Toko Sejahtera, Mart Jaya
- **Sample Users** untuk setiap perusahaan (password: `password123`)
- **Sample Products** untuk setiap perusahaan
- **Subscription Plans**: Free Trial, Starter, Professional, Enterprise
- **Sample Support Tickets**

### 4. Konfigurasi Backend

Buka file `pos-backend/.env` dan sesuaikan konfigurasi:

```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=universal_pos
DB_PORT=3306
JWT_SECRET=your-super-secret-jwt-key-change-this
JWT_EXPIRES_IN=7d
NEXT_PUBLIC_API_URL=http://localhost:5000
```

### 5. Install Dependencies

```bash
npm install
```

## Menjalankan Aplikasi

### Development Mode (Backend + Frontend bersamaan)

```bash
npm run dev
```

Backend: `http://localhost:5000`
Frontend: `http://localhost:3000`

### Menjalankan Secara Terpisah

```bash
# Backend saja
npm run dev:backend

# Frontend saja
npm run dev:frontend
```

### Production Build

```bash
npm run build
npm start
```

## Akun Default

### Super Admin

| Field | Value |
|-------|-------|
| Company Key | `superadmin` |
| Email | `superadmin@universalpos.com` |
| Password | `superadmin123` |
| Dashboard | `http://localhost:3000/superadmin` |

**Fitur Super Admin:**
- Dashboard overview (total perusahaan, pengguna, tiket, revenue)
- Manajemen perusahaan (aktif/nonaktifkan status)
- **Company Feature Management**: Toggle fitur individu (POS, Inventory, Payroll, dll) per perusahaan
- Support tickets management
- Subscription plans management
- System logs monitoring

### Sample Company Users

| Company | Email | Password | Role |
|---------|-------|----------|------|
| Toko Sejahtera | admin@tokosejahtera.com | password123 | Admin |
| Toko Sejahtera | kasir@tokosejahtera.com | password123 | Cashier |
| Mart Jaya | admin@martjaya.com | password123 | Admin |

## Cara Menggunakan

### 1. Registrasi & Login

1. Buka `http://localhost:3000/register`
2. Isi Company Key (unik), nama perusahaan, dan akun
3. Login dengan Company Key + email + password

### 2. POS

- Menu **POS** → Cari produk, tambah ke keranjang
- Process payment dengan metode: Cash, Card, QRIS, E-Wallet
- Split payment support
- Print struk (support Bluetooth printer)

### 3. Inventory Management

- Menu **Inventory** → Lihat stok per gudang
- **Warehouse** → Kelola stok antar gudang
- Inventory Transfers antar lokasi

### 4. Karyawan & Kehadiran

- **Members** → Loyalty program pelanggan
- **Schedule** → Jadwal karyawan
- **Attendance** → Check-in dengan QR
- **Payroll** → Kelola gaji dan bonus

### 5. Laporan & Analitik

- **Reports** → Laporan penjualan, profit, inventory
- **Financial Reports** → Profit/Loss, Cash Flow
- **Tax Reports** → Laporan pajak
- **Predictive Analytics** → AI-based forecasting

## Struktur Project

```
pos-universal/
├── pos-backend/              # Backend API
│   ├── src/
│   │   ├── config/           # Database config
│   │   ├── database/         # SQL migrations
│   │   │   ├── schema.sql
│   │   │   ├── seed.ts
│   │   │   ├── add-company-feature-overrides-table.ts
│   │   │   └── ...
│   │   ├── middleware/       # Auth, rate limiter
│   │   ├── routes/           # API endpoints
│   │   │   ├── auth.ts
│   │   │   ├── superadmin.ts
│   │   │   ├── companies.ts
│   │   │   ├── transactions.ts
│   │   │   ├── inventory.ts
│   │   │   ├── attendance.ts
│   │   │   ├── payroll.ts
│   │   │   └── ...
│   │   └── index.ts
│   ├── .env
│   └── package.json
├── pos-frontend/             # Next.js Frontend
│   ├── app/
│   │   ├── login/
│   │   ├── register/
│   │   ├── superadmin/
│   │   ├── (company)/
│   │   │   ├── dashboard/
│   │   │   ├── pos/
│   │   │   ├── inventory/
│   │   │   ├── warehouse/
│   │   │   ├── members/
│   │   │   ├── schedule/
│   │   │   ├── attendance/
│   │   │   ├── payroll/
│   │   │   ├── transactions/
│   │   │   ├── reports/
│   │   │   ├── financial-reports/
│   │   │   ├── predictive-analytics/
│   │   │   ├── transfers/
│   │   │   ├── returns/
│   │   │   ├── tax/
│   │   │   ├── users/
│   │   │   ├── stores/
│   │   │   ├── promotions/
│   │   │   ├── settings/
│   │   │   └── ...
│   │   └── offline/
│   ├── src/
│   │   ├── lib/              # Auth, utils, socket
│   │   └── components/
│   ├── .env.local
│   └── package.json
├── package.json
└── README.md
```

## API Endpoints

### Authentication
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| POST | `/api/auth/register` | Registrasi | No |
| POST | `/api/auth/login` | Login | No |

### Dashboards
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| GET | `/api/dashboard/stats` | Statistik dashboard | Yes |

### Products & Inventory
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| GET | `/api/products` | Daftar produk | Yes |
| GET | `/api/inventory` | Data inventory | Yes |
| GET | `/api/warehouses` | Daftar gudang | Yes |
| POST | `/api/inventory/transfer` | Transfer stok | Yes |

### Transactions
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| GET | `/api/transactions` | Daftar transaksi | Yes |
| POST | `/api/transactions` | Buat transaksi | Yes |
| GET | `/api/transactions/:id` | Detail transaksi | Yes |
| PUT | `/api/transactions/:id/cancel` | Batalkan | Yes |

### Attendance & Payroll
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| POST | `/api/attendance/checkin` | Check-in | Yes |
| GET | `/api/payroll` | Data payroll | Yes |

### Super Admin
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| GET | `/api/superadmin/dashboard-stats` | Stats overview | Super Admin |
| GET | `/api/superadmin/companies` | Daftar perusahaan | Super Admin |
| PUT | `/api/superadmin/companies/:id/status` | Update status | Super Admin |
| GET | `/api/superadmin/companies/:id/features` | Features perusahaan | Super Admin |
| PUT | `/api/superadmin/companies/:id/features/:featureId` | Toggle feature | Super Admin |
| GET | `/api/superadmin/tickets` | Support tickets | Super Admin |
| PUT | `/api/superadmin/tickets/:id` | Update ticket | Super Admin |
| GET | `/api/superadmin/subscription-plans` | Daftar plans | Super Admin |
| POST | `/api/superadmin/subscription-plans` | Buat plan | Super Admin |
| PUT | `/api/superadmin/subscription-plans/:id` | Update plan | Super Admin |
| GET | `/api/superadmin/system-logs` | System logs | Super Admin |

### Reports
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| GET | `/api/financial-reports/profit-loss` | Profit/Loss | Yes |
| GET | `/api/financial-reports/balance-sheet` | Balance Sheet | Yes |
| GET | `/api/tax-reports` | Tax report | Yes |
| GET | `/api/predictive-analytics/*` | Predictions | Yes |

### Members & Promotions
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| GET | `/api/members` | Loyalty members | Yes |
| POST | `/api/members/checkin` | Check-in member | Yes |
| GET | `/api/promotions` | Daftar promo | Yes |
| POST | `/api/promotions` | Buat promo | Yes |

### Returns & Tax
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| GET | `/api/returns` | Daftar_returns_ | Yes |
| POST | `/api/returns` | Buat return | Yes |
| PUT | `/api/returns/:id/approve` | Approve return | Yes |
| GET | `/api/tax/settings` | Tax settings | Yes |
| PUT | `/api/tax/settings` | Update tax settings | Yes |

### Notifications
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| GET | `/api/notifications` | User notifications | Yes |
| PUT | `/api/notifications/:id/read` | Mark read | Yes |
| GET | `/api/notifications/preferences` | User preferences | Yes |
| PUT | `/api/notifications/preferences` | Update preferences | Yes |

### QR & Bluetooth
| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| GET | `/api/qr/checkin` | QR check-in | Yes |
| POST | `/api/qr/generate` | Generate QR | Yes |

## Database Schema

Tabel-tabel utama:
- **companies** - Data perusahaan
- **company_subscriptions** - Subscription per perusahaan
- **subscription_plans** - Paket subscription
- **stores** - Data toko/cabang
- **warehouses** - Data gudang
- **users** - Data pengguna dengan roles
- **products** - Data produk
- **inventory** - Stok per gudang
- **inventory_transfers** - Riwayat transfer stok
- **inventory_movement** - Pergerakan stok
- **inventory_low_stock_alerts** - Alert low stock
- **customers** - Data pelanggan
- **loyalty_members** - Member loyalty program
- **transactions** - Transaksi penjualan
- **transaction_items** - Item transaksi
- **split_payments** - Split payment
- **returns** - Pengembalian
- **return_items** - Item return
- **promotions** - Promo & diskon
- **attendance** - Kehadiran
- **members_schedule** - Jadwal karyawan
- **payroll** - Penggajian
- **journal_entries** - Jurnal akuntansi
- **journal_entry_lines** - Detail jurnal
- **support_tickets** - Tiket support
- **company_tax_settings** - Konfigurasi pajak
- **company_notifications** - Notifikasi perusahaan
- **user_notification_preferences** - Preferensi notifikasi
- **system_logs** - Audit logs
- **company_feature_overrides** - Override fitur per perusahaan
- **receipt_templates** - Template struk

## Lisensi

MIT License