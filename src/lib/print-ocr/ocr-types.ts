export type OcrBounds = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};

export type OcrBlock = {
  text: string;
  bounds: OcrBounds;
};

export type OcrPage = {
  width: number;
  height: number;
  blocks: OcrBlock[];
};
