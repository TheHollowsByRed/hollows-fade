import {removeBackground} from './engine.mjs';

self.onmessage = ({data: {pixels, width, height, options}}) => {
  try {
    const result = removeBackground(new Uint8ClampedArray(pixels), width, height, options);
    self.postMessage({pixels, result}, [pixels]);
  } catch (error) {
    self.postMessage({error: error.message});
  }
};
