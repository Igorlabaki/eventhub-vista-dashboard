export type OcrWorkerOptions = {
  workerPath?: string;
  corePath?: string;
  langPath?: string;
  workerBlobURL?: boolean;
  gzip?: boolean;
  cacheMethod?: string;
};

function withBase(assetPath: string) {
  const base = import.meta.env.BASE_URL || "/";
  return `${base.endsWith("/") ? base : `${base}/`}${assetPath}`;
}

export function browserOcrWorkerOptions(): OcrWorkerOptions {
  return {
    workerPath: withBase("ocr/worker.min.js"),
    corePath: withBase("ocr/core"),
    langPath: withBase("ocr/lang"),
    workerBlobURL: false,
    gzip: true,
    cacheMethod: "none",
  };
}
