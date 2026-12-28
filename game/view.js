// The game always runs in landscape. A phone held upright gets the whole game turned on its side;
// a tall desktop window gets a centred widescreen frame.
const VIEW = { w: 800, h: 450, rot: false, x: 0, y: 0,
  fit() {
    const W = innerWidth, H = innerHeight, touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1 && Math.min(W, H) < 600, a = document.getElementById('app');
    this.rot = touch && H > W; this.x = this.y = 0;
    if (this.rot) { this.w = H; this.h = W; a.style.transform = `translate(${W}px,0) rotate(90deg)`; }
    else { this.w = W; this.h = Math.min(H, Math.max(W * .62, Math.min(H, 300))); this.y = (H - this.h) / 2; a.style.transform = `translate(0,${this.y}px)`; }
    a.style.width = this.w + 'px'; a.style.height = this.h + 'px'; a.classList.toggle('rot', this.rot);
  },
  point(e) { return this.rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY - this.y]; }
};
VIEW.fit();
