# Kigali Runner

A 3D endless runner set in Kigali, Rwanda. Play as Mugisha, dodging obstacles and collecting coins through 5 iconic Kigali locations.

## Setup

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Controls

| Action | Keyboard | Touch |
|--------|----------|-------|
| Lane left | ← Arrow | Swipe left |
| Lane right | → Arrow | Swipe right |
| Jump | Space / ↑ | Swipe up |
| Slide | Shift / ↓ | Swipe down |
| Pause | Escape / P | Two-finger tap |

## Levels

1. **Nyabugogo Rush** — Dawn, chaotic bus park (unlocked)
2. **Kimironko Market** — Morning, colorful market stalls (100 coins)
3. **CBD Skyline** — Midday, glass towers (300 coins)
4. **Kigali Express Rail** — Afternoon, moving train (600 coins)
5. **Mount Kigali Summit** — Sunset, winding hill road (1000 coins)

## Collectibles

- 🟡 Gold coin — 10 pts
- ⚪ Silver coin — 5 pts
- 📦 Umusanzu chest — 100 pts + invincibility
- ⚡ Inyange Boost (green) — speed boost 5s
- 🧲 Kora Kora (blue) — coin magnet 8s
- 🛡️ Umuganda Shield (orange) — absorbs 3 hits

## Outfits

Unlock outfits with coins in the character select screen:
- School Uniform — free
- Kigali FC Kit — 200 coins
- Safari Gear — 400 coins

Best score and coins persist via `localStorage`.
