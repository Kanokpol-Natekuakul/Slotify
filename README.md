# Slotify

ระบบจองทรัพยากรและคิดค่าบริการ แผนอยู่ที่ [docs/PLAN.md](docs/PLAN.md)

## เริ่มใช้งาน

ต้องมี Node 24, Docker และ pnpm (`corepack enable pnpm`)

```bash
cp .env.example .env
pnpm install
pnpm db:up
pnpm dev
```

- เว็บ: http://localhost:3000
- API: http://localhost:3001/api/health

## ตรวจก่อน push

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

test ต้องเปิดฐานข้อมูลไว้ (`pnpm db:up`)
