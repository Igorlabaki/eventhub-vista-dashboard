import type { OcrPage } from "./ocr-types";

export type CaptureView =
  | { kind: "idle" }
  | { kind: "reading"; progress: number; previewUrl: string }
  | { kind: "empty"; previewUrl: string }
  | { kind: "ready"; previewUrl: string; text: string }
  | { kind: "error"; message: string; previewUrl: string | null };

export type CaptureState = {
  generation: number;
  page: OcrPage | null;
  view: CaptureView;
};

export type CaptureAction =
  | { type: "start"; generation: number; previewUrl: string }
  | { type: "progress"; generation: number; progress: number }
  | { type: "invalid"; generation: number; message: string }
  | { type: "done"; generation: number; page: OcrPage }
  | { type: "fail"; generation: number; message: string }
  | { type: "cancel"; generation: number };

export const idleCaptureState: CaptureState = {
  generation: 0,
  page: null,
  view: { kind: "idle" },
};

export function reduceCapture(state: CaptureState, action: CaptureAction): CaptureState {
  if (action.type === "cancel") {
    return { generation: action.generation, page: null, view: { kind: "idle" } };
  }
  if (action.generation < state.generation) return state;

  if (action.type === "start") {
    return {
      generation: action.generation,
      page: null,
      view: { kind: "reading", progress: 0, previewUrl: action.previewUrl },
    };
  }
  if (action.generation !== state.generation) return state;

  if (action.type === "progress") {
    if (state.view.kind !== "reading") return state;
    return { ...state, view: { ...state.view, progress: action.progress } };
  }
  if (action.type === "invalid") {
    return {
      generation: action.generation,
      page: null,
      view: { kind: "error", message: action.message, previewUrl: null },
    };
  }
  if (action.type === "fail") {
    const previewUrl = state.view.kind === "reading" ? state.view.previewUrl : null;
    return {
      generation: action.generation,
      page: null,
      view: { kind: "error", message: action.message, previewUrl },
    };
  }
  const text = action.page.blocks.map((block) => block.text).join("\n").trim();
  if (!text) {
    const previewUrl = state.view.kind === "reading" ? state.view.previewUrl : "";
    return {
      generation: action.generation,
      page: action.page,
      view: { kind: "empty", previewUrl },
    };
  }
  const previewUrl = state.view.kind === "reading" ? state.view.previewUrl : "";
  return {
    generation: action.generation,
    page: action.page,
    view: { kind: "ready", previewUrl, text },
  };
}

export type ClipboardFileItem<T> = {
  kind: string;
  type: string;
  file: T | null;
};

export function pasteDecision<T>(inArea: boolean, items: ClipboardFileItem<T>[]): { preventDefault: boolean; file: T | null } {
  if (!inArea) return { preventDefault: false, file: null };
  const file = items.find((item) => item.kind === "file" && item.type.startsWith("image/") && item.file)?.file ?? null;
  if (!file) return { preventDefault: false, file: null };
  return { preventDefault: true, file };
}

export function firstSelectedFile<T>(files: ArrayLike<T> | null | undefined): T | null {
  return files && files.length > 0 ? files[0] : null;
}
