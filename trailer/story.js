import lines from './lines.json'
import { atlasScenes } from '../src/data/atlasScenes'

export const duration = 90
export const chapters = [
  [0, '风从远方来'],
  [8, '纸上的世界'],
  [16, '选择航线'],
  [24, '第一次飞行'],
  [34, '飞越四季'],
  [54, '风景的秘密'],
  [63.5, '留住这一刻'],
  [72.5, '寄给未来的自己'],
  [84, '下一段航程'],
]
export const landscapes = [
  [34, 1, 'plate_niigata', 'fgSakura'],
  [36.6, 4, 'plate_punjab', 'vegWheat'],
  [39, 6, 'plate_punjab', 'vegSunflower'],
  [41.4, 0, 'plate_pampa', 'fgGrass'],
  [44.1, 3, 'plate_serengeti', 'vegAcacia'],
  [46.4, 7, 'plate_normandy', 'seaSpring'],
  [49, 2, 'plate_allgau', 'propLeaf'],
  [51.4, 5, 'plate_lapland', 'fgPine'],
]

export const clamp = (v) => Math.max(0, Math.min(1, v))
export function ease(v) {
  const x = clamp(v)
  return x * x * (3 - 2 * x)
}
export const pulse = (t, a, b, d = 0.35) => ease((t - a) / d) * ease((b - t) / d)
export const number = (n) => String(n).padStart(2, '0')

// Every key is [film second, centre x, centre y, width, rotation in degrees, opacity].
// Art, typography, the simulation and effects share one 1280 × 720 coordinate space.
export function pose(layer, t) {
  const keys = layer.keys
  const i = keys.findIndex((k) => k[0] > t)
  if (i < 1) return keys[i === -1 ? keys.length - 1 : 0].slice(1)
  const a = keys[i - 1],
    b = keys[i],
    u = (t - a[0]) / (b[0] - a[0])
  const s = layer.linear ? u : ease(u)
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * s)
}
export function cut() {
  const layers = []
  const add = (name, kind, from, to, frames, extra = {}) => {
    const keys = frames.map(([t, x = 640, y = 360, w = 1280, r = 0, a = 1]) => [t, x, y, w, r, a])
    layers.push({ name, kind, from, to, keys, ...extra })
  }
  const full = (name, kind, a, b, extra) => add(name, kind, a, b, [[a]], extra)
  function background(name, asset, a, b, x1, y1, w1, x2, y2, w2, fade = 0.42) {
    add(
      name,
      asset,
      a,
      b,
      [
        [a, x1, y1, w1],
        [b, x2, y2, w2],
      ],
      { fade, linear: true },
    )
  }
  function title(a, b, closing) {
    background('花野与流云', 'plate_finale', a, b, 634, 344, 1390, 590, 350, 1490, a ? 0.65 : 0)
    full('天光', 'wash', a, b, { fade: a ? 0.55 : 0 })
    add(
      '白鸟 · 借风',
      'birdF0',
      a,
      b,
      [
        [a, 986, 351, 432, -8, closing ? 0 : 1],
        [a + (closing ? 1.5 : 1), 1002, 306, 432, -5],
        [b, 1010, 257, 435, -3],
      ],
      { shadow: true },
    )
    add('近景 · 野花', 'seaSpring', a, b, [
      [a, 1164, 715, 420, -7],
      [b, 1200, 696, 440, -3],
    ])
    add('片名', 'title', a, b, [
      [a + (closing ? 0.32 : 0), 388, 314, 929, 0, closing ? 0 : 1],
      [a + 1.1, 388, 307, 938],
      [b, 388, 302, 959],
    ])
    full('风里的花瓣', 'petals', a, b)
  }
  title(0, 2.92, false)
  background('清晨的书房', 'plate_study2', 2.34, 8.55, 638, 340, 1380, 601, 369, 1570, 0.58)
  add('窗边 · 提笔', 'heroSit', 2.44, 5.46, [
    [2.44, 375, 525, 685, 0, 0],
    [2.95, 378, 520, 693],
    [5.46, 397, 532, 751],
  ])
  background('仰望 · 窗外', 'plate_study2', 5.46, 8.55, 601, 369, 1570, 523, 384, 1640, 0)
  add(
    '伸向天空',
    'heroReach',
    5.46,
    8.55,
    [
      [5.46, 394, 522, 741],
      [8.55, 292, 538, 803],
    ],
    { trimFeather: true },
  )
  add(
    '一枚羽毛',
    'propFeather',
    4,
    8.45,
    [
      [4, 1229, -55, 95, -27, 0],
      [5.46, 874, 86, 92, -2, 0],
      [5.8, 809, 98, 94, 18, 1],
      [6.96, 695, 141, 89, 7],
      [8.45, 899, -144, 186, 43],
    ],
    { shadow: true },
  )
  full('浮尘', 'dust', 2.75, 8.3)
  background('纸上山海', 'plate_map', 7.9, 24.48, 653, 350, 1450, 518, 361, 1650, 0.65)
  full('手绘航迹', 'path', 8.48, 16.3)
  add(
    '云层 · 掠过海面',
    'skyCumulus',
    8.1,
    16.36,
    [
      [8.1, 1330, 644, 416, 3, 0],
      [9.65, 1200, 577, 426, 2],
      [16.36, 1005, 624, 459, -4],
    ],
    { shadow: true },
  )
  full('纸面 · 八枚邮票', 'catalogue', 15.6, 24.48, { fade: 0.67 })
  for (let i = 0; i < 8; i++) {
    const at = 16 + i * 0.15
    const x = 225 + 277 * (i % 4),
      y = i < 4 ? 258 : 480
    add(
      atlasScenes[i].placeZh + ' · 邮票',
      'stamp',
      at,
      24.48,
      [
        [at, x, y + 90, 115, 7, 0],
        [at + 0.6, x, y, 164, i % 2 ? 2 : -3],
        [20.8, x, y, 164, 0],
        [21.42, x, y, i === 1 ? 182 : 164, i === 1 ? -6 : 0, i === 1 ? 1 : 0.37],
        [23.32, i === 1 ? 640 : x, i === 1 ? 336 : y, i === 1 ? 342 : 164, 0, i === 1 ? 1 : 0],
      ],
      { route: i },
    )
  }
  full('新潟 · 飞行实机', 'flight', 23.65, 34.52, { fade: 0.83 })
  full('驾驭方向与速度', 'controls', 24.38, 33.94)
  landscapes.forEach(([a, route, image, fg], i) => {
    const end = landscapes[i + 1]?.[0] ?? 54
    const to = end + 0.32
    const close = i === 2
    const name = atlasScenes[route].placeZh
    background(
      name,
      image,
      a,
      to,
      close ? 810 : 693,
      close ? 204 : 355,
      close ? 2060 : 1440,
      close ? 595 : 568,
      close ? 262 : 379,
      close ? 1900 : 1490,
      i === 0 ? 0.52 : close ? 0 : 0.32,
    )
    const left = [0, 3, 4, 7].includes(i)
    const y = [24, 666, 694, 710, 612, 745, 10, 20][i]
    const w = [396, 315, 375, 538, 413, 483, 446, 481][i]
    add(name + ' · 近景', fg, a, to, [
      [a, left ? 158 : 1290, y, w, 0, 0],
      [a + 0.43, left ? 136 : 1269, y, w, 0, 1],
      [to, left ? -12 : 1131, y - 21, w * 1.1, 4, 1],
    ])
    full(name + ' · 风', 'breeze', a, to, { route, index: i, fade: 0.36 })
    add(
      name + ' · 地名',
      'place',
      a,
      end,
      [
        [a, 640, 389, 1280, 0, 0],
        [a + 0.35, 640, 360],
        [end - 0.24, 640, 360],
        [end, 640, 352, 1280, 0, 0],
      ],
      { route },
    )
  })
  full('拉普兰 · 三次观测', 'observe', 53.92, 63.98, { fade: 0.4 })
  full('拉普兰 · 观测记录', 'progress', 54.25, 63.48)
  full('俯瞰取景', 'capture', 63.48, 67.16, { fade: 0.5 })
  full('取景框', 'finder', 64.38, 67.15)
  background('留影 · 信纸', 'plate_papersky', 67.14, 73, 640, 351, 1360, 610, 350, 1470, 0)
  full('信纸 · 晨雾', 'veil', 67.14, 73)
  add(
    '留影 · 同一帧',
    'photo',
    67.14,
    73,
    [
      [67.14, 640, 433, 1423, 0],
      [68.55, 640, 336, 807, -5],
      [69.36, 640, 341, 820, -2],
      [73, 646, 343, 855, -1],
    ],
    { shadow: true },
  )
  add('邮戳', 'seal', 70.23, 73, [
    [70.23, 957, 527, 300, -19, 0],
    [70.48, 959, 521, 162, -12],
    [73, 967, 513, 166, -12],
  ])
  full('快门', 'flash', 67.07, 67.68)
  background('手帐 · 跨页', 'plate_journal2', 72.44, 78.37, 581, 353, 1512, 706, 345, 1548, 0.56)
  add(
    '手帐 · 飞行照片',
    'photo',
    72.8,
    78.37,
    [
      [72.8, 242, 220, 436, -28, 0],
      [73.72, 379, 380, 489, -9],
      [78.37, 452, 363, 503, -6],
    ],
    { shadow: true },
  )
  add(
    '手帐 · 麦穗',
    'stamp4',
    74.11,
    78.37,
    [
      [74.11, 904, 149, 221, 20, 0],
      [74.7, 829, 262, 161, 7],
      [78.37, 899, 248, 166, 9],
    ],
    { shadow: true },
  )
  add(
    '手帐 · 樱花',
    'stamp1',
    74.87,
    78.37,
    [
      [74.87, 1068, 153, 209, 2, 0],
      [75.47, 973, 286, 165, -11],
      [78.37, 1045, 274, 168, -10],
    ],
    { shadow: true },
  )
  add(
    '手帐 · 落印',
    'propWax',
    75.93,
    78.37,
    [
      [75.93, 802, 498, 240, 6, 0],
      [76.24, 784, 492, 134, 0],
      [78.37, 818, 481, 137, 0],
    ],
    { shadow: true },
  )
  background('黄昏的门廊', 'plate_porch2', 77.65, 84.52, 641, 347, 1352, 605, 358, 1524, 0.72)
  add(
    '启程前 · 读信',
    'heroStand',
    77.84,
    84.52,
    [
      [77.84, 395, 447, 328, 0, 0],
      [78.56, 391, 448, 331],
      [84.52, 336, 435, 389],
    ],
    { shadow: true },
  )
  full('暮色 · 萤火', 'dust', 78.3, 84.27)
  add('风吹向远方', 'propFeather', 80.28, 84.55, [
    [80.28, 475, 398, 88, 18, 0],
    [81.32, 705, 244, 112, 38],
    [82.81, 913, 316, 101, -21],
    [84.55, 1340, 35, 137, 45],
  ])
  title(83.86, 90, true)
  return { layers, lines: structuredClone(lines) }
}
