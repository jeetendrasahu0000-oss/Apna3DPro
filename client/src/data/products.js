// =============================================================================
//  PRODUCT DATA  -  THE ONLY FILE YOU EDIT TO CHANGE / ADD PRODUCTS
// =============================================================================
//  ONE product = ONE cloth. Each colour of that cloth has 3 photos:
//     <colour>-side.png   cloth hanging side-on  (shown on the rail, like the reference)
//     <colour>-front.png  front view             (shown when you HOVER, and in the viewer)
//     <colour>-back.png   back view              (viewer -> BACK button)
//
//  Easiest way (recommended): use product() and put the photos in
//     client/public/products/<product-name-as-slug>/<colour-slug>-side|front|back.png
//  e.g.  name "Calthex Ornate Graphic Sweatshirt", colour "Sage Green" ->
//     /public/products/calthex-ornate-graphic-sweatshirt/sage-green-side.png
//     /public/products/calthex-ornate-graphic-sweatshirt/sage-green-front.png
//     /public/products/calthex-ornate-graphic-sweatshirt/sage-green-back.png
//
//  Want different file names? Give a colour its own paths:
//     { name: 'Black', hex: '#111', sideImage: '/x/a.png', image: '/x/b.png', backImage: '/x/c.png' }
//
//  The first colour is the one shown on the rail. Add / remove products or colours
//  freely - the rail, hover, viewer, colour tags and Previous / Next update automatically.
//  Missing images never break the page (a grey silhouette is shown instead).
//
//  ONLY ONE SET OF PHOTOS NEEDED: if a colour has no photos of its own, the FIRST colour's
//  photos are automatically re-coloured to it (fabric shading, folds, prints and hanger are
//  kept). So choosing a colour tag only changes the colour of the same cloth.
//  Real photos of a colour always win - just add its files and they are used instead.
//
//  Optional per product:  folder: 'custom-folder'   ext: 'webp'   type: 'hoodie'
//  (type = tshirt | hoodie | sweatshirt | pants is only used for the placeholder silhouette)
// =============================================================================

const slug = (s) =>
  String(s)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

function product({ id, name, colors, folder, ext = 'png', ...rest }) {
  const dir = `/products/${folder || slug(name)}`;
  return {
    id,
    name,
    ...rest,
    colors: colors.map((c) => {
      const base = `${dir}/${slug(c.name)}`;
      return {
        name: c.name,
        hex: c.hex,
        sideImage: c.sideImage || `${base}-side.${ext}`,
        image: c.image || `${base}-front.${ext}`,
        backImage: c.backImage || `${base}-back.${ext}`,
      };
    }),
  };
}

// colour swatches used below (name + hex for the hanging tag)
const BLACK = { name: 'Black', hex: '#111111' };
const GREY = { name: 'Grey', hex: '#666666' };
const WHITE = { name: 'White', hex: '#ececec' };
const BLUE = {name: "Blue", hex: "#0851aa"}
const RED = { name: 'Red', hex: '#c8001a' };
const SAGE = { name: 'Sage Green', hex: '#9db07d' };
const CHOCOLATE = { name: 'Chocolate', hex: '#43291f' };
const TEAL = { name: 'Teal', hex: '#3f8a76' };
const CREAM = { name: 'Cream', hex: '#e9e2cf' };
const BROWN = { name: 'Brown', hex: '#5a3a2a' };
const CAMEL = { name: 'Camel', hex: '#a98458' };
const RUST = { name: 'Rust', hex: '#b5461f' };
const FOREST = { name: 'Forest Green', hex: '#17594a' };

export const products = [
  product({ id: 1, name: 'Calthex Ornate Graphic Sweatshirt', type: 'sweatshirt', colors: [CREAM, BLACK, WHITE, RED, SAGE, CHOCOLATE] }),
  product({ id: 2, name: 'Cherry Blossom Zip Hoodie', type: 'hoodie', colors: [GREY, BLACK, CREAM, CAMEL] }),
  product({ id: 3, name: 'Embroidered Script Hoodie', type: 'hoodie', colors: [BLUE, FOREST, BLACK, CREAM] }),
  product({ id: 4, name: 'Varsity Colorblock Hoodie', type: 'hoodie', colors: [GREY, CAMEL, BROWN, BLACK] }),
  product({ id: 5, name: 'Script Logo T-Shirt', type: 'tshirt', colors: [BLACK, TEAL, RED, CREAM, BROWN, CAMEL] }),
  product({ id: 6, name: 'Saints Tears Graphic T-Shirt', type: 'tshirt', colors: [TEAL, BLACK, RED, CREAM, BROWN, CAMEL] }),
  product({ id: 7, name: 'Sage Colorblock Hoodie', type: 'hoodie', colors: [SAGE, CREAM, BLACK] }),
  product({ id: 8, name: 'Photo Print TShirt', type: 'tshirt', colors: [CAMEL, BLACK, WHITE] }),
  product({ id: 9, name: 'Rust Pullover Hoodie', type: 'hoodie', colors: [RUST, BLACK, CREAM] }),
  product({ id: 10, name: 'Floral Sleeve Sweatshirt', type: 'sweatshirt', colors: [BLACK, WHITE, SAGE] }),
  product({ id: 11, name: 'Script Track Pants', type: 'pants', colors: [CAMEL, BLACK, CHOCOLATE] }),
];
