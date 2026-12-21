#!/usr/bin/env node
/**
 * One-off: draws each friend's tab icon with the app's own jelly shader, from the look in
 * src/features/characters/cast.ts, so an icon is the character people meet and not a second drawing of it. Run it again
 * after changing a look:
 *
 *   node scripts/draw-icons.mjs
 *
 * Writes src/features/jelly/icons/<id>.png and public/favicon.ico (Pip, for browsers and crawlers that only ask for that
 * file); both are committed. The browser loads the app's modules one by one, with only their types removed, so this
 * needs no bundler.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import ts from "typescript";
import { root } from "./load-app.mjs";

const ORIGIN = "http://icons.local";
/** Twice what the sharpest tab shows (32 px at 2x), so it stays crisp in a bookmark grid too. */
const ICON = 128;
const FAVICON = [16, 32, 48];

/** Runs in the page: a friend standing still and facing you, cut out and cropped, at each size, as PNG data URLs. */
async function draw(sizes) {
  const { cast, castIds } = await import("/src/features/characters/cast.ts");
  const { StageDirector } = await import("/src/features/jelly/stage/director.ts");
  const { createJellyRenderer } = await import("/src/features/jelly/render/renderer.ts");
  const RENDER = 1024;

  const sheet = (size) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    return { canvas, pen: canvas.getContext("2d") };
  };

  // At 16 px Pip's ears read as horns and a normal face disappears: no ears, bigger eyes and mouth.
  const looks = Object.fromEntries(
    castIds.map((id) => {
      const { face, ...look } = cast[id].look;
      const { eyeWidth, eyeHeight, mouthWidth } = face;
      const bigger = {
        eyeWidth: eyeWidth * 1.4,
        eyeHeight: eyeHeight * 1.4,
        mouthWidth: mouthWidth * 1.7,
      };
      return [id, { ...look, ears: undefined, face: { ...face, ...bigger } }];
    }),
  );
  const walls = Object.fromEntries(castIds.map((id) => [id, "#ffffff"]));

  const frameOf = (id) => {
    const place = { x: 0, y: 0, size: 0.8 };
    const director = new StageDirector(looks, walls, () => 0.999);
    director.setViewport(1, true);
    director.setCalm(true);
    director.setBeat({ id, cast: [id], world: id, word: "", wide: place, narrow: place });
    const frame = director.step(1 / 60);
    const upright = { tilt: 0, lean: 0, yaw: 0, lookX: 0, lookY: 0, eyeOpen: 1, happy: 0 };
    // Brows are specks at this size: raised until they leave the face.
    const face = { mouthOpen: 0, smile: 1, blush: 0.5, browRaise: 40, browSlant: 0, browSly: 0 };
    const bodies = frame.bodies.map((body) => ({ ...body, pose: { ...body.pose, ...upright, ...face } }));
    return { ...frame, bodies, drops: [], props: [], wall: undefined };
  };

  /** The jelly without its floor shadow and glow (both faint), and the square it fills. */
  const cutOut = (source) => {
    const { canvas, pen } = sheet(RENDER);
    pen.drawImage(source, 0, 0);
    const image = pen.getImageData(0, 0, RENDER, RENDER);
    let [left, top, right, bottom] = [RENDER, RENDER, 0, 0];
    for (let pixel = 0; pixel < RENDER * RENDER; pixel++) {
      const alpha = Math.max(0, Math.min(255, ((image.data[pixel * 4 + 3] - 140) / 110) * 255));
      image.data[pixel * 4 + 3] = alpha;
      if (alpha < 128) continue;
      const [x, y] = [pixel % RENDER, Math.floor(pixel / RENDER)];
      [left, right] = [Math.min(left, x), Math.max(right, x)];
      [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
    }
    pen.putImageData(image, 0, 0);
    const side = Math.max(right - left, bottom - top) + 8;
    return { canvas, side, x: (left + right - side) / 2, y: (top + bottom - side) / 2 };
  };

  const icons = {};
  for (const id of castIds) {
    const canvas = document.createElement("canvas");
    const renderer = createJellyRenderer(
      canvas,
      castIds.map((each) => looks[each]),
      { backdrop: "#ffffff" },
    );
    if (!renderer) throw new Error("This browser has no WebGL2.");
    renderer.resize(RENDER, RENDER);
    renderer.setLens(3, 10);
    const frame = frameOf(id);
    // The shader compiles in the background: drawn is false until it is ready.
    while (!renderer.draw(frame)) {
      if (renderer.failed()) throw new Error("The jelly shader did not compile.");
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    const body = cutOut(canvas);
    renderer.dispose();
    icons[id] = sizes.map((size) => {
      const icon = sheet(size);
      icon.pen.imageSmoothingQuality = "high";
      icon.pen.drawImage(body.canvas, body.x, body.y, body.side, body.side, 0, 0, size, size);
      return icon.canvas.toDataURL("image/png");
    });
  }
  return icons;
}

const compilerOptions = {
  target: ts.ScriptTarget.ESNext,
  module: ts.ModuleKind.ESNext,
  verbatimModuleSyntax: true,
};

/** Answers the page's module requests from the repo: "@/…" and extensionless imports, as in load-app.mjs. */
async function serve(route) {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  if (path === "/") {
    const imports = { "@/": "/src/", zod: "/node_modules/zod/index.js" };
    const body = `<script>globalThis.process = { env: {} }</script><script type="importmap">${JSON.stringify({ imports })}</script>`;
    return route.fulfill({ contentType: "text/html", body });
  }
  const file = [path, `${path}.ts`].map((each) => join(root, each)).find((each) => existsSync(each));
  if (!file) return route.fulfill({ status: 404 });
  const source = readFileSync(file, "utf8");
  return route.fulfill({
    contentType: "text/javascript",
    body: file.endsWith(".ts") ? ts.transpileModule(source, { compilerOptions }).outputText : source,
  });
}

/** An .ico holding PNGs: a 6-byte header, 16 bytes about each image, then the images. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const at = 6 + 16 * index;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(png.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const page = await browser.newPage();
  await page.route(`${ORIGIN}/**`, serve);
  await page.goto(ORIGIN);
  const drawn = await page.evaluate(draw, [ICON, ...FAVICON]);
  const folder = join(root, "src/features/jelly/icons");
  mkdirSync(folder, { recursive: true });
  for (const [id, urls] of Object.entries(drawn)) {
    const [icon, ...small] = urls.map((url) => Buffer.from(url.split(",")[1], "base64"));
    writeFileSync(join(folder, `${id}.png`), icon);
    console.log(`${id}.png  ${(icon.length / 1024).toFixed(1)} kB`);
    if (id === "pip")
      writeFileSync(
        join(root, "public/favicon.ico"),
        ico(small.map((png, index) => ({ size: FAVICON[index], png }))),
      );
  }
} finally {
  await browser.close();
}
