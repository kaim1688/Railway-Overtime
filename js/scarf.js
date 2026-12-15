// Each outline follows the free end only. The knot and the short end against
// the cat's chest stay in the painting. Coordinates are local to each swatch.
const landscape = {
  lantern: {x:1236, y:130, w:98, h:139},
  x: 1340, y: 480, width: 192, height: 148, split: 70, fringe: 158,
  outline: {
    dawn: 'M20 38 Q39 62 60 49 C94 26 116 26 147 38 Q165 42 172 45 Q177 50 171 82 Q166 113 152 132 L149 132 C149 113 128 88 92 94 Q61 97 20 64Z',
    moon: 'M20 38 Q39 62 60 49 C94 26 116 26 147 38 Q165 42 172 45 Q177 50 171 82 Q166 113 150 133 C149 113 128 88 92 94 Q61 97 20 64Z'
  }
};
const portrait = {
  lantern: {x:554, y:166, w:80, h:107},
  x: 610, y: 440, width: 144, height: 112, split: 53, fringe: 113,
  outline: {
    dawn: 'M15 30 Q35 48 52 39 Q79 20 105 29 L123 36 Q132 40 117 81 L109 97 Q100 70 75 74 Q45 78 15 54Z',
    moon: 'M15 30 Q35 48 51 39 Q79 20 105 29 L124 35 Q131 40 119 82 L110 97 Q101 69 75 73 Q45 76 15 52Z'
  }
};

const sections = 12;

// A pinned ribbon of equal-length links. Damped joints pass the gust along
// the fabric, with a quicker response at the loose fringe. Angles use radians.
export function createScarfMotion() {
  const links = Array.from({length:sections}, () => ({angle:0, speed:0, depth:0}));
  const pose = Array.from({length:sections + 1}, () => ({x:0, y:0}));
  let clock = 0;
  function advance(dt, wind, train) {
    clock += dt;
    const pressure = Math.tanh(wind * 0.68 + train * 0.92);
    const lift = 0.047 * pressure;
    const flutter = 0.04 + 0.016 * Math.abs(pressure);
    for (let i = 0; i < sections; i++) {
      const link = links[i];
      const u = (i + 1) / sections;
      const phase = clock * 2.36 - u * 2.4 + 0.42 * Math.sin(clock * 0.81);
      const gust = flutter * Math.sin(phase) + 0.012 * Math.sin(phase * 1.85 + u);
      const target = u * (gust - lift) + 0.022 * u ** 4 * Math.sin(phase * 2.5);
      const stiffness = 8 + u * 2;
      link.speed += (target - link.angle) * stiffness ** 2 * dt;
      link.speed *= Math.exp(-1.45 * stiffness * dt);
      link.angle += link.speed * dt;
      link.depth = u * (0.055 * Math.cos(phase) + 0.05 * pressure);
      // Project the fixed-length link onto the plane of the station painting.
      const span = Math.cos(link.depth) / sections;
      pose[i + 1].x = pose[i].x + span * Math.cos(link.angle);
      pose[i + 1].y = pose[i].y + span * Math.sin(link.angle);
    }
    return pose;
  }
  return {advance};
}

function surface(crop) {
  const canvas = document.createElement('canvas');
  canvas.width = crop.width;
  canvas.height = crop.height;
  return canvas;
}

function prepareCloth(image, theme, crop) {
  const {x,y,width,height,split,fringe} = crop;
  const outline = new Path2D(crop.outline[theme]);
  const cloth = surface(crop);
  const texture = cloth.getContext('2d');
  texture.clip(outline);
  texture.drawImage(image,x,y,width,height,0,0,width,height);

  // Only the narrow slivers revealed by a lifted hem need a backdrop. Sample
  // the wood above and below, then the tail to the right of the fringe once.
  const sample = surface(crop);
  const under = sample.getContext('2d');
  under.drawImage(image,x,y-10,width,split,0,0,width,split);
  under.drawImage(image,x,y+split+13,width,height-split,0,split,width,height-split);
  // The brush of the tail meets the scarf diagonally. Stay near the same
  // strand of fur instead of borrowing the brighter fur farther right.
  under.beginPath();
  under.moveTo(width,0);
  under.lineTo(fringe+14,split*.7);
  under.lineTo(fringe-8,height);
  under.lineTo(width,height);
  under.clip();
  under.drawImage(image,x+9,y+1,width,height,0,0,width,height);

  // Cover the old antialiased rim even at maximum lift, feathering the
  // outer edge into the painted fur and the vertical grain of the wood.
  const backing = surface(crop);
  const mask = backing.getContext('2d');
  mask.lineWidth=4;
  mask.lineJoin='round';
  mask.shadowColor='black';
  mask.shadowBlur=2;
  mask.fill(outline);
  mask.stroke(outline);
  mask.shadowBlur=0;
  mask.globalCompositeOperation='source-in';
  mask.drawImage(sample,0,0);
  const knot = mask.createLinearGradient(width*0.14,0,width*0.32,0);
  knot.addColorStop(0,'transparent');
  knot.addColorStop(1,'black');
  mask.globalCompositeOperation='destination-in';
  mask.fillStyle=knot;
  mask.fillRect(0,0,width,height);
  return {cloth,backing};
}

// Keep each rendered patch in its own day/night layer so CSS handles the
// dissolve. The very same decoded image supplies both the scenery and cloth.
export function createLandscape(element) {
  const image = new Image();
  image.alt = '';
  const canvas = document.createElement('canvas');
  canvas.className = 'scarf';
  const lantern = document.createElement('span');
  lantern.className = 'paper-lantern';
  element.append(image,canvas,lantern);
  const ctx = canvas.getContext('2d');
  let crop, material;
  return {
    theme:null,
    fit(view) {
      if (!this.theme) return;
      const tall = view.h > view.w;
      const next = tall ? portrait : landscape;
      if (crop === next) return;
      crop = next;
      material = null;
      image.src = 'assets/' + this.theme + (tall ? '-tall' : '') + '.webp';
      // Move only the painted lantern inside a fixed window above the cap.
      // Use the same decoded scene so the lamp also matches during a dissolve.
      const {x,y,w,h} = crop.lantern;
      lantern.style.left = 100 * x / view.w + '%';
      lantern.style.top = 100 * y / view.h + '%';
      lantern.style.width = 100 * w / view.w + '%';
      lantern.style.height = 100 * h / view.h + '%';
      lantern.style.setProperty('--art', `url("${image.src}")`);
      lantern.style.setProperty('--size', `${100*view.w/w}% ${100*view.h/h}%`);
      lantern.style.setProperty('--offset', `${100*x/(view.w-w)}% ${100*y/(view.h-h)}%`);
      canvas.width = crop.width;
      canvas.height = crop.height;
      canvas.style.left = 100 * crop.x / view.w + '%';
      canvas.style.top = 100 * crop.y / view.h + '%';
      canvas.style.width = 100 * crop.width / view.w + '%';
      canvas.style.height = 100 * crop.height / view.h + '%';
    },
    paint(pose) {
      if (!ctx || !crop || !image.complete || !image.naturalWidth) return;
      material ??= prepareCloth(image,this.theme,crop);
      const {width,height} = crop;
      ctx.resetTransform();
      ctx.clearRect(0,0,width,height);
      ctx.drawImage(material.backing,0,0);
      const step = width / sections;
      for (let i = 0; i < sections; i++) {
        const start = pose[i], end = pose[i + 1];
        const scale = (end.x - start.x) * sections;
        const slope = (end.y - start.y) * sections;
        ctx.setTransform(scale,slope,0,1,start.x*width,start.y*width);
        // One pixel of overlap prevents antialiasing from opening a seam.
        const span = i === sections - 1 ? step : step + 1;
        ctx.drawImage(material.cloth,i*step,0,span,height,0,0,span,height);
      }
    }
  };
}
