// --- Delaunay (минимальная реализация) ---
var Delaunay;

(function() {
  "use strict";
  var EPSILON = 1.0 / 1048576.0;

  function supertriangle(vertices) {
    var xmin = Infinity, ymin = Infinity, xmax = -Infinity, ymax = -Infinity, i, dx, dy, dmax, xmid, ymid;
    for(i = vertices.length; i--; ) {
      xmin = Math.min(xmin, vertices[i][0]);
      xmax = Math.max(xmax, vertices[i][0]);
      ymin = Math.min(ymin, vertices[i][1]);
      ymax = Math.max(ymax, vertices[i][1]);
    }
    dx = xmax - xmin; dy = ymax - ymin; dmax = Math.max(dx, dy);
    xmid = xmin + dx * 0.5; ymid = ymin + dy * 0.5;
    return [
      [xmid - 20 * dmax, ymid - dmax],
      [xmid,             ymid + 20 * dmax],
      [xmid + 20 * dmax, ymid - dmax]
    ];
  }

  function circumcircle(vertices, i, j, k) {
    var x1 = vertices[i][0], y1 = vertices[i][1],
        x2 = vertices[j][0], y2 = vertices[j][1],
        x3 = vertices[k][0], y3 = vertices[k][1],
        fabsy1y2 = Math.abs(y1 - y2),
        fabsy2y3 = Math.abs(y2 - y3),
        xc, yc, m1, m2, mx1, mx2, my1, my2, dx, dy;

    if(fabsy1y2 < EPSILON && fabsy2y3 < EPSILON) throw new Error("Coincident points");
    if(fabsy1y2 < EPSILON) {
      m2  = -((x3 - x2) / (y3 - y2)); mx2 = (x2 + x3) / 2.0; my2 = (y2 + y3) / 2.0;
      xc  = (x2 + x1) / 2.0; yc = m2 * (xc - mx2) + my2;
    } else if(fabsy2y3 < EPSILON) {
      m1  = -((x2 - x1) / (y2 - y1)); mx1 = (x1 + x2) / 2.0; my1 = (y1 + y2) / 2.0;
      xc  = (x3 + x2) / 2.0; yc = m1 * (xc - mx1) + my1;
    } else {
      m1  = -((x2 - x1) / (y2 - y1));
      m2  = -((x3 - x2) / (y3 - y2));
      mx1 = (x1 + x2) / 2.0; my1 = (y1 + y2) / 2.0;
      mx2 = (x2 + x3) / 2.0; my2 = (y2 + y3) / 2.0;
      xc  = (m1 * mx1 - m2 * mx2 + my2 - my1) / (m1 - m2);
      yc  = (fabsy1y2 > fabsy2y3) ? m1 * (xc - mx1) + my1 : m2 * (xc - mx2) + my2;
    }
    dx = x2 - xc; dy = y2 - yc;
    return {i: i, j: j, k: k, x: xc, y: yc, r: dx * dx + dy * dy};
  }

  function dedup(edges) {
    var i, j, a, b, m, n;
    for(j = edges.length; j; ) {
      b = edges[--j]; a = edges[--j];
      for(i = j; i; ) {
        n = edges[--i]; m = edges[--i];
        if((a === m && b === n) || (a === n && b === m)) {
          edges.splice(j, 2); edges.splice(i, 2); break;
        }
      }
    }
  }

  Delaunay = {
    triangulate: function(vertices) {
      var n = vertices.length, i, j, indices, st, open, closed, edges, dx, dy, a, b, c;
      if(n < 3) return [];
      vertices = vertices.slice(0);
      indices = new Array(n); for(i = n; i--; ) indices[i] = i;
      indices.sort(function(i, j) {
        var diff = vertices[j][0] - vertices[i][0];
        return diff !== 0 ? diff : i - j;
      });
      st = supertriangle(vertices);
      vertices.push(st[0], st[1], st[2]);
      open = [circumcircle(vertices, n + 0, n + 1, n + 2)];
      closed = []; edges = [];
      for(i = indices.length; i--; edges.length = 0) {
        c = indices[i];
        for(j = open.length; j--; ) {
          dx = vertices[c][0] - open[j].x;
          if(dx > 0.0 && dx * dx > open[j].r) { closed.push(open[j]); open.splice(j, 1); continue; }
          dy = vertices[c][1] - open[j].y;
          if(dx * dx + dy * dy - open[j].r > EPSILON) continue;
          edges.push(open[j].i, open[j].j, open[j].j, open[j].k, open[j].k, open[j].i);
          open.splice(j, 1);
        }
        dedup(edges);
        for(j = edges.length; j; ) { b = edges[--j]; a = edges[--j]; open.push(circumcircle(vertices, a, b, c)); }
      }
      for(i = open.length; i--; ) closed.push(open[i]); open.length = 0;
      for(i = closed.length; i--; )
        if(closed[i].i < n && closed[i].j < n && closed[i].k < n)
          open.push(closed[i].i, closed[i].j, closed[i].k);
      return open;
    }
  };

  if(typeof module !== "undefined") module.exports = Delaunay;
})();

// --- Dynamic triangulation sketch ---
let points = [];
let maxPoints = 600;
let useFill = false;

let baseColor, targetColor;   // палитры для градиента
let colorShiftSpeed = 0.002;  // скорость перетекания палитры

function setup() {
  createCanvas(windowWidth, windowHeight);
  colorMode(HSB, 360, 100, 100, 100);
  noCursor();
  background(0);

  // стартовая палитра
  baseColor   = color(200, 80, 90, 60);
  targetColor = color(320, 80, 90, 60);

  // начальные точки
  for (let i = 0; i < 200; i++) {
    points.push(new Pt(random(width), random(height)));
  }
}

function windowResized() { resizeCanvas(windowWidth, windowHeight); }

function draw() {
  // мягкий фейд
  noStroke();
  fill(0, 0, 0, 10);
  rect(0, 0, width, height);

  // динамика точек
  for (let i = points.length - 1; i >= 0; i--) {
    points[i].update();
    if (points[i].life > points[i].maxLife || points[i].speed.mag() < 0.02) {
      points.splice(i, 1);
    }
  }

  // спавним/удаляем рандомно, чтобы сеть жила
  if (frameCount % 5 === 0 && points.length < maxPoints) {
    points.push(new Pt(random(width), random(height)));
  }
  if (frameCount % 120 === 0 && points.length > 300) {
    points.splice(0, 50); // чистим самые старые
  }

  // формируем треугольники
  if (points.length >= 3) {
    const coords = points.map(p => [p.pos.x, p.pos.y]);
    const tris = Delaunay.triangulate(coords);

    strokeWeight(0.6);

    // плавная смена глобальной палитры
    const tGlobal = sin(millis() * colorShiftSpeed) * 0.5 + 0.5;
    const triBase   = lerpColor(baseColor, targetColor, tGlobal);
    const triTarget = lerpColor(targetColor, baseColor, tGlobal);

    for (let i = 0; i < tris.length; i += 3) {
      const p1 = points[tris[i]];
      const p2 = points[tris[i + 1]];
      const p3 = points[tris[i + 2]];

      // локальная фильтрация размеров треугольников
      const d12 = p5.Vector.dist(p1.pos, p2.pos);
      const d23 = p5.Vector.dist(p2.pos, p3.pos);
      const d31 = p5.Vector.dist(p3.pos, p1.pos);
      const distThreshMin = 8;   // отсекаем слишком маленькие (дрожащие) треугольники
      const distThreshMax = 90;  // отсекаем слишком большие, чтобы сохранить фактуру

      if (d12 < distThreshMin || d23 < distThreshMin || d31 < distThreshMin) continue;
      if (d12 > distThreshMax || d23 > distThreshMax || d31 > distThreshMax) continue;

      // цвет треугольника: смесь глобального градиента + локальной жизни точки
      const tLocal = constrain((p1.life + p2.life + p3.life) / (p1.maxLife * 3), 0, 1);
      const triColor = lerpColor(triBase, triTarget, tLocal);

      // «дыхание» прозрачности
      const alpha = 40 + 30 * sin((millis() + p1.seed) * 0.001);

      if (useFill) {
        noStroke();
        fill(hue(triColor), saturation(triColor), brightness(triColor), alpha);
      } else {
        noFill();
        stroke(hue(triColor), saturation(triColor), brightness(triColor), alpha);
      }

      triangle(p1.pos.x, p1.pos.y, p2.pos.x, p2.pos.y, p3.pos.x, p3.pos.y);
    }
  }

  // курсор-метка
  noStroke();
  fill(0, 0, 100, 60);
  circle(mouseX, mouseY, 3);
}

function mouseDragged() {
  for (let i = 0; i < 3; i++) {
    points.push(new Pt(mouseX + random(-6, 6), mouseY + random(-6, 6)));
  }
  // лёгкая смена палитры по жесту
  baseColor   = color(random(360), 70 + random(-10, 10), 90, 60);
  targetColor = color((hue(baseColor) + random(60, 140)) % 360, 80, 90, 60);
}

function mousePressed() {
  // рандомный «шевелёж» сети
  for (let i = 0; i < points.length; i += 20) {
    points[i].speed.add(p5.Vector.random2D().mult(random(0.5, 2)));
  }
}

function keyPressed() {
  useFill = !useFill; // переключение заливки/обводки
}

// --- точка для сети ---
class Pt {
  constructor(x, y) {
    this.pos = createVector(x, y);
    this.speed = p5.Vector.random2D().mult(random(0.8, 2.0));
    this.accel = createVector(0, 0);
    this.friction = 0.92;           // плавное затухание
    this.jitter = random(0.02, 0.12); // микро-случайность
    this.life = 0;
    this.maxLife = int(random(600, 1400));
    this.seed = random(10000);
  }

  update() {
    this.life++;

    // микро-турбулентность
    const noiseForce = (noise(this.pos.x * 0.002, this.pos.y * 0.002, frameCount * 0.01) - 0.5) * 0.6;
    const dir = p5.Vector.fromAngle((noise(this.seed + frameCount * 0.005) * TWO_PI));
    this.accel = dir.mult(noiseForce);

    // добавим лёгкий дрейф к центру/отталкивание для динамики
    const center = createVector(width/2, height/2);
    const toCenter = p5.Vector.sub(center, this.pos);
    const distNorm = constrain(toCenter.mag() / (width * 0.5), 0, 1);
    const breathe = sin(frameCount * 0.01);
    this.accel.add(toCenter.setMag((breathe * 0.05) * (0.6 - distNorm)));

    // обновление скорости/позиции
    this.speed.add(this.accel);
    this.speed.mult(this.friction);
    this.pos.add(this.speed);

    // небольшой случайный джиттер
    this.pos.x += random(-this.jitter, this.jitter);
    this.pos.y += random(-this.jitter, this.jitter);

    // удерживаем в пределах холста с мягким отражением
    if (this.pos.x < 0 || this.pos.x > width)  { this.speed.x *= -0.8; this.pos.x = constrain(this.pos.x, 0, width); }
    if (this.pos.y < 0 || this.pos.y > height) { this.speed.y *= -0.8; this.pos.y = constrain(this.pos.y, 0, height); }
  }
}
