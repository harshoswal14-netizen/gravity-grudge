// Things to buy that change how you look and nothing else. Item 0 of each kind is free and always owned.
// A look is five numbers, one per kind in this order. Friends' phones send theirs, so lookOf() checks every value.
const KINDS = ['jersey', 'helmet', 'topper', 'paint', 'trail'];
const LOOKS = {
  // c = main colour, a = second colour
  jersey: [{ n: 'Sunny', p: 0 }, { n: 'Bubblegum', p: 400, c: 0xff8ac4, a: 0xffffff }, { n: 'Deep sea', p: 400, c: 0x1695a8, a: 0x0d2f4a }, { n: 'Lava', p: 700, c: 0x2a2026, a: 0xff4a1a }, { n: 'Snow leopard', p: 700, c: 0xe9e6ef, a: 0x3a3a48 }, { n: 'Toxic', p: 1000, c: 0xa8f02a, a: 0x23252e }, { n: 'Night shift', p: 1500, c: 0x1c1d2c, a: 0x36f0d0 }, { n: 'Gold rush', p: 3000, c: 0xe0a420, a: 0x17141c }],
  // m = finish: roughness, metal
  helmet: [{ n: 'Classic', p: 0 }, { n: 'Cherry', p: 300, c: 0xd8203a }, { n: 'Ice white', p: 300, c: 0xf4f6ff }, { n: 'Matt black', p: 600, c: 0x1d1d24, m: [.8, 0] }, { n: 'Ultraviolet', p: 600, c: 0x6a2ae0 }, { n: 'Hot pink', p: 800, c: 0xff3d9a }, { n: 'Chrome', p: 2000, c: 0xdfe4ee, m: [.1, .95] }, { n: 'Solid gold', p: 4000, c: 0xffc02e, m: [.16, .95] }],
  topper: [{ n: 'Nothing', p: 0 }, { n: 'Mohawk', p: 500 }, { n: 'Cat ears', p: 600 }, { n: 'Propeller', p: 800 }, { n: 'Devil horns', p: 1000 }, { n: 'Shark fin', p: 1200 }, { n: 'Unicorn', p: 1800 }, { n: 'Crown', p: 5000 }],
  paint: [{ n: 'Factory', p: 0 }, { n: 'Coral', p: 400, c: 0xff6a5a }, { n: 'Sky', p: 400, c: 0x5ab8ff }, { n: 'Lime', p: 400, c: 0x9ae02a }, { n: 'Stealth', p: 800, c: 0x1b1b22 }, { n: 'Grape', p: 800, c: 0x7a35d8 }, { n: 'Pearl', p: 1200, c: 0xf6f1ff }, { n: 'Bullion', p: 3000, c: 0xe8a818 }],
  // c = colours picked at random; k = how bright; g = gravity; s = size
  trail: [{ n: 'Just dust', p: 0 }, { n: 'Confetti', p: 600, c: [0xff5a36, 0xffe14a, 0x5fe0c0, 0x5a8cff, 0xff8ac4], k: 1.1, g: .5, s: .17 }, { n: 'Snowflakes', p: 600, c: [0xffffff, 0xcfe6ff], k: 1.5, g: .15, s: .16 }, { n: 'Sparks', p: 1000, c: [0xffb030, 0xffdc80], k: 4, g: .9, s: .11 }, { n: 'Candy floss', p: 1000, c: [0xffa6d6, 0xa6d8ff], k: 1, g: 0, s: .42 }, { n: 'Embers', p: 1500, c: [0xff4a12, 0xff8a20], k: 4.5, g: -.25, s: .14 }, { n: 'Plasma', p: 2200, c: [0x30c8ff, 0x7a5aff], k: 4, g: -.05, s: .2 }, { n: 'Rainbow', p: 4000, c: [0xff3b3b, 0xff9a2a, 0xffe83a, 0x3ae06a, 0x3a9aff, 0xa04aff], k: 1.8, g: 0, s: .28, run: 1 }]
};
const lookOf = a => KINDS.map((k, i) => { const v = Array.isArray(a) ? a[i] : 0; return Number.isInteger(v) && v > 0 && v < LOOKS[k].length ? v : 0; });

// Shapes for the top of a helmet, in helmet space: forward is -z, the crown of the shell is about .19 up.
function topperGeo(i, main, accent) {
  return memo('top' + i + main + '-' + accent, () => {
    const G = { m: [.45, .1, 0, .2], k: 1 }, GOLD = { m: [.18, .95, 0, .05], k: 1 }, two = f => [-1, 1].flatMap(f);
    if (i === 1) return merge([0, 1, 2, 3, 4, 5, 6].map(j => { const a = -.75 + j * .33; return [cone(.032, .17 - Math.abs(j - 2.5) * .016, 5), j % 2 ? 0xff3d9a : 0xff8a2a, 0, .02 + Math.cos(a) * .225, Math.sin(a) * .225, a, 0, 0, { m: [.8, 0, .1, .8], s: [.6, 1, 1.4] }]; }));
    if (i === 2) return merge(two(s => [[cone(.055, .11, 4), main, s * .088, .2, -.01, 0, .78, -s * .3, G], [cone(.034, .075, 4), 0xff9ac0, s * .088, .197, -.03, 0, .78, -s * .3, G]]));
    if (i === 3) return merge([[cyl(.014, .014, .07), 0xb9b6c2, 0, .215, 0, 0, 0, 0, METAL], [ball(.022, 10), 0xff3b3b, 0, .255, 0, 0, 0, 0, G]]);
    if (i === 4) return merge(two(s => [[cone(.036, .09, 9), 0xc01828, s * .1, .175, -.06, -.15, 0, -s * .75, G], [cone(.025, .1, 9), 0xe8283a, s * .135, .235, -.07, -.1, 0, -s * .12, G]]));
    if (i === 5) return merge([[cone(.105, .19, 4), 0x6d8496, 0, .245, .035, .42, 0, 0, { ...G, s: [.2, 1, 1] }]]);
    if (i === 6) return merge([[cone(.03, .24, 10), 0xfff0c8, 0, .255, -.11, -.5, 0, 0, { m: [.25, .35, .2, .1], k: 1 }], ...[0, 1, 2].map(j => [new THREE.TorusGeometry(.027 - j * .006, .005, 6, 14), 0xff8ac4, 0, .205 + j * .048, -.083 - j * .026, 1.07, 0, 0, G]), ...[0, 1, 2, 3].map(j => [ball(.04, 10), [0xff8ac4, 0xb08aff, 0x7ad0ff, 0xffe14a][j], 0, .2 - j * .03, .05 + j * .045, 0, 0, 0, { m: [.9, 0, .2, 1], s: [.7, 1, 1] }])]);
    return merge([[new THREE.CylinderGeometry(.118, .108, .05, 20, 1), 0xffc02e, 0, .185, 0, 0, 0, 0, GOLD], ...[0, 1, 2, 3, 4, 5].flatMap(j => { const a = j * 1.0472, x = Math.sin(a) * .105, z = -Math.cos(a) * .105; return [[cone(.032, .085, 5), 0xffc02e, x, .245, z, 0, 0, 0, GOLD], [ball(.013, 8), j % 2 ? 0xff3050 : 0x40c8ff, x, .292, z, 0, 0, 0, { m: [.08, .3, .3, 0], k: 1 }]]; })]);
  });
}
const bladeGeo = () => memo('blade', () => merge([[box(.3, .008, .045), 0xffe14a, 0, 0, 0, 0, 0, 0, { m: [.4, .1, 0, .1] }], [box(.045, .008, .3), 0x3a9aff, 0, 0, 0, 0, 0, 0, { m: [.4, .1, 0, .1] }]]));
