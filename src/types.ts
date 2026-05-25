export interface Point { x: number; y: number; }

export interface Geometry {
  W: number; H: number;
  // Main scale
  scaleY: number;
  originX: number; unitPx: number; spanPx: number;
  tickUp: number;
  // Construction baseline (copy of 0–9 lands here)
  constructY: number;
  O: Point;        // '0' of copy — left end of construction baseline
  B: Point;        // '9' of copy — right end
  // Parallelogram vertices
  Q: Point[];      // Q[0]=O, Q[1..10]: ray marks going up-right from O
  P: Point;        // fourth vertex BELOW baseline: P = O + (B − Q10)
  Bseg: Point[];   // Bseg[0]=B … Bseg[10]=P (reverse-ray direction from B)
  // Ray geometry
  rayStep: number;
  rayDir: Point;   // unit vector O→Q10 (points up-right)
  // Connector geometry  (Q10→B = "hypotenuse")
  connDir: Point;
  connDist: number;
  // Vernier divisions on the construction baseline O–B
  D: Point[];      // D[0]=O … D[10]=B, spacing spanPx/10
  // Landed Vernier (just below main scale)
  vernierY: number;
  // Construction zone background explicit bottom (H/50 above main scale labels)
  zoneBgBottom: number;
}

export interface Camera {
  scale: number;
  tx: number;
  ty: number;
}
