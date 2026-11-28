# OCR local

Arquivos de execução são copiados no build do frontend, a partir das versões fixadas no `package.json`, para `public/ocr/` e publicados na mesma origem:

- `tesseract.js` 7.0.0 — Apache-2.0 (`licenses/tesseract.js.Apache-2.0.md`)
- `tesseract.js-core` 7.0.0 — Apache-2.0 (`licenses/tesseract.js-core.Apache-2.0.txt`)
- worker empacotado — avisos em `licenses/worker.min.js.LICENSE.txt` (MIT e BSD-3-Clause)
- `@tesseract.js-data/por` 1.0.0 — MIT; arquivo usado: `4.0.0_best_int/por.traineddata.gz`

O worker abre com `workerBlobURL: false`. Não há CSP no app. Um `worker-src 'self'` futuro continua compatível com esses caminhos.
