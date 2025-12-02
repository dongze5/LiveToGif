// GIF.js requires a worker script. Since we can't easily deploy a separate file,
// we inline the worker code here and create a Blob URL.
// This is the standard gif.worker.js code stringified.

const workerCode = `
importScripts('https://cdnjs.cloudflare.com/ajax/libs/gif.js/0.2.0/gif.worker.js');
`;

let workerBlobUrl: string | null = null;

export const getWorkerBlobUrl = (): string => {
  if (workerBlobUrl) return workerBlobUrl;

  const blob = new Blob([workerCode], { type: 'application/javascript' });
  workerBlobUrl = URL.createObjectURL(blob);
  return workerBlobUrl;
};
