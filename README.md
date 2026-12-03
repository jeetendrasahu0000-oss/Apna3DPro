# Kapstich - full project (React client + Express/MongoDB server)

```
kapstich/
├── client/   React + Vite + CSS Modules (no extra animation libraries)
└── server/   Express + MongoDB API (auth, products, orders, Razorpay, challan PDF)
```

## 1. Run the frontend (works on its own, no backend needed)
```bash
cd client
npm install
npm run dev          # http://localhost:5173
```

## 2. Run the backend (optional until you connect the shop pages)
```bash
cd server
npm install
cp .env.example .env     # fill MONGO_URI + JWT_SECRET (+ Cloudinary / Razorpay later)
npm run seed             # admin user + sample products
npm run dev              # http://localhost:5000/api/health
```
`client/vite.config.js` already proxies `/api` -> `http://localhost:5000`, and
`client/src/api/client.js` is a ready fetch helper. Full endpoint list: `server/README.md`.

## 3. The ONLY file you edit to change products: `client/src/data/products.js`

ONE product = ONE cloth. Each colour of the cloth has 3 photos:

| file | what it is | where it shows |
|---|---|---|
| `<colour>-side.png`  | cloth hanging side-on | on the rail (default, like your reference) |
| `<colour>-front.png` | front view | when you HOVER, and in the click viewer |
| `<colour>-back.png`  | back view | viewer -> BACK button |

```js
product({ id: 1, name: 'Calthex Ornate Graphic Sweatshirt', type: 'sweatshirt',
          colors: [BLACK, WHITE, RED, SAGE, CHOCOLATE] }),
```
Put the photos here (folder name = product name as a slug, file name = colour as a slug):
```
client/public/products/calthex-ornate-graphic-sweatshirt/black-side.png
client/public/products/calthex-ornate-graphic-sweatshirt/black-front.png
client/public/products/calthex-ornate-graphic-sweatshirt/black-back.png
client/public/products/calthex-ornate-graphic-sweatshirt/sage-green-side.png   ...
```
- Add / remove products or colours freely - rail, hover, viewer, colour tags, Previous/Next all update.
- Other file names? Give a colour its own paths: `{ name:'Black', hex:'#111', sideImage:'/x/a.png', image:'/x/b.png', backImage:'/x/c.png' }`
- Missing photos never break the page: no side photo -> the front photo is shown squeezed narrow,
  no photo at all -> a coloured silhouette with a hanger.
- Your photos should already contain the hanger (as in your reference) and be cropped the same way
  for every cloth (hook at the very top) so they line up on the rail.

## 4. What you get
- Rail like reference 1: all cloths hang SIDE-ON at fixed even spacing, hang in from above, sway like wind
- HOVER a cloth -> it turns to its FRONT view (and the title under the podium changes)
- CLICK -> viewer like reference 2: long-string colour tags (any number of colours, chosen one hangs higher),
  blurred rows of neighbouring cloths, Previous / Next switch the real products (loops forever; buttons,
  arrow keys, swipe), Close / Esc
- FRONT / BACK turns the cloth around in real 3-D
- Drag the cloth to swing it (spring physics); **HANG IN** hangs it back in its original place (front, straight)
- Realistic 3-D two-tier platform + 3 parallax cloud layers drifting left -> right forever (never block clicks)
- Responsive (desktop, tablet, phone), respects `prefers-reduced-motion`

## 5. Re-generating the clouds (optional)
`python3 client/tools/generate-clouds.py`  (needs `pip install numpy scipy pillow`)
Writes `client/public/clouds/*.webp`. Tweak the numbers at the bottom of the script for more / fewer puffs.

## 6. Deploy
Client -> Vercel (`npm run build`, output `dist`, set `VITE_API_URL` to your API URL + `/api`)
Server -> Render (`npm install` / `npm start`), DB -> MongoDB Atlas, images -> Cloudinary.


---
## Latest changes (rail + viewer)
- **Bigger cloths**: size comes from `--cloth-h` / `--pitch` in `client/src/index.css` (change them to resize everything).
- **Steel rod** with left + right wall holders (`components/showcase/Rod.jsx`).
- **Hover a cloth** -> it turns to front view, cloths on its left slide left, cloths on its right slide right (every cloth).
- **Colour tags only recolour the same cloth.** Put the photos of the FIRST colour in the product's folder
  (`<first-colour>-side.png`, `<first-colour>-front.png`, optional `<first-colour>-back.png`). Every other colour is
  generated automatically from that photo (hanger and prints stay untouched). If you add a real photo for another colour
  (e.g. `black-front.png`) it is used instead of the generated one.
- **BACK button** appears only if a back photo exists.
- **HANG IN**: the cloth is pulled up, drops in from above the screen onto its hook and swings. Opening a product does the same.
- If hooks in your photos do not sit exactly on the rod, set `--hook-offset` (e.g. `-6px`) in `index.css`. Photos work best with the hook at the top centre.
