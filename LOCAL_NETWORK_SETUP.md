# 📱 Akses dari Tablet (Local Network)

## Masalah "Failed to Fetch"

Error ini muncul karena:
1. **Backend hanya listen di localhost** → tidak bisa diakses dari perangkat lain
2. **CORS membatasi origin** → hanya localhost:3000 yang diizinkan
3. **Frontend menggunakan fallback localhost** → tablet tidak bisa akses localhost komputer Anda

## ✅ Yang Sudah Diperbaiki

| File | Perubahan |
|------|-----------|
| `pos-backend/src/index.ts` | Server listen di `0.0.0.0` (semua network interface) |
| `pos-backend/src/index.ts` | CORS allow semua IP local network (192.168.x.x, 10.x.x.x, 172.16-31.x.x) |
| `pos-backend/.env` | Ditambah `HOST=0.0.0.0` dan `FRONTEND_URL` |
| `pos-frontend/.env.local` | Template untuk set API URL ke IP komputer |

## 🚀 Langkah-langkah Setup

### Step 1: Cek IP Lokal Komputer Anda

Buka **Command Prompt** dan jalankan:

```cmd
ipconfig
```

Cari IPv4 Address di adapter Wi-Fi atau Ethernet Anda, contoh:
```
Wireless LAN adapter Wi-Fi:
   IPv4 Address. . . . . . . . . . . : 192.168.1.100
```

### Step 2: Update `pos-frontend/.env.local`

Buka file `pos-frontend/.env.local` dan ganti IP `192.168.1.100` dengan IP komputer Anda:

```env
NEXT_PUBLIC_API_URL=http://192.168.1.100:5000
NEXT_PUBLIC_WS_URL=http://192.168.1.100:5000
```

### Step 3: Restart Backend Server

Di terminal, restart backend:

```bash
cd pos-backend
npm run dev
```

Output yang diharapkan:
```
POS Backend server running on http://0.0.0.0:5000
WebSocket server ready
Access from local network: http://<YOUR_LOCAL_IP>:5000
```

### Step 4: Test Backend dari Tablet

Buka browser di tablet, akses:
```
http://192.168.1.100:5000/api/health
```

Jika muncul: `{"success":true,"message":"Server is running",...}` → Backend sudah bisa diakses!

### Step 5: Restart Frontend Server

```bash
cd pos-frontend
npm run dev
```

### Step 6: Akses dari Tablet

Buka browser di tablet, akses:
```
http://192.168.1.100:3000
```

Login seharusnya sudah berfungsi tanpa error "failed to fetch".

## ⚠️ Troubleshooting

### Tablet masih tidak bisa akses?

1. **Pastikan komputer dan tablet di jaringan Wi-Fi yang sama**
2. **Cek Windows Firewall** - tambahkan exception untuk port 3000 dan 5000:
   ```cmd
   netsh advfirewall firewall add rule name="Next.js" dir=in action=allow protocol=TCP localport=3000
   netsh advfirewall firewall add rule name="Express API" dir=in action=allow protocol=TCP localport=5000
   ```
3. **Test dari browser laptop dulu**: `http://192.168.1.100:5000/api/health`

### Error masih muncul setelah login?

1. Cek console browser tablet (Chrome DevTools → Console)
2. Cek terminal backend untuk melihat apakah request masuk
3. Pastikan IP di `.env.local` frontend sesuai dengan IP komputer

### IP berubah setelah restart router?

IP local bisa berubah (DHCP). Jika berubah, update lagi `pos-frontend/.env.local` dengan IP baru dan restart frontend.

Untuk IP tetap (static), set di router atau Windows Network Settings.